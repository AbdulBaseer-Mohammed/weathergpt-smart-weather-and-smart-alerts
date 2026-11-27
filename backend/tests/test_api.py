import asyncio
import os
import sys
from pathlib import Path

import httpx

# Use isolated test SQLite DB before importing app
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

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=30.0,
    )


def test_health_check():
    async def scenario():
        async with _client() as client:
            resp = await client.get("/api/health")
            assert resp.status_code == 200
            data = resp.json()
            assert data["status"] == "ok"
            assert data["app"] == "WeatherGPT"

    _run(scenario())


def test_auth_and_protected_endpoints():
    async def scenario():
        async with _client() as client:
            # Unauthenticated access to protected endpoints must fail with 401
            assert (await client.get("/api/auth/me")).status_code == 401
            assert (await client.get("/api/locations")).status_code == 401
            assert (await client.get("/api/settings")).status_code == 401

            # Register
            reg = await client.post(
                "/api/auth/register",
                json={
                    "email": "hackathon@weathergpt.dev",
                    "full_name": "Demo Judge",
                    "password": "StrongPassword123",
                    "preferred_language": "en",
                    "default_location": "Hyderabad",
                },
            )
            assert reg.status_code == 201, reg.text
            assert reg.json()["access_token"]

            # Login
            login = await client.post(
                "/api/auth/login",
                json={"email": "hackathon@weathergpt.dev", "password": "StrongPassword123"},
            )
            assert login.status_code == 200
            headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

            # Me
            me = await client.get("/api/auth/me", headers=headers)
            assert me.status_code == 200
            assert me.json()["email"] == "hackathon@weathergpt.dev"

            # Settings get & update
            s_get = await client.get("/api/settings", headers=headers)
            assert s_get.status_code == 200
            assert s_get.json()["default_location"] == "Hyderabad"

            s_put = await client.put(
                "/api/settings",
                headers=headers,
                json={"rain_prob_threshold": 65.0, "preferred_language": "te"},
            )
            assert s_put.status_code == 200
            assert s_put.json()["rain_prob_threshold"] == 65.0
            assert s_put.json()["preferred_language"] == "te"

            # Saved locations add/list/delete
            loc_add = await client.post(
                "/api/locations",
                headers=headers,
                json={
                    "city_name": "Mumbai",
                    "country": "India",
                    "admin1": "Maharashtra",
                    "latitude": 19.076,
                    "longitude": 72.8777,
                    "timezone": "Asia/Kolkata",
                    "is_primary": False,
                },
            )
            assert loc_add.status_code == 201
            loc_id = loc_add.json()["id"]

            locs = (await client.get("/api/locations", headers=headers)).json()
            assert any(item["city_name"] == "Mumbai" for item in locs)

            del_res = await client.delete(f"/api/locations/{loc_id}", headers=headers)
            assert del_res.status_code == 204

    _run(scenario())


def test_live_weather_risk_alerts_and_langgraph_chat():
    async def scenario():
        async with _client() as client:
            login = await client.post(
                "/api/auth/login",
                json={"email": "hackathon@weathergpt.dev", "password": "StrongPassword123"},
            )
            assert login.status_code == 200
            headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

            # 1. Search Hyderabad via Open-Meteo Geocoding
            search = await client.get("/api/weather/search", params={"q": "Hyderabad"})
            assert search.status_code == 200, search.text
            results = search.json()
            assert len(results) >= 1
            assert "hyderabad" in results[0]["name"].lower()

            # 2. Invalid location handled gracefully
            bad_loc = await client.get("/api/weather/current", params={"location": "Zxqvk999NotACity"})
            assert bad_loc.status_code == 404

            # 3. Live weather forecast for Hyderabad
            forecast = await client.get("/api/weather/forecast", params={"location": "Hyderabad"})
            assert forecast.status_code == 200, forecast.text
            bundle = forecast.json()
            assert bundle["current"]["temperature_c"] is not None
            assert len(bundle["hourly"]) == 24
            assert len(bundle["daily"]) == 7

            # 4. Deterministic Risk Analysis
            risk = await client.get("/api/risk/analysis", params={"location": "Hyderabad"})
            assert risk.status_code == 200
            risk_data = risk.json()
            assert risk_data["overall_level"] in {"LOW", "MODERATE", "HIGH", "SEVERE"}
            assert len(risk_data["risks"]) == 4
            assert "NOT official government warnings" in risk_data["disclaimer"]

            # 5. Smart Alert Check & Preview Notification
            alert_check = await client.post(
                "/api/alerts/check", headers=headers, json={"location": "Hyderabad"}
            )
            assert alert_check.status_code == 200, alert_check.text
            assert len(alert_check.json()["official_sources_checked"]) == 2

            preview = await client.post(
                "/api/alerts/preview", headers=headers, params={"location": "Hyderabad"}
            )
            assert preview.status_code == 201
            assert preview.json()["is_official"] is False

            # 6. LangGraph Multi-Agent Chat (Demo Prompt)
            chat = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "Will heavy rainfall affect my travel tomorrow?",
                    "location": "Hyderabad",
                    "language": "en",
                    "session_id": "demo-session",
                },
            )
            assert chat.status_code == 200, chat.text
            chat_data = chat.json()
            assert chat_data["location_used"] == "Hyderabad"
            assert len(chat_data["agent_trace"]) == 5
            agent_names = [t["agent"] for t in chat_data["agent_trace"]]
            assert "Weather Agent" in agent_names
            assert "Risk Analysis Agent" in agent_names
            assert "Smart Alert Agent" in agent_names
            assert "Advisory Agent" in agent_names

            # Verify chat history persisted
            hist = await client.get(
                "/api/assistant/history", headers=headers, params={"session_id": "demo-session"}
            )
            assert hist.status_code == 200
            assert len(hist.json()) == 2

    _run(scenario())
