from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import (
    ActivityWeatherAssessment,
    PlannedActivity,
    User,
    WeatherAlarmPreference,
)
from app.notifications.dispatcher import dispatch_central_notification
from app.planner.alternatives import compute_alternative_windows
from app.services.official_feeds import check_official_warning_feeds
from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
)


def parse_event_datetimes(
    planned_date: str,
    start_time: str,
    end_time: Optional[str],
    duration_minutes: int,
    tz_name: str,
) -> Tuple[datetime, datetime, str, str]:
    """Convert local planned date/time + IANA timezone into UTC datetimes and resolved HH:MM end_time."""
    try:
        tz = ZoneInfo(tz_name or "Asia/Kolkata")
        resolved_tz = tz_name or "Asia/Kolkata"
    except ZoneInfoNotFoundError:
        tz = ZoneInfo("UTC")
        resolved_tz = "UTC"

    local_start = datetime.strptime(f"{planned_date} {start_time}", "%Y-%m-%d %H:%M").replace(tzinfo=tz)
    if end_time:
        local_end = datetime.strptime(f"{planned_date} {end_time}", "%Y-%m-%d %H:%M").replace(tzinfo=tz)
        if local_end <= local_start:
            local_end = local_start + timedelta(minutes=duration_minutes)
    else:
        local_end = local_start + timedelta(minutes=duration_minutes)

    return (
        local_start.astimezone(timezone.utc),
        local_end.astimezone(timezone.utc),
        local_end.strftime("%H:%M"),
        resolved_tz,
    )


def _evaluate_activity_rules(
    category: str,
    rain_prob: float,
    precip_mm: float,
    temp_max: float,
    wind_max: float,
    uv_max: float,
    thunder_detected: bool,
    official_warnings: List[Dict[str, Any]],
) -> Tuple[str, int, str, List[str]]:
    """Evaluate activity-specific risk rules and return (risk_level, score, summary, recommendations)."""
    cat = (category or "").lower()
    score = 0
    reasons: List[str] = []
    recs: List[str] = []

    if rain_prob >= 70 or precip_mm >= 10:
        score += 48
        reasons.append(f"Elevated rainfall risk ({rain_prob:.0f}% probability, {precip_mm:.1f} mm)")
    elif rain_prob >= 45 or precip_mm >= 3:
        score += 26
        reasons.append(f"Moderate shower chance ({rain_prob:.0f}% probability)")

    if wind_max >= 45:
        score += 30
        reasons.append(f"Strong winds ({wind_max:.1f} km/h)")
    elif wind_max >= 32:
        score += 14
        reasons.append(f"Breezy gusts ({wind_max:.1f} km/h)")

    if temp_max >= 40:
        score += 32
        reasons.append(f"Extreme heat ({temp_max:.1f}°C)")
    elif temp_max >= 36:
        score += 16
        reasons.append(f"High warmth ({temp_max:.1f}°C)")

    if thunder_detected:
        score += 38
        reasons.append("Thunderstorm / lightning conditions in forecast")

    # Activity-specific rules
    if "wedding" in cat or "party" in cat or "birthday" in cat or "picnic" in cat:
        if rain_prob >= 45 or wind_max >= 35:
            score += 10
            recs.append("Consider arranging an indoor backup venue or waterproof canopy.")
            recs.append("Secure floral decor, lighting rigs, and stage tents against wind.")
    elif "travel" in cat or "commute" in cat:
        if rain_prob >= 50 or wind_max >= 40:
            score += 10
            recs.append("Allow extra travel buffer and check road visibility before departure.")
    elif "cricket" in cat or "sport" in cat:
        if rain_prob >= 45 or thunder_detected:
            score += 12
            recs.append("Keep covers ready and pause outdoor play immediately if lightning is nearby.")
        if temp_max >= 36:
            recs.append("Schedule frequent hydration breaks for players.")
    elif "farm" in cat or "agricult" in cat:
        if rain_prob >= 50 or wind_max >= 35:
            recs.append("Avoid pesticide/fertilizer spraying during expected rain or wind.")
        if temp_max >= 38:
            recs.append("Shift field labor to early morning hours and verify crop irrigation.")
    elif "construct" in cat or "worker" in cat or "outdoor" in cat:
        if temp_max >= 37 or uv_max >= 7:
            score += 12
            recs.append("Enforce shade breaks, electrolyte hydration, and UV protective gear.")

    # Official warning override rule (Part 4)
    if official_warnings:
        score = max(score, 80)
        reasons.insert(0, f"Official severe warning active: {official_warnings[0].get('title')}")
        recs.insert(0, "OFFICIAL WARNING OVERRIDE: Follow local authority guidance before proceeding.")

    score = min(100, score)
    level = "SEVERE" if score >= 75 else "HIGH" if score >= 50 else "MODERATE" if score >= 25 else "LOW"

    if not recs:
        recs.append("Monitor upcoming forecasts closer to the event start time.")
    recs.append("This is a forecast-based advisory, not a confirmed prediction or official government warning.")

    summary = "; ".join(reasons) if reasons else "No significant weather hazards detected in current forecast."
    return level, score, summary, recs


