import hashlib
import hmac
import json
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models.models import (
    DevicePushToken,
    NotificationHistory,
    User,
    UserAlertPreference,
    WebPushSubscription,
)
from app.models.notification_models import (
    NotificationConsent,
    NotificationDeliveryStatus,
    NotificationPreferences,
    UserContactDetails,
    WeatherAlertEvent,
)
from app.notifications.dispatcher import send_expo_push, send_fcm_web_push


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_phone(country_code: str, number: str) -> str:
    cc = re.sub(r"[^\d+]", "", (country_code or "+91").strip())
    if not cc.startswith("+"):
        cc = f"+{cc}"
    digits = re.sub(r"\D", "", number or "")
    if not digits:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid mobile number.",
        )
    cc_digits = cc.lstrip("+")
    if digits.startswith(cc_digits) and len(digits) > 10:
        return f"+{digits}"
    if len(digits) < 6 or len(digits) > 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number length is invalid.",
        )
    return f"{cc}{digits}"


def mask_phone(full_number: Optional[str]) -> Optional[str]:
    if not full_number:
        return None
    if len(full_number) <= 6:
        return "****"
    return f"{full_number[:3]}****{full_number[-4:]}"


def _hash_otp(user_id: int, phone: str, otp: str, secret: str) -> str:
    raw = f"{user_id}:{phone}:{otp}:{secret}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


