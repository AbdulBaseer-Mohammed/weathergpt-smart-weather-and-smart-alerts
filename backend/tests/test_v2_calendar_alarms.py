import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

TEST_DB_V2 = Path(__file__).parent / "test_weathergpt_v2.db"
if TEST_DB_V2.exists():
    TEST_DB_V2.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_V2.as_posix()}"
os.environ["OPENAI_API_KEY"] = ""
os.environ["MONITORING_ENABLED"] = "false"

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.database.session import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.models import (  # noqa: E402
    NotificationHistory,
    PlannedActivity,
    WeatherAlarmPreference,
    WeatherMonitoringJob,
)
from app.monitoring.engine import evaluate_activity_weather, parse_event_datetimes  # noqa: E402
from app.notifications.dispatcher import dispatch_central_notification  # noqa: E402
from app.scheduler.worker import recover_stale_jobs, run_due_monitoring_cycle  # noqa: E402

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=30.0,
    )


def _build_test_fixture_weather_bundle(target_date: str, rain_prob: float, wind_kmh: float, temp_c: float):
    """Clearly labeled synthetic test fixture for isolated risk-simulation unit tests."""
    hourly = []
    for hr in range(24):
        hourly.append(
            {
                "time": f"{target_date}T{hr:02d}:00",
                "temperature_c": temp_c,
                "feels_like_c": temp_c + 2.0,
                "humidity": 82.0,
                "rain_probability": rain_prob if hr in (15, 16, 17, 18) else 15.0,
                "precipitation_mm": 12.0 if hr in (16, 17) else 0.0,
                "wind_speed_kmh": wind_kmh if hr in (16, 17) else 12.0,
                "uv_index": 5.0,
                "weather_code": 95 if rain_prob >= 80 else 2,
                "condition_text": "Thunderstorm" if rain_prob >= 80 else "Partly cloudy",
            }
        )
    return {
        "current": {
            "location_name": "Hyderabad",
            "country": "India",
            "admin1": "Telangana",
            "latitude": 17.385,
            "longitude": 78.4867,
            "timezone": "Asia/Kolkata",
            "observed_at": f"{target_date}T12:00",
            "temperature_c": temp_c,
            "feels_like_c": temp_c + 2.0,
            "humidity": 80.0,
            "wind_speed_kmh": 15.0,
            "wind_direction_deg": 180.0,
            "pressure_hpa": 1005.0,
            "visibility_km": 8.0,
            "uv_index": 5.0,
            "rain_probability": 20.0,
            "precipitation_mm": 0.0,
            "weather_code": 2,
            "condition_text": "Partly cloudy",
            "is_day": True,
            "source": "Synthetic Test Fixture",
        },
        "hourly": hourly,
        "daily": [
            {
                "date": target_date,
                "temp_max_c": temp_c,
                "temp_min_c": temp_c - 7.0,
                "rain_probability_max": rain_prob,
                "precipitation_sum_mm": 24.0 if rain_prob >= 80 else 1.0,
                "wind_speed_max_kmh": wind_kmh,
                "uv_index_max": 6.0,
                "weather_code": 95 if rain_prob >= 80 else 2,
                "condition_text": "Thunderstorm" if rain_prob >= 80 else "Partly cloudy",
            }
        ],
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "source": "Synthetic Test Fixture",
    }


def test_timezone_conversion():
    utc_start, utc_end, end_hhmm, tz = parse_event_datetimes(
        "2026-12-05", "16:00", None, 180, "Asia/Kolkata"
    )
    assert tz == "Asia/Kolkata"
    assert end_hhmm == "19:00"
    # 16:00 IST (UTC+05:30) == 10:30 UTC
    assert utc_start.hour == 10 and utc_start.minute == 30
    assert utc_end.hour == 13 and utc_end.minute == 30


