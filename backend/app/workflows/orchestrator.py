import asyncio
import json
import re
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.agents.advisory_agent import run_advisory_agent
from app.agents.alert_agent import run_alert_agent
from app.agents.risk_agent import run_risk_agent
from app.agents.weather_agent import run_weather_agent
from app.core.config import get_settings
from app.models.models import ChatHistory, User, WeatherHistory


class WeatherGraphState(TypedDict, total=False):
    user_query: str
    explicit_location: Optional[str]
    session_id: str
    language: str
    resolved_location: str
    secondary_location: Optional[str]
    location_was_explicitly_requested: bool
    timeframe: str
    intent_tags: List[str]
    weather_ok: bool
    weather_error: str
    weather_bundle: Dict[str, Any]
    secondary_weather_bundle: Optional[Dict[str, Any]]
    secondary_risk_analysis: Optional[Dict[str, Any]]
    risk_analysis: Dict[str, Any]
    alert_result: Dict[str, Any]
    advisory_result: Dict[str, Any]
    agent_trace: List[Dict[str, Any]]
    db: Any
    user: Any


MULTILINGUAL_CITY_ALIASES: Dict[str, str] = {
    "हैदराबाद": "Hyderabad",
    "दिल्ली": "Delhi",
    "नई दिल्ली": "New Delhi",
    "मुंबई": "Mumbai",
    "बेंगलुरु": "Bengaluru",
    "चेन्नई": "Chennai",
    "कोलकाता": "Kolkata",
    "जयपुर": "Jaipur",
    "विजयवाड़ा": "Vijayawada",
    "केरल": "Kerala",
    "హైదరాబాద్": "Hyderabad",
    "విజయవాడ": "Vijayawada",
    "ఢిల్లీ": "Delhi",
    "ముంబై": "Mumbai",
    "కేరళ": "Kerala",
    "حیدرآباد": "Hyderabad",
    "دہلی": "Delhi",
    "ممبئی": "Mumbai",
    "بنگلور": "Bengaluru",
    "چنئی": "Chennai",
    "کولکتہ": "Kolkata",
    "کیرالہ": "Kerala",
}

CURRENT_LOCATION_PHRASES = (
    "here",
    "my location",
    "current location",
    "local weather",
    "this area",
    "my area",
    "यहाँ",
    "यहां",
    "मेरे स्थान",
    "ఇక్కడ",
    "నా ప్రాంతం",
    "یہاں",
    "میرا علاقہ",
)


def _clean_candidate(txt: str) -> str:
    stop = {
        "me", "my", "here", "today", "tomorrow", "tonight", "weekend",
        "travel", "farming", "now", "weather", "forecast", "temperature",
        "the", "a", "an", "this", "next", "city", "area", "place",
    }
    cleaned = re.sub(
        r"\b(?:today|tomorrow|tonight|this week|this weekend|next week|weather|forecast|temperature|rain)\b",
        "",
        txt,
        flags=re.IGNORECASE,
    )
    cleaned = cleaned.strip(" .?!,;:-")
    words = [w for w in cleaned.split() if w.lower() not in stop]
    return " ".join(words).strip()


def _matches_phrase(query: str, phrase: str) -> bool:
    if phrase.isascii():
        return bool(re.search(rf"\b{re.escape(phrase)}\b", query, flags=re.IGNORECASE))
    return phrase in query


def _preserve_case_city(name: str) -> str:
    return name.title() if name.islower() or name.isupper() else name


