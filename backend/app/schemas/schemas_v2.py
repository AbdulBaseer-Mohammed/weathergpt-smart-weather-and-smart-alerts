from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------- Planned Activities & Smart Weather Calendar ----------
class ReminderPreferencesSchema(BaseModel):
    intervals: List[str] = Field(default_factory=lambda: ["7d", "3d", "24h", "3h"])
    custom_minutes_before: Optional[int] = Field(default=None, ge=5, le=20160)
    priority: str = Field(default="MODERATE", pattern="^(INFORMATIONAL|MODERATE|HIGH|URGENT)$")
    monitored_conditions: List[str] = Field(
        default_factory=lambda: ["rain", "thunderstorm", "heat", "wind", "visibility"]
    )


class PlannedActivityCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    location_name: str = Field(..., min_length=1, max_length=150)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: str = Field(default="Asia/Kolkata", min_length=2, max_length=80)
    planned_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    duration_minutes: int = Field(default=120, ge=15, le=1440)
    category: str = Field(default="Outdoor Event", max_length=80)
    description: str = Field(default="", max_length=2000)
    reminder_preferences: ReminderPreferencesSchema = Field(default_factory=ReminderPreferencesSchema)
    monitoring_enabled: bool = True


class PlannedActivityUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    location_name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: Optional[str] = Field(default=None, min_length=2, max_length=80)
    planned_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    duration_minutes: Optional[int] = Field(default=None, ge=15, le=1440)
    category: Optional[str] = Field(default=None, max_length=80)
    description: Optional[str] = Field(default=None, max_length=2000)
    reminder_preferences: Optional[ReminderPreferencesSchema] = None
    monitoring_enabled: Optional[bool] = None
    status: Optional[str] = Field(default=None, pattern="^(active|cancelled|completed)$")


class AssessmentSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_id: int
    forecast_available: bool
    forecast_status: str
    overall_risk_level: Optional[str] = None
    risk_score: int
    rain_probability_pct: Optional[float] = None
    precipitation_mm: Optional[float] = None
    temp_max_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    visibility_km: Optional[float] = None
    uv_index: Optional[float] = None
    official_warning_received: bool
    official_warnings: List[Dict[str, Any]] = Field(default_factory=list)
    risk_summary: str
    recommendations: List[str] = Field(default_factory=list)
    alternative_windows: List[Dict[str, Any]] = Field(default_factory=list)
    assessed_at_utc: datetime


class PlannedActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    location_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: str
    planned_date: str
    start_time: str
    end_time: Optional[str] = None
    duration_minutes: int
    start_at_utc: datetime
    end_at_utc: datetime
    category: str
    description: str
    reminder_preferences: Dict[str, Any]
    monitoring_enabled: bool
    monitoring_status: str
    forecast_status: str
    status: str
    last_forecast_check_at: Optional[datetime] = None
    last_risk_level: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    latest_assessment: Optional[AssessmentSummaryResponse] = None


# ---------- Monitoring ----------
class MonitoringControlRequest(BaseModel):
    plan_id: int
    run_immediate_check: bool = True


class MonitoringJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_id: int
    job_type: str
    scheduled_for_utc: datetime
    timezone: str
    status: str
    attempts: int
    last_error: Optional[str] = None
    last_run_at: Optional[datetime] = None


class MonitoringStatusResponse(BaseModel):
    plan_id: int
    monitoring_enabled: bool
    monitoring_status: str
    forecast_status: str
    last_forecast_check_at: Optional[datetime] = None
    last_risk_level: Optional[str] = None
    jobs: List[MonitoringJobResponse] = Field(default_factory=list)
    latest_assessment: Optional[AssessmentSummaryResponse] = None