class MultilingualNotificationFormatter:
    """Generates accurate, policy-safe English, Telugu, and Hindi notifications for Farmer & City modes."""

    TEMPLATES: Dict[str, Dict[str, Dict[str, str]]] = {
        "en": {
            "high_wind": {
                "title": "WeatherGPT High Wind Alert",
                "body": "WeatherGPT Alert! Strong winds ({wind_kmh} km/h) are expected in {location} ({window}). {mode_advice} Source: WeatherGPT monitoring.",
            },
            "heavy_rain": {
                "title": "WeatherGPT Heavy Rainfall Warning",
                "body": "WeatherGPT Warning! Heavy rainfall ({rain_prob}% chance) is forecast in {location} ({window}). {mode_advice} View details in WeatherGPT.",
            },
            "cyclone": {
                "title": "IMPORTANT WEATHER WARNING — Cyclone Bulletin",
                "body": "IMPORTANT WEATHER WARNING! An official cyclone-related warning has been issued for {location}. Please follow local disaster-management authority instructions. Open WeatherGPT for details.",
            },
            "heatwave": {
                "title": "WeatherGPT Heat Alert",
                "body": "WeatherGPT Heat Alert! High temperatures ({temp_c}°C) expected in {location} ({window}). {mode_advice}",
            },
            "thunderstorm": {
                "title": "WeatherGPT Thunderstorm Warning",
                "body": "WeatherGPT Warning! Thunderstorm & lightning activity forecast in {location} ({window}). {mode_advice}",
            },
            "flood": {
                "title": "WeatherGPT Flood Risk Warning",
                "body": "WeatherGPT Warning! Elevated flood/waterlogging risk in {location} due to heavy rain. {mode_advice}",
            },
            "general_update": {
                "title": "WeatherGPT Weather Update",
                "body": "WeatherGPT Update for {location}: {temp_c}°C, {rain_prob}% rain probability, wind {wind_kmh} km/h. {mode_advice}",
            },
        },
        "te": {
            "high_wind": {
                "title": "WeatherGPT బలమైన గాలుల హెచ్చరిక",
                "body": "WeatherGPT హెచ్చరిక! {location} లో ({window}) బలమైన గాలులు ({wind_kmh} km/h) వీచే అవకాశం ఉంది. {mode_advice}",
            },
            "heavy_rain": {
                "title": "WeatherGPT భారీ వర్ష సూచన",
                "body": "WeatherGPT హెచ్చరిక! {location} లో ({window}) భారీ వర్షం ({rain_prob}% అవకాశం) కురిసే సూచన ఉంది. {mode_advice}",
            },
            "cyclone": {
                "title": "ముఖ్యమైన వాతావరణ హెచ్చరిక — తుఫాను",
                "body": "ముఖ్యమైన వాతావరణ హెచ్చరిక! {location} ప్రాంతానికి అధికారిక తుఫాను హెచ్చరిక జారీ చేయబడింది. దయచేసి స్థానిక విపత్తు నిర్వహణ అధికారుల సూచనలను పాటించండి.",
            },
            "heatwave": {
                "title": "WeatherGPT వడగాలుల హెచ్చరిక",
                "body": "WeatherGPT ఉష్ణోగ్రత హెచ్చరిక! {location} లో ({window}) అధిక ఉష్ణోగ్రత ({temp_c}°C) ఉండే అవకాశం ఉంది. {mode_advice}",
            },
            "thunderstorm": {
                "title": "WeatherGPT ఉరుములు మెరుపుల హెచ్చరిక",
                "body": "WeatherGPT హెచ్చరిక! {location} లో ({window}) ఉరుములు, పిడుగులతో కూడిన వర్షం పడే అవకాశం ఉంది. {mode_advice}",
            },
            "flood": {
                "title": "WeatherGPT వరద ముప్పు హెచ్చరిక",
                "body": "WeatherGPT హెచ్చరిక! {location} లో భారీ వర్షాల వల్ల నీరు నిలిచే/వరద ముప్పు ఉంది. {mode_advice}",
            },
            "general_update": {
                "title": "WeatherGPT వాతావరణ సమాచారం",
                "body": "{location} వాతావరణం: {temp_c}°C, వర్షం అవకాశం {rain_prob}%, గాలి {wind_kmh} km/h. {mode_advice}",
            },
        },
        "hi": {
            "high_wind": {
                "title": "WeatherGPT तेज़ हवा की चेतावनी",
                "body": "WeatherGPT अलर्ट! {location} में ({window}) तेज़ हवाएं ({wind_kmh} km/h) चलने की संभावना है। {mode_advice}",
            },
            "heavy_rain": {
                "title": "WeatherGPT भारी बारिश की चेतावनी",
                "body": "WeatherGPT चेतावनी! {location} में ({window}) भारी बारिश ({rain_prob}% संभावना) का पूर्वानुमान है। {mode_advice}",
            },
            "cyclone": {
                "title": "महत्वपूर्ण मौसम चेतावनी — चक्रवात",
                "body": "महत्वपूर्ण मौसम चेतावनी! {location} क्षेत्र के लिए आधिकारिक चक्रवात चेतावनी जारी की गई है। कृपया स्थानीय आपदा प्रबंधन अधिकारियों के निर्देशों का पालन करें।",
            },
            "heatwave": {
                "title": "WeatherGPT लू और गर्मी अलर्ट",
                "body": "WeatherGPT गर्मी अलर्ट! {location} में ({window}) अत्यधिक तापमान ({temp_c}°C) की संभावना है। {mode_advice}",
            },
            "thunderstorm": {
                "title": "WeatherGPT आंधी-तूफ़ान चेतावनी",
                "body": "WeatherGPT चेतावनी! {location} में ({window}) आंधी और बिजली गिरने की संभावना है। {mode_advice}",
            },
            "flood": {
                "title": "WeatherGPT जलभराव / बाढ़ चेतावनी",
                "body": "WeatherGPT चेतावनी! {location} में भारी बारिश से जलभराव या बाढ़ का जोखिम है। {mode_advice}",
            },
            "general_update": {
                "title": "WeatherGPT मौसम अपडेट",
                "body": "{location} मौसम: {temp_c}°C, बारिश की संभावना {rain_prob}%, हवा {wind_kmh} km/h। {mode_advice}",
            },
        },
        "ur": {
            "high_wind": {
                "title": "WeatherGPT تیز ہوا کی وارننگ",
                "body": "WeatherGPT الرٹ! {location} میں ({window}) تیز ہوائیں ({wind_kmh} km/h) چلنے کا امکان ہے۔ {mode_advice}",
            },
            "heavy_rain": {
                "title": "WeatherGPT شدید بارش کی وارننگ",
                "body": "WeatherGPT وارننگ! {location} میں ({window}) شدید بارش ({rain_prob}% امکان) متوقع ہے۔ {mode_advice}",
            },
            "cyclone": {
                "title": "اہم موسمی وارننگ — سمندری طوفان",
                "body": "اہم موسمی وارننگ! {location} کے لیے سرکاری سمندری طوفان کی وارننگ جاری کی گئی ہے۔ براہ کرم مقامی حکام کی ہدایات پر عمل کریں۔",
            },
            "heatwave": {
                "title": "WeatherGPT گرمی اور لُو کا الرٹ",
                "body": "WeatherGPT ہیٹ الرٹ! {location} میں ({window}) شدید گرمی ({temp_c}°C) متوقع ہے۔ {mode_advice}",
            },
            "thunderstorm": {
                "title": "WeatherGPT گرج چمک اور طوفان کی وارننگ",
                "body": "WeatherGPT وارننگ! {location} میں ({window}) گرج چمک اور آسمانی بجلی کا امکان ہے۔ {mode_advice}",
            },
            "flood": {
                "title": "WeatherGPT سیلاب کے خطرے کی وارننگ",
                "body": "WeatherGPT وارننگ! {location} میں شدید بارش کے باعث پانی جمع ہونے یا سیلاب کا خطرہ ہے۔ {mode_advice}",
            },
            "general_update": {
                "title": "WeatherGPT موسمی اپ ڈیٹ",
                "body": "{location} کا موسم: {temp_c}°C، بارش کا امکان {rain_prob}%، ہوا {wind_kmh} km/h۔ {mode_advice}",
            },
        },
    }

    MODE_ADVICE: Dict[str, Dict[str, str]] = {
        "en": {
            "farmer": "Farmers: Check field drainage, avoid spraying, and secure vulnerable crop materials.",
            "city": "City residents: Avoid waterlogged routes and plan outdoor travel carefully.",
        },
        "te": {
            "farmer": "రైతులు: పొలాల్లో నీటి పారుదల చూసుకోండి మరియు పిచికారీ పనులు వాయిదా వేయండి.",
            "city": "నగర ప్రజలు: ప్రయాణాల్లో జాగ్రత్తగా ఉండండి మరియు సురక్షిత ప్రాంతాల్లో ఉండండి.",
        },
        "hi": {
            "farmer": "किसान भाई: खेत की जलनिकासी जांचें, छिड़काव टालें और फसलों की सुरक्षा करें।",
            "city": "शहरवासी: यात्रा करते समय सावधानी बरतें और सुरक्षित स्थान पर रहें।",
        },
        "ur": {
            "farmer": "کسان حضرات: کھیتوں کی نکاسی آب چیک کریں، اسپرے مؤخر کریں اور فصلوں کی حفاظت کریں۔",
            "city": "شہری حضرات: سفر کے دوران احتیاط برتیں اور محفوظ راستے اختیار کریں۔",
        },
    }

    @classmethod
    def format_alert(
        cls,
        category: str,
        language: str,
        mode: str,
        location: str,
        temp_c: float = 30.0,
        rain_prob: float = 0.0,
        wind_kmh: float = 15.0,
        window: str = "upcoming hours",
        is_official: bool = False,
    ) -> Tuple[str, str]:
        lang = language if language in ("en", "te", "hi", "ur") else "en"
        cat = category if category in cls.TEMPLATES[lang] else "general_update"
        if cat == "cyclone" and not is_official:
            # Never label a forecast-only event as an official cyclone warning
            cat = "high_wind"

        target_mode = "farmer" if mode == "farmer" else "city"
        advice = cls.MODE_ADVICE[lang][target_mode]
        tpl = cls.TEMPLATES[lang][cat]
        title = tpl["title"]
        body = tpl["body"].format(
            location=location,
            temp_c=round(float(temp_c), 1),
            rain_prob=round(float(rain_prob)),
            wind_kmh=round(float(wind_kmh), 1),
            window=window,
            mode_advice=advice,
        )
        return title, body


