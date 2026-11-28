from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class VerifyPhoneRequest(BaseModel):
    action: str = Field(default="request_otp", pattern="^(request_otp|verify_otp)$")
    country_code: str = Field(default="+91", min_length=2, max_length=8)
    mobile_number: str = Field(..., min_length=6, max_length=20)
    otp_code: Optional[str] = Field(default=None, min_length=4, max_length=8)
    whatsapp_same: bool = True
    whatsapp_number: Optional[str] = Field(default=None, min_length=6, max_length=20)


class VerifyPhoneResponse(BaseModel):
    success: bool
    action: str
    is_mobile_verified: bool
    mobile_masked: str
    sms_provider_configured: bool
    delivery_status: str
    message: str
    dev_preview_otp: Optional[str] = None


class ConnectWhatsAppRequest(BaseModel):
    country_code: str = Field(default="+91", min_length=2, max_length=8)
    whatsapp_number: str = Field(..., min_length=6, max_length=20)
    consent_given: bool
    consent_text: str = Field(
        default="I explicitly opt in to receive WeatherGPT weather & severe alert notifications via WhatsApp and SMS.",
        max_length=500,
    )
    enable_sms_alerts: Optional[bool] = None
    enable_whatsapp_alerts: bool = True


class MultiChannelPrefsUpdateRequest(BaseModel):
    sms_enabled: Optional[bool] = None
    whatsapp_enabled: Optional[bool] = None
    push_enabled: Optional[bool] = None
    sound_enabled: Optional[bool] = None
    sound_volume: Optional[int] = Field(default=None, ge=0, le=100)
    critical_sound_only: Optional[bool] = None
    voice_announcement_enabled: Optional[bool] = None
    advance_warning_hours: Optional[List[int]] = None
    farmer_mode_enabled: Optional[bool] = None
    farmer_categories: Optional[List[str]] = None
    city_mode_enabled: Optional[bool] = None
    city_categories: Optional[List[str]] = None
    # Existing alert preferences preserved cleanly
    browser_notifications: Optional[bool] = None
    in_app_notifications: Optional[bool] = None
    email_notifications: Optional[bool] = None
    rain_prob_threshold: Optional[float] = Field(default=None, ge=0, le=100)
    temperature_threshold_c: Optional[float] = Field(default=None, ge=-20, le=60)
    wind_speed_threshold_kmh: Optional[float] = Field(default=None, ge=0, le=250)
    uv_threshold: Optional[float] = Field(default=None, ge=0, le=15)


class ChannelSettingsResponse(BaseModel):
    country_code: str
    mobile_masked: Optional[str] = None
    whatsapp_masked: Optional[str] = None
    is_mobile_verified: bool
    is_whatsapp_connected: bool
    sms_opt_in: bool
    whatsapp_opt_in: bool
    push_opt_in: bool
    sound_opt_in: bool
    consented_at: Optional[datetime] = None
    sms_enabled: bool
    whatsapp_enabled: bool
    push_enabled: bool
    sound_enabled: bool
    sound_volume: int
    critical_sound_only: bool
    voice_announcement_enabled: bool
    advance_warning_hours: List[int]
    farmer_mode_enabled: bool
    farmer_categories: List[str]
    city_mode_enabled: bool
    city_categories: List[str]
    whatsapp_provider_configured: bool
    sms_provider_configured: bool
    fcm_provider_configured: bool


class MultiChannelTestRequest(BaseModel):
    category: str = Field(
        default="heavy_rain",
        pattern="^(high_wind|heavy_rain|cyclone|heatwave|thunderstorm|flood|general_update)$",
    )
    priority_level: str = Field(
        default="LEVEL_3",
        pattern="^(LEVEL_1|LEVEL_2|LEVEL_3|LEVEL_4)$",
    )
    language: Optional[str] = Field(default=None, pattern="^(en|hi|te|ur)$")
    mode: str = Field(default="farmer", pattern="^(farmer|city)$")
    location: Optional[str] = None
    channels: Optional[List[str]] = None  # e.g. ["whatsapp", "sms", "push", "in_app"]


class DeliveryStatusSchema(BaseModel):
    channel: str
    provider_name: str
    provider_message_id: Optional[str] = None
    status: str
    error_detail: Optional[str] = None
    recipient_masked: Optional[str] = None
    sent_at: datetime
    delivered_at: Optional[datetime] = None


class NotificationHistoryItemV3(BaseModel):
    id: int
    title: str
    message: str
    category: str
    location: str
    severity: str
    priority: str
    channel: str
    delivery_status: str
    is_read: bool
    sent_at: datetime
    deliveries: List[DeliveryStatusSchema] = Field(default_factory=list)


class NotificationHistoryListResponse(BaseModel):
    notifications: List[NotificationHistoryItemV3]
    total_count: int
    unread_count: int
