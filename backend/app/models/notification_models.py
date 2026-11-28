from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserContactDetails(Base):
    """Stores user phone & WhatsApp contact details with OTP verification metadata."""

    __tablename__ = "user_contact_details"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    country_code = Column(String(10), default="+91", nullable=False)
    mobile_number = Column(String(30), nullable=True, index=True)
    whatsapp_number = Column(String(30), nullable=True, index=True)
    is_mobile_verified = Column(Boolean, default=False, nullable=False)
    is_whatsapp_connected = Column(Boolean, default=False, nullable=False)
    otp_code_hash = Column(String(128), nullable=True)
    otp_expires_at = Column(DateTime(timezone=True), nullable=True)
    otp_attempts = Column(Integer, default=0, nullable=False)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    disconnected_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class NotificationConsent(Base):
    """Explicit opt-in consent ledger required before sending WhatsApp, SMS, or push alerts."""

    __tablename__ = "notification_consent"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    sms_opt_in = Column(Boolean, default=False, nullable=False)
    whatsapp_opt_in = Column(Boolean, default=False, nullable=False)
    whatsapp_security_opt_in = Column(Boolean, default=False, nullable=False)
    push_opt_in = Column(Boolean, default=True, nullable=False)
    sound_opt_in = Column(Boolean, default=True, nullable=False)
    consent_text = Column(Text, default="", nullable=False)
    consent_ip = Column(String(64), default="", nullable=False)
    consented_at = Column(DateTime(timezone=True), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class NotificationPreferences(Base):
    """Multi-channel notification preferences, advance warning hours, sound & Farmer/City categories."""

    __tablename__ = "notification_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    sms_enabled = Column(Boolean, default=False, nullable=False)
    whatsapp_enabled = Column(Boolean, default=False, nullable=False)
    whatsapp_security_enabled = Column(Boolean, default=False, nullable=False)
    push_enabled = Column(Boolean, default=True, nullable=False)
    sound_enabled = Column(Boolean, default=True, nullable=False)
    sound_volume = Column(Integer, default=70, nullable=False)
    critical_sound_only = Column(Boolean, default=False, nullable=False)
    voice_announcement_enabled = Column(Boolean, default=False, nullable=False)
    advance_warning_hours = Column(JSON, default=lambda: [24, 12, 6, 3, 0], nullable=False)
    farmer_mode_enabled = Column(Boolean, default=True, nullable=False)
    farmer_categories = Column(
        JSON,
        default=lambda: ["heavy_rain", "strong_wind", "cyclone", "thunderstorm", "lightning", "extreme_heat", "flood"],
        nullable=False,
    )
    city_mode_enabled = Column(Boolean, default=True, nullable=False)
    city_categories = Column(
        JSON,
        default=lambda: ["strong_wind", "heavy_rain", "extreme_heat", "thunderstorm", "flood", "official_severe"],
        nullable=False,
    )
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class WeatherAlertEvent(Base):
    """Tracked weather alert events used for early-warning generation and deduplication."""

    __tablename__ = "weather_alert_events"

    id = Column(Integer, primary_key=True, index=True)
    event_key = Column(String(180), unique=True, nullable=False, index=True)
    location_name = Column(String(150), nullable=False, index=True)
    category = Column(String(60), nullable=False)
    priority_level = Column(String(20), nullable=False, index=True)  # LEVEL_1..LEVEL_4
    is_official = Column(Boolean, default=False, nullable=False)
    mode_target = Column(String(20), default="all", nullable=False)  # farmer | city | all
    lead_hours = Column(Integer, default=0, nullable=False)
    measurements_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class NotificationDeliveryStatus(Base):
    """Per-channel delivery ledger with idempotency constraints and masked PII."""

    __tablename__ = "notification_delivery_status"
    __table_args__ = (
        UniqueConstraint("user_id", "event_key", "channel", name="uq_delivery_user_event_channel"),
    )

    id = Column(Integer, primary_key=True, index=True)
    notification_id = Column(
        Integer, ForeignKey("notification_history.id", ondelete="SET NULL"), nullable=True, index=True
    )
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_key = Column(String(180), nullable=False, index=True)
    channel = Column(String(30), nullable=False, index=True)  # whatsapp | sms | push | in_app
    provider_name = Column(String(50), nullable=False)  # whatsapp_cloud_api | msg91 | expo | fcm | in_app
    provider_message_id = Column(String(180), nullable=True, index=True)
    status = Column(String(30), default="queued", nullable=False, index=True)  # queued|sent|delivered|read|failed|skipped
    error_detail = Column(String(400), nullable=True)
    recipient_masked = Column(String(60), nullable=True)
    attempt_count = Column(Integer, default=1, nullable=False)
    sent_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    delivered_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


Index("ix_delivery_status_user_sent", NotificationDeliveryStatus.user_id, NotificationDeliveryStatus.sent_at)
