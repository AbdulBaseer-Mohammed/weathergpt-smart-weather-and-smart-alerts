import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import (
    generate_reset_token,
    hash_password,
    hash_security_token,
    password_policy_errors,
)
from app.models.auth_recovery_models import AuthSecurityAuditLog, PasswordResetToken
from app.models.models import NotificationHistory, User
from app.services.email_service import EmailService
from app.services.multichannel_notifications import (
    NotificationPreferenceService,
    WhatsAppNotificationService,
    mask_phone,
)

logger = logging.getLogger(__name__)

GENERIC_FORGOT_PASSWORD_MESSAGE = (
    "If an account exists with this email address, password reset instructions will be sent."
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _record_audit(
    db: Session,
    *,
    event_type: str,
    user_id: Optional[int] = None,
    email_hash: Optional[str] = None,
    ip_hash: Optional[str] = None,
    channel: str = "auth",
    outcome: str = "recorded",
    detail: str = "",
) -> None:
    db.add(
        AuthSecurityAuditLog(
            user_id=user_id,
            event_type=event_type,
            email_hash=email_hash,
            ip_hash=ip_hash,
            channel=channel,
            outcome=outcome,
            detail=(detail or "")[:400],
        )
    )


def _build_whatsapp_security_text(
    event_type: str,
    timestamp_str: str,
    language: str = "en",
) -> Tuple[str, str]:
    lang = language if language in ("en", "hi", "te", "ur") else "en"

    messages = {
        "en": {
            "title": "WeatherGPT Security Alert",
            "password_reset_requested": (
                "A password reset was requested for your WeatherGPT account.\n"
                f"Time: {timestamp_str}\n"
                "Check your registered email inbox for recovery instructions. "
                "If this was not you, keep your account safe and review your security settings."
            ),
            "password_changed": (
                "Your WeatherGPT account password was successfully changed.\n"
                f"Time: {timestamp_str}\n"
                "If you did not perform this action, please secure your account and contact WeatherGPT support."
            ),
            "security_settings_changed": (
                "Your WeatherGPT account security notification settings were updated.\n"
                f"Time: {timestamp_str}\n"
                "If you did not make this update, open WeatherGPT Profile Security Settings immediately."
            ),
            "suspicious_recovery_attempt": (
                "Multiple password recovery attempts were detected for your WeatherGPT account.\n"
                f"Time: {timestamp_str}\n"
                "If this was not you, review your email security and update your password inside WeatherGPT."
            ),
        },
        "hi": {
            "title": "WeatherGPT सुरक्षा अलर्ट",
            "password_reset_requested": (
                "आपके WeatherGPT खाते के लिए पासवर्ड रीसेट अनुरोध प्राप्त हुआ है।\n"
                f"समय: {timestamp_str}\n"
                "पुनर्प्राप्ति निर्देशों के लिए अपना पंजीकृत ईमेल देखें। यदि यह आपने नहीं किया, तो अपना खाता सुरक्षित करें।"
            ),
            "password_changed": (
                "आपके WeatherGPT खाते का पासवर्ड सफलतापूर्वक बदल दिया गया है।\n"
                f"समय: {timestamp_str}\n"
                "यदि आपने यह बदलाव नहीं किया है, तो कृपया तुरंत अपना खाता सुरक्षित करें।"
            ),
            "security_settings_changed": (
                "आपके WeatherGPT खाते की सुरक्षा अधिसूचना सेटिंग्स अपडेट की गई हैं।\n"
                f"समय: {timestamp_str}\n"
                "यदि यह आपने नहीं किया है, तो तुरंत प्रोफ़ाइल सुरक्षा सेटिंग्स जांचें।"
            ),
            "suspicious_recovery_attempt": (
                "आपके WeatherGPT खाते के लिए कई पासवर्ड पुनर्प्राप्ति प्रयास पाए गए हैं।\n"
                f"समय: {timestamp_str}\n"
                "यदि यह आपने नहीं किया है, तो कृपया अपना खाता सुरक्षित रखें।"
            ),
        },
        "te": {
            "title": "WeatherGPT భద్రతా హెచ్చరిక",
            "password_reset_requested": (
                "మీ WeatherGPT ఖాతా కోసం పాస్‌వర్డ్ రీసెట్ అభ్యర్థన చేయబడింది.\n"
                f"సమయం: {timestamp_str}\n"
                "దయచేసి మీ నమోదిత ఇమెయిల్‌ను తనిఖీ చేయండి. ఇది మీరు చేయకపోతే మీ ఖాతాను భద్రపరచండి."
            ),
            "password_changed": (
                "మీ WeatherGPT ఖాతా పాస్‌వర్డ్ విజయవంతంగా మార్చబడింది.\n"
                f"సమయం: {timestamp_str}\n"
                "ఈ మార్పు మీరు చేయకపోతే వెంటనే మీ ఖాతాను భద్రపరచి మద్దతును సంప్రదించండి."
            ),
            "security_settings_changed": (
                "మీ WeatherGPT ఖాతా భద్రతా నోటిఫికేషన్ సెట్టింగ్‌లు మార్చబడ్డాయి.\n"
                f"సమయం: {timestamp_str}\n"
                "ఇది మీరు చేయకపోతే వెంటనే ప్రొఫైల్ భద్రతా సెట్టింగ్‌లను తనిఖీ చేయండి."
            ),
            "suspicious_recovery_attempt": (
                "మీ WeatherGPT ఖాతా కోసం అనేక పాస్‌వర్డ్ రీసెట్ ప్రయత్నాలు గుర్తించబడ్డాయి.\n"
                f"సమయం: {timestamp_str}\n"
                "ఇది మీరు చేయకపోతే వెంటనే మీ ఖాతా భద్రతను సమీక్షించండి."
            ),
        },
        "ur": {
            "title": "WeatherGPT سیکیورٹی الرٹ",
            "password_reset_requested": (
                "آپ کے WeatherGPT اکاؤنٹ کے لیے پاس ورڈ ری سیٹ کی درخواست کی گئی ہے۔\n"
                f"وقت: {timestamp_str}\n"
                "براہ کرم اپنی رجسٹرڈ ای میل چیک کریں۔ اگر یہ درخواست آپ نے نہیں کی تو اپنا اکاؤنٹ محفوظ بنائیں۔"
            ),
            "password_changed": (
                "آپ کے WeatherGPT اکاؤنٹ کا پاس ورڈ کامیابی سے تبدیل کر دیا گیا ہے۔\n"
                f"وقت: {timestamp_str}\n"
                "اگر یہ تبدیلی آپ نے نہیں کی تو فوراً اپنا اکاؤنٹ محفوظ بنائیں اور سپورٹ سے رابطہ کریں۔"
            ),
            "security_settings_changed": (
                "آپ کے WeatherGPT اکاؤنٹ کی سیکیورٹی اطلاعات کی ترتیبات اپ ڈیٹ کر دی گئی ہیں۔\n"
                f"وقت: {timestamp_str}\n"
                "اگر یہ تبدیلی آپ نے نہیں کی تو فوراً پروفائل سیکیورٹی سیٹنگز چیک کریں۔"
            ),
            "suspicious_recovery_attempt": (
                "آپ کے WeatherGPT اکاؤنٹ پر متعدد پاس ورڈ بحالی کی کوششیں دیکھی گئی ہیں۔\n"
                f"وقت: {timestamp_str}\n"
                "اگر یہ آپ نے نہیں کیا تو فوراً اپنی سیکیورٹی چیک کریں۔"
            ),
        },
    }
    pack = messages[lang]
    return pack["title"], pack.get(event_type, pack["security_settings_changed"])


async def send_whatsapp_security_alert(
    db: Session,
    user: User,
    event_type: str,
    timestamp_str: Optional[str] = None,
    settings: Optional[Settings] = None,
) -> Tuple[bool, str, Optional[str]]:
    """
    Send non-sensitive security notification via official WhatsApp Cloud API
    when user has verified mobile + WhatsApp connection + explicit security opt-in.
    Failures are isolated and never block email recovery.
    """
    cfg = settings or get_settings()
    ts_str = timestamp_str or utcnow().strftime("%Y-%m-%d %H:%M UTC")
    try:
        contact, consent, prefs, _ = NotificationPreferenceService.get_or_create_bundle(db, user)
        if not (
            contact.is_mobile_verified
            and contact.is_whatsapp_connected
            and contact.whatsapp_number
            and consent.whatsapp_security_opt_in
            and prefs.whatsapp_security_enabled
        ):
            _record_audit(
                db,
                user_id=user.id,
                event_type=event_type,
                channel="whatsapp",
                outcome="skipped",
                detail="WhatsApp security alert skipped (unverified or not opted in).",
            )
            db.commit()
            return (False, "skipped", "User has not verified WhatsApp security opt-in.")

        lang = (user.preferred_language or "en")[:2]
        wa_locale = {"en": "en_US", "hi": "hi", "te": "te", "ur": "ur"}.get(lang, "en_US")
        title, body = _build_whatsapp_security_text(event_type, ts_str, language=lang)
        template_name = (cfg.WHATSAPP_SECURITY_TEMPLATE_NAME or "").strip() or None

        delivery_status, _msg_id, err_detail = await WhatsAppNotificationService.send_message(
            recipient_phone=contact.whatsapp_number,
            title=title,
            body=body,
            template_name=template_name,
            language_code=wa_locale,
            settings=cfg,
        )

        db.add(
            NotificationHistory(
                user_id=user.id,
                channel="whatsapp_security",
                title=title,
                message=body,
                severity="HIGH" if event_type == "suspicious_recovery_attempt" else "LOW",
                priority="LEVEL_3" if event_type == "suspicious_recovery_attempt" else "LEVEL_1",
                delivery_status=delivery_status,
                payload={"event_type": event_type, "recipient_masked": mask_phone(contact.whatsapp_number)},
                is_read=False,
            )
        )
        _record_audit(
            db,
            user_id=user.id,
            event_type=event_type,
            channel="whatsapp",
            outcome=delivery_status,
            detail=err_detail or f"WhatsApp security alert ({delivery_status})",
        )
        db.commit()
        return (delivery_status == "sent", delivery_status, err_detail)
    except Exception as exc:
        logger.warning("Isolated WhatsApp security alert error: %s", exc)
        try:
            _record_audit(
                db,
                user_id=user.id,
                event_type=event_type,
                channel="whatsapp",
                outcome="failed",
                detail=f"WhatsApp exception isolated: {exc}",
            )
            db.commit()
        except Exception:
            db.rollback()
        return (False, "failed", str(exc))


async def request_password_reset(
    db: Session,
    email: str,
    language: str = "en",
    client_ip: str = "",
    user_agent: str = "",
    is_resend: bool = False,
) -> Dict[str, Any]:
    cfg = get_settings()
    clean_email = (email or "").strip().lower()
    email_h = hash_security_token(clean_email)
    ip_h = hash_security_token(client_ip or "unknown")
    ts_str = utcnow().strftime("%Y-%m-%d %H:%M UTC")
    event_name = "password_reset_resend" if is_resend else "password_reset_requested"

    window_start = utcnow() - timedelta(minutes=15)
    recent_count = (
        db.query(AuthSecurityAuditLog)
        .filter(
            AuthSecurityAuditLog.email_hash == email_h,
            AuthSecurityAuditLog.event_type.in_(["password_reset_requested", "password_reset_resend"]),
            AuthSecurityAuditLog.created_at >= window_start,
        )
        .count()
    )

    user = db.query(User).filter(User.email == clean_email, User.is_active.is_(True)).first()
    if not user:
        _record_audit(
            db,
            user_id=None,
            event_type=event_name,
            email_hash=email_h,
            ip_hash=ip_h,
            channel="email",
            outcome="ignored_unknown",
            detail="Generic forgot-password response returned without account disclosure.",
        )
        db.commit()
        return {"message": GENERIC_FORGOT_PASSWORD_MESSAGE}

    if recent_count >= 3:
        _record_audit(
            db,
            user_id=user.id,
            event_type="suspicious_recovery_attempt",
            email_hash=email_h,
            ip_hash=ip_h,
            channel="auth",
            outcome="detected",
            detail="Repeated password recovery requests detected within 15 minutes.",
        )
        db.commit()
        await send_whatsapp_security_alert(db, user, "suspicious_recovery_attempt", ts_str, settings=cfg)

    # Revoke prior unused tokens so only the newest single-use link remains valid
    (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.is_revoked.is_(False),
        )
        .update({"is_revoked": True}, synchronize_session=False)
    )

    raw_token = generate_reset_token()
    token_hash = hash_security_token(raw_token)
    expires_at = utcnow() + timedelta(minutes=max(5, int(cfg.PASSWORD_RESET_EXPIRE_MINUTES or 15)))
    reset_row = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
        request_ip_hash=ip_h,
        user_agent_summary=(user_agent or "")[:200],
    )
    db.add(reset_row)
    db.flush()

    reset_url = f"{cfg.resolved_frontend_base_url}/reset-password?token={raw_token}"
    target_lang = user.preferred_language or language or "en"
    email_ok, email_status, email_err = EmailService.send_password_reset_email(
        to_email=user.email,
        reset_url=reset_url,
        language=target_lang,
        expire_minutes=max(5, int(cfg.PASSWORD_RESET_EXPIRE_MINUTES or 15)),
        settings=cfg,
    )

    _record_audit(
        db,
        user_id=user.id,
        event_type=event_name,
        email_hash=email_h,
        ip_hash=ip_h,
        channel="email",
        outcome=email_status if email_ok else f"email_{email_status}",
        detail=email_err or "Password reset link issued via registered email.",
    )
    db.commit()

    # Optional WhatsApp security notification (never includes reset link/token)
    await send_whatsapp_security_alert(db, user, "password_reset_requested", ts_str, settings=cfg)

    return {"message": GENERIC_FORGOT_PASSWORD_MESSAGE}


