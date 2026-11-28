import asyncio
import os
import sys
import uuid
from pathlib import Path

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
from app.services.multichannel_notifications import MultilingualNotificationFormatter  # noqa: E402

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=45.0,
    )


async def _register_user(client, language="ur", default_location="Delhi"):
    email = f"ml_{uuid.uuid4().hex[:8]}@example.com"
    resp = await client.post(
        "/api/auth/register",
        json={
            "email": email,
            "full_name": "Multilingual Test User",
            "password": "Password123!",
            "preferred_language": language,
            "default_location": default_location,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"], resp.json()["user"]


def test_urdu_language_and_voice_preferences_persistence():
    async def scenario():
        async with _client() as client:
            token, user = await _register_user(client, language="ur", default_location="Delhi")
            assert user["preferred_language"] == "ur"
            headers = {"Authorization": f"Bearer {token}"}

            s_get = await client.get("/api/settings", headers=headers)
            assert s_get.status_code == 200, s_get.text
            data = s_get.json()
            assert data["preferred_language"] == "ur"
            assert "speech_enabled" in data
            assert "speech_speed" in data

            s_put = await client.put(
                "/api/settings",
                headers=headers,
                json={
                    "preferred_language": "ur",
                    "preferred_voice_language": "ur-IN",
                    "speech_enabled": False,
                    "automatic_critical_alert_speech": True,
                    "speech_speed": 1.25,
                },
            )
            assert s_put.status_code == 200, s_put.text
            updated = s_put.json()
            assert updated["preferred_language"] == "ur"
            assert updated["preferred_voice_language"] == "ur-IN"
            assert updated["speech_enabled"] is False
            assert updated["automatic_critical_alert_speech"] is True
            assert updated["speech_speed"] == 1.25

            # Confirm persisted across reload/GET
            s_get2 = await client.get("/api/settings", headers=headers)
            assert s_get2.status_code == 200
            persisted = s_get2.json()
            assert persisted["speech_enabled"] is False
            assert persisted["automatic_critical_alert_speech"] is True
            assert persisted["speech_speed"] == 1.25

            # Verify legacy/BCP-47 locale preferences normalize cleanly without losing selection
            for raw_loc, expected_code, expected_voice in [
                ("hi-IN", "hi", "hi-IN"),
                ("te-IN", "te", "te-IN"),
                ("ur-IN", "ur", "ur-IN"),
                ("en-IN", "en", "en-IN"),
            ]:
                norm_put = await client.put(
                    "/api/settings",
                    headers=headers,
                    json={"preferred_language": raw_loc},
                )
                assert norm_put.status_code == 200, norm_put.text
                assert norm_put.json()["preferred_language"] == expected_code
                assert norm_put.json()["preferred_voice_language"] == expected_voice

    _run(scenario())


def test_location_independent_comparison_and_followup_queries():
    async def scenario():
        async with _client() as client:
            token, _ = await _register_user(client, language="en", default_location="Delhi")
            headers = {"Authorization": f"Bearer {token}"}

            # 1. Explicit city overrides default_location ("Delhi") -> must use Hyderabad
            r1 = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "What is the weather in Hyderabad tomorrow?",
                    "location": "Delhi",
                    "language": "en",
                    "session_id": "loc-override-session",
                },
            )
            assert r1.status_code == 200, r1.text
            d1 = r1.json()
            assert d1["location_used"] == "Hyderabad"
            assert "Hyderabad" in d1["reply"]

            # 2. Follow-up turn without repeating city name preserves previous city (Hyderabad)
            r2 = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "Will it rain there tomorrow?",
                    "location": "Delhi",
                    "language": "en",
                    "session_id": "loc-override-session",
                },
            )
            assert r2.status_code == 200, r2.text
            d2 = r2.json()
            assert d2["location_used"] == "Hyderabad"
            assert "Hyderabad" in d2["reply"]

            # 3. Comparison query across two cities
            r3 = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "Compare Delhi and Hyderabad weather",
                    "location": "Mumbai",
                    "language": "en",
                    "session_id": "compare-session",
                },
            )
            assert r3.status_code == 200, r3.text
            d3 = r3.json()
            assert "Delhi" in d3["reply"] and "Hyderabad" in d3["reply"]

            # 4. Explicit "here" resolves to current active location
            r4 = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "Will it rain here today?",
                    "location": "Chennai",
                    "language": "en",
                    "session_id": "here-session",
                },
            )
            assert r4.status_code == 200, r4.text
            assert r4.json()["location_used"] == "Chennai"

            # 5. Unknown city asks for clarification instead of silently falling back to Delhi
            r5 = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "What is the weather in Zxqvk999NotACity tomorrow?",
                    "location": "Delhi",
                    "language": "en",
                    "session_id": "unknown-city-session",
                },
            )
            assert r5.status_code == 200, r5.text
            d5 = r5.json()
            assert "Zxqvk999NotACity" in d5["reply"]
            assert "Delhi" not in d5["reply"]

    _run(scenario())


def test_urdu_notifications_ai_reply_and_soil_moisture_schema():
    async def scenario():
        # Verify Urdu alert formatter
        title, body = MultilingualNotificationFormatter.format_alert(
            category="heavy_rain",
            language="ur",
            mode="farmer",
            location="Hyderabad",
            temp_c=31,
            rain_prob=85,
            wind_kmh=42,
            window="08:00 AM",
        )
        assert "WeatherGPT" in title and ("بارش" in title or "وارننگ" in title)
        assert "کسان" in body and "Hyderabad" in body

        async with _client() as client:
            token, _ = await _register_user(client, language="ur", default_location="Hyderabad")
            headers = {"Authorization": f"Bearer {token}"}

            # Urdu assistant chat
            ur_chat = await client.post(
                "/api/assistant/chat",
                headers=headers,
                json={
                    "message": "کل حیدرآباد کا موسم کیسا رہے گا؟",
                    "location": "Hyderabad",
                    "language": "ur",
                    "session_id": "ur-session",
                },
            )
            assert ur_chat.status_code == 200, ur_chat.text
            ur_data = ur_chat.json()
            assert ur_data["location_used"] == "Hyderabad"
            assert any(word in ur_data["reply"] for word in ["حیدرآباد", "درجہ حرارت", "موسم", "Hyderabad"])

            # Verify Farmer Mode telemetry schema exposes soil_moisture_m3_m3
            fc = await client.get("/api/weather/forecast", params={"location": "Hyderabad"})
            assert fc.status_code == 200, fc.text
            cur = fc.json()["current"]
            assert "soil_moisture_m3_m3" in cur

    _run(scenario())
