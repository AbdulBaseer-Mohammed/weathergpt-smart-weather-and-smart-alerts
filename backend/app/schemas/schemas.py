from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


_LANG_PREFIXES = {
    "en": "en",
    "english": "en",
    "hi": "hi",
    "hindi": "hi",
    "te": "te",
    "telugu": "te",
    "ur": "ur",
    "urdu": "ur",
}


def normalize_language_code(value: Optional[str]) -> str:
    if not value or not isinstance(value, str):
        return "en"
    cleaned = value.strip().lower().replace("_", "-")
    base = cleaned.split("-")[0]
    return _LANG_PREFIXES.get(cleaned) or _LANG_PREFIXES.get(base) or "en"


# ---------- Auth & User ----------
class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    preferred_language: str = Field(default="en", pattern="^(en|hi|te|ur)$")
    default_location: str = Field(default="Hyderabad", min_length=1, max_length=150)
    role: str = Field(default="consumer", pattern="^(consumer|farmer)$")

    @field_validator("preferred_language", mode="before")
    @classmethod
    def _norm_register_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    preferred_language: str
    default_location: str
    role: str = "consumer"
    is_active: bool
    created_at: datetime

    @field_validator("preferred_language", mode="before")
    @classmethod
    def _norm_user_resp_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ForgotPasswordRequest(BaseModel):
    email: EmailStr
    language: Optional[str] = Field(default="en", pattern="^(en|hi|te|ur)$")

    @field_validator("language", mode="before")
    @classmethod
    def _norm_fp_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


class ResendResetEmailRequest(BaseModel):
    email: EmailStr
    language: Optional[str] = Field(default="en", pattern="^(en|hi|te|ur)$")

    @field_validator("language", mode="before")
    @classmethod
    def _norm_re_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


class GenericMessageResponse(BaseModel):
    message: str


class VerifyResetTokenResponse(BaseModel):
    valid: bool
    reason: str = "ok"


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=300)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class SecurityAuditEventSchema(BaseModel):
    event_type: str
    channel: str
    outcome: str
    created_at: datetime


class SecurityNotificationsUpdateRequest(BaseModel):
    whatsapp_security_enabled: bool
    consent_given: bool = False


class SecurityNotificationsResponse(BaseModel):
    email: EmailStr
    email_recovery_primary: bool = True
    mobile_masked: Optional[str] = None
    whatsapp_masked: Optional[str] = None
    is_mobile_verified: bool
    is_whatsapp_connected: bool
    whatsapp_security_opt_in: bool
    whatsapp_security_enabled: bool
    whatsapp_provider_configured: bool
    recent_events: List[SecurityAuditEventSchema] = Field(default_factory=list)


# ---------- Locations ----------
class LocationSearchItem(BaseModel):
    name: str
    latitude: float
    longitude: float
    country: str = ""
    admin1: str = ""
    timezone: str = "auto"


class SavedLocationCreate(BaseModel):
    city_name: str = Field(..., min_length=1, max_length=150)
    country: str = ""
    admin1: str = ""
    latitude: float
    longitude: float
    timezone: str = "auto"
    is_primary: bool = False


class SavedLocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    city_name: str
    country: str
    admin1: str
    latitude: float
    longitude: float
    timezone: str
    is_primary: bool
    created_at: datetime


# ---------- Weather ----------
class CurrentWeather(BaseModel):
    location_name: str
    country: str = ""
    admin1: str = ""
    latitude: float
    longitude: float
    timezone: str
    observed_at: str
    temperature_c: Optional[float] = None
    feels_like_c: Optional[float] = None
    humidity: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    wind_gusts_kmh: Optional[float] = None
    wind_direction_deg: Optional[float] = None
    pressure_hpa: Optional[float] = None
    visibility_km: Optional[float] = None
    cloud_cover_pct: Optional[float] = None
    soil_moisture_m3_m3: Optional[float] = None
    uv_index: Optional[float] = None
    rain_probability: Optional[float] = None
    precipitation_mm: Optional[float] = None
    weather_code: Optional[int] = None
    condition_text: str
    is_day: bool = True
    sunrise: Optional[str] = None
    sunset: Optional[str] = None
    source: str = "Open-Meteo Weather API"


class HourlyForecastItem(BaseModel):
    time: str
    temperature_c: Optional[float] = None
    feels_like_c: Optional[float] = None
    humidity: Optional[float] = None
    rain_probability: Optional[float] = None
    precipitation_mm: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    wind_gusts_kmh: Optional[float] = None
    cloud_cover_pct: Optional[float] = None
    soil_moisture_m3_m3: Optional[float] = None
    uv_index: Optional[float] = None
    weather_code: Optional[int] = None
    condition_text: str = "Clear"