def _extract_locations_from_query(query: str) -> Tuple[Optional[str], Optional[str], bool]:
    """
    Extract primary and optional comparison location from natural-language query across
    English, Hindi, Telugu, and Urdu. Returns (primary_loc, secondary_loc, use_current_flag).
    """
    if any(_matches_phrase(query or "", p) for p in CURRENT_LOCATION_PHRASES):
        return None, None, True

    # 1. Check multilingual non-Latin aliases first (finds comparison pairs too!)
    alias_hits: List[str] = []
    for native_name, eng_name in MULTILINGUAL_CITY_ALIASES.items():
        if native_name in query and eng_name not in alias_hits:
            alias_hits.append(eng_name)
    if len(alias_hits) >= 2:
        return alias_hits[0], alias_hits[1], False
    if len(alias_hits) == 1:
        return alias_hits[0], None, False

    # 2. Check comparison patterns ("compare X and Y", "X vs Y", "between X and Y")
    comp_patterns = [
        r"\bcompare\s+([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,35}?)\s+(?:and|with|vs\.?|versus|to)\s+([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,35}?)(?:\s+(?:today|tomorrow|weather|forecast)\b|[?.!,]|$)",
        r"\b([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,30}?)\s+(?:vs\.?|versus)\s+([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,30}?)(?:\s+(?:today|tomorrow|weather|forecast)\b|[?.!,]|$)",
        r"\bbetween\s+([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,30}?)\s+and\s+([a-zA-Z0-9][a-zA-Z0-9\s\-]{1,30}?)(?:\s+(?:today|tomorrow|weather|forecast)\b|[?.!,]|$)",
    ]
    for pat in comp_patterns:
        m = re.search(pat, query, flags=re.IGNORECASE)
        if m:
            p1 = _clean_candidate(m.group(1))
            p2 = _clean_candidate(m.group(2))
            if p1 and p2:
                return _preserve_case_city(p1), _preserve_case_city(p2), False

    # 3. Single explicit location extraction
    single_patterns = [
        r"\b(?:in|for|at|near|around|about)\s+([a-zA-Z][a-zA-Z0-9\s\-]{1,38}?)(?:\s+(?:today|tomorrow|tonight|this|next|weekend|weather|forecast|temperature|right now)\b|[?.!,]|$)",
        r"\b(?:weather|forecast|temperature|rain|humidity|wind|aqi)\s+(?:in|for|of|at)\s+([a-zA-Z][a-zA-Z0-9\s\-]{1,38}?)(?:\s+(?:today|tomorrow|tonight|this|next|weekend|right now)\b|[?.!,]|$)",
        r"^(?:how\s+is|tell\s+me\s+about|check)\s+([a-zA-Z][a-zA-Z0-9\s\-]{1,35}?)(?:'s)?\s+(?:weather|forecast|temperature)?[?.!,]?$",
        r"^([a-zA-Z][a-zA-Z0-9\s\-]{1,30}?)\s+(?:weather|forecast|temperature)(?:\s+(?:today|tomorrow))?[?.!,]?$",
    ]
    for pat in single_patterns:
        m = re.search(pat, query.strip(), flags=re.IGNORECASE)
        if m:
            candidate = _clean_candidate(m.group(1))
            if candidate and len(candidate) >= 2:
                return _preserve_case_city(candidate), None, False

    return None, None, False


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
    """Orchestrator intake: parse intent, timeframe, comparison locations, and target location."""
    started = time.perf_counter()
    query = state["user_query"]
    explicit_loc = state.get("explicit_location")
    language = state.get("language") or "en"
    db: Optional[Session] = state.get("db")
    user: Optional[User] = state.get("user")
    session_id = state.get("session_id") or "default"

    extracted_loc, secondary_loc, use_current_loc = _extract_locations_from_query(query)
    timeframe = (
        "tomorrow"
        if "tomorrow" in query.lower() or "कल" in query or "రేపు" in query or "کل" in query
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
            llm_kwargs = {
                "api_key": settings.OPENAI_API_KEY,
                "model": settings.resolved_openai_model,
                "temperature": 0,
                "timeout": 10,
            }
            if settings.resolved_openai_base_url:
                llm_kwargs["base_url"] = settings.resolved_openai_base_url
            llm = ChatOpenAI(**llm_kwargs)
            resp = await llm.ainvoke(
                [
                    SystemMessage(
                        content=(
                            "Extract JSON with keys: location (string or null if user did not mention one), "
                            "secondary_location (string or null if not comparing two cities), "
                            "timeframe (current|tomorrow|weekend|7-day), intent_tags (array of travel,farming,rain,alerts,heat,general). "
                            "If user asks about 'here', 'my location', or follow-up pronouns like 'there', set location to null. Respond ONLY with valid JSON."
                        )
                    ),
                    HumanMessage(content=query),
                ]
            )
            raw_json = str(resp.content).strip()
            if raw_json.startswith("```"):
                raw_json = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_json, flags=re.IGNORECASE).strip()
            parsed = json.loads(raw_json)
            if parsed.get("location") and not use_current_loc:
                extracted_loc = str(parsed["location"]).strip()
            if parsed.get("secondary_location"):
                secondary_loc = str(parsed["secondary_location"]).strip()
            if parsed.get("timeframe"):
                timeframe = str(parsed["timeframe"])
            if isinstance(parsed.get("intent_tags"), list) and parsed["intent_tags"]:
                intent_tags = [str(t) for t in parsed["intent_tags"]]
        except Exception:
            pass

    # Follow-up context preservation if no explicit city AND not asking about 'here'
    followup_loc = None
    if not extracted_loc and not use_current_loc and db is not None and user is not None:
        prev_row = (
            db.query(ChatHistory)
            .filter(
                ChatHistory.user_id == user.id,
                ChatHistory.session_id == session_id,
                ChatHistory.role == "assistant",
                ChatHistory.location_context.isnot(None),
            )
            .order_by(ChatHistory.created_at.desc(), ChatHistory.id.desc())
            .first()
        )
        if prev_row and prev_row.location_context:
            followup_loc = prev_row.location_context

    location_was_explicit = bool(extracted_loc)
    target_location = extracted_loc or followup_loc or explicit_loc or "Hyderabad"
    duration_ms = int((time.perf_counter() - started) * 1000)
    traces = list(state.get("agent_trace") or [])
    traces.append(
        {
            "agent": "LangGraph Orchestrator",
            "stage": "Intent & Location Extraction",
            "status": "completed",
            "duration_ms": duration_ms,
            "summary": (
                f"Target: {target_location}"
                + (f" vs {secondary_loc}" if secondary_loc else "")
                + f" | Timeframe: {timeframe} | Intents: {', '.join(intent_tags)}"
            ),
            "details": {
                "location": target_location,
                "secondary_location": secondary_loc,
                "timeframe": timeframe,
                "intent_tags": intent_tags,
                "language": language,
            },
        }
    )

    return {
        "resolved_location": target_location,
        "secondary_location": secondary_loc,
        "location_was_explicitly_requested": location_was_explicit,
        "timeframe": timeframe,
        "intent_tags": intent_tags,
        "agent_trace": traces,
    }