def verify_reset_token_status(db: Session, raw_token: str) -> Tuple[bool, str, Optional[PasswordResetToken]]:
    cleaned = (raw_token or "").strip()
    if not cleaned:
        return (False, "invalid", None)

    token_h = hash_security_token(cleaned)
    row = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_h).first()
    if not row:
        return (False, "invalid", None)
    if row.used_at is not None or row.is_revoked:
        return (False, "used", row)
    exp = _ensure_utc(row.expires_at)
    if not exp or exp <= utcnow():
        return (False, "expired", row)
    user = db.query(User).filter(User.id == row.user_id, User.is_active.is_(True)).first()
    if not user:
        return (False, "invalid", row)
    return (True, "ok", row)


async def reset_password_with_token(
    db: Session,
    token: str,
    new_password: str,
    confirm_password: str,
    client_ip: str = "",
) -> Dict[str, str]:
    if new_password != confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirm password do not match.",
        )

    policy_issues = password_policy_errors(new_password)
    if policy_issues:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=" ".join(policy_issues),
        )

    ip_h = hash_security_token(client_ip or "unknown")
    valid, reason, row = verify_reset_token_status(db, token)
    if not valid or row is None:
        _record_audit(
            db,
            user_id=row.user_id if row else None,
            event_type=f"password_reset_{reason}_token",
            ip_hash=ip_h,
            channel="auth",
            outcome="rejected",
            detail=f"Rejected password reset attempt ({reason}).",
        )
        db.commit()
        if reason == "expired":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link has expired. Please request a new reset email.",
            )
        if reason == "used":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link has already been used or superseded.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset token.",
        )

    user = db.query(User).filter(User.id == row.user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid password reset token.")

    now = utcnow()
    ts_str = now.strftime("%Y-%m-%d %H:%M UTC")
    user.hashed_password = hash_password(new_password)
    user.token_version = int(user.token_version or 1) + 1
    row.used_at = now
    row.is_revoked = True

    (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.id != row.id,
            PasswordResetToken.used_at.is_(None),
        )
        .update({"is_revoked": True}, synchronize_session=False)
    )

    cfg = get_settings()
    email_ok, email_status, email_err = EmailService.send_password_changed_email(
        to_email=user.email,
        timestamp_str=ts_str,
        language=user.preferred_language or "en",
        settings=cfg,
    )
    _record_audit(
        db,
        user_id=user.id,
        event_type="password_reset_completed",
        email_hash=hash_security_token(user.email),
        ip_hash=ip_h,
        channel="email",
        outcome=email_status if email_ok else "completed",
        detail=email_err or "Password updated and prior JWT sessions invalidated.",
    )
    db.commit()

    # Optional WhatsApp security notification (isolated from email recovery success)
    await send_whatsapp_security_alert(db, user, "password_changed", ts_str, settings=cfg)

    return {
        "message": "Your password has been reset successfully. All previous sessions have been signed out.",
    }


