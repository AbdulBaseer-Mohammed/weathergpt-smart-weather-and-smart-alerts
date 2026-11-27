import smtplib
from email.message import EmailMessage
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import NotificationHistory, User, UserAlertPreference, WeatherAlert


def dispatch_notifications_for_alert(
    db: Session,
    user: User,
    alert: WeatherAlert,
    prefs: Optional[UserAlertPreference],
) -> int:
    """Create in-app, browser-queued, and optional SMTP email notifications for an alert."""
    sent_count = 0

    if not prefs or prefs.in_app_notifications:
        db.add(
            NotificationHistory(
                user_id=user.id,
                alert_id=alert.id,
                channel="in_app",
                title=alert.title,
                message=alert.description,
                severity=alert.severity,
                is_read=False,
            )
        )
        sent_count += 1

    if prefs and prefs.browser_notifications:
        db.add(
            NotificationHistory(
                user_id=user.id,
                alert_id=alert.id,
                channel="browser",
                title=alert.title,
                message=alert.description,
                severity=alert.severity,
                is_read=False,
            )
        )
        sent_count += 1

    if prefs and prefs.email_notifications:
        email_sent = _send_smtp_email(
            to_email=user.email,
            subject=f"[WeatherGPT {alert.severity}] {alert.title}",
            body=(
                f"{alert.title}\n"
                f"Location: {alert.location_name}\n"
                f"Severity: {alert.severity}\n"
                f"Source: {alert.issuing_source}\n\n"
                f"{alert.description}\n\n"
                f"Precautions:\n" + "\n".join(f"- {p}" for p in (alert.precautions or []))
            ),
        )
        if email_sent:
            db.add(
                NotificationHistory(
                    user_id=user.id,
                    alert_id=alert.id,
                    channel="email",
                    title=alert.title,
                    message=f"Email sent to {user.email}",
                    severity=alert.severity,
                    is_read=True,
                )
            )
            sent_count += 1

    return sent_count


def _send_smtp_email(to_email: str, subject: str, body: str) -> bool:
    settings = get_settings()
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        msg.set_content(body)

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=8) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        return False
