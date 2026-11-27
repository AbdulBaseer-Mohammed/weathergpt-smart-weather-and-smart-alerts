from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.database.session import get_db
from app.models.models import User, WeatherHistory
from app.schemas.schemas import (
    CurrentWeather,
    DailyForecastItem,
    HourlyForecastItem,
    LocationSearchItem,
    WeatherBundleResponse,
)
from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
    search_locations,
)

router = APIRouter(prefix="/api/weather", tags=["Weather"])


def _log_weather_snapshot(db: Session, user: Optional[User], cur: dict) -> None:
    try:
        db.add(
            WeatherHistory(
                user_id=user.id if user else None,
                location_name=cur["location_name"],
                latitude=cur["latitude"],
                longitude=cur["longitude"],
                temperature_c=cur.get("temperature_c"),
                feels_like_c=cur.get("feels_like_c"),
                humidity=cur.get("humidity"),
                wind_speed_kmh=cur.get("wind_speed_kmh"),
                pressure_hpa=cur.get("pressure_hpa"),
                precipitation_prob=cur.get("rain_probability"),
                weather_code=cur.get("weather_code"),
                condition_text=cur.get("condition_text", ""),
                raw_payload=cur,
                source=cur.get("source", "Open-Meteo"),
            )
        )
        db.commit()
    except Exception:
        db.rollback()


@router.get("/search", response_model=List[LocationSearchItem])
async def search_city(
    q: str = Query(..., min_length=1, max_length=100, description="City or region name"),
    count: int = Query(default=8, ge=1, le=20),
):
    """Search locations using Open-Meteo Geocoding API."""
    try:
        return await search_locations(query=q, count=count)
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))


@router.get("/current", response_model=CurrentWeather)
async def get_current_weather(
    location: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lon: Optional[float] = Query(default=None),
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
):
    """Fetch live current weather conditions from Open-Meteo."""
    target = location or (user.default_location if user else "Hyderabad")
    try:
        bundle = await resolve_location_and_weather(location=target, latitude=lat, longitude=lon)
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    _log_weather_snapshot(db, user, bundle["current"])
    return bundle["current"]


@router.get("/hourly", response_model=List[HourlyForecastItem])
async def get_hourly_forecast(
    location: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lon: Optional[float] = Query(default=None),
    hours: int = Query(default=24, ge=6, le=48),
    user: Optional[User] = Depends(get_optional_user),
):
    """Fetch next 24-48 hour forecast from Open-Meteo."""
    target = location or (user.default_location if user else "Hyderabad")
    try:
        bundle = await resolve_location_and_weather(
            location=target, latitude=lat, longitude=lon, hourly_hours=hours
        )
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    return bundle["hourly"][:hours]


@router.get("/forecast", response_model=WeatherBundleResponse)
async def get_full_forecast(
    location: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lon: Optional[float] = Query(default=None),
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
):
    """Fetch complete weather bundle: current, 24h hourly, and 7-day forecast."""
    target = location or (user.default_location if user else "Hyderabad")
    try:
        bundle = await resolve_location_and_weather(
            location=target, latitude=lat, longitude=lon, hourly_hours=24
        )
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    _log_weather_snapshot(db, user, bundle["current"])
    return {
        "current": bundle["current"],
        "hourly": bundle["hourly"][:24],
        "daily": [DailyForecastItem(**d).model_dump() for d in bundle["daily"]],
        "fetched_at": bundle["fetched_at"],
        "source": bundle["source"],
    }