def get_security_notification_settings(db: Session, user: User) -> Dict[str, Any]:
    cfg = get_settings()
    contact, consent, prefs, _ = NotificationPreferenceService.get_or_create_bundle(db, user)
    recent_logs = (
        db.query(AuthSecurityAuditLog)
        .filter(AuthSecurityAuditLog.user_id == user.id)
        .order_by(AuthSecurityAuditLog.created_at.desc(), AuthSecurityAuditLog.id.desc())
        .limit(8)
        .all()
    )
    return {
        "email": user.email,
        "email_recovery_primary": True,
        "mobile_masked": mask_phone(contact.mobile_number),
        "whatsapp_masked": mask_phone(contact.whatsapp_number),
        "is_mobile_verified": bool(contact.is_mobile_verified),
        "is_whatsapp_connected": bool(contact.is_whatsapp_connected),
        "whatsapp_security_opt_in": bool(consent.whatsapp_security_opt_in),
        "whatsapp_security_enabled": bool(prefs.whatsapp_security_enabled),
        "whatsapp_provider_configured": bool(
            (cfg.WHATSAPP_ACCESS_TOKEN or "").strip() and (cfg.WHATSAPP_PHONE_NUMBER_ID or "").strip()
        ),
        "recent_events": [
            {
                "event_type": log.event_type,
                "channel": log.channel,
                "outcome": log.outcome,
                "created_at": log.created_at,
            }
            for log in recent_logs
        ],
    }


