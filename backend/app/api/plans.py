from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import (
    ActivityWeatherAssessment,
    PlannedActivity,
    User,
    WeatherAlarmPreference,
)
from app.monitoring.engine import evaluate_activity_weather, parse_event_datetimes
from app.scheduler.worker import sync_jobs_for_activity
from app.schemas.schemas_v2 import (
    AssessmentSummaryResponse,
    PlannedActivityCreate,
    PlannedActivityResponse,
    PlannedActivityUpdate,
)

plans_router = APIRouter(prefix="/api/plans", tags=["Activity Plans"])
calendar_router = APIRouter(prefix="/api/calendar", tags=["Weather Calendar"])


def _serialize_plan(db: Session, activity: PlannedActivity) -> Dict:
    latest = (
        db.query(ActivityWeatherAssessment)
        .filter(ActivityWeatherAssessment.activity_id == activity.id)
        .order_by(ActivityWeatherAssessment.assessed_at_utc.desc())
        .first()
    )
    data = PlannedActivityResponse.model_validate(activity).model_dump()
    if latest:
        data["latest_assessment"] = AssessmentSummaryResponse.model_validate(latest).model_dump()
    return data


@plans_router.post("", response_model=PlannedActivityResponse, status_code=status.HTTP_201_CREATED)
async def create_plan(
    payload: PlannedActivityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new future activity plan, schedule monitoring jobs, and run initial forecast check."""
    try:
        start_utc, end_utc, end_hhmm, resolved_tz = parse_event_datetimes(
            payload.planned_date,
            payload.start_time,
            payload.end_time,
            payload.duration_minutes,
            payload.timezone,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    activity = PlannedActivity(
        user_id=current_user.id,
        title=payload.title.strip(),
        location_name=payload.location_name.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        timezone=resolved_tz,
        planned_date=payload.planned_date,
        start_time=payload.start_time,
        end_time=end_hhmm,
        duration_minutes=payload.duration_minutes,
        start_at_utc=start_utc,
        end_at_utc=end_utc,
        category=payload.category.strip(),
        description=payload.description.strip(),
        reminder_preferences=payload.reminder_preferences.model_dump(),
        monitoring_enabled=payload.monitoring_enabled,
        monitoring_status="Waiting for forecast" if payload.monitoring_enabled else "Paused",
        forecast_status="Pending initial check",
        status="active",
    )
    db.add(activity)
    db.flush()

    if payload.monitoring_enabled:
        rem = payload.reminder_preferences
        db.add(
            WeatherAlarmPreference(
                user_id=current_user.id,
                activity_id=activity.id,
                title=activity.title,
                location_name=activity.location_name,
                monitored_conditions=rem.monitored_conditions,
                priority=rem.priority,
                reminder_intervals=rem.intervals,
                custom_reminder_minutes=rem.custom_minutes_before,
                enabled=True,
                monitoring_status="Waiting for forecast",
            )
        )

    db.commit()
    db.refresh(activity)

    sync_jobs_for_activity(db, activity)
    if payload.monitoring_enabled:
        await evaluate_activity_weather(db, activity, notify_on_risk=False)
        db.refresh(activity)

    return _serialize_plan(db, activity)


@plans_router.get("", response_model=List[PlannedActivityResponse])
def list_plans(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(PlannedActivity).filter(PlannedActivity.user_id == current_user.id)
    if status_filter:
        q = q.filter(PlannedActivity.status == status_filter)
    rows = q.order_by(PlannedActivity.start_at_utc.asc()).all()
    return [_serialize_plan(db, r) for r in rows]


@plans_router.get("/{plan_id}", response_model=PlannedActivityResponse)
def get_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")
    return _serialize_plan(db, row)


@plans_router.put("/{plan_id}", response_model=PlannedActivityResponse)
async def update_plan(
    plan_id: int,
    payload: PlannedActivityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")

    if payload.title is not None:
        row.title = payload.title.strip()
    if payload.location_name is not None:
        row.location_name = payload.location_name.strip()
        row.latitude = payload.latitude
        row.longitude = payload.longitude
    if payload.timezone is not None:
        row.timezone = payload.timezone
    if payload.planned_date is not None:
        row.planned_date = payload.planned_date
    if payload.start_time is not None:
        row.start_time = payload.start_time
    if payload.duration_minutes is not None:
        row.duration_minutes = payload.duration_minutes
    if payload.category is not None:
        row.category = payload.category.strip()
    if payload.description is not None:
        row.description = payload.description.strip()
    if payload.reminder_preferences is not None:
        row.reminder_preferences = payload.reminder_preferences.model_dump()
    if payload.monitoring_enabled is not None:
        row.monitoring_enabled = payload.monitoring_enabled
    if payload.status is not None:
        row.status = payload.status
        if payload.status != "active":
            row.monitoring_enabled = False
            row.monitoring_status = "Event completed" if payload.status == "completed" else "Cancelled"

    try:
        start_utc, end_utc, end_hhmm, resolved_tz = parse_event_datetimes(
            row.planned_date,
            row.start_time,
            payload.end_time if payload.end_time is not None else row.end_time,
            row.duration_minutes,
            row.timezone,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    row.start_at_utc = start_utc
    row.end_at_utc = end_utc
    row.end_time = end_hhmm
    row.timezone = resolved_tz
    db.commit()
    db.refresh(row)

    sync_jobs_for_activity(db, row)
    if row.monitoring_enabled and row.status == "active":
        await evaluate_activity_weather(db, row, notify_on_risk=False)
        db.refresh(row)

    return _serialize_plan(db, row)


@plans_router.delete("/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")
    db.delete(row)
    db.commit()
    return None


# ---------- Calendar Endpoints ----------
@calendar_router.get("", response_model=List[PlannedActivityResponse])
def get_calendar_month_or_range(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(PlannedActivity).filter(PlannedActivity.user_id == current_user.id)
    if month:
        q = q.filter(PlannedActivity.planned_date.like(f"{month}-%"))
    rows = q.order_by(PlannedActivity.start_at_utc.asc()).all()
    return [_serialize_plan(db, r) for r in rows]


@calendar_router.get("/upcoming", response_model=List[PlannedActivityResponse])
def get_upcoming_calendar_plans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(PlannedActivity)
        .filter(
            PlannedActivity.user_id == current_user.id,
            PlannedActivity.status == "active",
        )
        .order_by(PlannedActivity.start_at_utc.asc())
        .limit(50)
        .all()
    )
    return [_serialize_plan(db, r) for r in rows]


@calendar_router.get("/{date}", response_model=List[PlannedActivityResponse])
def get_calendar_for_date(
    date: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(PlannedActivity)
        .filter(
            PlannedActivity.user_id == current_user.id,
            PlannedActivity.planned_date == date,
        )
        .order_by(PlannedActivity.start_time.asc())
        .all()
    )
    return [_serialize_plan(db, r) for r in rows]
