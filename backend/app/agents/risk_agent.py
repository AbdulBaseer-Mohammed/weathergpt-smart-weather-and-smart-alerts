import time
from datetime import datetime, timezone
from typing import Any, Dict, List


DISCLAIMER = (
    "WeatherGPT risk estimates are deterministic analytical assessments computed from "
    "Open-Meteo forecast metrics. They are NOT official government warnings and do not "
    "predict disasters with certainty."
)

SEVERITY_ORDER = {"LOW": 1, "MODERATE": 2, "HIGH": 3, "SEVERE": 4}


def _level_from_score(score: int) -> str:
    if score >= 75:
        return "SEVERE"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MODERATE"
    return "LOW"


def run_risk_agent(weather_bundle: Dict[str, Any]) -> Dict[str, Any]:
    """
    AGENT 2: RISK ANALYSIS AGENT
    Deterministic, transparent weather risk scoring across Rainfall, Heat, Wind,
    Lightning/Thunderstorm, and compound weather hazard combinations.
    """
    started = time.perf_counter()
    calculated_at = datetime.now(timezone.utc).isoformat()
    current = weather_bundle["current"]
    hourly = weather_bundle.get("hourly") or []
    daily = weather_bundle.get("daily") or []

    next_24h = hourly[:24]
    next_48h = hourly[:48]
    tomorrow = daily[1] if len(daily) > 1 else (daily[0] if daily else {})

    # --- 1. Rainfall Risk ---
    peak_rain_prob = max(
        [h.get("rain_probability") or 0 for h in next_48h]
        + [current.get("rain_probability") or 0, tomorrow.get("rain_probability_max") or 0]
    )
    peak_hourly_rain_mm = max([h.get("precipitation_mm") or 0 for h in next_48h] + [current.get("precipitation_mm") or 0])
    daily_rain_sum = max([d.get("precipitation_sum_mm") or 0 for d in daily[:2]] + [0])

    rain_score = 0
    rain_factors: List[str] = []
    if peak_rain_prob >= 80:
        rain_score += 40
        rain_factors.append(f"Very high precipitation probability ({peak_rain_prob:.0f}%)")
    elif peak_rain_prob >= 55:
        rain_score += 24
        rain_factors.append(f"Elevated precipitation probability ({peak_rain_prob:.0f}%)")
    elif peak_rain_prob >= 30:
        rain_score += 12
        rain_factors.append(f"Moderate shower chance ({peak_rain_prob:.0f}%)")

    if daily_rain_sum >= 50 or peak_hourly_rain_mm >= 15:
        rain_score += 45
        rain_factors.append(f"Heavy accumulation forecast ({daily_rain_sum:.1f} mm/day, peak {peak_hourly_rain_mm:.1f} mm/hr)")
    elif daily_rain_sum >= 20 or peak_hourly_rain_mm >= 6:
        rain_score += 28
        rain_factors.append(f"Moderate rainfall accumulation ({daily_rain_sum:.1f} mm/day)")
    elif daily_rain_sum >= 5:
        rain_score += 12
        rain_factors.append(f"Light accumulation ({daily_rain_sum:.1f} mm/day)")

    rain_score = min(100, rain_score)
    rain_level = _level_from_score(rain_score)
    if not rain_factors:
        rain_factors.append("Minimal precipitation expected over the next 48 hours")

    # --- 2. Heat Risk ---
    current_temp = current.get("temperature_c") or 0
    feels_like = current.get("feels_like_c") or current_temp
    peak_temp = max([d.get("temp_max_c") or 0 for d in daily[:2]] + [current_temp, feels_like])
    peak_uv = max([h.get("uv_index") or 0 for h in next_24h] + [current.get("uv_index") or 0])
    humidity = current.get("humidity") or 0

    heat_score = 0
    heat_factors: List[str] = []
    if peak_temp >= 43:
        heat_score += 65
        heat_factors.append(f"Extreme peak temperature ({peak_temp:.1f}°C)")
    elif peak_temp >= 39:
        heat_score += 48
        heat_factors.append(f"High heat threshold ({peak_temp:.1f}°C)")
    elif peak_temp >= 34:
        heat_score += 26
        heat_factors.append(f"Warm daytime peak ({peak_temp:.1f}°C)")

    if feels_like - current_temp >= 3.0 and current_temp >= 30:
        heat_score += 18
        heat_factors.append(f"Humid heat-index amplification (feels like {feels_like:.1f}°C at {humidity:.0f}% RH)")
    if peak_uv >= 8:
        heat_score += 16
        heat_factors.append(f"Very high UV index ({peak_uv:.1f})")
    elif peak_uv >= 6:
        heat_score += 8
        heat_factors.append(f"High UV exposure ({peak_uv:.1f})")

    heat_score = min(100, heat_score)
    heat_level = _level_from_score(heat_score)
    if not heat_factors:
        heat_factors.append(f"Temperatures within comfortable bounds (peak {peak_temp:.1f}°C)")

    # --- 3. Wind Risk ---
    current_wind = current.get("wind_speed_kmh") or 0
    peak_wind = max(
        [h.get("wind_speed_kmh") or 0 for h in next_48h]
        + [d.get("wind_speed_max_kmh") or 0 for d in daily[:2]]
        + [current_wind]
    )
    wind_score = 0
    wind_factors: List[str] = []
    if peak_wind >= 65:
        wind_score = 82
        wind_factors.append(f"Damaging wind speeds forecast ({peak_wind:.1f} km/h)")
    elif peak_wind >= 45:
        wind_score = 56
        wind_factors.append(f"Strong wind gusts likely ({peak_wind:.1f} km/h)")
    elif peak_wind >= 28:
        wind_score = 30
        wind_factors.append(f"Breezy conditions ({peak_wind:.1f} km/h)")
    else:
        wind_score = 10
        wind_factors.append(f"Calm to light breeze ({peak_wind:.1f} km/h)")
    wind_level = _level_from_score(wind_score)

    # --- 4. Lightning / Thunderstorm Risk ---
    codes_48h = [h.get("weather_code") for h in next_48h if h.get("weather_code") is not None]
    if current.get("weather_code") is not None:
        codes_48h.append(current["weather_code"])
    has_thunder_code = any(c in (95, 96, 99) for c in codes_48h)
    pressure = current.get("pressure_hpa") or 1013

    lightning_score = 0
    lightning_factors: List[str] = []
    if has_thunder_code:
        lightning_score += 65
        lightning_factors.append("Thunderstorm WMO code detected in forecast window")
    if peak_rain_prob >= 70 and humidity >= 75:
        lightning_score += 20
        lightning_factors.append(f"High convective moisture ({humidity:.0f}% RH, {peak_rain_prob:.0f}% rain prob)")
    if pressure < 1004:
        lightning_score += 12
        lightning_factors.append(f"Low surface pressure ({pressure:.1f} hPa)")

    lightning_score = min(100, lightning_score)
    lightning_level = _level_from_score(lightning_score)
    if not lightning_factors:
        lightning_factors.append("No thunderstorm activity indicated in 48-hour forecast")

    # --- Compound Combination Checks ---
    compound_notes: List[str] = []
    if rain_score >= 50 and wind_score >= 50:
        compound_notes.append("Combined heavy rain and strong wind elevates road travel and tree-fall hazards.")
    if heat_score >= 50 and humidity >= 65:
        compound_notes.append("Combined heat and humidity raises heat-exhaustion risk during midday hours.")

    risks = [
        {
            "risk_type": "Rainfall Risk",
            "level": rain_level,
            "score": rain_score,
            "contributing_factors": rain_factors,
            "measurements": {
                "peak_rain_probability_pct": round(peak_rain_prob, 1),
                "peak_hourly_mm": round(peak_hourly_rain_mm, 2),
                "max_daily_sum_mm": round(daily_rain_sum, 2),
            },
            "explanation": (
                f"Rainfall risk is {rain_level} ({rain_score}/100) based on {peak_rain_prob:.0f}% peak "
                f"probability and up to {daily_rain_sum:.1f} mm daily accumulation."
            ),
            "calculated_at": calculated_at,
        },
        {
            "risk_type": "Heat Risk",
            "level": heat_level,
            "score": heat_score,
            "contributing_factors": heat_factors,
            "measurements": {
                "current_temp_c": current_temp,
                "feels_like_c": feels_like,
                "peak_48h_temp_c": peak_temp,
                "peak_uv_index": peak_uv,
            },
            "explanation": (
                f"Heat risk is {heat_level} ({heat_score}/100) with peak forecast temperature "
                f"{peak_temp:.1f}°C and UV index up to {peak_uv:.1f}."
            ),
            "calculated_at": calculated_at,
        },
        {
            "risk_type": "Wind Risk",
            "level": wind_level,
            "score": wind_score,
            "contributing_factors": wind_factors,
            "measurements": {
                "current_wind_kmh": current_wind,
                "peak_48h_wind_kmh": peak_wind,
            },
            "explanation": (
                f"Wind risk is {wind_level} ({wind_score}/100) with peak 48-hour gusts up to "
                f"{peak_wind:.1f} km/h."
            ),
            "calculated_at": calculated_at,
        },
        {
            "risk_type": "Lightning Risk",
            "level": lightning_level,
            "score": lightning_score,
            "contributing_factors": lightning_factors,
            "measurements": {
                "thunderstorm_code_present": has_thunder_code,
                "surface_pressure_hpa": pressure,
                "humidity_pct": humidity,
            },
            "explanation": (
                f"Lightning risk is {lightning_level} ({lightning_score}/100). "
                + (" ".join(compound_notes) if compound_notes else "Evaluated from convective weather codes and pressure.")
            ),
            "calculated_at": calculated_at,
        },
    ]

    overall_score = max(r["score"] for r in risks)
    overall_level = max((r["level"] for r in risks), key=lambda lv: SEVERITY_ORDER[lv])

    duration_ms = int((time.perf_counter() - started) * 1000)

    analysis = {
        "location_name": current["location_name"],
        "overall_level": overall_level,
        "overall_score": overall_score,
        "disclaimer": DISCLAIMER,
        "calculated_at": calculated_at,
        "source": weather_bundle["source"],
        "risks": risks,
        "compound_notes": compound_notes,
    }

    trace = {
        "agent": "Risk Analysis Agent",
        "stage": "Deterministic Multi-Factor Risk Scoring",
        "status": "completed",
        "duration_ms": duration_ms,
        "summary": (
            f"Overall risk: {overall_level} ({overall_score}/100) — "
            f"Rain: {rain_level}, Heat: {heat_level}, Wind: {wind_level}, Lightning: {lightning_level}."
        ),
        "details": {
            "overall_level": overall_level,
            "overall_score": overall_score,
            "compound_hazards": compound_notes,
        },
    }

    return {"analysis": analysis, "trace": trace}
