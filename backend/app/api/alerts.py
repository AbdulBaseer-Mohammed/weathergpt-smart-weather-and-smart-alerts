from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.agents.alert_agent import run_alert_agent
from app.agents.risk_agent import run_risk_agent
from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import NotificationHistory, User, UserAlertPreference, WeatherAlert
from app.schemas.schemas import (
    AlertCheckRequest,
    AlertCheckResponse,
    AlertResponse,
    NotificationItemResponse,
)
from app.services.notifications import dispatch_notifications_for_alert
from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
)

router = APIRouter(prefix="/api/alerts", tags=["Smart Alerts"])


@router.get("", response_model=List[AlertResponse])
def get_active_alerts(
    location: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List active alerts for the authenticated user."""
    q = db.query(WeatherAlert).filter(
        WeatherAlert.user_id == current_user.id,
        WeatherAlert.is_active.is_(True),
    )
    if location:
        q = q.filter(WeatherAlert.location_name.ilike(f"%{location}%"))
    return q.order_by(WeatherAlert.issued_at.desc()).limit(50).all()


@router.post("/check", response_model=AlertCheckResponse)
async def check_alerts_for_location(
    payload: AlertCheckRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run Weather + Risk + Smart Alert agents to check official feeds and user thresholds."""
    target = payload.location or current_user.default_location or "Hyderabad"
    try:
        bundle = await resolve_location_and_weather(
            location=target,
            latitude=payload.latitude,
            longitude=payload.longitude,
            hourly_hours=48,
        )
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    risk_res = run_risk_agent(bundle)
    alert_res = await run_alert_agent(
        weather_bundle=bundle,
        risk_analysis=risk_res["analysis"],
        db=db,
        user=current_user,
    )

    return {
        "location_name": bundle["current"]["location_name"],
        "checked_at": alert_res["checked_at"],
        "new_alerts_created": alert_res["new_alerts_created"],
        "official_sources_checked": alert_res["official_sources"],
        "active_alerts": alert_res["active_alerts"],
        "notifications_sent": alert_res["notifications_sent"],
    }


@router.get("/history", response_model=List[AlertResponse])
def get_alert_history(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve historical and active weather alerts for the user."""
    return (
        db.query(WeatherAlert)
        .filter(WeatherAlert.user_id == current_user.id)
        .order_by(WeatherAlert.issued_at.desc())
        .limit(limit)
        .all()
    )


@router.post("/preview", response_model=AlertResponse, status_code=status.HTTP_201_CREATED)
def create_demo_preview_alert(
    location: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a clearly labeled demonstration notification preview so users can test
    in-app and browser alert delivery during demos.
    """
    now = datetime.now(timezone.utc)
    loc = location or current_user.default_location or "Hyderabad"
    prefs = (
        db.query(UserAlertPreference)
        .filter(UserAlertPreference.user_id == current_user.id)
        .first()
    )
    demo_alert = WeatherAlert(
        user_id=current_user.id,
        location_name=loc,
        category="Heavy Rain",
        severity="HIGH",
        title=f"[Demo Preview] Heavy Rain & Travel Alert — {loc}",
        description=(
            "Demonstration notification preview generated to verify WeatherGPT "
            "in-app and browser alert delivery channels. Not an active official warning."
        ),
        issuing_source="WeatherGPT Notification Preview (Demo Simulation)",
        is_official=False,
        precautions=[
            "Carry rain protection and allow extra commute time.",
            "Monitor official IMD / NDMA SACHET channels for live updates.",
        ],
        dedup_key=f"demo:{current_user.id}:{now.timestamp()}",
        is_active=True,
        issued_at=now,
        expires_at=now + timedelta(hours=6),
    )
    db.add(demo_alert)
    db.flush()
    dispatch_notifications_for_alert(db, current_user, demo_alert, prefs)
    db.commit()
    db.refresh(demo_alert)
    return demo_alert


@router.delete("/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
def dismiss_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mark an alert inactive/dismissed."""
    row = (
        db.query(WeatherAlert)
        .filter(WeatherAlert.id == alert_id, WeatherAlert.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")
    row.is_active = False
    db.commit()
    return None


@router.get("/notifications", response_model=List[NotificationItemResponse])
def get_notifications(
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetch user notification delivery history."""
    return (
        db.query(NotificationHistory)
        .filter(NotificationHistory.user_id == current_user.id)
        .order_by(NotificationHistory.sent_at.desc())
        .limit(limit)
        .all()
    )


@router.post("/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(NotificationHistory)
        .filter(
            NotificationHistory.id == notification_id,
            NotificationHistory.user_id == current_user.id,
        )
        .first()
    )
    if row:
        row.is_read = True
        db.commit()
    return None
