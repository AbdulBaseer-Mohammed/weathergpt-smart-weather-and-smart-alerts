import logging
import smtplib
from email.message import EmailMessage
from typing import Dict, Optional, Tuple

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


def _build_reset_email_content(
    reset_url: str,
    language: str = "en",
    expire_minutes: int = 15,
) -> Tuple[str, str, str]:
    lang = language if language in ("en", "hi", "te", "ur") else "en"
    if lang == "hi":
        subject = "WeatherGPT – पासवर्ड रीसेट अनुरोध"
        text = (
            "नमस्ते,\n\n"
            "हमें आपके WeatherGPT खाते का पासवर्ड रीसेट करने का अनुरोध मिला है।\n\n"
            f"नया पासवर्ड बनाने के लिए नीचे दिए गए सुरक्षित लिंक पर क्लिक करें:\n{reset_url}\n\n"
            f"यह लिंक {expire_minutes} मिनट में समाप्त हो जाएगा और केवल एक बार उपयोग किया जा सकता है।\n\n"
            "यदि आपने यह अनुरोध नहीं किया है, तो आप इस ईमेल को अनदेखा कर सकते हैं।\n\n"
            "सादर,\nWeatherGPT सुरक्षा टीम"
        )
        rtl = False
    elif lang == "te":
        subject = "WeatherGPT – పాస్‌వర్డ్ రీసెట్ అభ్యర్థన"
        text = (
            "నమస్కారం,\n\n"
            "మీ WeatherGPT ఖాతా పాస్‌వర్డ్‌ను రీసెట్ చేయమని అభ్యర్థన వచ్చింది.\n\n"
            f"కొత్త పాస్‌వర్డ్ సెట్ చేయడానికి ఈ సురక్షిత లింక్‌పై క్లిక్ చేయండి:\n{reset_url}\n\n"
            f"ఈ లింక్ {expire_minutes} నిమిషాల్లో గడువు ముగుస్తుంది మరియు ఒకసారి మాత్రమే ఉపయోగించబడుతుంది.\n\n"
            "మీరు ఈ మార్పును అభ్యర్థించకపోతే, ఈ ఇమెయిల్‌ను విస్మరించండి.\n\n"
            "ఇట్లు,\nWeatherGPT భద్రతా బృందం"
        )
        rtl = False
    elif lang == "ur":
        subject = "WeatherGPT – پاس ورڈ ری سیٹ کی درخواست"
        text = (
            "السلام علیکم،\n\n"
            "ہمیں آپ کے WeatherGPT اکاؤنٹ کا پاس ورڈ تبدیل کرنے کی درخواست موصول ہوئی ہے۔\n\n"
            f"نیا پاس ورڈ بنانے کے لیے نیچے دیے گئے محفوظ لنک پر کلک کریں:\n{reset_url}\n\n"
            f"یہ لنک {expire_minutes} منٹ میں ختم ہو جائے گا اور صرف ایک بار استعمال کیا جا سکتا ہے۔\n\n"
            "اگر آپ نے یہ درخواست نہیں کی تو آپ اس ای میل کو نظر انداز کر سکتے ہیں۔\n\n"
            "خیر اندیش،\nWeatherGPT سیکیورٹی ٹیم"
        )
        rtl = True
    else:
        subject = "WeatherGPT – Password Reset Request"
        text = (
            "Hello,\n\n"
            "We received a request to reset your WeatherGPT account password.\n\n"
            "Click the secure link below to create a new password:\n\n"
            f"[Reset My Password]: {reset_url}\n\n"
            f"This link expires in {expire_minutes} minutes and can only be used once.\n\n"
            "If you did not request this change, you can ignore this email.\n\n"
            "Regards,\nWeatherGPT Security Team."
        )
        rtl = False

    dir_attr = ' dir="rtl"' if rtl else ""
    html = (
        f'<div{dir_attr} style="font-family:Arial,sans-serif;background:#F2F6F3;padding:24px;color:#193D31;">'
        '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE7E0;border-radius:16px;padding:24px;">'
        f'<h2 style="margin:0 0 12px;color:#238B62;">WeatherGPT</h2>'
        f'<p style="white-space:pre-line;line-height:1.6;">{text.replace(reset_url, "")}</p>'
        f'<p style="margin:20px 0;"><a href="{reset_url}" '
        'style="display:inline-block;background:#238B62;color:#FFFFFF;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">'
        'Reset My Password</a></p>'
        '<p style="font-size:12px;color:#64766C;">WeatherGPT Security Team</p>'
        "</div></div>"
    )
    return subject, text, html


