import json
import re
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.agents.advisory_agent import run_advisory_agent
from app.agents.alert_agent import run_alert_agent
from app.agents.risk_agent import run_risk_agent
from app.agents.weather_agent import run_weather_agent
from app.core.config import get_settings
from app.models.models import User, WeatherHistory


class WeatherGraphState(TypedDict, total=False):
    user_query: str
    explicit_location: Optional[str]
    language: str
    resolved_location: str
    timeframe: str
    intent_tags: List[str]
    weather_ok: bool
    weather_error: str
    weather_bundle: Dict[str, Any]
    risk_analysis: Dict[str, Any]
    alert_result: Dict[str, Any]
    advisory_result: Dict[str, Any]
    agent_trace: List[Dict[str, Any]]
    db: Any
    user: Any


def _extract_location_regex(query: str) -> Optional[str]:
    """Extract city/location from common natural-language weather patterns."""
    patterns = [
        r"\b(?:in|for|at|near|around)\s+([A-Z][a-zA-Z\s]{1,35}?)(?:\s+(?:today|tomorrow|tonight|this|next|weekend|weather|forecast)\b|[?.!,]|$)",
        r"\b(?:weather|forecast)\s+(?:in|for|of)\s+([a-zA-Z\s]{2,35}?)(?:\s+(?:today|tomorrow|this|next|weekend)\b|[?.!,]|$)",
    ]
    for pat in patterns:
        m = re.search(pat, query, flags=re.IGNORECASE)
        if m:
            candidate = m.group(1).strip(" .?!,")
            stop = {"me", "my", "today", "tomorrow", "weekend", "travel", "farming", "now"}
            if candidate and candidate.lower() not in stop:
                return candidate.title()
    return None


def _detect_intent_tags(query: str) -> List[str]:
    q = query.lower()
    tags: List[str] = []
    if any(w in q for w in ("travel", "drive", "flight", "commute", "trip", "road", "safe")):
        tags.append("travel")
    if any(w in q for w in ("farm", "crop", "irrigat", "harvest", "spray", "agriculture")):
        tags.append("farming")
    if any(w in q for w in ("rain", "umbrella", "shower", "storm", "flood", "monsoon")):
        tags.append("rain")
    if any(w in q for w in ("alert", "warning", "severe", "danger", "cyclone", "lightning")):
        tags.append("alerts")
    if any(w in q for w in ("heat", "hot", "temperature", "uv", "sun")):
        tags.append("heat")
    return tags or ["general"]


async def understand_request_node(state: WeatherGraphState) -> WeatherGraphState:
    """Orchestrator intake: parse intent, timeframe, and target location."""
    started = time.perf_counter()
    query = state["user_query"]
    explicit_loc = state.get("explicit_location")
    language = state.get("language") or "en"

    extracted_loc = _extract_location_regex(query)
    timeframe = (
        "tomorrow"
        if "tomorrow" in query.lower()
        else "weekend"
        if "weekend" in query.lower()
        else "7-day"
        if any(k in query.lower() for k in ("week", "7 day", "7-day"))
        else "current"
    )
    intent_tags = _detect_intent_tags(query)

    settings = get_settings()
    if settings.OPENAI_API_KEY and not settings.OPENAI_API_KEY.startswith("your-"):
        try:
            llm = ChatOpenAI(
                api_key=settings.OPENAI_API_KEY,
                model=settings.OPENAI_MODEL,
                temperature=0,
                timeout=10,
            )
            resp = await llm.ainvoke(
                [
                    SystemMessage(
                        content=(
                            "Extract JSON with keys: location (string or null if user did not specify one in the question), "
                            "timeframe (current|tomorrow|weekend|7-day), intent_tags (array of travel,farming,rain,alerts,heat,general). "
                            "Respond ONLY with valid JSON."
                        )
                    ),
                    HumanMessage(content=query),
                ]
            )
            parsed = json.loads(str(resp.content).strip())
            if parsed.get("location"):
                extracted_loc = str(parsed["location"]).strip()
            if parsed.get("timeframe"):
                timeframe = str(parsed["timeframe"])
            if isinstance(parsed.get("intent_tags"), list) and parsed["intent_tags"]:
                intent_tags = [str(t) for t in parsed["intent_tags"]]
        except Exception:
            pass

    target_location = extracted_loc or explicit_loc or "Hyderabad"
    duration_ms = int((time.perf_counter() - started) * 1000)
    traces = list(state.get("agent_trace") or [])
    traces.append(
        {
            "agent": "LangGraph Orchestrator",
            "stage": "Intent & Location Extraction",
            "status": "completed",
            "duration_ms": duration_ms,
            "summary": f"Target: {target_location} | Timeframe: {timeframe} | Intents: {', '.join(intent_tags)}",
            "details": {
                "location": target_location,
                "timeframe": timeframe,
                "intent_tags": intent_tags,
                "language": language,
            },
        }
    )

    return {
        "resolved_location": target_location,
        "timeframe": timeframe,
        "intent_tags": intent_tags,
        "agent_trace": traces,
    }


