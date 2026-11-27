from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.agents.risk_agent import run_risk_agent
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.models import PlannedActivity, User, WeatherAlert
from app.planner.alternatives import compute_alternative_windows
from app.planner.my_day import generate_my_day_plan
from app.schemas.schemas_v2 import AlternativeTimesRequest
from app.services.official_feeds import check_official_warning_feeds
from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
)

router = APIRouter(prefix="/api/planner", tags=["Activity Planner & Emergency Mode"])


@router.post("/alternative-times")
async def get_alternative_times(
    payload: AlternativeTimesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Evaluate lower-risk alternative time windows for a planned activity.
    Never modifies the user's saved event automatically.
    """
    settings = get_settings()
    location_name = payload.location_name or current_user.default_location or "Hyderabad"
    planned_date = payload.planned_date
    start_time = payload.start_time or "16:00"
    duration_minutes = payload.duration_minutes
    category = payload.category

    if payload.plan_id is not None:
        act = (
            db.query(PlannedActivity)
            .filter(PlannedActivity.id == payload.plan_id, PlannedActivity.user_id == current_user.id)
            .first()
        )
        if not act:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")
        location_name = act.location_name
        planned_date = act.planned_date
        start_time = act.start_time
        duration_minutes = act.duration_minutes
        category = act.category

    if not planned_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Either plan_id or planned_date (YYYY-MM-DD) is required.",
        )

    try:
        bundle = await resolve_location_and_weather(
            location=location_name,
            hourly_hours=min(384, settings.OPEN_METEO_MAX_FORECAST_DAYS * 24),
            forecast_days=settings.OPEN_METEO_MAX_FORECAST_DAYS,
        )
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    cur = bundle.get("current") or {}
    official = await check_official_warning_feeds(
        location_name=cur.get("location_name", location_name),
        admin1=cur.get("admin1", ""),
        country=cur.get("country", ""),
    )

    result = compute_alternative_windows(
        weather_bundle=bundle,
        planned_date=planned_date,
        start_time=start_time,
        duration_minutes=duration_minutes,
        category=category,
        official_warnings=official.get("official_warnings") or [],
    )
    return {
        "location_name": cur.get("location_name", location_name),
        "planned_date": planned_date,
        "category": category,
        "source": bundle["source"],
        **result,
    }


@router.get("/my-day")
async def get_my_day_planner(
    location: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
):
    """Return Morning/Midday/Evening/Night daily planner windows grounded in Open-Meteo hourly data."""
    target = location or current_user.default_location or "Hyderabad"
    try:
        bundle = await resolve_location_and_weather(location=target, hourly_hours=24, forecast_days=3)
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    risk_res = run_risk_agent(bundle)
    return generate_my_day_plan(bundle, risk_res["analysis"])


@router.get("/emergency")
async def get_emergency_readiness(
    location: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return Emergency Ready Mode status combining severe/high risks, official feeds, and emergency checklist."""
    target = location or current_user.default_location or "Hyderabad"
    try:
        bundle = await resolve_location_and_weather(location=target, hourly_hours=48, forecast_days=3)
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    risk_res = run_risk_agent(bundle)
    analysis = risk_res["analysis"]
    cur = bundle["current"]
    official = await check_official_warning_feeds(
        location_name=cur["location_name"],
        admin1=cur.get("admin1", ""),
        country=cur.get("country", ""),
    )
    active_alerts = (
        db.query(WeatherAlert)
        .filter(WeatherAlert.user_id == current_user.id, WeatherAlert.is_active.is_(True))
        .order_by(WeatherAlert.issued_at.desc())
        .limit(10)
        .all()
    )

    emergency_active = (
        analysis["overall_level"] in ("HIGH", "SEVERE")
        or bool(official.get("official_warnings"))
        or any(a.severity in ("HIGH", "SEVERE") for a in active_alerts)
    )

    return {
        "location_name": cur["location_name"],
        "emergency_mode_recommended": emergency_active,
        "overall_risk": analysis["overall_level"],
        "overall_score": analysis["overall_score"],
        "official_sources": official["sources"],
        "official_warnings": official["official_warnings"],
        "active_high_alerts": [
            {
                "id": a.id,
                "title": a.title,
                "severity": a.severity,
                "category": a.category,
                "issuing_source": a.issuing_source,
                "is_official": a.is_official,
            }
            for a in active_alerts
        ],
        "checklist": [
            "Keep phone & power bank charged above 80%.",
            "Store clean drinking water, flashlight, and essential medications.",
            "Monitor official IMD & NDMA SACHET alerts before any travel.",
            "Avoid flooded underpasses, downed power lines, and open fields during storms.",
        ],
        "emergency_contacts_india": [
            {"label": "National Emergency", "number": "112"},
            {"label": "Disaster Management (NDMA)", "number": "1078"},
            {"label": "Ambulance", "number": "108"},
            {"label": "Fire & Rescue", "number": "101"},
        ],
        "source": bundle["source"],
        "observed_at": cur["observed_at"],
    }