async def weather_node(state: WeatherGraphState) -> WeatherGraphState:
    """Execute Agent 1 (Weather Agent) for primary + optional comparison city."""
    sec_loc = state.get("secondary_location")
    if sec_loc:
        res, sec_res = await asyncio.gather(
            run_weather_agent(location=state.get("resolved_location")),
            run_weather_agent(location=sec_loc),
        )
    else:
        res = await run_weather_agent(location=state.get("resolved_location"))
        sec_res = None

    traces = list(state.get("agent_trace") or [])
    traces.append(res["trace"])

    if not res["ok"]:
        return {
            "weather_ok": False,
            "weather_error": res["error"],
            "agent_trace": traces,
        }

    bundle = res["bundle"]
    secondary_bundle = sec_res["bundle"] if sec_res and sec_res.get("ok") else None
    secondary_risk = run_risk_agent(secondary_bundle)["analysis"] if secondary_bundle else None
    if sec_res:
        traces.append(sec_res["trace"])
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
        "secondary_weather_bundle": secondary_bundle,
        "secondary_risk_analysis": secondary_risk,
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
        secondary_weather_bundle=state.get("secondary_weather_bundle"),
        secondary_risk_analysis=state.get("secondary_risk_analysis"),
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
    lang = state.get("language") or "en"
    req_loc = state.get("resolved_location") or ""
    if lang == "ur":
        reply = (
            f"مطلوبہ مقام ({req_loc}) کے لیے لائیو موسمی ڈیٹا حاصل نہیں ہو سکا۔\n\n"
            f"**وجہ:** {err}\n\n"
            "براہ کرم شہر یا علاقے کے ہجے چیک کریں یا واضح مقام درج کریں (WeatherGPT فرضی ڈیٹا پیش نہیں کرتا)۔"
        )
    elif lang == "hi":
        reply = (
            f"अनुरोधित स्थान ({req_loc}) का लाइव मौसम डेटा नहीं मिल सका।\n\n"
            f"**कारण:** {err}\n\n"
            "कृपया शहर का सही नाम लिखें (WeatherGPT अनुमानित या नकली मौसम डेटा नहीं दिखाता)।"
        )
    elif lang == "te":
        reply = (
            f"మీరు అడిగిన ప్రాంతం ({req_loc}) కోసం లైవ్ వాతావరణ డేటా లభించలేదు.\n\n"
            f"**కారణం:** {err}\n\n"
            "దయచేసి సరైన నగరం పేరును నమోదు చేయండి (WeatherGPT నకిలీ డేటాను చూపదు)."
        )
    else:
        reply = (
            f"I could not retrieve live weather data for '{req_loc}' to answer safely.\n\n"
            f"**Reason:** {err}\n\n"
            "Please verify the city/location spelling or specify the city name clearly — WeatherGPT never substitutes another city or invents measurements."
        )
    return {
        "advisory_result": {
            "reply": reply,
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
    session_id: str = "default",
) -> Dict[str, Any]:
    """Run the compiled LangGraph multi-agent pipeline for a user query."""
    initial_state: WeatherGraphState = {
        "user_query": message,
        "explicit_location": location or user.default_location or "Hyderabad",
        "session_id": session_id or "default",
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
