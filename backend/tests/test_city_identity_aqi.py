import asyncio
import os
import sys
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

from app.database.session import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.city_visual_models import CityVisualAssets  # noqa: E402
from app.services import air_quality as aq  # noqa: E402
from app.services import city_visual_service as cvs  # noqa: E402

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=30.0,
    )


def test_cpcb_aqi_breakpoints_and_categories():
    # Good: PM2.5 <= 30, PM10 <= 50
    val, dom = aq.compute_cpcb_index(pm2_5=18.0, pm10=35.0)
    assert val is not None and 0 <= val <= 50
    assert aq.classify_cpcb_aqi(val)[0] == "Good"

    # Moderate: PM2.5 = 75 -> 101-200
    val2, dom2 = aq.compute_cpcb_index(pm2_5=75.0, pm10=120.0)
    assert val2 is not None and 101 <= val2 <= 200
    assert dom2 == "PM2.5"
    assert aq.classify_cpcb_aqi(val2)[0] == "Moderate"

    # Poor / Very Poor / Severe ranges
    assert aq.classify_cpcb_aqi(250)[0] == "Poor"
    assert aq.classify_cpcb_aqi(340)[0] == "Very Poor"
    assert aq.classify_cpcb_aqi(440)[0] == "Severe"


def test_city_and_state_identity_mappings_and_db_caching():
    expected_cities = [
        ("Hyderabad", "Charminar"),
        ("Delhi", "India Gate"),
        ("Mumbai", "Gateway of India"),
        ("Bengaluru", "Vidhana Soudha"),
        ("Chennai", "Marina Beach"),
        ("Kolkata", "Howrah Bridge"),
        ("Jaipur", "Hawa Mahal"),
        ("Agra", "Taj Mahal"),
        ("Visakhapatnam", "Beach Road"),
        ("Vijayawada", "Prakasam Barrage"),
    ]
    expected_states = ["Telangana", "Andhra Pradesh", "Kerala", "Rajasthan", "Maharashtra"]

    async def fake_wiki(title: str):
        slug = title.lower().replace(" ", "_")
        return (
            f"https://upload.wikimedia.org/wikipedia/commons/sample_{slug}.jpg",
            "Wikimedia Commons / Wikipedia",
            f"Wikimedia Commons ({title})",
        )

    async def scenario():
        with patch.object(cvs, "_fetch_wikipedia_page_image", AsyncMock(side_effect=fake_wiki)):
            async with _client() as client:
                for city, landmark_substr in expected_cities:
                    r = await client.get("/api/weather/city-identity", params={"location": city})
                    assert r.status_code == 200, r.text
                    data = r.json()
                    assert data["location_type"] == "city"
                    assert landmark_substr.lower() in data["landmark_name"].lower()
                    assert data["image_url"].startswith("https://")

                # Re-querying Hyderabad must reuse cached row without creating duplicates
                r2 = await client.get("/api/weather/city-identity", params={"location": "Hyderabad"})
                assert r2.status_code == 200
                with SessionLocal() as db:
                    hyd_rows = (
                        db.query(CityVisualAssets)
                        .filter(CityVisualAssets.location_id == "city:hyderabad")
                        .all()
                    )
                    assert len(hyd_rows) == 1

                for state_name in expected_states:
                    rs = await client.get("/api/weather/city-identity", params={"location": state_name})
                    assert rs.status_code == 200
                    sdata = rs.json()
                    assert sdata["location_type"] == "state"
                    assert sdata["location_name"] == state_name
                    assert sdata["image_url"].startswith("https://")

    _run(scenario())


def test_live_aqi_endpoint_never_fakes_stations_and_handles_unavailable():
    async def scenario():
        async with _client() as client:
            resp = await client.get("/api/weather/aqi", params={"location": "Hyderabad"})
            assert resp.status_code == 200
            data = resp.json()
            assert data["reporting_stations"] is None
            if data["available"]:
                assert 0 <= data["aqi"] <= 500
                assert data["category"] in ("Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe")
                assert "CPCB" in data["standard"]

    _run(scenario())
