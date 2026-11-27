from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import (
    DevicePushToken,
    NotificationHistory,
    User,
    UserAlertPreference,
    WebPushSubscription,
)


async def send_expo_push(tokens: List[DevicePushToken], title: str, body: str, data: Dict[str, Any], db: Session) -> int:
    """Send push notifications to Android/iOS Expo tokens via Expo Push API."""
    settings = get_settings()
    if not tokens:
        return 0

    valid_tokens = [t for t in tokens if t.is_active and t.push_token]
    if not valid_tokens:
        return 0

    expo_messages = [
        {
            "to": tok.push_token,
            "sound": "default",
            "title": title,
            "body": body,
            "data": data,
            "priority": "high",
        }
        for tok in valid_tokens
        if tok.push_token.startswith("ExponentPushToken[") or tok.push_token.startswith("ExpoPushToken[")
    ]
    if not expo_messages:
        return 0

    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    if settings.EXPO_ACCESS_TOKEN:
        headers["Authorization"] = f"Bearer {settings.EXPO_ACCESS_TOKEN}"

    delivered = 0
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(settings.EXPO_PUSH_URL, json=expo_messages, headers=headers)
            if resp.status_code == 200:
                res_data = resp.json().get("data") or []
                for idx, ticket in enumerate(res_data):
                    if ticket.get("status") == "ok":
                        delivered += 1
                    elif ticket.get("details", {}).get("error") == "DeviceNotRegistered" and idx < len(valid_tokens):
                        valid_tokens[idx].is_active = False
                db.commit()
    except Exception:
        pass
    return delivered


async def send_fcm_web_push(
    subscriptions: List[WebPushSubscription],
    title: str,
    body: str,
    data: Dict[str, Any],
    db: Session,
) -> int:
    """Send Web Push via Firebase Cloud Messaging when FCM_SERVER_KEY is configured."""
    settings = get_settings()
    if not settings.FCM_SERVER_KEY or not subscriptions:
        return 0

    delivered = 0
    headers = {
        "Authorization": f"key={settings.FCM_SERVER_KEY}",
        "Content-Type": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            for sub in subscriptions:
                if not sub.is_active:
                    continue
                payload = {
                    "to": sub.fcm_token,
                    "notification": {"title": title, "body": body},
                    "data": data,
                }
                resp = await client.post("https://fcm.googleapis.com/fcm/send", json=payload, headers=headers)
                if resp.status_code == 200:
                    res = resp.json()
                    if res.get("success", 0) > 0:
                        delivered += 1
                    elif res.get("results") and res["results"][0].get("error") in ("NotRegistered", "InvalidRegistration"):
                        sub.is_active = False
        db.commit()
    except Exception:
        pass
    return delivered


async def dispatch_central_notification(
    db: Session,
    user: User,
    title: str,
    message: str,
    priority: str = "MODERATE",
    severity: str = "MODERATE",
    activity_id: Optional[int] = None,
    alarm_id: Optional[int] = None,
    alert_id: Optional[int] = None,
    idempotency_key: Optional[str] = None,
    payload: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Central multi-channel notification router:
    1. Prevents duplicate notifications via idempotency_key.
    2. Respects user opt-out preferences.
    3. Routes to Web Push (FCM), Android/iOS Push (Expo), and always stores in-app fallback.
    """
    if idempotency_key:
        existing = (
            db.query(NotificationHistory)
            .filter(NotificationHistory.idempotency_key == idempotency_key)
            .first()
        )
        if existing:
            return {"deduplicated": True, "notification_id": existing.id, "channels": []}

    prefs = db.query(UserAlertPreference).filter(UserAlertPreference.user_id == user.id).first()
    deep_link_payload = dict(payload or {})
    if activity_id is not None:
        deep_link_payload.setdefault("activity_id", activity_id)
        deep_link_payload.setdefault("route", f"/calendar?planId={activity_id}")
    if alarm_id is not None:
        deep_link_payload.setdefault("alarm_id", alarm_id)

    channels_used: List[str] = []
    delivery_status = "delivered"

    # Mobile push tokens (Android / iOS)
    mobile_tokens = (
        db.query(DevicePushToken)
        .filter(DevicePushToken.user_id == user.id, DevicePushToken.is_active.is_(True))
        .all()
    )
    if mobile_tokens:
        sent_mobile = await send_expo_push(mobile_tokens, title, message, deep_link_payload, db)
        for tok in mobile_tokens:
            if tok.platform not in channels_used:
                channels_used.append(tok.platform)
        if sent_mobile == 0:
            delivery_status = "fallback_in_app"

    # Web push subscriptions (FCM)
    web_subs = (
        db.query(WebPushSubscription)
        .filter(WebPushSubscription.user_id == user.id, WebPushSubscription.is_active.is_(True))
        .all()
    )
    if web_subs and (not prefs or prefs.browser_notifications):
        sent_web = await send_fcm_web_push(web_subs, title, message, deep_link_payload, db)
        channels_used.append("web_push")
        if sent_web == 0 and delivery_status == "delivered":
            delivery_status = "fallback_in_app"

    # Always record in-app notification unless user explicitly disabled in-app & push succeeded
    record_in_app = (not prefs or prefs.in_app_notifications) or not channels_used
    notif_row = None
    if record_in_app:
        channels_used.append("in_app")
        notif_row = NotificationHistory(
            user_id=user.id,
            alert_id=alert_id,
            activity_id=activity_id,
            alarm_id=alarm_id,
            channel=",".join(channels_used),
            priority=priority,
            title=title,
            message=message,
            severity=severity,
            delivery_status=delivery_status,
            idempotency_key=idempotency_key,
            payload=deep_link_payload,
            is_read=False,
            sent_at=datetime.now(timezone.utc),
        )
        db.add(notif_row)
        db.commit()
        db.refresh(notif_row)

    return {
        "deduplicated": False,
        "notification_id": notif_row.id if notif_row else None,
        "channels": channels_used,
        "delivery_status": delivery_status,
    }