async def weather_node(state: WeatherGraphState) -> WeatherGraphState:
    """Execute Agent 1 (Weather Agent) and log snapshot to weather_history."""
    res = await run_weather_agent(location=state.get("resolved_location"))
    traces = list(state.get("agent_trace") or [])
    traces.append(res["trace"])

    if not res["ok"]:
        return {
            "weather_ok": False,
            "weather_error": res["error"],
            "agent_trace": traces,
        }

    bundle = res["bundle"]
    db: Optional[Session] = state.get("db")
    user: Optional[User] = state.get("user")
    if db is not None:
        try:
            cur = bundle["current"]
            db.add(
                WeatherHistory(
                    user_id=user.id if user else None,
                    location_name=cur["location_name"],
                    latitude=cur["latitude"],
                    longitude=cur["longitude"],
                    temperature_c=cur.get("temperature_c"),
                    feels_like_c=cur.get("feels_like_c"),
                    humidity=cur.get("humidity"),
                    wind_speed_kmh=cur.get("wind_speed_kmh"),
                    pressure_hpa=cur.get("pressure_hpa"),
                    precipitation_prob=cur.get("rain_probability"),
                    weather_code=cur.get("weather_code"),
                    condition_text=cur.get("condition_text", ""),
                    raw_payload=cur,
                    source=cur.get("source", "Open-Meteo"),
                )
            )
            db.commit()
        except Exception:
            db.rollback()

    return {
        "weather_ok": True,
        "weather_bundle": bundle,
        "resolved_location": bundle["current"]["location_name"],
        "agent_trace": traces,
    }


async def risk_node(state: WeatherGraphState) -> WeatherGraphState:
    """Execute Agent 2 (Risk Analysis Agent)."""
    res = run_risk_agent(state["weather_bundle"])
    traces = list(state.get("agent_trace") or [])
    traces.append(res["trace"])
    return {
        "risk_analysis": res["analysis"],
        "agent_trace": traces,
    }


async def alert_node(state: WeatherGraphState) -> WeatherGraphState:
    """Execute Agent 3 (Smart Alert Agent)."""
    res = await run_alert_agent(
        weather_bundle=state["weather_bundle"],
        risk_analysis=state["risk_analysis"],
        db=state.get("db"),
        user=state.get("user"),
    )
    traces = list(state.get("agent_trace") or [])
    traces.append(res["trace"])
    return {
        "alert_result": res,
        "agent_trace": traces,
    }


async def advisory_node(state: WeatherGraphState) -> WeatherGraphState:
    """Execute Agent 4 (Advisory Agent)."""
    res = await run_advisory_agent(
        user_query=state["user_query"],
        weather_bundle=state["weather_bundle"],
        risk_analysis=state["risk_analysis"],
        alert_result=state["alert_result"],
        intent_tags=state.get("intent_tags") or ["general"],
        language=state.get("language") or "en",
    )
    traces = list(state.get("agent_trace") or [])
    traces.append(res["trace"])
    return {
        "advisory_result": res,
        "agent_trace": traces,
    }


