import asyncio
import os
import sys
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx

if "app.database.session" not in sys.modules:
    TEST_DB = Path(__file__).parent / "test_weathergpt.db"
    if TEST_DB.exists():
        TEST_DB.unlink()
    os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
    os.environ["OPENAI_API_KEY"] = ""

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.database.session import init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas.travel_schemas import TransitLegSchema, RouteOptionSchema, TransitStopSchema  # noqa: E402
from app.services import travel_service as ts  # noqa: E402

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=35.0,
    )


def test_travel_preferences_transit_default_and_persistence():
    async def scenario():
        async with _client() as client:
            email = f"travel_{uuid.uuid4().hex[:8]}@example.com"
            reg = await client.post(
                "/api/auth/register",
                json={
                    "email": email,
                    "full_name": "Travel Tester",
                    "password": "Password123!",
                    "preferred_language": "en",
                    "default_location": "Hyderabad",
                },
            )
            assert reg.status_code == 201
            headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

            # Default for user without saved preference must be Public Transit ('transit')
            pref_default = await client.get("/api/travel/preferences", headers=headers)
            assert pref_default.status_code == 200
            assert pref_default.json()["preferred_transport_mode"] == "transit"

            # Switching preference persists
            upd = await client.put(
                "/api/travel/preferences",
                json={"preferred_transport_mode": "driving"},
                headers=headers,
            )
            assert upd.status_code == 200
            assert upd.json()["preferred_transport_mode"] == "driving"

            pref_again = await client.get("/api/travel/preferences", headers=headers)
            assert pref_again.json()["preferred_transport_mode"] == "driving"

    _run(scenario())


def test_plan_journey_between_a_and_b_weather_aqi_and_honest_transit():
    fake_stops_origin = [
        TransitStopSchema(
            name="RGIA Airport Pushpak Bus Bay",
            stop_type="bus",
            latitude=17.2403,
            longitude=78.4294,
            distance_from_point_m=180,
        )
    ]
    fake_stops_dest = [
        TransitStopSchema(
            name="Charminar Bus Stop",
            stop_type="bus",
            latitude=17.3616,
            longitude=78.4747,
            distance_from_point_m=210,
        )
    ]
    fake_route = RouteOptionSchema(
        route_id="osrm-driving-0",
        label="Primary Corridor Route",
        transport_mode="transit",
        distance_km=24.5,
        duration_minutes=42.0,
        coordinates=[
            [17.2403, 78.4294],
            [17.2850, 78.4450],
            [17.3250, 78.4600],
            [17.3616, 78.4747],
        ],
        legs=[
            TransitLegSchema(
                mode="ROAD",
                instruction="Via PVNR Expressway",
                distance_km=24.5,
                duration_minutes=42.0,
                coordinates=[[17.2403, 78.4294], [17.3616, 78.4747]],
            )
        ],
        provider="OSRM OpenStreetMap Routing",
    )

    async def fake_weather(latitude, longitude, location_name="Route Point", **kwargs):
        return {
            "current": {
                "location_name": location_name,
                "temperature_c": 31.0,
                "feels_like_c": 33.0,
                "humidity": 65,
                "wind_speed_kmh": 18.0,
                "wind_gusts_kmh": 28.0,
                "visibility_km": 9.5,
                "rain_probability": 60,
                "precipitation_mm": 2.1,
                "weather_code": 61,
                "condition_text": "Slight rain",
            },
            "hourly": [
                {
                    "time": "2026-11-28T12:00",
                    "temperature_c": 31.0,
                    "feels_like_c": 33.0,
                    "humidity": 65,
                    "rain_probability": 60,
                    "precipitation_mm": 2.1,
                    "wind_speed_kmh": 18.0,
                    "wind_gusts_kmh": 28.0,
                    "weather_code": 61,
                    "condition_text": "Slight rain",
                }
            ],
        }

    async def fake_aqi(latitude, longitude, location_name="Route Point", **kwargs):
        is_hot = latitude > 17.33
        return {
            "available": True,
            "location_name": location_name,
            "aqi": 175 if is_hot else 88,
            "category": "Moderate" if is_hot else "Satisfactory",
            "category_color": "#EAB308" if is_hot else "#84CC16",
            "pm2_5": 82.0 if is_hot else 34.0,
            "pm10": 115.0 if is_hot else 58.0,
            "main_pollutant": "PM2.5",
            "standard": "India CPCB National AQI",
            "station_note": "Model feed",
            "updated_at": "2026-11-28T10:00:00Z",
        }

    async def scenario():
        with patch.object(ts, "_fetch_google_transit_routes", AsyncMock(return_value=[])), \
             patch.object(ts, "_fetch_osm_transit_stops", AsyncMock(side_effect=[fake_stops_origin, fake_stops_dest])), \
             patch.object(ts, "_fetch_osrm_routes", AsyncMock(return_value=[fake_route])), \
             patch.object(ts, "_reverse_geocode_place", AsyncMock(side_effect=["Shamshabad", "Rajendranagar"])), \
             patch.object(ts, "fetch_weather_bundle", AsyncMock(side_effect=fake_weather)), \
             patch.object(ts, "fetch_live_aqi", AsyncMock(side_effect=fake_aqi)), \
             patch.object(ts, "check_official_warning_feeds", AsyncMock(return_value={"warnings": []})):
            async with _client() as client:
                email = f"tr_hist_{uuid.uuid4().hex[:8]}@example.com"
                reg = await client.post(
                    "/api/auth/register",
                    json={
                        "email": email,
                        "full_name": "Transit User",
                        "password": "Password123!",
                        "preferred_language": "en",
                        "default_location": "Hyderabad",
                    },
                )
                headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

                res = await client.post(
                    "/api/travel/plan-journey",
                    json={
                        "origin": {"name": "Hyderabad Airport", "latitude": 17.2403, "longitude": 78.4294},
                        "destination": {"name": "Charminar, Hyderabad", "latitude": 17.3616, "longitude": 78.4747},
                        "transport_mode": "transit",
                    },
                    headers=headers,
                )
                assert res.status_code == 200, res.text
                data = res.json()
                assert data["transport_mode"] == "transit"
                assert data["schedules_available"] is False
                assert data["fares_available"] is False
                assert "unavailable" in data["transit_coverage_note"].lower()
                assert len(data["segments"]) >= 4
                assert len(data["pollution_hotspots"]) >= 1
                assert data["segments"][0]["reading_type"] == "observation"
                assert data["segments"][-1]["reading_type"] == "forecast"

                recent = await client.get("/api/travel/recent", headers=headers)
                assert recent.status_code == 200
                assert len(recent.json()) == 1

                cleared = await client.delete("/api/travel/recent", headers=headers)
                assert cleared.status_code == 204

    _run(scenario())
