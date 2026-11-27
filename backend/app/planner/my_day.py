from typing import Any, Dict, List


def generate_my_day_plan(weather_bundle: Dict[str, Any], risk_analysis: Dict[str, Any]) -> Dict[str, Any]:
    """Build Morning, Afternoon, Evening, and Night activity guidance from live hourly Open-Meteo data."""
    current = weather_bundle["current"]
    hourly = weather_bundle.get("hourly") or []

    def _window_summary(label: str, hours_slice: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not hours_slice:
            return {
                "window": label,
                "temp_avg_c": current.get("temperature_c"),
                "rain_prob_max": current.get("rain_probability") or 0,
                "wind_max_kmh": current.get("wind_speed_kmh") or 0,
                "condition": current.get("condition_text", "Clear"),
                "suitability": "Good",
                "advice": "Monitor live telemetry before heading out.",
            }
        temps = [h.get("temperature_c") for h in hours_slice if h.get("temperature_c") is not None]
        rains = [h.get("rain_probability") or 0 for h in hours_slice]
        winds = [h.get("wind_speed_kmh") or 0 for h in hours_slice]
        avg_t = round(sum(temps) / len(temps), 1) if temps else current.get("temperature_c")
        max_r = max(rains) if rains else 0
        max_w = max(winds) if winds else 0
        cond = hours_slice[len(hours_slice) // 2].get("condition_text", "Clear")

        if max_r >= 65 or max_w >= 45:
            suitability = "Caution"
            advice = f"Elevated rain ({max_r:.0f}%) or wind ({max_w:.0f} km/h); keep indoor backup or rain gear."
        elif avg_t is not None and avg_t >= 38:
            suitability = "Heat Caution"
            advice = f"High temperature (~{avg_t}°C); limit strenuous outdoor exposure and hydrate."
        else:
            suitability = "Optimal"
            advice = f"Comfortable conditions (~{avg_t}°C, {max_r:.0f}% rain prob) for commuting and outdoor errands."

        return {
            "window": label,
            "temp_avg_c": avg_t,
            "rain_prob_max": round(max_r, 0),
            "wind_max_kmh": round(max_w, 1),
            "condition": cond,
            "suitability": suitability,
            "advice": advice,
        }

    # Partition next 24h into 4 6-hour blocks
    blocks = [
        _window_summary("Morning / Next 6h", hourly[0:6]),
        _window_summary("Midday / +6h to +12h", hourly[6:12]),
        _window_summary("Evening / +12h to +18h", hourly[12:18]),
        _window_summary("Night / +18h to +24h", hourly[18:24]),
    ]

    temp_now = current.get("temperature_c") or 25
    rain_now = current.get("rain_probability") or 0
    uv_now = current.get("uv_index") or 0

    checklist = []
    if rain_now >= 45 or any(b["rain_prob_max"] >= 50 for b in blocks):
        checklist.append("Pack an umbrella or waterproof jacket.")
    if temp_now >= 33 or uv_now >= 6:
        checklist.append("Carry water, sunglasses, and SPF sunscreen.")
    if temp_now <= 16:
        checklist.append("Wear a light jacket or warm layer for cooler hours.")
    if not checklist:
        checklist.append("Light breathable clothing is ideal for today's forecast.")

    return {
        "location_name": current["location_name"],
        "observed_at": current["observed_at"],
        "source": weather_bundle["source"],
        "overall_risk": risk_analysis["overall_level"],
        "blocks": blocks,
        "daily_checklist": checklist,
    }