def test_plans_calendar_devices_alarms_and_planner_api():
    async def scenario():
        async with _client() as client:
            reg = await client.post(
                "/api/auth/register",
                json={
                    "email": "v2user@weathergpt.dev",
                    "full_name": "WeatherGPT 2.0 User",
                    "password": "SecurePass2026",
                    "preferred_language": "en",
                    "default_location": "Hyderabad",
                },
            )
            assert reg.status_code == 201, reg.text
            headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

            # 1. Create a future Cricket Match (within forecast horizon: +2 days)
            match_date = (datetime.now(timezone.utc) + timedelta(days=2)).strftime("%Y-%m-%d")
            cricket = await client.post(
                "/api/plans",
                headers=headers,
                json={
                    "title": "Outdoor Cricket Match",
                    "location_name": "Hyderabad",
                    "timezone": "Asia/Kolkata",
                    "planned_date": match_date,
                    "start_time": "16:00",
                    "end_time": "19:00",
                    "duration_minutes": 180,
                    "category": "Cricket match",
                    "description": "Evening turf match",
                },
            )
            assert cricket.status_code == 201, cricket.text
            cricket_id = cricket.json()["id"]
            assert cricket.json()["latest_assessment"]["forecast_available"] is True

            # 2. Create a Wedding beyond 16-day forecast horizon (must NEVER invent weather!)
            far_date = (datetime.now(timezone.utc) + timedelta(days=35)).strftime("%Y-%m-%d")
            wedding = await client.post(
                "/api/plans",
                headers=headers,
                json={
                    "title": "Outdoor Wedding Ceremony",
                    "location_name": "Hyderabad",
                    "timezone": "Asia/Kolkata",
                    "planned_date": far_date,
                    "start_time": "18:00",
                    "duration_minutes": 240,
                    "category": "Wedding",
                },
            )
            assert wedding.status_code == 201, wedding.text
            assert wedding.json()["forecast_status"] == "Forecast not yet available"
            assert wedding.json()["monitoring_status"] == "Waiting for forecast"
            wedding_id = wedding.json()["id"]

            # Calendar queries
            upcoming = await client.get("/api/calendar/upcoming", headers=headers)
            assert upcoming.status_code == 200
            assert len(upcoming.json()) >= 2

            by_date = await client.get(f"/api/calendar/{match_date}", headers=headers)
            assert by_date.status_code == 200
            assert len(by_date.json()) == 1

            # 3 & 4. Register Android, iOS & Web push tokens
            for plat, tok in [
                ("android", "ExponentPushToken[android-test-token-001]"),
                ("ios", "ExponentPushToken[ios-test-token-002]"),
                ("web", "fcm-web-token-test-003"),
            ]:
                r = await client.post(
                    "/api/notifications/register-device",
                    headers=headers,
                    json={"platform": plat, "token": tok, "device_name": f"Test {plat}"},
                )
                assert r.status_code == 201, r.text

            # Enable web preferences
            pref = await client.put(
                "/api/notifications/preferences",
                headers=headers,
                json={"browser_notifications": True, "in_app_notifications": True},
            )
            assert pref.status_code == 200

            # 12. Alternative Times, My Day & Emergency Mode
            alts = await client.post(
                "/api/planner/alternative-times",
                headers=headers,
                json={"plan_id": cricket_id},
            )
            assert alts.status_code == 200, alts.text
            assert alts.json()["forecast_available"] is True
            # Saved plan must NOT have changed automatically
            refetched = await client.get(f"/api/plans/{cricket_id}", headers=headers)
            assert refetched.json()["start_time"] == "16:00"

            my_day = await client.get("/api/planner/my-day", headers=headers, params={"location": "Hyderabad"})
            assert my_day.status_code == 200
            assert len(my_day.json()["blocks"]) == 4

            emerg = await client.get("/api/planner/emergency", headers=headers, params={"location": "Hyderabad"})
            assert emerg.status_code == 200
            assert len(emerg.json()["emergency_contacts_india"]) >= 3

            # Monitoring status & stop/start
            mon = await client.get(f"/api/monitoring/status/{cricket_id}", headers=headers)
            assert mon.status_code == 200
            assert len(mon.json()["jobs"]) >= 1

            stop_mon = await client.post(
                "/api/monitoring/stop",
                headers=headers,
                json={"plan_id": wedding_id, "run_immediate_check": False},
            )
            assert stop_mon.status_code == 200
            assert stop_mon.json()["monitoring_enabled"] is False

            # Alarms snooze & cancel
            alarms = (await client.get("/api/alarms", headers=headers)).json()
            assert len(alarms) >= 1
            alarm_id = alarms[0]["id"]
            snoozed = await client.post(
                f"/api/alarms/{alarm_id}/snooze", headers=headers, json={"minutes": 60}
            )
            assert snoozed.status_code == 200
            assert snoozed.json()["snoozed_until_utc"] is not None

            cancelled = await client.put(
                f"/api/plans/{wedding_id}",
                headers=headers,
                json={"status": "cancelled"},
            )
            assert cancelled.status_code == 200
            assert cancelled.json()["status"] == "cancelled"

    _run(scenario())