async def update_security_notification_settings(
    db: Session,
    user: User,
    whatsapp_security_enabled: bool,
    consent_given: bool = False,
    client_ip: str = "",
) -> Dict[str, Any]:
    contact, consent, prefs, _ = NotificationPreferenceService.get_or_create_bundle(db, user)
    if whatsapp_security_enabled:
        if not (contact.is_mobile_verified and contact.is_whatsapp_connected and contact.whatsapp_number):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verify your mobile number via OTP and connect WhatsApp before enabling WhatsApp security alerts.",
            )
        if not (consent.whatsapp_security_opt_in or consent_given):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Explicit consent is required to enable WhatsApp account security notifications.",
            )
        consent.whatsapp_security_opt_in = True
        consent.consented_at = consent.consented_at or utcnow()
        consent.consent_ip = client_ip or consent.consent_ip
        prefs.whatsapp_security_enabled = True
    else:
        prefs.whatsapp_security_enabled = False
        if consent_given is False:
            consent.whatsapp_security_opt_in = False

    ts_str = utcnow().strftime("%Y-%m-%d %H:%M UTC")
    _record_audit(
        db,
        user_id=user.id,
        event_type="security_notifications_updated",
        ip_hash=hash_security_token(client_ip or "unknown"),
        channel="auth",
        outcome="updated",
        detail=f"WhatsApp security alerts {'enabled' if prefs.whatsapp_security_enabled else 'disabled'}.",
    )
    db.commit()

    if prefs.whatsapp_security_enabled:
        await send_whatsapp_security_alert(db, user, "security_settings_changed", ts_str)

    return get_security_notification_settings(db, user)