# ---------- Smart Weather Alarms ----------
class WeatherAlarmCreate(BaseModel):
    activity_id: Optional[int] = None
    title: str = Field(..., min_length=2, max_length=200)
    location_name: str = Field(..., min_length=1, max_length=150)
    monitored_conditions: List[str] = Field(
        default_factory=lambda: ["rain", "thunderstorm", "wind"]
    )
    priority: str = Field(default="MODERATE", pattern="^(INFORMATIONAL|MODERATE|HIGH|URGENT)$")
    reminder_intervals: List[str] = Field(default_factory=lambda: ["7d", "3d", "24h", "3h"])
    custom_reminder_minutes: Optional[int] = Field(default=None, ge=5, le=20160)
    rain_threshold_pct: float = Field(default=60.0, ge=0, le=100)
    temp_threshold_c: float = Field(default=39.0, ge=-20, le=60)
    wind_threshold_kmh: float = Field(default=40.0, ge=0, le=250)
    enabled: bool = True


class WeatherAlarmUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    location_name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    monitored_conditions: Optional[List[str]] = None
    priority: Optional[str] = Field(default=None, pattern="^(INFORMATIONAL|MODERATE|HIGH|URGENT)$")
    reminder_intervals: Optional[List[str]] = None
    custom_reminder_minutes: Optional[int] = Field(default=None, ge=5, le=20160)
    rain_threshold_pct: Optional[float] = Field(default=None, ge=0, le=100)
    temp_threshold_c: Optional[float] = Field(default=None, ge=-20, le=60)
    wind_threshold_kmh: Optional[float] = Field(default=None, ge=0, le=250)
    enabled: Optional[bool] = None


class AlarmSnoozeRequest(BaseModel):
    minutes: int = Field(default=60, ge=5, le=1440)


class WeatherAlarmResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    activity_id: Optional[int] = None
    title: str
    location_name: str
    monitored_conditions: List[str]
    priority: str
    reminder_intervals: List[str]
    custom_reminder_minutes: Optional[int] = None
    rain_threshold_pct: float
    temp_threshold_c: float
    wind_threshold_kmh: float
    enabled: bool
    snoozed_until_utc: Optional[datetime] = None
    monitoring_status: str
    trigger_reason: Optional[str] = None
    last_triggered_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# ---------- Push Notifications v2 ----------
class DeviceRegisterRequest(BaseModel):
    platform: str = Field(..., pattern="^(web|android|ios)$")
    token: str = Field(..., min_length=10, max_length=512)
    device_name: str = Field(default="", max_length=200)
    app_version: str = Field(default="2.0.0", max_length=40)


class NotificationPreferencesUpdate(BaseModel):
    browser_notifications: Optional[bool] = None
    in_app_notifications: Optional[bool] = None
    email_notifications: Optional[bool] = None
    rain_prob_threshold: Optional[float] = Field(default=None, ge=0, le=100)
    temperature_threshold_c: Optional[float] = Field(default=None, ge=-20, le=60)
    wind_speed_threshold_kmh: Optional[float] = Field(default=None, ge=0, le=250)
    uv_threshold: Optional[float] = Field(default=None, ge=0, le=15)


class TestNotificationRequest(BaseModel):
    title: str = "WeatherGPT Test Alert"
    message: str = "Verification notification from WeatherGPT central dispatcher."
    priority: str = Field(default="MODERATE", pattern="^(INFORMATIONAL|MODERATE|HIGH|URGENT)$")
    activity_id: Optional[int] = None


class NotificationRecordV2(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    alert_id: Optional[int] = None
    activity_id: Optional[int] = None
    alarm_id: Optional[int] = None
    channel: str
    priority: str
    title: str
    message: str
    severity: str
    delivery_status: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    is_read: bool
    sent_at: datetime


# ---------- Alternative Planner & My Day ----------
class AlternativeTimesRequest(BaseModel):
    plan_id: Optional[int] = None
    location_name: Optional[str] = None
    planned_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: Optional[str] = Field(default="16:00", pattern=r"^\d{2}:\d{2}$")
    duration_minutes: int = Field(default=120, ge=15, le=720)
    category: str = Field(default="Outdoor Event", max_length=80)
    timezone: str = Field(default="Asia/Kolkata", max_length=80)