async def evaluate_activity_weather(
    db: Session,
    activity: PlannedActivity,
    weather_bundle_override: Optional[Dict[str, Any]] = None,
    official_feed_override: Optional[Dict[str, Any]] = None,
    notify_on_risk: bool = True,
) -> ActivityWeatherAssessment:
    """
    Evaluate an upcoming PlannedActivity against real Open-Meteo 16-day forecast + official feeds.
    Never fabricates forecast data if the planned_date is outside the supported horizon.
    """
    settings = get_settings()
    now_utc = datetime.now(timezone.utc)

    # Check if event already completed
    end_utc = activity.end_at_utc
    if end_utc.tzinfo is None:
        end_utc = end_utc.replace(tzinfo=timezone.utc)
    if end_utc < now_utc or activity.status == "completed":
        activity.status = "completed"
        activity.monitoring_status = "Event completed"
        activity.monitoring_enabled = False
        assessment = ActivityWeatherAssessment(
            user_id=activity.user_id,
            activity_id=activity.id,
            forecast_available=False,
            forecast_status="Event completed",
            overall_risk_level=activity.last_risk_level or "LOW",
            risk_score=0,
            risk_summary="Event window has already passed.",
            recommendations=["Event marked completed; monitoring stopped."],
            assessed_at_utc=now_utc,
        )
        db.add(assessment)
        db.commit()
        db.refresh(assessment)
        return assessment

    # Fetch weather bundle (up to 16 days)
    bundle = weather_bundle_override
    if bundle is None:
        try:
            bundle = await resolve_location_and_weather(
                location=activity.location_name,
                latitude=activity.latitude,
                longitude=activity.longitude,
                hourly_hours=min(384, settings.OPEN_METEO_MAX_FORECAST_DAYS * 24),
                forecast_days=settings.OPEN_METEO_MAX_FORECAST_DAYS,
            )
            cur = bundle["current"]
            if activity.latitude is None and cur.get("latitude") is not None:
                activity.latitude = cur["latitude"]
                activity.longitude = cur["longitude"]
        except (LocationNotFoundError, WeatherAPIUnavailableError) as exc:
            activity.forecast_status = f"Weather API unavailable: {exc}"
            activity.monitoring_status = "Waiting for forecast"
            activity.last_forecast_check_at = now_utc
            assessment = ActivityWeatherAssessment(
                user_id=activity.user_id,
                activity_id=activity.id,
                forecast_available=False,
                forecast_status=activity.forecast_status,
                risk_summary="Live weather data is currently unavailable; will retry automatically.",
                assessed_at_utc=now_utc,
            )
            db.add(assessment)
            db.commit()
            db.refresh(assessment)
            return assessment

    # Check if planned_date falls inside Open-Meteo horizon
    daily_list = bundle.get("daily") or []
    hourly_list = bundle.get("hourly") or []
    matching_daily = next((d for d in daily_list if d.get("date") == activity.planned_date), None)
    matching_hours = [h for h in hourly_list if h.get("time", "").startswith(activity.planned_date)]

    if not matching_daily and not matching_hours:
        activity.forecast_status = "Forecast not yet available"
        activity.monitoring_status = "Waiting for forecast"
        activity.last_forecast_check_at = now_utc
        assessment = ActivityWeatherAssessment(
            user_id=activity.user_id,
            activity_id=activity.id,
            forecast_available=False,
            forecast_status="Forecast not yet available",
            risk_summary=(
                f"{activity.planned_date} is outside the current {settings.OPEN_METEO_MAX_FORECAST_DAYS}-day "
                "forecast horizon. Monitoring will start automatically once the date enters the horizon."
            ),
            recommendations=[
                "Calendar reminders remain scheduled.",
                "Weather risk evaluation will begin once Open-Meteo forecast data covers this date.",
            ],
            assessed_at_utc=now_utc,
        )
        db.add(assessment)
        db.commit()
        db.refresh(assessment)
        return assessment

    # Extract event-window hourly slice
    start_hh = int(activity.start_time[:2])
    span_hours = max(1, min(12, round(activity.duration_minutes / 60)))
    window_hours = []
    for h in matching_hours:
        hh = int(h["time"][11:13])
        if start_hh <= hh < start_hh + span_hours:
            window_hours.append(h)
    target_hours = window_hours or matching_hours

    rain_prob = max(
        [h.get("rain_probability") or 0 for h in target_hours]
        + [matching_daily.get("rain_probability_max") or 0 if matching_daily else 0]
    )
    precip_mm = sum((h.get("precipitation_mm") or 0) for h in target_hours)
    if matching_daily and not target_hours:
        precip_mm = matching_daily.get("precipitation_sum_mm") or 0

    temps = [h.get("temperature_c") for h in target_hours if h.get("temperature_c") is not None]
    temp_max = max(temps) if temps else (matching_daily.get("temp_max_c") if matching_daily else 28.0) or 28.0
    temp_min = min(temps) if temps else (matching_daily.get("temp_min_c") if matching_daily else 20.0) or 20.0
    wind_max = max(
        [h.get("wind_speed_kmh") or 0 for h in target_hours]
        + [matching_daily.get("wind_speed_max_kmh") or 0 if matching_daily else 0]
    )
    uv_max = max(
        [h.get("uv_index") or 0 for h in target_hours]
        + [matching_daily.get("uv_index_max") or 0 if matching_daily else 0]
    )
    thunder_detected = any((h.get("weather_code") in (95, 96, 99)) for h in target_hours)

    # Check official warning feeds
    official_res = official_feed_override
    if official_res is None:
        cur = bundle.get("current") or {}
        official_res = await check_official_warning_feeds(
            location_name=activity.location_name,
            admin1=cur.get("admin1", ""),
            country=cur.get("country", ""),
        )
    official_warnings = official_res.get("official_warnings") or []

    level, score, risk_summary, recs = _evaluate_activity_rules(
        category=activity.category,
        rain_prob=rain_prob,
        precip_mm=precip_mm,
        temp_max=temp_max,
        wind_max=wind_max,
        uv_max=uv_max,
        thunder_detected=thunder_detected,
        official_warnings=official_warnings,
    )

    alt_result = compute_alternative_windows(
        weather_bundle=bundle,
        planned_date=activity.planned_date,
        start_time=activity.start_time,
        duration_minutes=activity.duration_minutes,
        category=activity.category,
        official_warnings=official_warnings,
    )

    # Determine transparent monitoring status
    if official_warnings:
        mon_status = "Official warning received"
    elif level in ("MODERATE", "HIGH", "SEVERE"):
        mon_status = "Potential weather issue detected"
    else:
        mon_status = "No significant configured risk detected"

    previous = (
        db.query(ActivityWeatherAssessment)
        .filter(ActivityWeatherAssessment.activity_id == activity.id)
        .order_by(ActivityWeatherAssessment.assessed_at_utc.desc())
        .first()
    )

    activity.forecast_status = f"Forecast available ({bundle['source']})"
    activity.monitoring_status = mon_status
    activity.last_forecast_check_at = now_utc
    activity.last_risk_level = level

    assessment = ActivityWeatherAssessment(
        user_id=activity.user_id,
        activity_id=activity.id,
        forecast_available=True,
        forecast_status=activity.forecast_status,
        overall_risk_level=level,
        risk_score=score,
        rain_probability_pct=round(rain_prob, 1),
        precipitation_mm=round(precip_mm, 2),
        temp_max_c=round(temp_max, 1),
        temp_min_c=round(temp_min, 1),
        wind_speed_kmh=round(wind_max, 1),
        visibility_km=(bundle.get("current") or {}).get("visibility_km"),
        uv_index=round(uv_max, 1),
        official_warning_received=bool(official_warnings),
        official_warnings=official_warnings,
        risk_summary=risk_summary,
        recommendations=recs,
        alternative_windows=alt_result.get("alternatives") or [],
        raw_snapshot={
            "source": bundle["source"],
            "fetched_at": bundle["fetched_at"],
            "official_sources": official_res.get("sources", []),
        },
        assessed_at_utc=now_utc,
    )
    db.add(assessment)

    # Update linked WeatherAlarmPreferences status & trigger notifications if risk changed/elevated
    alarms = (
        db.query(WeatherAlarmPreference)
        .filter(WeatherAlarmPreference.activity_id == activity.id)
        .all()
    )
    for alarm in alarms:
        alarm.monitoring_status = mon_status
        if official_warnings or level in ("HIGH", "SEVERE") or (
            rain_prob >= alarm.rain_threshold_pct
            or temp_max >= alarm.temp_threshold_c
            or wind_max >= alarm.wind_threshold_kmh
        ):
            alarm.trigger_reason = risk_summary
        else:
            alarm.trigger_reason = "All monitored thresholds within safe range."

    db.commit()
    db.refresh(assessment)

    # Dispatch notification when elevated risk or official warning is detected & changed/new
    risk_escalated = previous is None or previous.overall_risk_level != level or (
        bool(official_warnings) and not previous.official_warning_received
    )
    if notify_on_risk and (official_warnings or level in ("HIGH", "SEVERE")) and risk_escalated:
        user = db.query(User).filter(User.id == activity.user_id).first()
        if user:
            # Respect alarm snooze if all alarms for this activity are snoozed and no official severe override
            active_snooze = any(
                a.snoozed_until_utc
                and a.snoozed_until_utc.replace(tzinfo=timezone.utc) > now_utc
                for a in alarms
            )
            if not active_snooze or official_warnings:
                priority = "URGENT" if official_warnings or level == "SEVERE" else "HIGH"
                title = (
                    f"OFFICIAL WEATHER WARNING — {activity.title}"
                    if official_warnings
                    else f"WeatherGPT Weather Alert — {activity.title}"
                )
                msg = (
                    f"Your planned {activity.category} '{activity.title}' in {activity.location_name} "
                    f"is scheduled for {activity.planned_date} at {activity.start_time} ({activity.timezone}).\n\n"
                    f"Latest assessment: {risk_summary}\n\n"
                    f"Suggested actions:\n" + "\n".join(f"- {r}" for r in recs[:3])
                )
                idem_key = f"activity-risk:{activity.id}:{activity.planned_date}:{level}:{int(bool(official_warnings))}"
                await dispatch_central_notification(
                    db=db,
                    user=user,
                    title=title,
                    message=msg,
                    priority=priority,
                    severity=level,
                    activity_id=activity.id,
                    alarm_id=alarms[0].id if alarms else None,
                    idempotency_key=idem_key,
                    payload={"route": f"/calendar?planId={activity.id}", "activity_id": activity.id},
                )
                for alarm in alarms:
                    alarm.last_triggered_at = now_utc
                db.commit()

    return assessment
