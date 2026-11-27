from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import NotificationHistory, PlannedActivity, User, WeatherAlarmPreference
from app.schemas.schemas_v2 import (
    AlarmSnoozeRequest,
    NotificationRecordV2,
    WeatherAlarmCreate,
    WeatherAlarmResponse,
    WeatherAlarmUpdate,
)

router = APIRouter(prefix="/api/alarms", tags=["Smart Weather Alarms"])


@router.post("", response_model=WeatherAlarmResponse, status_code=status.HTTP_201_CREATED)
def create_alarm(
    payload: WeatherAlarmCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.activity_id is not None:
        act = (
            db.query(PlannedActivity)
            .filter(PlannedActivity.id == payload.activity_id, PlannedActivity.user_id == current_user.id)
            .first()
        )
        if not act:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked activity not found.")

    alarm = WeatherAlarmPreference(
        user_id=current_user.id,
        activity_id=payload.activity_id,
        title=payload.title.strip(),
        location_name=payload.location_name.strip(),
        monitored_conditions=payload.monitored_conditions,
        priority=payload.priority,
        reminder_intervals=payload.reminder_intervals,
        custom_reminder_minutes=payload.custom_reminder_minutes,
        rain_threshold_pct=payload.rain_threshold_pct,
        temp_threshold_c=payload.temp_threshold_c,
        wind_threshold_kmh=payload.wind_threshold_kmh,
        enabled=payload.enabled,
        monitoring_status="Monitoring forecast" if payload.enabled else "Paused",
    )
    db.add(alarm)
    db.commit()
    db.refresh(alarm)
    return alarm


@router.get("", response_model=List[WeatherAlarmResponse])
def list_alarms(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(WeatherAlarmPreference)
        .filter(WeatherAlarmPreference.user_id == current_user.id)
        .order_by(WeatherAlarmPreference.created_at.desc())
        .all()
    )


@router.get("/history", response_model=List[NotificationRecordV2])
def get_alarm_notification_history(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(NotificationHistory)
        .filter(
            NotificationHistory.user_id == current_user.id,
            (NotificationHistory.alarm_id.isnot(None)) | (NotificationHistory.activity_id.isnot(None)),
        )
        .order_by(NotificationHistory.sent_at.desc())
        .limit(limit)
        .all()
    )


@router.put("/{alarm_id}", response_model=WeatherAlarmResponse)
def update_alarm(
    alarm_id: int,
    payload: WeatherAlarmUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alarm = (
        db.query(WeatherAlarmPreference)
        .filter(WeatherAlarmPreference.id == alarm_id, WeatherAlarmPreference.user_id == current_user.id)
        .first()
    )
    if not alarm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather alarm not found.")

    for field in (
        "title",
        "location_name",
        "monitored_conditions",
        "priority",
        "reminder_intervals",
        "custom_reminder_minutes",
        "rain_threshold_pct",
        "temp_threshold_c",
        "wind_threshold_kmh",
        "enabled",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(alarm, field, val.strip() if isinstance(val, str) else val)

    if payload.enabled is not None:
        alarm.monitoring_status = "Monitoring forecast" if payload.enabled else "Paused"

    db.commit()
    db.refresh(alarm)
    return alarm


@router.post("/{alarm_id}/snooze", response_model=WeatherAlarmResponse)
def snooze_alarm(
    alarm_id: int,
    payload: AlarmSnoozeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Snooze routine alarm reminders for N minutes (official severe warnings still override)."""
    alarm = (
        db.query(WeatherAlarmPreference)
        .filter(WeatherAlarmPreference.id == alarm_id, WeatherAlarmPreference.user_id == current_user.id)
        .first()
    )
    if not alarm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather alarm not found.")

    alarm.snoozed_until_utc = datetime.now(timezone.utc) + timedelta(minutes=payload.minutes)
    db.commit()
    db.refresh(alarm)
    return alarm


@router.delete("/{alarm_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alarm(
    alarm_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alarm = (
        db.query(WeatherAlarmPreference)
        .filter(WeatherAlarmPreference.id == alarm_id, WeatherAlarmPreference.user_id == current_user.id)
        .first()
    )
    if not alarm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather alarm not found.")
    db.delete(alarm)
    db.commit()
    return None
