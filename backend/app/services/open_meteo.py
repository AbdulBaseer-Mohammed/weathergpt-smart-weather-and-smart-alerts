import asyncio
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings

_GEO_CACHE: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}
_WEATHER_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 60.0


class LocationNotFoundError(Exception):
    """Raised when a requested location cannot be geocoded."""


class WeatherAPIUnavailableError(Exception):
    """Raised when Open-Meteo weather API is unavailable or returns an error."""


WMO_WEATHER_CODES: Dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


def decode_weather_code(code: Optional[int]) -> str:
    if code is None:
        return "Unknown"
    return WMO_WEATHER_CODES.get(code, f"Weather code {code}")


async def search_locations(query: str, count: int = 8) -> List[Dict[str, Any]]:
    """Search cities and regions using Open-Meteo Geocoding API."""
    settings = get_settings()
    clean_query = (query or "").strip()
    if not clean_query:
        return []

    cache_key = f"{clean_query.lower()}:{count}"
    now_ts = time.monotonic()
    cached = _GEO_CACHE.get(cache_key)
    if cached and (now_ts - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    url = f"{settings.OPEN_METEO_GEOCODING_URL}/search"
    params = {
        "name": clean_query,
        "count": count,
        "language": "en",
        "format": "json",
    }
    last_exc: Optional[Exception] = None
    data: Dict[str, Any] = {}
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                data = resp.json()
                last_exc = None
                break
        except httpx.HTTPError as exc:
            last_exc = exc
            if attempt < 2:
                await asyncio.sleep(0.4 * (2 ** attempt))
    if last_exc is not None:
        raise WeatherAPIUnavailableError(
            f"Unable to reach Open-Meteo Geocoding API: {last_exc}"
        ) from last_exc

    results = data.get("results") or []
    parsed = [
        {
            "name": item.get("name", clean_query),
            "latitude": float(item["latitude"]),
            "longitude": float(item["longitude"]),
            "country": item.get("country", "") or "",
            "admin1": item.get("admin1", "") or "",
            "timezone": item.get("timezone", "auto") or "auto",
        }
        for item in results
    ]
    _GEO_CACHE[cache_key] = (time.monotonic(), parsed)
    return parsed


async def fetch_weather_bundle(
    latitude: float,
    longitude: float,
    location_name: str,
    country: str = "",
    admin1: str = "",
    timezone_str: str = "auto",
    hourly_hours: int = 48,
    forecast_days: int = 7,
) -> Dict[str, Any]:
    """Fetch current conditions, hourly forecast, and 7-day forecast from Open-Meteo."""
    settings = get_settings()
    url = f"{settings.OPEN_METEO_BASE_URL}/forecast"
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": (
            "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
            "precipitation,weather_code,surface_pressure,wind_speed_10m,wind_gusts_10m,"
            "wind_direction_10m,cloud_cover"
        ),
        "hourly": (
            "temperature_2m,relative_humidity_2m,apparent_temperature,"
            "precipitation_probability,precipitation,weather_code,visibility,"
            "wind_speed_10m,wind_gusts_10m,cloud_cover,uv_index,soil_moisture_0_to_7cm"
        ),
        "daily": (
            "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,"
            "uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max"
        ),
        "timezone": timezone_str or "auto",
        "forecast_days": min(16, max(1, forecast_days)),
    }

    weather_cache_key = f"{round(latitude, 3)}:{round(longitude, 3)}:{hourly_hours}:{forecast_days}"
    now_ts = time.monotonic()
    cached_bundle = _WEATHER_CACHE.get(weather_cache_key)
    if cached_bundle and (now_ts - cached_bundle[0]) < _CACHE_TTL_SECONDS:
        return cached_bundle[1]

    last_exc: Optional[Exception] = None
    payload: Dict[str, Any] = {}
    for attempt in range(4):
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                payload = resp.json()
                last_exc = None
                break
        except httpx.HTTPError as exc:
            last_exc = exc
            if attempt < 3:
                await asyncio.sleep(0.4 * (2 ** attempt))
    if last_exc is not None:
        raise WeatherAPIUnavailableError(
            f"Open-Meteo weather forecast API request failed: {last_exc}"
        ) from last_exc

    current_raw = payload.get("current") or {}
    hourly_raw = payload.get("hourly") or {}
    daily_raw = payload.get("daily") or {}

    hourly_times = hourly_raw.get("time") or []
    hourly_items: List[Dict[str, Any]] = []
    limit = min(len(hourly_times), max(24, hourly_hours))

    current_time_str = current_raw.get("time", "")
    current_hour_prefix = current_time_str[:13] if len(current_time_str) >= 13 else ""
    current_hour_idx = 0
    for idx, t in enumerate(hourly_times):
        if current_hour_prefix and t.startswith(current_hour_prefix):
            current_hour_idx = idx
            break

    def _safe_idx(arr: List[Any], idx: int) -> Any:
        return arr[idx] if arr and idx < len(arr) else None

    for idx in range(limit):
        w_code = _safe_idx(hourly_raw.get("weather_code", []), idx)
        hourly_items.append(
            {
                "time": hourly_times[idx],
                "temperature_c": _safe_idx(hourly_raw.get("temperature_2m", []), idx),
                "feels_like_c": _safe_idx(hourly_raw.get("apparent_temperature", []), idx),
                "humidity": _safe_idx(hourly_raw.get("relative_humidity_2m", []), idx),
                "rain_probability": _safe_idx(hourly_raw.get("precipitation_probability", []), idx),
                "precipitation_mm": _safe_idx(hourly_raw.get("precipitation", []), idx),
                "wind_speed_kmh": _safe_idx(hourly_raw.get("wind_speed_10m", []), idx),
                "wind_gusts_kmh": _safe_idx(hourly_raw.get("wind_gusts_10m", []), idx),
                "cloud_cover_pct": _safe_idx(hourly_raw.get("cloud_cover", []), idx),
                "uv_index": _safe_idx(hourly_raw.get("uv_index", []), idx),
                "weather_code": w_code,
                "condition_text": decode_weather_code(w_code),
            }
        )

    daily_times = daily_raw.get("time") or []
    daily_items: List[Dict[str, Any]] = []
    for idx in range(len(daily_times)):
        w_code = _safe_idx(daily_raw.get("weather_code", []), idx)
        daily_items.append(
            {
                "date": daily_times[idx],
                "temp_max_c": _safe_idx(daily_raw.get("temperature_2m_max", []), idx),
                "temp_min_c": _safe_idx(daily_raw.get("temperature_2m_min", []), idx),
                "rain_probability_max": _safe_idx(daily_raw.get("precipitation_probability_max", []), idx),
                "precipitation_sum_mm": _safe_idx(daily_raw.get("precipitation_sum", []), idx),
                "wind_speed_max_kmh": _safe_idx(daily_raw.get("wind_speed_10m_max", []), idx),
                "uv_index_max": _safe_idx(daily_raw.get("uv_index_max", []), idx),
                "sunrise": _safe_idx(daily_raw.get("sunrise", []), idx),
                "sunset": _safe_idx(daily_raw.get("sunset", []), idx),
                "weather_code": w_code,
                "condition_text": decode_weather_code(w_code),
            }
        )

    visibility_m = _safe_idx(hourly_raw.get("visibility", []), current_hour_idx)
    visibility_km = round(float(visibility_m) / 1000.0, 2) if visibility_m is not None else None
    current_uv = _safe_idx(hourly_raw.get("uv_index", []), current_hour_idx)
    current_rain_prob = _safe_idx(hourly_raw.get("precipitation_probability", []), current_hour_idx)
    current_soil_moisture = _safe_idx(hourly_raw.get("soil_moisture_0_to_7cm", []), current_hour_idx)
    today_sunrise = daily_items[0]["sunrise"] if daily_items else None
    today_sunset = daily_items[0]["sunset"] if daily_items else None

    current_code = current_raw.get("weather_code")
    fetched_at = datetime.now(timezone.utc).isoformat()

    current_data = {
        "location_name": location_name,
        "country": country,
        "admin1": admin1,
        "latitude": float(payload.get("latitude", latitude)),
        "longitude": float(payload.get("longitude", longitude)),
        "timezone": payload.get("timezone", timezone_str or "UTC"),
        "observed_at": current_raw.get("time") or fetched_at,
        "temperature_c": current_raw.get("temperature_2m"),
        "feels_like_c": current_raw.get("apparent_temperature"),
        "humidity": current_raw.get("relative_humidity_2m"),
        "wind_speed_kmh": current_raw.get("wind_speed_10m"),
        "wind_gusts_kmh": current_raw.get("wind_gusts_10m"),
        "wind_direction_deg": current_raw.get("wind_direction_10m"),
        "pressure_hpa": current_raw.get("surface_pressure"),
        "visibility_km": visibility_km,
        "cloud_cover_pct": current_raw.get("cloud_cover"),
        "soil_moisture_m3_m3": round(float(current_soil_moisture), 3) if current_soil_moisture is not None else None,
        "uv_index": current_uv,
        "rain_probability": current_rain_prob,
        "precipitation_mm": current_raw.get("precipitation"),
        "weather_code": current_code,
        "condition_text": decode_weather_code(current_code),
        "is_day": bool(current_raw.get("is_day", 1)),
        "sunrise": today_sunrise,
        "sunset": today_sunset,
        "source": "Open-Meteo Weather API",
    }

    bundle_out = {
        "current": current_data,
        "hourly": hourly_items,
        "daily": daily_items,
        "fetched_at": fetched_at,
        "source": "Open-Meteo Weather & Forecast API (open-meteo.com)",
    }
    _WEATHER_CACHE[weather_cache_key] = (time.monotonic(), bundle_out)
    return bundle_out


