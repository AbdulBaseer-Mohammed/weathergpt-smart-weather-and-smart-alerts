import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.models import User, UserAlertPreference, WeatherAlert
from app.services.notifications import dispatch_notifications_for_alert
from app.services.official_feeds import check_official_warning_feeds


async def run_alert_agent(
    weather_bundle: Dict[str, Any],
    risk_analysis: Dict[str, Any],
    db: Optional[Session] = None,
    user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    AGENT 3: SMART ALERT AGENT
    Checks official warning sources (IMD, NDMA SACHET) and evaluates user-configured
    thresholds. Deduplicates alerts and persists alert & notification history.
    Never labels internal threshold estimates as official government warnings.
    """
    started = time.perf_counter()
    now = datetime.now(timezone.utc)
    today_key = now.strftime("%Y-%m-%d")
    current = weather_bundle["current"]
    location_name = current["location_name"]

    # 1. Check official feeds (IMD & NDMA SACHET)
    official_result = await check_official_warning_feeds(
        location_name=location_name,
        admin1=current.get("admin1", ""),
        country=current.get("country", ""),
    )

    prefs: Optional[UserAlertPreference] = None
    if db is not None and user is not None:
        prefs = (
            db.query(UserAlertPreference)
            .filter(UserAlertPreference.user_id == user.id)
            .first()
        )

    rain_thresh = prefs.rain_prob_threshold if prefs else 70.0
    temp_thresh = prefs.temperature_threshold_c if prefs else 40.0
    wind_thresh = prefs.wind_speed_threshold_kmh if prefs else 45.0

    # 2. Generate candidate alerts (official first, then WeatherGPT threshold advisories)
    candidates: List[Dict[str, Any]] = []

    for warn in official_result.get("official_warnings", []):
        candidates.append(
            {
                "category": warn["category"],
                "severity": warn["severity"],
                "title": warn["title"],
                "description": warn["description"],
                "issuing_source": warn["issuing_source"],
                "is_official": True,
                "precautions": [
                    "Follow official local authority instructions.",
                    "Monitor official IMD / NDMA SACHET updates regularly.",
                ],
            }
        )

    risks_by_type = {r["risk_type"]: r for r in risk_analysis.get("risks", [])}
    rain_risk = risks_by_type.get("Rainfall Risk", {})
    heat_risk = risks_by_type.get("Heat Risk", {})
    wind_risk = risks_by_type.get("Wind Risk", {})
    lightning_risk = risks_by_type.get("Lightning Risk", {})

    peak_rain_prob = (rain_risk.get("measurements") or {}).get("peak_rain_probability_pct", 0)
    daily_rain_sum = (rain_risk.get("measurements") or {}).get("max_daily_sum_mm", 0)
    peak_temp = (heat_risk.get("measurements") or {}).get("peak_48h_temp_c", 0)
    peak_wind = (wind_risk.get("measurements") or {}).get("peak_48h_wind_kmh", 0)
    thunder_present = (lightning_risk.get("measurements") or {}).get("thunderstorm_code_present", False)

    if peak_rain_prob >= rain_thresh or rain_risk.get("level") in ("HIGH", "SEVERE"):
        sev = "SEVERE" if daily_rain_sum >= 65 else "HIGH" if peak_rain_prob >= 80 else "MODERATE"
        candidates.append(
            {
                "category": "Heavy Rain",
                "severity": sev,
                "title": f"Heavy Rain Threshold Advisory — {location_name}",
                "description": (
                    f"Forecast rain probability reaches {peak_rain_prob:.0f}% (threshold: {rain_thresh:.0f}%) "
                    f"with up to {daily_rain_sum:.1f} mm/day rainfall."
                ),
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Carry waterproof gear and allow extra travel buffer.",
                    "Avoid waterlogged underpasses and low-lying roads.",
                    "Delay outdoor pesticide spraying or harvesting.",
                ],
            }
        )

    if daily_rain_sum >= 70:
        candidates.append(
            {
                "category": "Flood Warning",
                "severity": "HIGH",
                "title": f"Urban Waterlogging & Runoff Advisory — {location_name}",
                "description": f"Forecast 24h accumulation of {daily_rain_sum:.1f} mm may cause localized street flooding.",
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Avoid driving through flooded roadways.",
                    "Keep emergency power banks and drainage paths clear.",
                ],
            }
        )

    if peak_temp >= temp_thresh or heat_risk.get("level") in ("HIGH", "SEVERE"):
        sev = "SEVERE" if peak_temp >= 44 else "HIGH"
        candidates.append(
            {
                "category": "Heatwave",
                "severity": sev,
                "title": f"High Temperature Advisory — {location_name}",
                "description": (
                    f"Forecast temperature reaches {peak_temp:.1f}°C (configured threshold: {temp_thresh:.1f}°C)."
                ),
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Avoid direct midday sun between 12:00 PM and 4:00 PM.",
                    "Stay hydrated with water and electrolytes.",
                    "Schedule outdoor labor or farming work for early morning.",
                ],
            }
        )

    if peak_wind >= wind_thresh or wind_risk.get("level") in ("HIGH", "SEVERE"):
        sev = "SEVERE" if peak_wind >= 70 else "HIGH"
        candidates.append(
            {
                "category": "Strong Winds",
                "severity": sev,
                "title": f"Strong Wind Gust Advisory — {location_name}",
                "description": (
                    f"Forecast wind speeds reach {peak_wind:.1f} km/h (threshold: {wind_thresh:.1f} km/h)."
                ),
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Secure loose outdoor equipment, signage, and temporary structures.",
                    "Exercise caution on highways and open bridges.",
                ],
            }
        )

    if thunder_present or lightning_risk.get("level") in ("HIGH", "SEVERE"):
        candidates.append(
            {
                "category": "Thunderstorm",
                "severity": lightning_risk.get("level", "HIGH"),
                "title": f"Thunderstorm & Lightning Advisory — {location_name}",
                "description": "Convective storm / thunderstorm weather codes detected in the 48-hour forecast.",
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Seek sturdy indoor shelter at the first sound of thunder.",
                    "Avoid open fields, tall isolated trees, and metal poles.",
                    "Unplug sensitive electronics during peak storm activity.",
                ],
            }
        )

    if peak_wind >= 88 and daily_rain_sum >= 80:
        candidates.append(
            {
                "category": "Cyclone",
                "severity": "SEVERE",
                "title": f"Severe Storm / Cyclonic Gust Advisory — {location_name}",
                "description": "Extreme combined wind and rainfall metrics detected; verify official meteorological bulletins.",
                "issuing_source": "WeatherGPT Smart Alert Engine (Threshold Advisory — Not Official Warning)",
                "is_official": False,
                "precautions": [
                    "Consult official national weather bulletins immediately.",
                    "Avoid coastal or exposed travel and prepare emergency supplies.",
                ],
            }
        )

    created_alerts: List[WeatherAlert] = []
    notifications_sent = 0
    active_alerts_out: List[Dict[str, Any]] = []

    if db is not None and user is not None:
        for cand in candidates:
            dedup_key = f"{user.id}:{location_name.lower()}:{cand['category'].lower()}:{today_key}"
            existing = (
                db.query(WeatherAlert)
                .filter(
                    WeatherAlert.user_id == user.id,
                    WeatherAlert.dedup_key == dedup_key,
                    WeatherAlert.is_active.is_(True),
                )
                .first()
            )
            if existing:
                continue

            alert_row = WeatherAlert(
                user_id=user.id,
                location_name=location_name,
                latitude=current.get("latitude"),
                longitude=current.get("longitude"),
                category=cand["category"],
                severity=cand["severity"],
                title=cand["title"],
                description=cand["description"],
                issuing_source=cand["issuing_source"],
                is_official=cand["is_official"],
                precautions=cand["precautions"],
                dedup_key=dedup_key,
                is_active=True,
                issued_at=now,
                expires_at=now + timedelta(hours=24),
            )
            db.add(alert_row)
            db.flush()
            notifications_sent += dispatch_notifications_for_alert(db, user, alert_row, prefs)
            created_alerts.append(alert_row)

        db.commit()

        active_rows = (
            db.query(WeatherAlert)
            .filter(
                WeatherAlert.user_id == user.id,
                WeatherAlert.is_active.is_(True),
            )
            .order_by(WeatherAlert.issued_at.desc())
            .limit(20)
            .all()
        )
        for row in active_rows:
            active_alerts_out.append(
                {
                    "id": row.id,
                    "location_name": row.location_name,
                    "category": row.category,
                    "severity": row.severity,
                    "title": row.title,
                    "description": row.description,
                    "issuing_source": row.issuing_source,
                    "is_official": row.is_official,
                    "precautions": row.precautions or [],
                    "is_active": row.is_active,
                    "issued_at": row.issued_at,
                    "expires_at": row.expires_at,
                }
            )
    else:
        for idx, cand in enumerate(candidates, start=1):
            active_alerts_out.append(
                {
                    "id": idx,
                    "location_name": location_name,
                    "category": cand["category"],
                    "severity": cand["severity"],
                    "title": cand["title"],
                    "description": cand["description"],
                    "issuing_source": cand["issuing_source"],
                    "is_official": cand["is_official"],
                    "precautions": cand["precautions"],
                    "is_active": True,
                    "issued_at": now,
                    "expires_at": now + timedelta(hours=24),
                }
            )

    duration_ms = int((time.perf_counter() - started) * 1000)
    official_summary = ", ".join(
        f"{s['source']} ({s['status']})" for s in official_result["sources"]
    )

    trace = {
        "agent": "Smart Alert Agent",
        "stage": "Official Feeds & Threshold Evaluation",
        "status": "completed",
        "duration_ms": duration_ms,
        "summary": (
            f"Checked {official_summary}. "
            f"Generated {len(created_alerts)} new alert(s), {len(active_alerts_out)} active."
        ),
        "details": {
            "new_alerts_created": len(created_alerts),
            "notifications_sent": notifications_sent,
            "official_sources": official_result["sources"],
        },
    }

    return {
        "checked_at": official_result["checked_at"],
        "official_sources": official_result["sources"],
        "new_alerts_created": len(created_alerts),
        "notifications_sent": notifications_sent,
        "active_alerts": active_alerts_out,
        "trace": trace,
    }
