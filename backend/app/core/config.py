from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    APP_NAME: str = "WeatherGPT"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    SECRET_KEY: str = "weathergpt-dev-secret-change-in-production-64chars-min-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    DATABASE_URL: str = ""

    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    OPEN_METEO_BASE_URL: str = "https://api.open-meteo.com/v1"
    OPEN_METEO_GEOCODING_URL: str = "https://geocoding-api.open-meteo.com/v1"
    OPEN_METEO_MAX_FORECAST_DAYS: int = 16
    IMD_WARNINGS_URL: str = "https://mausam.imd.gov.in/api/warnings_district_api.php"
    NDMA_SACHET_RSS_URL: str = "https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails"

    # Background Monitoring & Scheduler
    MONITORING_ENABLED: bool = True
    MONITORING_POLL_INTERVAL_SECONDS: int = 180

    # Push Notification Providers (Secrets stay strictly on backend)
    EXPO_PUSH_URL: str = "https://exp.host/--/api/v2/push/send"
    EXPO_ACCESS_TOKEN: str = ""
    FCM_SERVER_KEY: str = ""
    FCM_PROJECT_ID: str = ""

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "alerts@weathergpt.local"

    # Configurable Transactional & Recovery Email Settings
    EMAIL_PROVIDER: str = "smtp"  # smtp | resend
    EMAIL_HOST: str = ""
    EMAIL_PORT: int = 587
    EMAIL_USERNAME: str = ""
    EMAIL_PASSWORD: str = ""
    EMAIL_FROM_ADDRESS: str = "security@weathergpt.local"
    EMAIL_USE_TLS: bool = True
    RESEND_API_KEY: str = ""
    FRONTEND_BASE_URL: str = "http://127.0.0.1:5173"
    PASSWORD_RESET_EXPIRE_MINUTES: int = 15
    WHATSAPP_SECURITY_TEMPLATE_NAME: str = ""

    # Razorpay Payment Gateway (Consumer-Only One-Way Payments)
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_CURRENCY: str = "INR"
    RAZORPAY_MERCHANT_NAME: str = "WeatherGPT"

    # Official WhatsApp Cloud API (Meta Business Platform)
    WHATSAPP_ACCESS_TOKEN: str = ""
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    WHATSAPP_BUSINESS_ACCOUNT_ID: str = ""
    WHATSAPP_VERIFY_TOKEN: str = ""
    WHATSAPP_APP_SECRET: str = ""
    WHATSAPP_API_VERSION: str = "v21.0"

    # Indian SMS Gateway (MSG91 with DLT)
    SMS_PROVIDER: str = "msg91"
    SMS_API_KEY: str = ""
    SMS_SENDER_ID: str = "WTHGPT"
    SMS_DLT_TE_ID: str = ""
    SMS_DLT_ENTITY_ID: str = ""
    SMS_WEBHOOK_SECRET: str = ""

    # Firebase Cloud Messaging Credentials JSON path or server key
    FCM_CREDENTIALS: str = ""

    # Smart Travel Mode (OSRM, Nominatim, Overpass + Optional Google Transit Directions)
    GOOGLE_MAPS_API_KEY: str = ""
    NOMINATIM_URL: str = "https://nominatim.openstreetmap.org"
    OSRM_BASE_URL: str = "https://router.project-osrm.org"
    OVERPASS_URL: str = "https://overpass-api.de/api/interpreter"

    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174,"
        "http://localhost:5175,http://127.0.0.1:5175,"
        "http://localhost:8081,http://127.0.0.1:8081"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def resolved_database_url(self) -> str:
        url = (self.DATABASE_URL or "").strip()
        if not url:
            return "sqlite:///./weathergpt.db"
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg2://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg2://", 1)
        return url

    @property
    def resolved_openai_base_url(self) -> str | None:
        base = (self.OPENAI_BASE_URL or "").strip()
        if base:
            return base
        key = (self.OPENAI_API_KEY or "").strip()
        if key.startswith("sk-or-"):
            return "https://openrouter.ai/api/v1"
        return None

    @property
    def resolved_openai_model(self) -> str:
        model = (self.OPENAI_MODEL or "gpt-4o-mini").strip()
        if self.resolved_openai_base_url and "openrouter.ai" in self.resolved_openai_base_url and "/" not in model:
            return f"openai/{model}"
        return model

    @property
    def resolved_email_host(self) -> str:
        return (self.EMAIL_HOST or self.SMTP_HOST or "").strip()

    @property
    def resolved_email_port(self) -> int:
        return int(self.EMAIL_PORT or self.SMTP_PORT or 587)

    @property
    def resolved_email_username(self) -> str:
        return (self.EMAIL_USERNAME or self.SMTP_USER or "").strip()

    @property
    def resolved_email_password(self) -> str:
        return (self.EMAIL_PASSWORD or self.SMTP_PASSWORD or "").strip()

    @property
    def resolved_email_from(self) -> str:
        return (self.EMAIL_FROM_ADDRESS or self.SMTP_FROM_EMAIL or "security@weathergpt.local").strip()

    @property
    def resolved_frontend_base_url(self) -> str:
        base = (self.FRONTEND_BASE_URL or "http://127.0.0.1:5173").strip().rstrip("/")
        if (
            self.ENVIRONMENT.lower() == "production"
            and base.startswith("http://")
            and "127.0.0.1" not in base
            and "localhost" not in base
        ):
            return "https://" + base[len("http://") :]
        return base


@lru_cache
def get_settings() -> Settings:
    return Settings()