def test_simulated_weather_risk_official_override_recovery_and_dedup():
    """
    Tests isolated synthetic risk fixtures, official warning overrides,
    job recovery after restart, ordinary advance reminders, and idempotent deduplication.
    """

    async def scenario():
        db = SessionLocal()
        try:
            from app.models.models import User

            user = db.query(User).filter(User.email == "v2user@weathergpt.dev").first()
            assert user is not None

            # Create an isolated PlannedActivity with no prior assessments
            sim_date = (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%d")
            s_utc, e_utc, e_hhmm, r_tz = parse_event_datetimes(sim_date, "16:00", "19:00", 180, "Asia/Kolkata")
            activity = PlannedActivity(
                user_id=user.id,
                title="Simulated Risk Fixture Match",
                location_name="Hyderabad",
                timezone=r_tz,
                planned_date=sim_date,
                start_time="16:00",
                end_time=e_hhmm,
                duration_minutes=180,
                start_at_utc=s_utc,
                end_at_utc=e_utc,
                category="Cricket match",
                reminder_preferences={"intervals": ["24h"], "priority": "HIGH"},
                monitoring_enabled=True,
                status="active",
            )
            db.add(activity)
            db.flush()
            alarm = WeatherAlarmPreference(
                user_id=user.id,
                activity_id=activity.id,
                title="Simulated Risk Alarm",
                location_name="Hyderabad",
                monitored_conditions=["rain", "thunderstorm", "wind"],
                priority="HIGH",
                reminder_intervals=["24h"],
                enabled=True,
            )
            db.add(alarm)
            db.commit()
            db.refresh(activity)
            from app.scheduler.worker import sync_jobs_for_activity
            sync_jobs_for_activity(db, activity)

            # 6 & 7. Simulate severe thunderstorm & heavy rain risk via isolated test fixture
            risky_bundle = _build_test_fixture_weather_bundle(
                activity.planned_date, rain_prob=90.0, wind_kmh=55.0, temp_c=31.0
            )
            assessment = await evaluate_activity_weather(
                db=db,
                activity=activity,
                weather_bundle_override=risky_bundle,
                official_feed_override={"sources": [], "official_warnings": []},
                notify_on_risk=True,
            )
            assert assessment.overall_risk_level in ("HIGH", "SEVERE")
            assert activity.monitoring_status == "Potential weather issue detected"

            # Verify linked notification created
            notifs = (
                db.query(NotificationHistory)
                .filter(NotificationHistory.activity_id == activity.id)
                .all()
            )
            assert len(notifs) >= 1
            assert notifs[-1].payload.get("activity_id") == activity.id

            # 8. Official warning override test
            official_res = {
                "sources": [],
                "official_warnings": [
                    {
                        "category": "Thunderstorm",
                        "severity": "SEVERE",
                        "title": "IMD Red Alert for Hyderabad",
                        "description": "Severe thunderstorm and squall warning.",
                        "issuing_source": "India Meteorological Department (IMD)",
                        "is_official": True,
                    }
                ],
            }
            assessment_official = await evaluate_activity_weather(
                db=db,
                activity=activity,
                weather_bundle_override=risky_bundle,
                official_feed_override=official_res,
                notify_on_risk=True,
            )
            assert assessment_official.official_warning_received is True
            assert assessment_official.overall_risk_level == "SEVERE"
            assert activity.monitoring_status == "Official warning received"

            # 15. Verify duplicate notifications with identical idempotency key are prevented
            from app.models.models import User

            user = db.query(User).filter(User.id == activity.user_id).first()
            first = await dispatch_central_notification(
                db=db,
                user=user,
                title="Dedup Test",
                message="Should only send once",
                activity_id=activity.id,
                idempotency_key="dedup-test-key-1",
            )
            second = await dispatch_central_notification(
                db=db,
                user=user,
                title="Dedup Test",
                message="Should only send once",
                activity_id=activity.id,
                idempotency_key="dedup-test-key-1",
            )
            assert first["deduplicated"] is False
            assert second["deduplicated"] is True

            # 10. Simulate backend crash leaving a job stuck in 'running' and recover it
            job = (
                db.query(WeatherMonitoringJob)
                .filter(WeatherMonitoringJob.activity_id == activity.id)
                .first()
            )
            assert job is not None
            job.status = "running"
            job.locked_at = datetime.now(timezone.utc) - timedelta(minutes=15)
            job.locked_by = "crashed-worker"
            db.commit()

            recovered = recover_stale_jobs(db, stale_minutes=5)
            assert recovered >= 1
            db.refresh(job)
            assert job.status == "pending"

            # 5. Test ordinary scheduled reminder job execution
            rem_job = WeatherMonitoringJob(
                user_id=activity.user_id,
                activity_id=activity.id,
                job_type="reminder_24h",
                scheduled_for_utc=datetime.now(timezone.utc) - timedelta(minutes=1),
                timezone=activity.timezone,
                status="pending",
                idempotency_key=f"test-rem-{datetime.now(timezone.utc).timestamp()}",
            )
            db.add(rem_job)
            db.commit()
            cycle = await run_due_monitoring_cycle(db)
            assert cycle["processed"] >= 1
        finally:
            db.close()

    _run(scenario())