class NotificationPreferenceService:
    """Manages contact details, OTP phone verification, explicit WhatsApp/SMS consent, and channel prefs."""

    @staticmethod
    def get_or_create_bundle(
        db: Session, user: User
    ) -> Tuple[UserContactDetails, NotificationConsent, NotificationPreferences, UserAlertPreference]:
        contact = db.query(UserContactDetails).filter(UserContactDetails.user_id == user.id).first()
        if not contact:
            contact = UserContactDetails(user_id=user.id)
            db.add(contact)

        consent = db.query(NotificationConsent).filter(NotificationConsent.user_id == user.id).first()
        if not consent:
            consent = NotificationConsent(user_id=user.id)
            db.add(consent)

        prefs = db.query(NotificationPreferences).filter(NotificationPreferences.user_id == user.id).first()
        if not prefs:
            prefs = NotificationPreferences(user_id=user.id)
            db.add(prefs)

        alert_prefs = db.query(UserAlertPreference).filter(UserAlertPreference.user_id == user.id).first()
        if not alert_prefs:
            alert_prefs = UserAlertPreference(
                user_id=user.id,
                monitored_locations=[user.default_location or "Hyderabad"],
            )
            db.add(alert_prefs)

        db.commit()
        db.refresh(contact)
        db.refresh(consent)
        db.refresh(prefs)
        db.refresh(alert_prefs)
        return contact, consent, prefs, alert_prefs

    @classmethod
    async def request_or_verify_phone(
        cls,
        db: Session,
        user: User,
        action: str,
        country_code: str,
        mobile_number: str,
        otp_code: Optional[str] = None,
        whatsapp_same: bool = True,
        whatsapp_number: Optional[str] = None,
        settings: Optional[Settings] = None,
    ) -> Dict[str, Any]:
        cfg = settings or get_settings()
        contact, _, _, _ = cls.get_or_create_bundle(db, user)
        normalized_mobile = _normalize_phone(country_code, mobile_number)
        normalized_wa = (
            normalized_mobile
            if whatsapp_same
            else (_normalize_phone(country_code, whatsapp_number) if whatsapp_number else normalized_mobile)
        )

        if action == "request_otp":
            otp = f"{secrets.randbelow(900000) + 100000}"
            contact.country_code = country_code
            contact.mobile_number = normalized_mobile
            contact.whatsapp_number = normalized_wa
            contact.is_mobile_verified = False
            contact.otp_code_hash = _hash_otp(user.id, normalized_mobile, otp, cfg.SECRET_KEY)
            contact.otp_expires_at = utcnow() + timedelta(minutes=10)
            contact.otp_attempts = 0
            contact.disconnected_at = None
            db.commit()

            sms_sent, delivery_status, _ = await SMSNotificationService.send_otp_sms(
                phone=normalized_mobile,
                otp=otp,
                settings=cfg,
            )
            is_dev = (cfg.ENVIRONMENT or "development").lower() != "production"
            return {
                "success": True,
                "action": "request_otp",
                "is_mobile_verified": False,
                "mobile_masked": mask_phone(normalized_mobile) or "",
                "sms_provider_configured": bool((cfg.SMS_API_KEY or "").strip()),
                "delivery_status": delivery_status,
                "message": (
                    f"Verification OTP dispatched via SMS to {mask_phone(normalized_mobile)}."
                    if sms_sent
                    else (
                        f"OTP generated in local test mode (SMS_API_KEY not configured). Preview code: {otp}"
                        if is_dev
                        else "SMS provider is not configured on the server; OTP cannot be delivered."
                    )
                ),
                "dev_preview_otp": otp if (is_dev and not sms_sent) else None,
            }

        # Verify OTP
        if not otp_code or not contact.otp_code_hash or not contact.otp_expires_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please request a fresh OTP code first.",
            )
        if contact.mobile_number != normalized_mobile:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Mobile number does not match the active OTP request.",
            )
        exp = contact.otp_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < utcnow():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="OTP has expired. Please request a new verification code.",
            )
        if contact.otp_attempts >= 5:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed OTP attempts. Please request a new code.",
            )

        expected_hash = _hash_otp(user.id, normalized_mobile, otp_code.strip(), cfg.SECRET_KEY)
        if not hmac.compare_digest(expected_hash, contact.otp_code_hash):
            contact.otp_attempts += 1
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid OTP verification code.",
            )

        contact.is_mobile_verified = True
        contact.verified_at = utcnow()
        contact.otp_code_hash = None
        contact.otp_attempts = 0
        contact.whatsapp_number = normalized_wa
        db.commit()
        return {
            "success": True,
            "action": "verify_otp",
            "is_mobile_verified": True,
            "mobile_masked": mask_phone(contact.mobile_number) or "",
            "sms_provider_configured": bool((cfg.SMS_API_KEY or "").strip()),
            "delivery_status": "verified",
            "message": "Mobile number verified successfully.",
            "dev_preview_otp": None,
        }

    @classmethod
    def connect_whatsapp(
        cls,
        db: Session,
        user: User,
        country_code: str,
        whatsapp_number: str,
        consent_given: bool,
        consent_text: str,
        enable_sms_alerts: Optional[bool] = None,
        enable_whatsapp_alerts: bool = True,
        client_ip: str = "",
    ) -> Dict[str, Any]:
        if not consent_given:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Explicit user opt-in consent is required before enabling WhatsApp notifications.",
            )

        contact, consent, prefs, _ = cls.get_or_create_bundle(db, user)
        if not contact.is_mobile_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please verify your mobile number via OTP before connecting WhatsApp alerts.",
            )

        normalized_wa = _normalize_phone(country_code, whatsapp_number)
        now = utcnow()
        contact.whatsapp_number = normalized_wa
        contact.is_whatsapp_connected = True
        contact.disconnected_at = None

        consent.whatsapp_opt_in = True
        if enable_sms_alerts is not None:
            consent.sms_opt_in = bool(enable_sms_alerts)
        consent.consent_text = consent_text.strip()
        consent.consent_ip = client_ip
        consent.consented_at = now
        consent.revoked_at = None

        prefs.whatsapp_enabled = bool(enable_whatsapp_alerts)
        if enable_sms_alerts is not None:
            prefs.sms_enabled = bool(enable_sms_alerts)

        db.commit()
        return {
            "connected": True,
            "whatsapp_masked": mask_phone(normalized_wa),
            "whatsapp_opt_in": consent.whatsapp_opt_in,
            "sms_opt_in": consent.sms_opt_in,
            "consented_at": consent.consented_at,
        }

    @classmethod
    def disconnect_phone(cls, db: Session, user: User) -> Dict[str, Any]:
        contact, consent, prefs, _ = cls.get_or_create_bundle(db, user)
        now = utcnow()
        contact.mobile_number = None
        contact.whatsapp_number = None
        contact.is_mobile_verified = False
        contact.is_whatsapp_connected = False
        contact.otp_code_hash = None
        contact.disconnected_at = now

        consent.sms_opt_in = False
        consent.whatsapp_opt_in = False
        consent.revoked_at = now

        prefs.sms_enabled = False
        prefs.whatsapp_enabled = False
        db.commit()
        return {
            "disconnected": True,
            "message": "Mobile and WhatsApp numbers disconnected and opt-in consent revoked.",
        }


