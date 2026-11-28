from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import User, UserAlertPreference
from app.schemas.schemas import UserSettingsResponse, UserSettingsUpdate

router = APIRouter(prefix="/api/settings", tags=["Settings"])


def _get_or_create_prefs(db: Session, user: User) -> UserAlertPreference:
    prefs = (
        db.query(UserAlertPreference)
        .filter(UserAlertPreference.user_id == user.id)
        .first()
    )
    if not prefs:
        prefs = UserAlertPreference(
            user_id=user.id,
            monitored_locations=[user.default_location or "Hyderabad"],
        )
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get("", response_model=UserSettingsResponse)
def get_settings_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve user profile and smart alert threshold preferences."""
    prefs = _get_or_create_prefs(db, current_user)
    return UserSettingsResponse(
        preferred_language=current_user.preferred_language,
        default_location=current_user.default_location,
        full_name=current_user.full_name,
        email=current_user.email,
        rain_prob_threshold=prefs.rain_prob_threshold,
        temperature_threshold_c=prefs.temperature_threshold_c,
        wind_speed_threshold_kmh=prefs.wind_speed_threshold_kmh,
        uv_threshold=prefs.uv_threshold,
        browser_notifications=prefs.browser_notifications,
        in_app_notifications=prefs.in_app_notifications,
        email_notifications=prefs.email_notifications,
        monitored_locations=prefs.monitored_locations or [],
        preferred_voice_language=prefs.preferred_voice_language,
        speech_enabled=prefs.speech_enabled,
        automatic_critical_alert_speech=prefs.automatic_critical_alert_speech,
        speech_speed=prefs.speech_speed,
        preferred_voice=prefs.preferred_voice,
    )


@router.put("", response_model=UserSettingsResponse)
def update_settings_endpoint(
    payload: UserSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update user preferences and alert thresholds."""
    prefs = _get_or_create_prefs(db, current_user)

    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
        voice_map = {"en": "en-IN", "hi": "hi-IN", "te": "te-IN", "ur": "ur-IN"}
        if payload.preferred_voice_language is None:
            prefs.preferred_voice_language = voice_map.get(payload.preferred_language, "en-IN")
    if payload.default_location is not None:
        current_user.default_location = payload.default_location.strip()
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    if payload.rain_prob_threshold is not None:
        prefs.rain_prob_threshold = payload.rain_prob_threshold
    if payload.temperature_threshold_c is not None:
        prefs.temperature_threshold_c = payload.temperature_threshold_c
    if payload.wind_speed_threshold_kmh is not None:
        prefs.wind_speed_threshold_kmh = payload.wind_speed_threshold_kmh
    if payload.uv_threshold is not None:
        prefs.uv_threshold = payload.uv_threshold
    if payload.browser_notifications is not None:
        prefs.browser_notifications = payload.browser_notifications
    if payload.in_app_notifications is not None:
        prefs.in_app_notifications = payload.in_app_notifications
    if payload.email_notifications is not None:
        prefs.email_notifications = payload.email_notifications
    if payload.monitored_locations is not None:
        prefs.monitored_locations = payload.monitored_locations
    if payload.preferred_voice_language is not None:
        prefs.preferred_voice_language = payload.preferred_voice_language
    if payload.speech_enabled is not None:
        prefs.speech_enabled = payload.speech_enabled
    if payload.automatic_critical_alert_speech is not None:
        prefs.automatic_critical_alert_speech = payload.automatic_critical_alert_speech
    if payload.speech_speed is not None:
        prefs.speech_speed = payload.speech_speed
    if payload.preferred_voice is not None:
        prefs.preferred_voice = payload.preferred_voice

    db.commit()
    db.refresh(current_user)
    db.refresh(prefs)

    return UserSettingsResponse(
        preferred_language=current_user.preferred_language,
        default_location=current_user.default_location,
        full_name=current_user.full_name,
        email=current_user.email,
        rain_prob_threshold=prefs.rain_prob_threshold,
        temperature_threshold_c=prefs.temperature_threshold_c,
        wind_speed_threshold_kmh=prefs.wind_speed_threshold_kmh,
        uv_threshold=prefs.uv_threshold,
        browser_notifications=prefs.browser_notifications,
        in_app_notifications=prefs.in_app_notifications,
        email_notifications=prefs.email_notifications,
        monitored_locations=prefs.monitored_locations or [],
        preferred_voice_language=prefs.preferred_voice_language,
        speech_enabled=prefs.speech_enabled,
        automatic_critical_alert_speech=prefs.automatic_critical_alert_speech,
        speech_speed=prefs.speech_speed,
        preferred_voice=prefs.preferred_voice,
    )
