import json
import time
from typing import Any, Dict, List

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from app.core.config import get_settings


LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "te": "Telugu (Telugu script)",
}


def build_deterministic_recommendations(
    weather_bundle: Dict[str, Any],
    risk_analysis: Dict[str, Any],
    intent_tags: List[str],
    language: str = "en",
) -> List[str]:
    """Generate grounded practical recommendations for travel, farming, and safety."""
    current = weather_bundle["current"]
    daily = weather_bundle.get("daily") or []
    tomorrow = daily[1] if len(daily) > 1 else (daily[0] if daily else {})

    rain_prob = max(
        current.get("rain_probability") or 0,
        tomorrow.get("rain_probability_max") or 0,
    )
    rain_sum = tomorrow.get("precipitation_sum_mm") or 0
    temp_max = tomorrow.get("temp_max_c") or current.get("temperature_c") or 25
    wind_max = tomorrow.get("wind_speed_max_kmh") or current.get("wind_speed_kmh") or 10
    overall = risk_analysis.get("overall_level", "LOW")

    recs: List[str] = []

    if language == "hi":
        if rain_prob >= 60 or rain_sum >= 10:
            recs.append(f"यात्रा और बाहर निकलते समय छाता या रेनकोट साथ रखें (वर्षा संभावना {rain_prob:.0f}%, अनुमानित {rain_sum:.1f} मिमी)।")
        else:
            recs.append(f"बारिश की संभावना कम है ({rain_prob:.0f}%), सामान्य यात्रा अनुकूल रहेगी।")
        if "farming" in intent_tags or True:
            if rain_prob >= 55:
                recs.append("कृषि सलाह: तेज़ बारिश की संभावना के कारण कीटनाशक छिड़काव और सिंचाई फिलहाल टालें; खेत में जल निकासी जांचें।")
            else:
                recs.append("कृषि सलाह: मौसम शुष्क से सामान्य रहने का अनुमान है — सुबह के समय सिंचाई और खेत कार्य उपयुक्त हैं।")
        if temp_max >= 38:
            recs.append(f"गर्मी से बचाव: अधिकतम तापमान {temp_max:.1f}°C तक जा सकता है; दोपहर 12–4 बजे धूप से बचें और पर्याप्त पानी पिएं।")
        if wind_max >= 40:
            recs.append(f"तेज़ हवा सावधानी: हवा की गति {wind_max:.1f} किमी/घंटा तक पहुंच सकती है; वाहन चलाते समय सतर्क रहें।")
        recs.append(f"कुल मौसम जोखिम स्तर: {overall} (Open-Meteo डेटा पर आधारित सलाह, आधिकारिक सरकारी चेतावनी नहीं)।")
        return recs

    if language == "te":
        if rain_prob >= 60 or rain_sum >= 10:
            recs.append(f"ప్రయాణం & బయటకు వెళ్లేటప్పుడు గొడుగు లేదా రెయిన్‌కోట్ తీసుకెళ్లండి (వర్షం అవకాశం {rain_prob:.0f}%, అంచనా {rain_sum:.1f} మి.మీ.).")
        else:
            recs.append(f"వర్షం అవకాశం తక్కువగా ఉంది ({rain_prob:.0f}%), సాధారణ ప్రయాణానికి అనుకూలంగా ఉంటుంది.")
        if rain_prob >= 55:
            recs.append("వ్యవసాయ సూచన: వర్ష సూచన ఉన్నందున పురుగుమందుల పిచికారీ మరియు నీటి పారుదల వాయిదా వేయండి; పొలంలో నీరు నిల్వ కాకుండా చూడండి.")
        else:
            recs.append("వ్యవసాయ సూచన: వాతావరణం అనుకూలంగా ఉంది — ఉదయం వేళల్లో సాగు మరియు పిచికారీ పనులు చేసుకోవచ్చు.")
        if temp_max >= 38:
            recs.append(f"వేడి జాగ్రత్త: గరిష్ట ఉష్ణోగ్రత {temp_max:.1f}°C వరకు ఉండవచ్చు; మధ్యాహ్నం ఎండలో బయటకు వెళ్లడం తగ్గించి తగినంత నీరు త్రాగండి.")
        if wind_max >= 40:
            recs.append(f"గాలి హెచ్చరిక: గాలి వేగం {wind_max:.1f} కి.మీ./గం వరకు ఉండే అవకాశం ఉంది; ప్రయాణంలో జాగ్రత్తగా ఉండండి.")
        recs.append(f"మొత్తం వాతావరణ ప్రమాద స్థాయి: {overall} (Open-Meteo డేటా ఆధారిత సూచన మాత్రమే, అధికారిక ప్రభుత్వ హెచ్చరిక కాదు).")
        return recs

    # Default: English
    if rain_prob >= 60 or rain_sum >= 10:
        recs.append(
            f"Travel & Umbrella: Carry an umbrella or rain gear and add travel buffer — rain probability reaches {rain_prob:.0f}% ({rain_sum:.1f} mm expected)."
        )
    elif rain_prob >= 30:
        recs.append(
            f"Travel & Umbrella: Light showers possible ({rain_prob:.0f}% chance); keep a compact umbrella handy."
        )
    else:
        recs.append(
            f"Travel: Dry travel conditions expected ({rain_prob:.0f}% rain probability)."
        )

    if rain_prob >= 55 or rain_sum >= 10:
        recs.append(
            "Farming: Postpone fertilizer or pesticide spraying due to rain wash-off risk, and verify field drainage channels."
        )
    elif wind_max >= 35:
        recs.append(
            f"Farming: Avoid chemical spraying during gusty winds ({wind_max:.1f} km/h); schedule irrigation early morning."
        )
    else:
        recs.append(
            "Farming: Favorable conditions for fieldwork, irrigation, and morning spraying."
        )

    if temp_max >= 38:
        recs.append(
            f"Heat Safety: Peak temperature around {temp_max:.1f}°C — hydrate regularly and limit strenuous outdoor activity between 12:00 and 16:00."
        )

    if wind_max >= 40:
        recs.append(
            f"Wind Safety: Gusts up to {wind_max:.1f} km/h expected — drive carefully on highways and secure loose outdoor items."
        )

    if overall in ("HIGH", "SEVERE"):
        recs.append(
            f"Overall Risk ({overall}): Monitor official IMD / NDMA SACHET channels for any formal advisories."
        )

    return recs


