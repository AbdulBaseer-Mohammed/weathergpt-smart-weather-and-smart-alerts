from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    alarms,
    alerts,
    assistant,
    auth,
    locations,
    monitoring,
    notifications_channels,
    notifications_v2,
    payments,
    planner,
    plans,
    risk,
    settings,
    travel,
    weather,
)
from app.core.config import get_settings
from app.database.session import init_db
from app.scheduler.worker import weather_scheduler

app_settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    await weather_scheduler.start()
    try:
        yield
    finally:
        await weather_scheduler.stop()


app = FastAPI(
    title="WeatherGPT 2.0 API",
    description=(
        "Cross-Platform Smart Weather, Activity Calendar, Predictive Alarm & "
        "Multi-Agent Assistant API powered by LangGraph, OpenAI, and Open-Meteo"
    ),
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(weather.router)
app.include_router(assistant.router)
app.include_router(alerts.router)
app.include_router(risk.router)
app.include_router(locations.router)
app.include_router(settings.router)

# WeatherGPT 2.0 Routers
app.include_router(plans.plans_router)
app.include_router(plans.calendar_router)
app.include_router(monitoring.router)
app.include_router(alarms.router)
app.include_router(notifications_v2.router)
app.include_router(notifications_channels.router)
app.include_router(planner.router)
app.include_router(payments.router)
app.include_router(travel.router)


@app.get("/health", tags=["System"])
@app.get("/api/health", tags=["System"])
def health_check():
    db_backend = "postgresql" if app_settings.resolved_database_url.startswith("postgresql") else "sqlite"
    return {
        "status": "ok",
        "app": app_settings.APP_NAME,
        "version": "2.0.0",
        "database_backend": db_backend,
        "openai_configured": bool(app_settings.OPENAI_API_KEY),
        "monitoring_enabled": app_settings.MONITORING_ENABLED,
    }