class WhatsAppNotificationService:
    """Official Meta WhatsApp Cloud API notification sender."""

    @staticmethod
    async def send_message(
        recipient_phone: str,
        title: str,
        body: str,
        template_name: Optional[str] = None,
        language_code: str = "en_US",
        settings: Optional[Settings] = None,
    ) -> Tuple[str, Optional[str], Optional[str]]:
        cfg = settings or get_settings()
        token = (cfg.WHATSAPP_ACCESS_TOKEN or "").strip()
        phone_id = (cfg.WHATSAPP_PHONE_NUMBER_ID or "").strip()
        if not token or not phone_id:
            return (
                "skipped",
                None,
                "WhatsApp Cloud API credentials (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured.",
            )

        url = f"https://graph.facebook.com/{cfg.WHATSAPP_API_VERSION}/{phone_id}/messages"
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }
        to_number = recipient_phone.lstrip("+")

        if template_name:
            payload: Dict[str, Any] = {
                "messaging_product": "whatsapp",
                "to": to_number,
                "type": "template",
                "template": {
                    "name": template_name,
                    "language": {"code": language_code},
                    "components": [
                        {
                            "type": "body",
                            "parameters": [{"type": "text", "text": body[:1000]}],
                        }
                    ],
                },
            }
        else:
            payload = {
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": to_number,
                "type": "text",
                "text": {"preview_url": False, "body": f"*{title}*\n\n{body}"[:4000]},
            }

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                if resp.status_code in (200, 201):
                    data = resp.json()
                    msg_id = (data.get("messages") or [{}])[0].get("id")
                    return ("sent", msg_id, None)
                return ("failed", None, f"WhatsApp Cloud API HTTP {resp.status_code}: {resp.text[:250]}")
        except Exception as exc:
            return ("failed", None, f"WhatsApp Cloud API request error: {exc}")