async def resolve_location_and_weather(
    location: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    hourly_hours: int = 48,
    forecast_days: int = 7,
) -> Dict[str, Any]:
    """Resolve either coordinates or city name, then fetch live weather bundle."""
    if latitude is not None and longitude is not None:
        return await fetch_weather_bundle(
            latitude=latitude,
            longitude=longitude,
            location_name=location or f"{latitude:.2f}, {longitude:.2f}",
            hourly_hours=hourly_hours,
            forecast_days=forecast_days,
        )

    query = (location or "Hyderabad").strip()
    from app.services.city_visual_service import CURATED_STATE_SCENERY

    if query.lower() in CURATED_STATE_SCENERY:
        st = CURATED_STATE_SCENERY[query.lower()]
        return await fetch_weather_bundle(
            latitude=st["lat"],
            longitude=st["lon"],
            location_name=st["location_name"],
            country=st["country"],
            admin1=st["location_name"],
            hourly_hours=hourly_hours,
            forecast_days=forecast_days,
        )

    matches = await search_locations(query, count=3)
    if not matches:
        raise LocationNotFoundError(
            f"Could not find location '{query}'. Please try a valid city or coordinates."
        )

    best = matches[0]
    return await fetch_weather_bundle(
        latitude=best["latitude"],
        longitude=best["longitude"],
        location_name=best["name"],
        country=best["country"],
        admin1=best["admin1"],
        timezone_str=best["timezone"],
        hourly_hours=hourly_hours,
        forecast_days=forecast_days,
    )