async def error_node(state: WeatherGraphState) -> WeatherGraphState:
    """Graceful failure handler when live weather data or location lookup fails."""
    err = state.get("weather_error") or "Live weather data is currently unavailable."
    return {
        "advisory_result": {
            "reply": (
                f"I could not retrieve live weather data to answer your question safely.\n\n"
                f"**Reason:** {err}\n\n"
                f"Because WeatherGPT never fabricates weather conditions, please check the city spelling or try again shortly."
            ),
            "recommendations": [
                "Verify the city name (e.g., Hyderabad, Mumbai, Bengaluru, Delhi).",
                "Retry in a moment if Open-Meteo is temporarily unreachable.",
            ],
            "llm_mode": "deterministic_fallback",
        }
    }


def _route_after_weather(state: WeatherGraphState) -> str:
    return "risk_agent" if state.get("weather_ok") else "error_handler"


def build_weather_orchestrator():
    """Compile the LangGraph multi-agent orchestration workflow."""
    graph = StateGraph(WeatherGraphState)
    graph.add_node("understand_request", understand_request_node)
    graph.add_node("weather_agent", weather_node)
    graph.add_node("risk_agent", risk_node)
    graph.add_node("alert_agent", alert_node)
    graph.add_node("advisory_agent", advisory_node)
    graph.add_node("error_handler", error_node)

    graph.set_entry_point("understand_request")
    graph.add_edge("understand_request", "weather_agent")
    graph.add_conditional_edges(
        "weather_agent",
        _route_after_weather,
        {
            "risk_agent": "risk_agent",
            "error_handler": "error_handler",
        },
    )
    graph.add_edge("risk_agent", "alert_agent")
    graph.add_edge("alert_agent", "advisory_agent")
    graph.add_edge("advisory_agent", END)
    graph.add_edge("error_handler", END)
    return graph.compile()


weather_orchestrator = build_weather_orchestrator()


async def run_weather_assistant(
    message: str,
    location: Optional[str],
    language: str,
    db: Session,
    user: User,
) -> Dict[str, Any]:
    """Run the compiled LangGraph multi-agent pipeline for a user query."""
    initial_state: WeatherGraphState = {
        "user_query": message,
        "explicit_location": location or user.default_location or "Hyderabad",
        "language": language or user.preferred_language or "en",
        "agent_trace": [],
        "db": db,
        "user": user,
    }
    final_state = await weather_orchestrator.ainvoke(initial_state)

    if not final_state.get("weather_ok"):
        adv = final_state.get("advisory_result") or {}
        return {
            "reply": adv.get("reply", "Live weather data unavailable."),
            "location_used": final_state.get("resolved_location", location or "Unknown"),
            "language": language,
            "data_sources": ["Open-Meteo API (unavailable)"],
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "risk_summary": None,
            "alerts_checked": [],
            "recommendations": adv.get("recommendations", []),
            "agent_trace": final_state.get("agent_trace", []),
            "llm_mode": adv.get("llm_mode", "deterministic_fallback"),
        }

    bundle = final_state["weather_bundle"]
    risk = final_state["risk_analysis"]
    alerts = final_state["alert_result"]
    adv = final_state["advisory_result"]

    data_sources = [bundle["source"]] + [
        f"{s['source']} ({s['status']})" for s in alerts.get("official_sources", [])
    ]

    return {
        "reply": adv["reply"],
        "location_used": bundle["current"]["location_name"],
        "language": language,
        "data_sources": data_sources,
        "updated_at": bundle["fetched_at"],
        "risk_summary": {
            "location_name": risk["location_name"],
            "overall_level": risk["overall_level"],
            "overall_score": risk["overall_score"],
            "disclaimer": risk["disclaimer"],
            "calculated_at": risk["calculated_at"],
            "source": risk["source"],
            "risks": risk["risks"],
        },
        "alerts_checked": alerts.get("active_alerts", []),
        "recommendations": adv.get("recommendations", []),
        "agent_trace": final_state.get("agent_trace", []),
        "llm_mode": adv.get("llm_mode", "deterministic_fallback"),
    }