class SMSNotificationService:
    """Official Indian SMS Gateway integration (MSG91 Flow API with DLT support)."""

    @staticmethod
    async def send_otp_sms(
        phone: str,
        otp: str,
        settings: Optional[Settings] = None,
    ) -> Tuple[bool, str, Optional[str]]:
        cfg = settings or get_settings()
        api_key = (cfg.SMS_API_KEY or "").strip()
        if not api_key:
            return (False, "unconfigured_test_mode", None)

        url = "https://control.msg91.com/api/v5/flow/"
        headers = {
            "authkey": api_key,
            "Content-Type": "application/json",
            "accept": "application/json",
        }
        payload: Dict[str, Any] = {
            "template_id": cfg.SMS_DLT_TE_ID,
            "sender": cfg.SMS_SENDER_ID,
            "short_url": "0",
            "mobiles": phone.lstrip("+"),
            "var1": otp,
        }
        if cfg.SMS_DLT_ENTITY_ID:
            payload["DLT_PE_ID"] = cfg.SMS_DLT_ENTITY_ID

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                if resp.status_code == 200 and resp.json().get("type") == "success":
                    return (True, "sent", resp.json().get("message"))
                return (False, "failed", None)
        except Exception:
            return (False, "failed", None)

    @staticmethod
    async def send_alert_sms(
        recipient_phone: str,
        message: str,
        settings: Optional[Settings] = None,
    ) -> Tuple[str, Optional[str], Optional[str]]:
        cfg = settings or get_settings()
        api_key = (cfg.SMS_API_KEY or "").strip()
        if not api_key:
            return (
                "skipped",
                None,
                "SMS_API_KEY is not configured on the backend server.",
            )

        url = "https://control.msg91.com/api/v5/flow/"
        headers = {
            "authkey": api_key,
            "Content-Type": "application/json",
            "accept": "application/json",
        }
        payload: Dict[str, Any] = {
            "template_id": cfg.SMS_DLT_TE_ID,
            "sender": cfg.SMS_SENDER_ID,
            "short_url": "0",
            "mobiles": recipient_phone.lstrip("+"),
            "var1": message[:160],
        }
        if cfg.SMS_DLT_ENTITY_ID:
            payload["DLT_PE_ID"] = cfg.SMS_DLT_ENTITY_ID

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                data = resp.json() if resp.content else {}
                if resp.status_code in (200, 201) and data.get("type") == "success":
                    return ("sent", data.get("message"), None)
                return ("failed", None, f"SMS provider HTTP {resp.status_code}: {resp.text[:250]}")
        except Exception as exc:
            return ("failed", None, f"SMS request error: {exc}")


class PushNotificationService:
    """Routes mobile (Expo Android/iOS) and web PWA (FCM) push notifications."""

    @staticmethod
    async def send_push(
        db: Session,
        user: User,
        title: str,
        body: str,
        payload: Dict[str, Any],
    ) -> Tuple[str, Optional[str], Optional[str]]:
        mobile_tokens = (
            db.query(DevicePushToken)
            .filter(DevicePushToken.user_id == user.id, DevicePushToken.is_active.is_(True))
            .all()
        )
        web_subs = (
            db.query(WebPushSubscription)
            .filter(WebPushSubscription.user_id == user.id, WebPushSubscription.is_active.is_(True))
            .all()
        )
        if not mobile_tokens and not web_subs:
            return ("skipped", None, "No active Android, iOS, or Web Push device tokens registered.")

        mobile_sent = await send_expo_push(mobile_tokens, title, body, payload, db) if mobile_tokens else 0
        web_sent = await send_fcm_web_push(web_subs, title, body, payload, db) if web_subs else 0
        total = mobile_sent + web_sent
        if total > 0:
            return ("sent", f"push_{total}_devices", None)
        return ("failed", None, "Push provider credentials unconfigured or delivery rejected by device gateway.")