async def run_advisory_agent(
    user_query: str,
    weather_bundle: Dict[str, Any],
    risk_analysis: Dict[str, Any],
    alert_result: Dict[str, Any],
    intent_tags: List[str],
    language: str = "en",
) -> Dict[str, Any]:
    """
    AGENT 4: ADVISORY AGENT
    Synthesizes grounded, natural-language weather guidance in English, Hindi, or Telugu
    using OpenAI when configured, or a deterministic grounded synthesizer otherwise.
    """
    started = time.perf_counter()
    settings = get_settings()
    current = weather_bundle["current"]
    daily = weather_bundle.get("daily") or []
    hourly = weather_bundle.get("hourly") or []
    recommendations = build_deterministic_recommendations(
        weather_bundle, risk_analysis, intent_tags, language
    )

    grounded_context = {
        "location": current["location_name"],
        "country": current.get("country", ""),
        "admin1": current.get("admin1", ""),
        "observed_at": current["observed_at"],
        "fetched_at": weather_bundle["fetched_at"],
        "data_source": weather_bundle["source"],
        "current_weather": current,
        "next_12h_sample": hourly[:12],
        "forecast_7_days": daily,
        "risk_analysis": {
            "overall_level": risk_analysis["overall_level"],
            "overall_score": risk_analysis["overall_score"],
            "risks": [
                {
                    "risk_type": r["risk_type"],
                    "level": r["level"],
                    "score": r["score"],
                    "explanation": r["explanation"],
                }
                for r in risk_analysis["risks"]
            ],
            "disclaimer": risk_analysis["disclaimer"],
        },
        "active_alerts": [
            {
                "title": a["title"],
                "severity": a["severity"],
                "category": a["category"],
                "issuing_source": a["issuing_source"],
                "is_official": a["is_official"],
            }
            for a in alert_result.get("active_alerts", [])[:5]
        ],
        "official_feeds_checked": alert_result.get("official_sources", []),
        "recommendations": recommendations,
    }

    llm_mode = "deterministic_fallback"
    reply_text = ""

    if settings.OPENAI_API_KEY and not settings.OPENAI_API_KEY.startswith("your-"):
        try:
            llm = ChatOpenAI(
                api_key=settings.OPENAI_API_KEY,
                model=settings.OPENAI_MODEL,
                temperature=0.2,
                timeout=20,
            )
            target_lang = LANGUAGE_NAMES.get(language, "English")
            system_prompt = (
                "You are WeatherGPT Advisory Agent, an accurate, safety-focused AI weather assistant.\n"
                "STRICT GROUNDING RULES:\n"
                "1. ONLY state temperatures, rain probabilities, wind speeds, conditions, risks, and alerts present in the provided JSON.\n"
                "2. NEVER invent weather values or claim official government warnings unless is_official is true.\n"
                "3. Clearly mention the data source and update/observation timestamp.\n"
                "4. Give practical, clear recommendations (travel, umbrella, farming, heat/rain safety) tailored to the user's question.\n"
                f"5. Respond strictly in {target_lang}."
            )
            human_prompt = (
                f"User Question: {user_query}\n\n"
                f"Retrieved Grounded Data (JSON):\n{json.dumps(grounded_context, default=str)}"
            )
            ai_msg = await llm.ainvoke(
                [SystemMessage(content=system_prompt), HumanMessage(content=human_prompt)]
            )
            if ai_msg and ai_msg.content:
                reply_text = str(ai_msg.content).strip()
                llm_mode = "openai"
        except Exception:
            reply_text = ""
            llm_mode = "deterministic_fallback"

    if not reply_text:
        reply_text = _build_grounded_fallback_reply(
            user_query=user_query,
            weather_bundle=weather_bundle,
            risk_analysis=risk_analysis,
            alert_result=alert_result,
            recommendations=recommendations,
            language=language,
        )

    duration_ms = int((time.perf_counter() - started) * 1000)
    trace = {
        "agent": "Advisory Agent",
        "stage": "Personalized Guidance & Multilingual Synthesis",
        "status": "completed",
        "duration_ms": duration_ms,
        "summary": (
            f"Generated {LANGUAGE_NAMES.get(language, 'English')} advisory via "
            f"{'OpenAI LLM' if llm_mode == 'openai' else 'grounded deterministic synthesis'}."
        ),
        "details": {
            "language": language,
            "llm_mode": llm_mode,
            "recommendations_count": len(recommendations),
        },
    }

    return {
        "reply": reply_text,
        "recommendations": recommendations,
        "llm_mode": llm_mode,
        "trace": trace,
    }


