from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.database.session import get_db
from app.models.models import (
    DevicePushToken,
    NotificationHistory,
    User,
    UserAlertPreference,
    WebPushSubscription,
)
from app.notifications.dispatcher import dispatch_central_notification
from app.schemas.schemas import UserSettingsResponse
from app.schemas.schemas_v2 import (
    DeviceRegisterRequest,
    NotificationPreferencesUpdate,
    NotificationRecordV2,
    TestNotificationRequest,
)

router = APIRouter(prefix="/api/notifications", tags=["Notifications v2"])


@router.post(
    "/register-device",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("register_device", max_requests=20, window_seconds=60))],
)
def register_device_token(
    payload: DeviceRegisterRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Register or refresh an Expo (Android/iOS) or FCM Web Push device token."""
    now = datetime.now(timezone.utc)
    if payload.platform == "web":
        existing = (
            db.query(WebPushSubscription)
            .filter(WebPushSubscription.fcm_token == payload.token)
            .first()
        )
        if existing:
            existing.user_id = current_user.id
            existing.browser_info = payload.device_name
            existing.is_active = True
            existing.last_seen_at = now
        else:
            db.add(
                WebPushSubscription(
                    user_id=current_user.id,
                    fcm_token=payload.token,
                    browser_info=payload.device_name,
                    is_active=True,
                )
            )
        db.commit()
        return {"registered": True, "platform": "web"}

    existing_dev = (
        db.query(DevicePushToken)
        .filter(DevicePushToken.push_token == payload.token)
        .first()
    )
    if existing_dev:
        existing_dev.user_id = current_user.id
        existing_dev.platform = payload.platform
        existing_dev.device_name = payload.device_name
        existing_dev.app_version = payload.app_version
        existing_dev.is_active = True
        existing_dev.last_seen_at = now
    else:
        db.add(
            DevicePushToken(
                user_id=current_user.id,
                platform=payload.platform,
                push_token=payload.token,
                device_name=payload.device_name,
                app_version=payload.app_version,
                is_active=True,
            )
        )
    db.commit()
    return {"registered": True, "platform": payload.platform}


@router.get("", response_model=List[NotificationRecordV2])
def list_user_notifications(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(NotificationHistory)
        .filter(NotificationHistory.user_id == current_user.id)
        .order_by(NotificationHistory.sent_at.desc())
        .limit(limit)
        .all()
    )


@router.put("/preferences", response_model=UserSettingsResponse)
def update_notification_preferences(
    payload: NotificationPreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prefs = (
        db.query(UserAlertPreference)
        .filter(UserAlertPreference.user_id == current_user.id)
        .first()
    )
    if not prefs:
        prefs = UserAlertPreference(
            user_id=current_user.id,
            monitored_locations=[current_user.default_location or "Hyderabad"],
        )
        db.add(prefs)

    for field in (
        "browser_notifications",
        "in_app_notifications",
        "email_notifications",
        "rain_prob_threshold",
        "temperature_threshold_c",
        "wind_speed_threshold_kmh",
        "uv_threshold",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(prefs, field, val)

    db.commit()
    db.refresh(prefs)
    return UserSettingsResponse(
        preferred_language=current_user.preferred_language,
        default_location=current_user.default_location,
        full_name=current_user.full_name,
        email=current_user.email,
        rain_prob_threshold=prefs.rain_prob_threshold,
        temperature_threshold_c=prefs.temperature_threshold_c,
        wind_speed_threshold_kmh=prefs.wind_speed_threshold_kmh,
        uv_threshold=prefs.uv_threshold,
        browser_notifications=prefs.browser_notifications,
        in_app_notifications=prefs.in_app_notifications,
        email_notifications=prefs.email_notifications,
        monitored_locations=prefs.monitored_locations or [],
    )


@router.post(
    "/test",
    dependencies=[Depends(rate_limit("test_notification", max_requests=15, window_seconds=60))],
)
async def send_test_notification(
    payload: TestNotificationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Dispatch a test notification through configured web/mobile push providers with in-app fallback."""
    return await dispatch_central_notification(
        db=db,
        user=current_user,
        title=payload.title,
        message=payload.message,
        priority=payload.priority,
        severity="MODERATE",
        activity_id=payload.activity_id,
    )


@router.post("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read_v2(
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