class NotificationDeliveryService:
    """Central multi-channel delivery service with priority routing and strict duplicate prevention."""

    PRIORITY_TO_SEVERITY = {
        "LEVEL_1": "LOW",
        "LEVEL_2": "MODERATE",
        "LEVEL_3": "HIGH",
        "LEVEL_4": "SEVERE",
    }

    @classmethod
    async def dispatch_alert(
        cls,
        db: Session,
        user: User,
        event_key: str,
        category: str,
        priority_level: str,
        location: str,
        temp_c: float = 30.0,
        rain_prob: float = 0.0,
        wind_kmh: float = 15.0,
        window: str = "upcoming hours",
        is_official: bool = False,
        mode: Optional[str] = None,
        language_override: Optional[str] = None,
        requested_channels: Optional[List[str]] = None,
        lead_hours: int = 0,
        settings: Optional[Settings] = None,
    ) -> Dict[str, Any]:
        cfg = settings or get_settings()
        contact, consent, prefs, alert_prefs = NotificationPreferenceService.get_or_create_bundle(db, user)

        # Ensure WeatherAlertEvent row exists once per event_key
        event_row = db.query(WeatherAlertEvent).filter(WeatherAlertEvent.event_key == event_key).first()
        if not event_row:
            event_row = WeatherAlertEvent(
                event_key=event_key,
                location_name=location,
                category=category,
                priority_level=priority_level,
                is_official=is_official,
                mode_target=mode or ("farmer" if (user.role or "consumer") == "farmer" else "city"),
                lead_hours=lead_hours,
                measurements_json={
                    "temperature_c": temp_c,
                    "rain_probability": rain_prob,
                    "wind_speed_kmh": wind_kmh,
                },
            )
            db.add(event_row)
            db.flush()

        lang = language_override or user.preferred_language or "en"
        resolved_mode = mode or ("farmer" if (user.role or "consumer") == "farmer" else "city")
        title, body = MultilingualNotificationFormatter.format_alert(
            category=category,
            language=lang,
            mode=resolved_mode,
            location=location,
            temp_c=temp_c,
            rain_prob=rain_prob,
            wind_kmh=wind_kmh,
            window=window,
            is_official=is_official,
        )

        # Determine eligible channels by explicit request or Priority Level + Consent + Preferences
        if requested_channels is not None:
            channels = list(dict.fromkeys(requested_channels))
        else:
            channels = ["in_app"]
            if prefs.push_enabled and consent.push_opt_in and alert_prefs.browser_notifications:
                channels.append("push")
            if priority_level in ("LEVEL_2", "LEVEL_3", "LEVEL_4"):
                channels.append("whatsapp")
            if priority_level in ("LEVEL_3", "LEVEL_4"):
                channels.append("sms")

        severity = cls.PRIORITY_TO_SEVERITY.get(priority_level, "MODERATE")
        history_row = (
            db.query(NotificationHistory)
            .filter(NotificationHistory.idempotency_key == f"{user.id}:{event_key}")
            .first()
        )
        if not history_row:
            history_row = NotificationHistory(
                user_id=user.id,
                channel=",".join(channels),
                priority=severity,
                title=title,
                message=body,
                severity=severity,
                delivery_status="processing",
                idempotency_key=f"{user.id}:{event_key}",
                payload={
                    "category": category,
                    "priority_level": priority_level,
                    "location": location,
                    "mode": resolved_mode,
                    "language": lang,
                    "is_official": is_official,
                    "route": "/alerts",
                },
                is_read=False,
                sent_at=utcnow(),
            )
            db.add(history_row)
            db.flush()

        delivery_results: List[Dict[str, Any]] = []
        for ch in channels:
            # Strict duplicate prevention per (user_id, event_key, channel)
            existing_delivery = (
                db.query(NotificationDeliveryStatus)
                .filter(
                    NotificationDeliveryStatus.user_id == user.id,
                    NotificationDeliveryStatus.event_key == event_key,
                    NotificationDeliveryStatus.channel == ch,
                )
                .first()
            )
            if existing_delivery:
                delivery_results.append(
                    {
                        "channel": ch,
                        "status": "deduplicated",
                        "provider_name": existing_delivery.provider_name,
                        "provider_message_id": existing_delivery.provider_message_id,
                    }
                )
                continue

            if ch == "in_app":
                rec = NotificationDeliveryStatus(
                    notification_id=history_row.id,
                    user_id=user.id,
                    event_key=event_key,
                    channel="in_app",
                    provider_name="in_app",
                    status="delivered",
                    delivered_at=utcnow(),
                )
                db.add(rec)
                delivery_results.append({"channel": "in_app", "status": "delivered", "provider_name": "in_app"})

            elif ch == "whatsapp":
                if not (contact.is_mobile_verified and contact.is_whatsapp_connected and consent.whatsapp_opt_in and prefs.whatsapp_enabled and contact.whatsapp_number):
                    reason = "WhatsApp alerts require verified mobile, explicit opt-in consent, and WhatsApp channel enabled."
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="whatsapp",
                        provider_name="whatsapp_cloud_api",
                        status="skipped",
                        error_detail=reason,
                        recipient_masked=mask_phone(contact.whatsapp_number),
                    )
                    db.add(rec)
                    delivery_results.append({"channel": "whatsapp", "status": "skipped", "error_detail": reason})
                else:
                    st, msg_id, err = await WhatsAppNotificationService.send_message(
                        recipient_phone=contact.whatsapp_number,
                        title=title,
                        body=body,
                        settings=cfg,
                    )
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="whatsapp",
                        provider_name="whatsapp_cloud_api",
                        provider_message_id=msg_id,
                        status=st,
                        error_detail=err,
                        recipient_masked=mask_phone(contact.whatsapp_number),
                    )
                    db.add(rec)
                    delivery_results.append(
                        {"channel": "whatsapp", "status": st, "provider_message_id": msg_id, "error_detail": err}
                    )

            elif ch == "sms":
                if not (contact.is_mobile_verified and consent.sms_opt_in and prefs.sms_enabled and contact.mobile_number):
                    reason = "SMS alerts require verified mobile number, explicit SMS opt-in consent, and SMS enabled."
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="sms",
                        provider_name=cfg.SMS_PROVIDER,
                        status="skipped",
                        error_detail=reason,
                        recipient_masked=mask_phone(contact.mobile_number),
                    )
                    db.add(rec)
                    delivery_results.append({"channel": "sms", "status": "skipped", "error_detail": reason})
                else:
                    st, msg_id, err = await SMSNotificationService.send_alert_sms(
                        recipient_phone=contact.mobile_number,
                        message=body,
                        settings=cfg,
                    )
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="sms",
                        provider_name=cfg.SMS_PROVIDER,
                        provider_message_id=msg_id,
                        status=st,
                        error_detail=err,
                        recipient_masked=mask_phone(contact.mobile_number),
                    )
                    db.add(rec)
                    delivery_results.append(
                        {"channel": "sms", "status": st, "provider_message_id": msg_id, "error_detail": err}
                    )

            elif ch == "push":
                if not (prefs.push_enabled and consent.push_opt_in):
                    reason = "Mobile/Web Push notifications are disabled in preferences."
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="push",
                        provider_name="fcm_expo",
                        status="skipped",
                        error_detail=reason,
                    )
                    db.add(rec)
                    delivery_results.append({"channel": "push", "status": "skipped", "error_detail": reason})
                else:
                    st, msg_id, err = await PushNotificationService.send_push(
                        db=db,
                        user=user,
                        title=title,
                        body=body,
                        payload={
                            "category": category,
                            "priority_level": priority_level,
                            "location": location,
                            "route": "/alerts",
                        },
                    )
                    rec = NotificationDeliveryStatus(
                        notification_id=history_row.id,
                        user_id=user.id,
                        event_key=event_key,
                        channel="push",
                        provider_name="fcm_expo",
                        provider_message_id=msg_id,
                        status=st,
                        error_detail=err,
                    )
                    db.add(rec)
                    delivery_results.append({"channel": "push", "status": st, "error_detail": err})

        sent_or_delivered = any(r["status"] in ("sent", "delivered") for r in delivery_results)
        history_row.delivery_status = "delivered" if sent_or_delivered else "recorded"
        db.commit()

        return {
            "notification_id": history_row.id,
            "event_key": event_key,
            "title": title,
            "message": body,
            "category": category,
            "priority_level": priority_level,
            "deliveries": delivery_results,
        }

    @staticmethod
    def update_provider_delivery_status(
        db: Session,
        provider_message_id: str,
        new_status: str,
        error_detail: Optional[str] = None,
    ) -> int:
        rows = (
            db.query(NotificationDeliveryStatus)
            .filter(NotificationDeliveryStatus.provider_message_id == provider_message_id)
            .all()
        )
        now = utcnow()
        updated = 0
        for row in rows:
            row.status = new_status
            if new_status in ("delivered", "read"):
                row.delivered_at = row.delivered_at or now
            if error_detail:
                row.error_detail = error_detail[:400]
            updated += 1
        if updated:
            db.commit()
        return updated


