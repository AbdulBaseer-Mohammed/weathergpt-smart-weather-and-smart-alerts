from datetime import datetime, timedelta
from typing import Any, Dict, List


def _score_window(hours: List[Dict[str, Any]], category: str) -> Dict[str, Any]:
    if not hours:
        return {"score": 100, "risk_level": "UNKNOWN"}

    max_rain = max((h.get("rain_probability") or 0) for h in hours)
    sum_rain_mm = sum((h.get("precipitation_mm") or 0) for h in hours)
    max_temp = max((h.get("temperature_c") or 25) for h in hours)
    max_wind = max((h.get("wind_speed_kmh") or 0) for h in hours)
    thunder = any((h.get("weather_code") in (95, 96, 99)) for h in hours)

    cat = category.lower()
    score = 0
    if max_rain >= 70 or sum_rain_mm >= 10:
        score += 48
    elif max_rain >= 45 or sum_rain_mm >= 3:
        score += 26
    elif max_rain >= 25:
        score += 12

    if max_wind >= 45:
        score += 30
    elif max_wind >= 30:
        score += 14

    if max_temp >= 40:
        score += 30
    elif max_temp >= 36:
        score += 14

    if thunder:
        score += 40

    if any(k in cat for k in ("wedding", "party", "cricket", "sport", "picnic")):
        if max_rain >= 50:
            score += 12
    if any(k in cat for k in ("farm", "construction", "worker")):
        if max_temp >= 38:
            score += 12

    score = min(100, score)
    level = "SEVERE" if score >= 75 else "HIGH" if score >= 50 else "MODERATE" if score >= 25 else "LOW"
    return {
        "score": score,
        "risk_level": level,
        "rain_probability_max": round(max_rain, 1),
        "precipitation_sum_mm": round(sum_rain_mm, 2),
        "temp_max_c": round(max_temp, 1),
        "wind_speed_max_kmh": round(max_wind, 1),
        "condition": hours[0].get("condition_text", "Clear"),
        "thunderstorm_detected": thunder,
    }


def compute_alternative_windows(
    weather_bundle: Dict[str, Any],
    planned_date: str,
    start_time: str,
    duration_minutes: int,
    category: str,
    official_warnings: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Evaluate original planned time window and propose lower-risk alternative time
    windows on the same day (or +/- 1 day if needed) using Open-Meteo hourly data.
    Never modifies the user's saved event automatically.
    """
    hourly = weather_bundle.get("hourly") or []
    span_hours = max(1, min(8, round(duration_minutes / 60)))

    # Filter hourly points matching planned_date
    day_hours = [h for h in hourly if h.get("time", "").startswith(planned_date)]
    if not day_hours:
        return {
            "forecast_available": False,
            "message": f"Hourly forecast is not yet available for {planned_date}. Open-Meteo covers up to 16 days ahead.",
            "original_window": None,
            "alternatives": [],
            "official_warning_status": (
                f"{len(official_warnings)} official warning(s) active"
                if official_warnings
                else "No official warnings matched"
            ),
        }

    orig_hour_prefix = f"{planned_date}T{start_time[:2]}"
    orig_idx = 0
    for idx, h in enumerate(day_hours):
        if h.get("time", "").startswith(orig_hour_prefix):
            orig_idx = idx
            break

    orig_slice = day_hours[orig_idx : orig_idx + span_hours]
    orig_eval = _score_window(orig_slice, category)
    orig_end_dt = datetime.strptime(f"{planned_date} {start_time}", "%Y-%m-%d %H:%M") + timedelta(
        minutes=duration_minutes
    )
    original_window = {
        "date": planned_date,
        "start_time": start_time,
        "end_time": orig_end_dt.strftime("%H:%M"),
        **orig_eval,
    }

    # Evaluate candidate daylight/evening start hours (06:00 through 20:00)
    candidates: List[Dict[str, Any]] = []
    for idx in range(0, max(1, len(day_hours) - span_hours + 1)):
        hh = int(day_hours[idx]["time"][11:13])
        if hh < 6 or hh > 20:
            continue
        if idx == orig_idx:
            continue
        sl = day_hours[idx : idx + span_hours]
        ev = _score_window(sl, category)
        end_hh = (hh + span_hours) % 24
        candidates.append(
            {
                "date": planned_date,
                "start_time": f"{hh:02d}:00",
                "end_time": f"{end_hh:02d}:00",
                **ev,
                "improvement_points": orig_eval["score"] - ev["score"],
                "comparison_note": (
                    f"Rain {ev['rain_probability_max']}% vs {orig_eval['rain_probability_max']}%, "
                    f"Wind {ev['wind_speed_max_kmh']} vs {orig_eval['wind_speed_max_kmh']} km/h"
                ),
            }
        )

    candidates.sort(key=lambda c: (c["score"], c["rain_probability_max"]))
    best_alts = candidates[:4]

    return {
        "forecast_available": True,
        "message": (
            "Forecast-based alternative window suggestions (advisory only; your saved event is unchanged)."
        ),
        "original_window": original_window,
        "alternatives": best_alts,
        "official_warning_status": (
            f"{len(official_warnings)} official warning(s) active"
            if official_warnings
            else "No official warnings matched (checked IMD & NDMA SACHET)"
        ),
    }
