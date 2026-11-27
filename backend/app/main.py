from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import alerts, assistant, auth, locations, risk, settings, weather
from app.core.config import get_settings
from app.database.session import init_db

app_settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="WeatherGPT API",
    description="Smart Weather & Alert Assistant Agent powered by LangGraph, OpenAI, and Open-Meteo",
    version="1.0.0",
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


@app.get("/api/health", tags=["System"])
def health_check():
    db_backend = "postgresql" if app_settings.resolved_database_url.startswith("postgresql") else "sqlite"
    return {
        "status": "ok",
        "app": app_settings.APP_NAME,
        "database_backend": db_backend,
        "openai_configured": bool(app_settings.OPENAI_API_KEY),
    }
