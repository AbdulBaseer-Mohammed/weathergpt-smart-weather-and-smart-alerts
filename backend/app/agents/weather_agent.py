import time
from typing import Any, Dict, Optional

from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
)


async def run_weather_agent(
    location: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
) -> Dict[str, Any]:
    """
    AGENT 1: WEATHER AGENT
    Fetches real-time weather, hourly forecasts (48h), and 7-day forecasts
    from Open-Meteo APIs without fabricating any meteorological values.
    """
    started = time.perf_counter()
    try:
        bundle = await resolve_location_and_weather(
            location=location,
            latitude=latitude,
            longitude=longitude,
            hourly_hours=48,
        )
        duration_ms = int((time.perf_counter() - started) * 1000)
        current = bundle["current"]
        daily = bundle["daily"]

        tomorrow = daily[1] if len(daily) > 1 else (daily[0] if daily else {})
        summary = (
            f"Fetched live weather for {current['location_name']}: "
            f"{current['temperature_c']}°C, {current['condition_text']}, "
            f"rain prob {current.get('rain_probability', 0)}%."
        )

        return {
            "ok": True,
            "bundle": bundle,
            "tomorrow": tomorrow,
            "trace": {
                "agent": "Weather Agent",
                "stage": "Live Telemetry & Forecast Retrieval",
                "status": "completed",
                "duration_ms": duration_ms,
                "summary": summary,
                "details": {
                    "location": current["location_name"],
                    "source": bundle["source"],
                    "observed_at": current["observed_at"],
                    "hourly_points": len(bundle["hourly"]),
                    "daily_points": len(daily),
                },
            },
        }
    except (LocationNotFoundError, WeatherAPIUnavailableError) as exc:
        duration_ms = int((time.perf_counter() - started) * 1000)
        return {
            "ok": False,
            "error": str(exc),
            "trace": {
                "agent": "Weather Agent",
                "stage": "Live Telemetry & Forecast Retrieval",
                "status": "degraded",
                "duration_ms": duration_ms,
                "summary": str(exc),
                "details": {"location": location or "unknown"},
            },
        }
