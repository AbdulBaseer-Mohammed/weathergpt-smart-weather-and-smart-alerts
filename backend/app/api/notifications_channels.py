import hashlib
import hmac
import json
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.database.session import get_db
from app.models.models import NotificationHistory, User
from app.models.notification_models import NotificationDeliveryStatus
from app.schemas.multichannel_schemas import (
    ChannelSettingsResponse,
    ConnectWhatsAppRequest,
    DeliveryStatusSchema,
    MultiChannelPrefsUpdateRequest,
    MultiChannelTestRequest,
    NotificationHistoryItemV3,
    NotificationHistoryListResponse,
    VerifyPhoneRequest,
    VerifyPhoneResponse,
)
from app.services.multichannel_notifications import (
    NotificationDeliveryService,
    NotificationPreferenceService,
    WeatherAlertScheduler,
    mask_phone,
)
from app.services.official_feeds import check_official_warning_feeds
from app.services.open_meteo import resolve_location_and_weather

router = APIRouter(tags=["Multi-Channel Notifications & Webhooks"])


@router.get("/api/notifications/channel-settings", response_model=ChannelSettingsResponse)
def get_channel_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return masked phone/WhatsApp contact details, opt-in consent, and multi-channel preferences."""
    cfg = get_settings()
    contact, consent, prefs, _ = NotificationPreferenceService.get_or_create_bundle(db, current_user)
    return ChannelSettingsResponse(
        country_code=contact.country_code,
        mobile_masked=mask_phone(contact.mobile_number),
        whatsapp_masked=mask_phone(contact.whatsapp_number),
        is_mobile_verified=contact.is_mobile_verified,
        is_whatsapp_connected=contact.is_whatsapp_connected,
        sms_opt_in=consent.sms_opt_in,
        whatsapp_opt_in=consent.whatsapp_opt_in,
        push_opt_in=consent.push_opt_in,
        sound_opt_in=consent.sound_opt_in,
        consented_at=consent.consented_at,
        sms_enabled=prefs.sms_enabled,
        whatsapp_enabled=prefs.whatsapp_enabled,
        push_enabled=prefs.push_enabled,
        sound_enabled=prefs.sound_enabled,
        sound_volume=prefs.sound_volume,
        critical_sound_only=prefs.critical_sound_only,
        voice_announcement_enabled=prefs.voice_announcement_enabled,
        advance_warning_hours=prefs.advance_warning_hours or [24, 12, 6, 3, 0],
        farmer_mode_enabled=prefs.farmer_mode_enabled,
        farmer_categories=prefs.farmer_categories or [],
        city_mode_enabled=prefs.city_mode_enabled,
        city_categories=prefs.city_categories or [],
        whatsapp_provider_configured=bool((cfg.WHATSAPP_ACCESS_TOKEN or "").strip() and (cfg.WHATSAPP_PHONE_NUMBER_ID or "").strip()),
        sms_provider_configured=bool((cfg.SMS_API_KEY or "").strip()),
        fcm_provider_configured=bool((cfg.FCM_SERVER_KEY or "").strip() or (cfg.FCM_CREDENTIALS or "").strip()),
    )


@router.post(
    "/api/notifications/verify-phone",
    response_model=VerifyPhoneResponse,
    dependencies=[Depends(rate_limit("verify_phone", max_requests=15, window_seconds=60))],
)
async def verify_phone_number(
    payload: VerifyPhoneRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Send or verify an OTP code for a user's mobile number."""
    return await NotificationPreferenceService.request_or_verify_phone(
        db=db,
        user=current_user,
        action=payload.action,
        country_code=payload.country_code,
        mobile_number=payload.mobile_number,
        otp_code=payload.otp_code,
        whatsapp_same=payload.whatsapp_same,
        whatsapp_number=payload.whatsapp_number,
    )