class DailyForecastItem(BaseModel):
    date: str
    temp_max_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    rain_probability_max: Optional[float] = None
    precipitation_sum_mm: Optional[float] = None
    wind_speed_max_kmh: Optional[float] = None
    uv_index_max: Optional[float] = None
    sunrise: Optional[str] = None
    sunset: Optional[str] = None
    weather_code: Optional[int] = None
    condition_text: str = "Clear"


class WeatherBundleResponse(BaseModel):
    current: CurrentWeather
    hourly: List[HourlyForecastItem]
    daily: List[DailyForecastItem]
    fetched_at: str
    source: str


# ---------- Risk Analysis ----------
class RiskItem(BaseModel):
    risk_type: str
    level: str  # LOW | MODERATE | HIGH | SEVERE
    score: int  # 0-100
    contributing_factors: List[str]
    measurements: Dict[str, Any]
    explanation: str
    calculated_at: str


class RiskAnalysisResponse(BaseModel):
    location_name: str
    overall_level: str
    overall_score: int
    disclaimer: str
    calculated_at: str
    source: str
    risks: List[RiskItem]


# ---------- Alerts & Notifications ----------
class AlertResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    location_name: str
    category: str
    severity: str
    title: str
    description: str
    issuing_source: str
    is_official: bool
    precautions: List[str]
    is_active: bool
    issued_at: datetime
    expires_at: Optional[datetime] = None


class AlertCheckRequest(BaseModel):
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class AlertCheckResponse(BaseModel):
    location_name: str
    checked_at: str
    new_alerts_created: int
    official_sources_checked: List[Dict[str, Any]]
    active_alerts: List[AlertResponse]
    notifications_sent: int


class NotificationItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    alert_id: Optional[int] = None
    channel: str
    title: str
    message: str
    severity: str
    is_read: bool
    sent_at: datetime


# ---------- Settings ----------
class UserSettingsUpdate(BaseModel):
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|hi|te|ur)$")
    default_location: Optional[str] = Field(default=None, min_length=1, max_length=150)
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    rain_prob_threshold: Optional[float] = Field(default=None, ge=0, le=100)
    temperature_threshold_c: Optional[float] = Field(default=None, ge=-20, le=60)
    wind_speed_threshold_kmh: Optional[float] = Field(default=None, ge=0, le=250)
    uv_threshold: Optional[float] = Field(default=None, ge=0, le=15)
    browser_notifications: Optional[bool] = None
    in_app_notifications: Optional[bool] = None
    email_notifications: Optional[bool] = None
    monitored_locations: Optional[List[str]] = None
    preferred_voice_language: Optional[str] = Field(default=None, max_length=16)
    speech_enabled: Optional[bool] = None
    automatic_critical_alert_speech: Optional[bool] = None
    speech_speed: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    preferred_voice: Optional[str] = Field(default=None, max_length=150)

    @field_validator("preferred_language", mode="before")
    @classmethod
    def _norm_update_lang(cls, v: Any) -> Optional[str]:
        if v is None:
            return None
        return normalize_language_code(v)


class UserSettingsResponse(BaseModel):
    preferred_language: str
    default_location: str
    full_name: str
    email: EmailStr
    rain_prob_threshold: float
    temperature_threshold_c: float
    wind_speed_threshold_kmh: float
    uv_threshold: float
    browser_notifications: bool
    in_app_notifications: bool
    email_notifications: bool
    monitored_locations: List[str]
    preferred_voice_language: str = "en-IN"
    speech_enabled: bool = True
    automatic_critical_alert_speech: bool = False
    speech_speed: float = 1.0
    preferred_voice: str = ""

    @field_validator("preferred_language", mode="before")
    @classmethod
    def _norm_resp_settings_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


# ---------- AI Assistant ----------
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    location: Optional[str] = None
    language: Optional[str] = Field(default="en", pattern="^(en|hi|te|ur)$")
    session_id: str = "default"

    @field_validator("language", mode="before")
    @classmethod
    def _norm_chat_lang(cls, v: Any) -> str:
        return normalize_language_code(v)


class AgentStepTrace(BaseModel):
    agent: str
    stage: str
    status: str  # completed | skipped | degraded
    duration_ms: int
    summary: str
    details: Dict[str, Any] = Field(default_factory=dict)


class ChatResponse(BaseModel):
    reply: str
    location_used: str
    language: str
    data_sources: List[str]
    updated_at: str
    risk_summary: Optional[RiskAnalysisResponse] = None
    alerts_checked: List[AlertResponse] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    agent_trace: List[AgentStepTrace] = Field(default_factory=list)
    llm_mode: str = "openai"


class ChatMessageRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: str
    role: str
    content: str
    location_context: Optional[str] = None
    language: str
    agent_trace: List[Dict[str, Any]] = Field(default_factory=list)
    data_sources: List[str] = Field(default_factory=list)
    created_at: datetime