class WeatherAlertScheduler:
    """Evaluates forecast metrics + official warnings for Farmer & City modes across lead windows."""

    @staticmethod
    async def evaluate_and_dispatch(
        db: Session,
        user: User,
        weather_bundle: Dict[str, Any],
        official_warnings: Optional[List[Dict[str, Any]]] = None,
        mode_override: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        _, _, prefs, alert_prefs = NotificationPreferenceService.get_or_create_bundle(db, user)
        cur = weather_bundle.get("current") or {}
        hourly = weather_bundle.get("hourly") or []
        loc = cur.get("location_name") or user.default_location or "Hyderabad"
        mode = mode_override or ("farmer" if (user.role or "consumer") == "farmer" else "city")

        candidates: List[Dict[str, Any]] = []
        day_bucket = utcnow().strftime("%Y%m%d")

        # 1. LEVEL 4 — Official Government Severe / Cyclone Warnings (NEVER from wind alone)
        for w in (official_warnings or []):
            text = f"{w.get('category', '')} {w.get('title', '')} {w.get('description', '')}".lower()
            is_cyclone = any(word in text for word in ("cyclone", "hurricane", "typhoon"))
            cat = "cyclone" if is_cyclone else "flood" if "flood" in text else "thunderstorm"
            candidates.append(
                {
                    "event_key": f"official:{loc.lower()}:{cat}:{day_bucket}",
                    "category": cat,
                    "priority_level": "LEVEL_4",
                    "temp_c": cur.get("temperature_c") or 29.0,
                    "rain_prob": cur.get("rain_probability") or 80.0,
                    "wind_kmh": cur.get("wind_speed_kmh") or 60.0,
                    "window": "official active bulletin",
                    "is_official": True,
                    "lead_hours": 0,
                }
            )

        # 2. Forecast Advance Warning Horizon Checks (24h, 12h, 6h, 3h, 0h)
        max_lead = max(prefs.advance_warning_hours or [24])
        slice_hours = hourly[: min(len(hourly), max(1, max_lead + 1))]
        max_rain_prob = max([float(h.get("rain_probability") or 0) for h in slice_hours] + [float(cur.get("rain_probability") or 0)])
        max_wind = max([float(h.get("wind_speed_kmh") or 0) for h in slice_hours] + [float(cur.get("wind_speed_kmh") or 0)])
        max_temp = max([float(h.get("temperature_c") or -99) for h in slice_hours] + [float(cur.get("temperature_c") or 25)])
        has_thunder = any(int(h.get("weather_code") or 0) >= 95 for h in slice_hours) or int(cur.get("weather_code") or 0) >= 95

        rain_thresh = alert_prefs.rain_prob_threshold or 60.0
        wind_thresh = alert_prefs.wind_speed_threshold_kmh or 40.0
        temp_thresh = alert_prefs.temperature_threshold_c or 39.0

        allowed_cats = set(prefs.farmer_categories if mode == "farmer" else prefs.city_categories)

        if max_rain_prob >= rain_thresh and "heavy_rain" in allowed_cats:
            candidates.append(
                {
                    "event_key": f"rain:{loc.lower()}:{mode}:{day_bucket}",
                    "category": "heavy_rain",
                    "priority_level": "LEVEL_3" if max_rain_prob >= 75 else "LEVEL_2",
                    "temp_c": max_temp,
                    "rain_prob": max_rain_prob,
                    "wind_kmh": max_wind,
                    "window": f"next {max_lead} hours",
                    "is_official": False,
                    "lead_hours": max_lead,
                }
            )

        if max_wind >= wind_thresh and "strong_wind" in allowed_cats:
            candidates.append(
                {
                    "event_key": f"wind:{loc.lower()}:{mode}:{day_bucket}",
                    "category": "high_wind",
                    "priority_level": "LEVEL_3" if max_wind >= 55 else "LEVEL_2",
                    "temp_c": max_temp,
                    "rain_prob": max_rain_prob,
                    "wind_kmh": max_wind,
                    "window": f"next {max_lead} hours",
                    "is_official": False,
                    "lead_hours": max_lead,
                }
            )

        if max_temp >= temp_thresh and "extreme_heat" in allowed_cats:
            candidates.append(
                {
                    "event_key": f"heat:{loc.lower()}:{mode}:{day_bucket}",
                    "category": "heatwave",
                    "priority_level": "LEVEL_3" if max_temp >= 42 else "LEVEL_2",
                    "temp_c": max_temp,
                    "rain_prob": max_rain_prob,
                    "wind_kmh": max_wind,
                    "window": "12 PM to 4 PM",
                    "is_official": False,
                    "lead_hours": min(12, max_lead),
                }
            )

        if has_thunder and "thunderstorm" in allowed_cats:
            candidates.append(
                {
                    "event_key": f"thunder:{loc.lower()}:{mode}:{day_bucket}",
                    "category": "thunderstorm",
                    "priority_level": "LEVEL_3",
                    "temp_c": max_temp,
                    "rain_prob": max_rain_prob,
                    "wind_kmh": max_wind,
                    "window": f"next {max_lead} hours",
                    "is_official": False,
                    "lead_hours": 3,
                }
            )

        dispatched = []
        for cand in candidates:
            res = await NotificationDeliveryService.dispatch_alert(
                db=db,
                user=user,
                event_key=cand["event_key"],
                category=cand["category"],
                priority_level=cand["priority_level"],
                location=loc,
                temp_c=cand["temp_c"],
                rain_prob=cand["rain_prob"],
                wind_kmh=cand["wind_kmh"],
                window=cand["window"],
                is_official=cand["is_official"],
                mode=mode,
                lead_hours=cand["lead_hours"],
            )
            dispatched.append(res)
        return dispatched