@router.post("/api/notifications/connect-whatsapp")
def connect_whatsapp(
    payload: ConnectWhatsAppRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Record explicit opt-in consent and connect a verified user to WhatsApp & SMS alerts."""
    client_ip = request.client.host if request.client else ""
    return NotificationPreferenceService.connect_whatsapp(
        db=db,
        user=current_user,
        country_code=payload.country_code,
        whatsapp_number=payload.whatsapp_number,
        consent_given=payload.consent_given,
        consent_text=payload.consent_text,
        enable_sms_alerts=payload.enable_sms_alerts,
        enable_whatsapp_alerts=payload.enable_whatsapp_alerts,
        client_ip=client_ip,
    )


@router.post("/api/notifications/disconnect-phone")
def disconnect_phone_and_whatsapp(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Disconnect mobile & WhatsApp numbers and immediately revoke SMS/WhatsApp consent."""
    return NotificationPreferenceService.disconnect_phone(db=db, user=current_user)


@router.put("/api/notifications/channel-preferences", response_model=ChannelSettingsResponse)
def update_channel_preferences(
    payload: MultiChannelPrefsUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update SMS, WhatsApp, Push, Sound, Advance Warning Horizon, and Farmer/City categories."""
    contact, consent, prefs, alert_prefs = NotificationPreferenceService.get_or_create_bundle(db, current_user)

    if payload.whatsapp_enabled is True and not (contact.is_whatsapp_connected and consent.whatsapp_opt_in):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Connect WhatsApp and provide opt-in consent before enabling WhatsApp alerts.",
        )
    if payload.sms_enabled is True and not contact.is_mobile_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verify your mobile number via OTP before enabling SMS alerts.",
        )
    if payload.sms_enabled is True:
        consent.sms_opt_in = True

    for field in (
        "sms_enabled",
        "whatsapp_enabled",
        "push_enabled",
        "sound_enabled",
        "sound_volume",
        "critical_sound_only",
        "voice_announcement_enabled",
        "advance_warning_hours",
        "farmer_mode_enabled",
        "farmer_categories",
        "city_mode_enabled",
        "city_categories",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(prefs, field, val)

    for legacy_field in (
        "browser_notifications",
        "in_app_notifications",
        "email_notifications",
        "rain_prob_threshold",
        "temperature_threshold_c",
        "wind_speed_threshold_kmh",
        "uv_threshold",
    ):
        val = getattr(payload, legacy_field)
        if val is not None:
            setattr(alert_prefs, legacy_field, val)

    db.commit()
    return get_channel_settings(db=db, current_user=current_user)


@router.get("/api/notifications/history", response_model=NotificationHistoryListResponse)
def get_notification_history_v3(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return enriched notification history with WhatsApp, SMS, Push & In-App delivery tracking."""
    rows = (
        db.query(NotificationHistory)
        .filter(NotificationHistory.user_id == current_user.id)
        .order_by(NotificationHistory.sent_at.desc(), NotificationHistory.id.desc())
        .limit(limit)
        .all()
    )
    notif_ids = [r.id for r in rows]
    deliveries_by_notif = {}
    if notif_ids:
        deliv_rows = (
            db.query(NotificationDeliveryStatus)
            .filter(NotificationDeliveryStatus.notification_id.in_(notif_ids))
            .all()
        )
        for d in deliv_rows:
            deliveries_by_notif.setdefault(d.notification_id, []).append(
                DeliveryStatusSchema(
                    channel=d.channel,
                    provider_name=d.provider_name,
                    provider_message_id=d.provider_message_id,
                    status=d.status,
                    error_detail=d.error_detail,
                    recipient_masked=d.recipient_masked,
                    sent_at=d.sent_at,
                    delivered_at=d.delivered_at,
                )
            )

    items = []
    unread_count = 0
    for r in rows:
        if not r.is_read:
            unread_count += 1
        meta = r.payload if isinstance(r.payload, dict) else {}
        items.append(
            NotificationHistoryItemV3(
                id=r.id,
                title=r.title,
                message=r.message,
                category=str(meta.get("category") or "weather_alert"),
                location=str(meta.get("location") or current_user.default_location or "Hyderabad"),
                severity=r.severity,
                priority=r.priority,
                channel=r.channel,
                delivery_status=r.delivery_status,
                is_read=r.is_read,
                sent_at=r.sent_at,
                deliveries=deliveries_by_notif.get(r.id, []),
            )
        )
    return NotificationHistoryListResponse(
        notifications=items,
        total_count=len(items),
        unread_count=unread_count,
    )


@router.post(
    "/api/notifications/test-channels",
    dependencies=[Depends(rate_limit("test_multichannel", max_requests=15, window_seconds=60))],
)
async def send_multichannel_test(
    payload: MultiChannelTestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Send a multilingual test alert across requested channels (WhatsApp, SMS, Push, In-App)."""
    loc = payload.location or current_user.default_location or "Hyderabad"
    event_key = f"test:{current_user.id}:{payload.category}:{uuid.uuid4().hex[:10]}"
    return await NotificationDeliveryService.dispatch_alert(
        db=db,
        user=current_user,
        event_key=event_key,
        category=payload.category,
        priority_level=payload.priority_level,
        location=loc,
        temp_c=40.5 if payload.category == "heatwave" else 28.0,
        rain_prob=88.0 if payload.category in ("heavy_rain", "flood") else 25.0,
        wind_kmh=62.0 if payload.category == "high_wind" else 18.0,
        window="2 PM to 5 PM",
        is_official=(payload.category == "cyclone"),
        mode=payload.mode,
        language_override=payload.language,
        requested_channels=payload.channels,
    )


@router.post("/api/notifications/evaluate-alerts")
async def evaluate_early_warnings_now(
    location: Optional[str] = Query(default=None),
    mode: Optional[str] = Query(default=None, pattern="^(farmer|city)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Evaluate real Open-Meteo + Official feeds now and dispatch eligible early warnings."""
    target = location or current_user.default_location or "Hyderabad"
    bundle = await resolve_location_and_weather(location=target, hourly_hours=48)
    cur = bundle["current"]
    official = await check_official_warning_feeds(
        location_name=cur.get("location_name", target),
        admin1=cur.get("admin1", ""),
        country=cur.get("country", ""),
    )
    dispatched = await WeatherAlertScheduler.evaluate_and_dispatch(
        db=db,
        user=current_user,
        weather_bundle=bundle,
        official_warnings=official.get("warnings") or [],
        mode_override=mode,
    )
    return {
        "location": cur.get("location_name", target),
        "dispatched_count": len(dispatched),
        "events": dispatched,
    }


@router.get("/api/webhooks/whatsapp")
def verify_whatsapp_webhook(
    hub_mode: Optional[str] = Query(default=None, alias="hub.mode"),
    hub_verify_token: Optional[str] = Query(default=None, alias="hub.verify_token"),
    hub_challenge: Optional[str] = Query(default=None, alias="hub.challenge"),
):
    """Meta WhatsApp Cloud API webhook verification challenge."""
    cfg = get_settings()
    expected_token = (cfg.WHATSAPP_VERIFY_TOKEN or "").strip()
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WHATSAPP_VERIFY_TOKEN is not configured on the server.",
        )
    if hub_mode == "subscribe" and hmac.compare_digest(hub_verify_token or "", expected_token):
        return Response(content=hub_challenge or "", media_type="text/plain")
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid WhatsApp verify token.")


@router.post("/api/webhooks/whatsapp")
async def handle_whatsapp_webhook(
    request: Request,
    db: Session = Depends(get_db),
    x_hub_signature_256: Optional[str] = Header(default=None, alias="X-Hub-Signature-256"),
):
    """Process Meta WhatsApp Cloud API message delivery/read/failed callbacks."""
    cfg = get_settings()
    raw_body = await request.body()
    app_secret = (cfg.WHATSAPP_APP_SECRET or "").strip()
    if app_secret:
        if not x_hub_signature_256 or not x_hub_signature_256.startswith("sha256="):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing X-Hub-Signature-256.")
        expected = hmac.new(app_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(f"sha256={expected}", x_hub_signature_256):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid WhatsApp webhook signature.")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid JSON payload.") from exc

    updated_count = 0
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            statuses = (change.get("value") or {}).get("statuses") or []
            for st in statuses:
                msg_id = st.get("id")
                status_val = st.get("status")
                err = None
                if st.get("errors"):
                    err = st["errors"][0].get("message") or st["errors"][0].get("title")
                if msg_id and status_val:
                    updated_count += NotificationDeliveryService.update_provider_delivery_status(
                        db=db,
                        provider_message_id=msg_id,
                        new_status=status_val,
                        error_detail=err,
                    )

    return {"status": "ok", "updated": updated_count}


@router.post("/api/webhooks/sms")
async def handle_sms_webhook(
    request: Request,
    db: Session = Depends(get_db),
    x_sms_webhook_secret: Optional[str] = Header(default=None, alias="X-SMS-Webhook-Secret"),
):
    """Process SMS provider (MSG91) delivery status callbacks."""
    cfg = get_settings()
    secret = (cfg.SMS_WEBHOOK_SECRET or "").strip()
    if secret and not hmac.compare_digest(x_sms_webhook_secret or "", secret):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid SMS webhook secret.")

    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid SMS webhook JSON.") from exc

    records = payload if isinstance(payload, list) else [payload]
    updated_count = 0
    for item in records:
        if not isinstance(item, dict):
            continue
        msg_id = item.get("request_id") or item.get("message_id") or item.get("id")
        raw_status = str(item.get("status") or item.get("delivery_status") or "").lower()
        mapped = "delivered" if raw_status in ("1", "delivered", "delivrd") else "failed" if raw_status in ("2", "failed", "undelivered", "rejected") else raw_status or "sent"
        err = item.get("description") or item.get("error")
        if msg_id:
            updated_count += NotificationDeliveryService.update_provider_delivery_status(
                db=db,
                provider_message_id=str(msg_id),
                new_status=mapped,
                error_detail=str(err) if err else None,
            )

    return {"status": "ok", "updated": updated_count}