def _build_grounded_fallback_reply(
    user_query: str,
    weather_bundle: Dict[str, Any],
    risk_analysis: Dict[str, Any],
    alert_result: Dict[str, Any],
    recommendations: List[str],
    language: str,
) -> str:
    current = weather_bundle["current"]
    daily = weather_bundle.get("daily") or []
    tomorrow = daily[1] if len(daily) > 1 else (daily[0] if daily else {})
    loc = current["location_name"]
    country = f", {current['country']}" if current.get("country") else ""
    alerts = alert_result.get("active_alerts", [])

    if language == "hi":
        lines = [
            f"**{loc}{country} के लिए मौसम विश्लेषण**",
            f"- **वर्तमान स्थिति:** {current.get('temperature_c')}°C (अनुभव {current.get('feels_like_c')}°C), {current.get('condition_text')}, आर्द्रता {current.get('humidity')}%, हवा {current.get('wind_speed_kmh')} किमी/घंटा।",
        ]
        if tomorrow:
            lines.append(
                f"- **कल का पूर्वानुमान ({tomorrow.get('date')}):** {tomorrow.get('temp_min_c')}°C – {tomorrow.get('temp_max_c')}°C, {tomorrow.get('condition_text')}, बारिश की संभावना {tomorrow.get('rain_probability_max')}% ({tomorrow.get('precipitation_sum_mm')} मिमी)।"
            )
        lines.append(
            f"- **जोखिम आकलन:** कुल जोखिम **{risk_analysis['overall_level']}** ({risk_analysis['overall_score']}/100)।"
        )
        if alerts:
            lines.append(f"- **सक्रिय अलर्ट:** {len(alerts)} अलर्ट सक्रिय — {alerts[0]['title']}।")
        lines.append("\n**व्यावहारिक सुझाव:**")
        lines.extend(f"- {r}" for r in recommendations)
        lines.append(f"\n_डेटा स्रोत: {weather_bundle['source']} | अपडेट समय: {current['observed_at']}_")
        return "\n".join(lines)

    if language == "te":
        lines = [
            f"**{loc}{country} వాతావరణ విశ్లేషణ**",
            f"- **ప్రస్తుత వాతావరణం:** {current.get('temperature_c')}°C (అనుభూతి {current.get('feels_like_c')}°C), {current.get('condition_text')}, తేమ {current.get('humidity')}%, గాలి వేగం {current.get('wind_speed_kmh')} కి.మీ./గం.",
        ]
        if tomorrow:
            lines.append(
                f"- **రేపటి అంచనా ({tomorrow.get('date')}):** {tomorrow.get('temp_min_c')}°C – {tomorrow.get('temp_max_c')}°C, {tomorrow.get('condition_text')}, వర్షం అవకాశం {tomorrow.get('rain_probability_max')}% ({tomorrow.get('precipitation_sum_mm')} మి.మీ.)."
            )
        lines.append(
            f"- **ప్రమాద విశ్లేషణ:** మొత్తం ప్రమాద స్థాయి **{risk_analysis['overall_level']}** ({risk_analysis['overall_score']}/100)."
        )
        if alerts:
            lines.append(f"- **యాక్టివ్ అలర్ట్స్:** {len(alerts)} అలర్ట్‌లు ఉన్నాయి — {alerts[0]['title']}.")
        lines.append("\n**సలహాలు & జాగ్రత్తలు:**")
        lines.extend(f"- {r}" for r in recommendations)
        lines.append(f"\n_డేటా మూలం: {weather_bundle['source']} | అప్‌డేట్ సమయం: {current['observed_at']}_")
        return "\n".join(lines)

    lines = [
        f"**Weather & Risk Assessment for {loc}{country}**",
        (
            f"- **Current Conditions:** {current.get('temperature_c')}°C (feels like {current.get('feels_like_c')}°C), "
            f"{current.get('condition_text')}, Humidity {current.get('humidity')}%, "
            f"Wind {current.get('wind_speed_kmh')} km/h, Rain probability {current.get('rain_probability')}%."
        ),
    ]
    if tomorrow:
        lines.append(
            f"- **Tomorrow ({tomorrow.get('date')}):** {tomorrow.get('temp_min_c')}°C to {tomorrow.get('temp_max_c')}°C, "
            f"{tomorrow.get('condition_text')}, Max rain probability {tomorrow.get('rain_probability_max')}% "
            f"({tomorrow.get('precipitation_sum_mm')} mm total), Max wind {tomorrow.get('wind_speed_max_kmh')} km/h."
        )
    lines.append(
        f"- **Risk Analysis:** Overall Risk **{risk_analysis['overall_level']}** ({risk_analysis['overall_score']}/100) — "
        + "; ".join(f"{r['risk_type']}: {r['level']}" for r in risk_analysis["risks"])
        + "."
    )
    if alerts:
        lines.append(
            f"- **Alerts Checked:** {len(alerts)} active alert(s) for {loc} (top: {alerts[0]['title']} — {alerts[0]['issuing_source']})."
        )
    else:
        lines.append("- **Alerts Checked:** No active severe threshold or official alerts detected for this location.")

    lines.append("\n**Practical Recommendations:**")
    lines.extend(f"- {r}" for r in recommendations)
    lines.append(
        f"\n_Source: {weather_bundle['source']} | Observed: {current['observed_at']} | Note: WeatherGPT risk levels are advisory estimates, not official government warnings._"
    )
    return "\n".join(lines)
