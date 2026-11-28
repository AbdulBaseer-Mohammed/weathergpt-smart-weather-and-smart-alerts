from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(150), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    preferred_language = Column(String(10), default="en", nullable=False)
    default_location = Column(String(150), default="Hyderabad", nullable=False)
    role = Column(String(20), default="consumer", nullable=False)
    token_version = Column(Integer, default=1, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    saved_locations = relationship("SavedLocation", back_populates="user", cascade="all, delete-orphan")
    alert_preferences = relationship(
        "UserAlertPreference",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    alerts = relationship("WeatherAlert", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("NotificationHistory", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("ChatHistory", back_populates="user", cascade="all, delete-orphan")
    weather_logs = relationship("WeatherHistory", back_populates="user", cascade="all, delete-orphan")
    planned_activities = relationship("PlannedActivity", back_populates="user", cascade="all, delete-orphan")
    alarm_preferences = relationship("WeatherAlarmPreference", back_populates="user", cascade="all, delete-orphan")
    device_tokens = relationship("DevicePushToken", back_populates="user", cascade="all, delete-orphan")
    web_subscriptions = relationship("WebPushSubscription", back_populates="user", cascade="all, delete-orphan")


class SavedLocation(Base):
    __tablename__ = "saved_locations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    city_name = Column(String(150), nullable=False)
    country = Column(String(120), default="", nullable=False)
    admin1 = Column(String(120), default="", nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    timezone = Column(String(80), default="auto", nullable=False)
    is_primary = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="saved_locations")


class WeatherHistory(Base):
    __tablename__ = "weather_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    location_name = Column(String(150), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    temperature_c = Column(Float, nullable=True)
    feels_like_c = Column(Float, nullable=True)
    humidity = Column(Float, nullable=True)
    wind_speed_kmh = Column(Float, nullable=True)
    pressure_hpa = Column(Float, nullable=True)
    precipitation_prob = Column(Float, nullable=True)
    weather_code = Column(Integer, nullable=True)
    condition_text = Column(String(120), default="", nullable=False)
    raw_payload = Column(JSON, nullable=True)
    source = Column(String(100), default="Open-Meteo", nullable=False)
    recorded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="weather_logs")


class UserAlertPreference(Base):
    __tablename__ = "user_alert_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    rain_prob_threshold = Column(Float, default=70.0, nullable=False)
    temperature_threshold_c = Column(Float, default=40.0, nullable=False)
    wind_speed_threshold_kmh = Column(Float, default=45.0, nullable=False)
    uv_threshold = Column(Float, default=8.0, nullable=False)
    browser_notifications = Column(Boolean, default=True, nullable=False)
    in_app_notifications = Column(Boolean, default=True, nullable=False)
    email_notifications = Column(Boolean, default=False, nullable=False)
    monitored_locations = Column(JSON, default=list, nullable=False)
    preferred_voice_language = Column(String(16), default="en-IN", nullable=False)
    speech_enabled = Column(Boolean, default=True, nullable=False)
    automatic_critical_alert_speech = Column(Boolean, default=False, nullable=False)
    speech_speed = Column(Float, default=1.0, nullable=False)
    preferred_voice = Column(String(150), default="", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="alert_preferences")


class WeatherAlert(Base):
    __tablename__ = "weather_alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    location_name = Column(String(150), nullable=False, index=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    category = Column(String(80), nullable=False)
    severity = Column(String(20), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    issuing_source = Column(String(160), nullable=False)
    is_official = Column(Boolean, default=False, nullable=False)
    precautions = Column(JSON, default=list, nullable=False)
    dedup_key = Column(String(255), index=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    issued_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="alerts")
    notifications = relationship("NotificationHistory", back_populates="alert", cascade="all, delete-orphan")


class PlannedActivity(Base):
    __tablename__ = "planned_activities"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    location_name = Column(String(150), nullable=False, index=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    timezone = Column(String(80), default="Asia/Kolkata", nullable=False)
    planned_date = Column(String(10), nullable=False, index=True)  # YYYY-MM-DD in local timezone
    start_time = Column(String(5), nullable=False)  # HH:MM
    end_time = Column(String(5), nullable=True)  # HH:MM
    duration_minutes = Column(Integer, default=120, nullable=False)
    start_at_utc = Column(DateTime(timezone=True), nullable=False, index=True)
    end_at_utc = Column(DateTime(timezone=True), nullable=False)
    category = Column(String(80), default="Outdoor Event", nullable=False)
    description = Column(Text, default="", nullable=False)
    reminder_preferences = Column(JSON, default=dict, nullable=False)
    monitoring_enabled = Column(Boolean, default=True, nullable=False)
    monitoring_status = Column(String(80), default="Waiting for forecast", nullable=False)
    forecast_status = Column(String(80), default="Pending initial check", nullable=False)
    status = Column(String(20), default="active", nullable=False)  # active | cancelled | completed
    last_forecast_check_at = Column(DateTime(timezone=True), nullable=True)
    last_risk_level = Column(String(20), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="planned_activities")
    monitoring_jobs = relationship(
        "WeatherMonitoringJob", back_populates="activity", cascade="all, delete-orphan"
    )
    alarms = relationship(
        "WeatherAlarmPreference", back_populates="activity", cascade="all, delete-orphan"
    )
    assessments = relationship(
        "ActivityWeatherAssessment", back_populates="activity", cascade="all, delete-orphan"
    )


class WeatherMonitoringJob(Base):
    __tablename__ = "weather_monitoring_jobs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    activity_id = Column(
        Integer, ForeignKey("planned_activities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    job_type = Column(String(40), nullable=False)  # reminder_7d, reminder_3d, reminder_24h, reminder_3h, reminder_custom, forecast_check
    scheduled_for_utc = Column(DateTime(timezone=True), nullable=False, index=True)
    timezone = Column(String(80), default="Asia/Kolkata", nullable=False)
    status = Column(String(20), default="pending", nullable=False, index=True)  # pending | running | completed | failed | cancelled | paused
    attempts = Column(Integer, default=0, nullable=False)
    max_attempts = Column(Integer, default=3, nullable=False)
    locked_by = Column(String(80), nullable=True)
    locked_at = Column(DateTime(timezone=True), nullable=True)
    last_error = Column(Text, nullable=True)
    last_run_at = Column(DateTime(timezone=True), nullable=True)
    next_run_at = Column(DateTime(timezone=True), nullable=True)
    idempotency_key = Column(String(255), unique=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    activity = relationship("PlannedActivity", back_populates="monitoring_jobs")


class WeatherAlarmPreference(Base):
    __tablename__ = "weather_alarm_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    activity_id = Column(
        Integer, ForeignKey("planned_activities.id", ondelete="CASCADE"), nullable=True, index=True
    )
    title = Column(String(200), nullable=False)
    location_name = Column(String(150), nullable=False)
    monitored_conditions = Column(JSON, default=list, nullable=False)  # ["rain", "thunderstorm", "heat", "wind", "visibility"]
    priority = Column(String(20), default="MODERATE", nullable=False)  # INFORMATIONAL | MODERATE | HIGH | URGENT
    reminder_intervals = Column(JSON, default=list, nullable=False)  # ["7d", "3d", "24h", "3h"]
    custom_reminder_minutes = Column(Integer, nullable=True)
    rain_threshold_pct = Column(Float, default=60.0, nullable=False)
    temp_threshold_c = Column(Float, default=39.0, nullable=False)
    wind_threshold_kmh = Column(Float, default=40.0, nullable=False)
    enabled = Column(Boolean, default=True, nullable=False)
    snoozed_until_utc = Column(DateTime(timezone=True), nullable=True)
    monitoring_status = Column(String(80), default="Waiting for forecast", nullable=False)
    trigger_reason = Column(Text, nullable=True)
    last_triggered_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="alarm_preferences")
    activity = relationship("PlannedActivity", back_populates="alarms")


class ActivityWeatherAssessment(Base):
    __tablename__ = "activity_weather_assessments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    activity_id = Column(
        Integer, ForeignKey("planned_activities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    forecast_available = Column(Boolean, default=False, nullable=False)
    forecast_status = Column(String(80), nullable=False)
    overall_risk_level = Column(String(20), nullable=True)  # LOW | MODERATE | HIGH | SEVERE
    risk_score = Column(Integer, default=0, nullable=False)
    rain_probability_pct = Column(Float, nullable=True)
    precipitation_mm = Column(Float, nullable=True)
    temp_max_c = Column(Float, nullable=True)
    temp_min_c = Column(Float, nullable=True)
    wind_speed_kmh = Column(Float, nullable=True)
    visibility_km = Column(Float, nullable=True)
    uv_index = Column(Float, nullable=True)
    official_warning_received = Column(Boolean, default=False, nullable=False)
    official_warnings = Column(JSON, default=list, nullable=False)
    risk_summary = Column(Text, default="", nullable=False)
    recommendations = Column(JSON, default=list, nullable=False)
    alternative_windows = Column(JSON, default=list, nullable=False)
    raw_snapshot = Column(JSON, nullable=True)
    assessed_at_utc = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    activity = relationship("PlannedActivity", back_populates="assessments")


class DevicePushToken(Base):
    __tablename__ = "device_push_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    platform = Column(String(20), nullable=False)  # android | ios
    push_token = Column(String(512), unique=True, nullable=False, index=True)
    device_name = Column(String(120), default="", nullable=False)
    app_version = Column(String(40), default="2.0.0", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    last_seen_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="device_tokens")


class WebPushSubscription(Base):
    __tablename__ = "web_push_subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    fcm_token = Column(String(512), unique=True, nullable=False, index=True)
    browser_info = Column(String(200), default="", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    last_seen_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="web_subscriptions")


class NotificationHistory(Base):
    __tablename__ = "notification_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_id = Column(Integer, ForeignKey("weather_alerts.id", ondelete="SET NULL"), nullable=True)
    activity_id = Column(Integer, ForeignKey("planned_activities.id", ondelete="SET NULL"), nullable=True, index=True)
    alarm_id = Column(Integer, ForeignKey("weather_alarm_preferences.id", ondelete="SET NULL"), nullable=True)
    channel = Column(String(30), default="in_app", nullable=False)
    priority = Column(String(20), default="MODERATE", nullable=False)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(20), default="MODERATE", nullable=False)
    delivery_status = Column(String(30), default="delivered", nullable=False)  # delivered | queued | fallback_in_app | failed
    idempotency_key = Column(String(255), unique=True, nullable=True, index=True)
    payload = Column(JSON, default=dict, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    sent_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")
    alert = relationship("WeatherAlert", back_populates="notifications")


class ChatHistory(Base):
    __tablename__ = "chat_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    session_id = Column(String(100), default="default", index=True, nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    location_context = Column(String(150), nullable=True)
    language = Column(String(10), default="en", nullable=False)
    agent_trace = Column(JSON, default=list, nullable=False)
    data_sources = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="chat_messages")