def _build_password_changed_email_content(
    timestamp_str: str,
    language: str = "en",
) -> Tuple[str, str, str]:
    lang = language if language in ("en", "hi", "te", "ur") else "en"
    if lang == "hi":
        subject = "WeatherGPT – पासवर्ड सफलतापूर्वक बदला गया"
        text = (
            "नमस्ते,\n\n"
            f"आपके WeatherGPT खाते का पासवर्ड सफलतापूर्वक बदल दिया गया है ({timestamp_str})।\n\n"
            "सभी मौजूदा सक्रिय सत्र सुरक्षित रूप से समाप्त कर दिए गए हैं।\n"
            "यदि आपने यह परिवर्तन नहीं किया है, तो कृपया तुरंत अपना खाता सुरक्षित करें और सहायता से संपर्क करें।\n\n"
            "WeatherGPT सुरक्षा टीम"
        )
        rtl = False
    elif lang == "te":
        subject = "WeatherGPT – పాస్‌వర్డ్ విజయవంతంగా మార్చబడింది"
        text = (
            "నమస్కారం,\n\n"
            f"మీ WeatherGPT ఖాతా పాస్‌వర్డ్ విజయవంతంగా మార్చబడింది ({timestamp_str}).\n\n"
            "గత లాగిన్ సెషన్లన్నీ భద్రతాపరంగా ముగించబడ్డాయి.\n"
            "ఈ మార్పు మీరు చేయకపోతే, వెంటనే మీ ఖాతాను భద్రపరచండి మరియు మద్దతు బృందాన్ని సంప్రదించండి.\n\n"
            "WeatherGPT భద్రతా బృందం"
        )
        rtl = False
    elif lang == "ur":
        subject = "WeatherGPT – پاس ورڈ کامیابی سے تبدیل ہو گیا"
        text = (
            "السلام علیکم،\n\n"
            f"آپ کے WeatherGPT اکاؤنٹ کا پاس ورڈ کامیابی سے تبدیل کر دیا گیا ہے ({timestamp_str})۔\n\n"
            "سیکیورٹی کے لیے تمام پرانے سیشن ختم کر دیے گئے ہیں۔\n"
            "اگر یہ تبدیلی آپ نے نہیں کی تو فوراً اپنا اکاؤنٹ محفوظ بنائیں اور سپورٹ سے رابطہ کریں۔\n\n"
            "WeatherGPT سیکیورٹی ٹیم"
        )
        rtl = True
    else:
        subject = "WeatherGPT – Password Changed Successfully"
        text = (
            "Hello,\n\n"
            f"Your WeatherGPT account password was successfully changed at {timestamp_str}.\n\n"
            "For your protection, previously active sessions have been signed out.\n"
            "If you did not make this change, please secure your account immediately and contact WeatherGPT support.\n\n"
            "Regards,\nWeatherGPT Security Team."
        )
        rtl = False

    dir_attr = ' dir="rtl"' if rtl else ""
    html = (
        f'<div{dir_attr} style="font-family:Arial,sans-serif;background:#F2F6F3;padding:24px;color:#193D31;">'
        '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE7E0;border-radius:16px;padding:24px;">'
        '<h2 style="margin:0 0 12px;color:#238B62;">WeatherGPT Security Alert</h2>'
        f'<p style="white-space:pre-line;line-height:1.6;">{text}</p>'
        "</div></div>"
    )
    return subject, text, html


class EmailService:
    """Configurable transactional email service (SMTP TLS/SSL or Resend HTTPS API)."""

    @staticmethod
    def send_email(
        to_email: str,
        subject: str,
        text_body: str,
        html_body: Optional[str] = None,
        settings: Optional[Settings] = None,
    ) -> Tuple[bool, str, Optional[str]]:
        cfg = settings or get_settings()
        provider = (cfg.EMAIL_PROVIDER or "smtp").strip().lower()
        sender = cfg.resolved_email_from

        if provider == "resend":
            api_key = (cfg.RESEND_API_KEY or "").strip()
            if not api_key:
                return (False, "unconfigured", "RESEND_API_KEY is not configured.")
            try:
                payload: Dict[str, object] = {
                    "from": sender,
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                }
                if html_body:
                    payload["html"] = html_body
                resp = httpx.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json=payload,
                    timeout=10.0,
                )
                if resp.status_code in (200, 201):
                    return (True, "sent", None)
                return (False, "failed", f"Resend HTTP {resp.status_code}")
            except Exception as exc:
                logger.warning("Resend email delivery failed: %s", exc)
                return (False, "failed", str(exc))

        host = cfg.resolved_email_host
        user = cfg.resolved_email_username
        password = cfg.resolved_email_password
        port = cfg.resolved_email_port

        if not host:
            return (False, "unconfigured", "EMAIL_HOST / SMTP_HOST is not configured.")

        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = sender
            msg["To"] = to_email
            msg.set_content(text_body)
            if html_body:
                msg.add_alternative(html_body, subtype="html")

            if port == 465:
                with smtplib.SMTP_SSL(host, port, timeout=10) as server:
                    if user and password:
                        server.login(user, password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(host, port, timeout=10) as server:
                    if cfg.EMAIL_USE_TLS:
                        server.starttls()
                    if user and password:
                        server.login(user, password)
                    server.send_message(msg)
            return (True, "sent", None)
        except Exception as exc:
            logger.warning("SMTP email delivery failed: %s", exc)
            return (False, "failed", str(exc))

    @classmethod
    def send_password_reset_email(
        cls,
        to_email: str,
        reset_url: str,
        language: str = "en",
        expire_minutes: int = 15,
        settings: Optional[Settings] = None,
    ) -> Tuple[bool, str, Optional[str]]:
        subject, text_body, html_body = _build_reset_email_content(
            reset_url=reset_url,
            language=language,
            expire_minutes=expire_minutes,
        )
        return cls.send_email(
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            settings=settings,
        )

    @classmethod
    def send_password_changed_email(
        cls,
        to_email: str,
        timestamp_str: str,
        language: str = "en",
        settings: Optional[Settings] = None,
    ) -> Tuple[bool, str, Optional[str]]:
        subject, text_body, html_body = _build_password_changed_email_content(
            timestamp_str=timestamp_str,
            language=language,
        )
        return cls.send_email(
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            settings=settings,
        )
