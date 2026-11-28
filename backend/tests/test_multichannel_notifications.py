import asyncio
import hashlib
import hmac
import json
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

from app.core.config import Settings, get_settings  # noqa: E402
from app.database.session import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.notification_models import NotificationDeliveryStatus  # noqa: E402
from app.services import multichannel_notifications as mcn  # noqa: E402

init_db()


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=30.0,
    )


async def _register_user(client, language="en", role="consumer"):
    email = f"notif_{uuid.uuid4().hex[:8]}@example.com"
    resp = await client.post(
        "/api/auth/register",
        json={
            "email": email,
            "full_name": "Test Farmer",
            "password": "Password123!",
            "preferred_language": language,
            "default_location": "Vijayawada",
            "role": role,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"], resp.json()["user"]


def test_mobile_otp_whatsapp_consent_sms_multilingual_dedup_and_disconnect():
    async def scenario():
        async with _client() as client:
            token, user = await _register_user(client, language="te", role="farmer")
            headers = {"Authorization": f"Bearer {token}"}

            # 1. Attempting WhatsApp connect BEFORE mobile verification or WITHOUT consent fails
            no_consent = await client.post(
                "/api/notifications/connect-whatsapp",
                json={
                    "country_code": "+91",
                    "whatsapp_number": "9876543210",
                    "consent_given": False,
                },
                headers=headers,
            )
            assert no_consent.status_code == 400

            no_verify = await client.post(
                "/api/notifications/connect-whatsapp",
                json={
                    "country_code": "+91",
                    "whatsapp_number": "9876543210",
                    "consent_given": True,
                },
                headers=headers,
            )
            assert no_verify.status_code == 400

            # 2. Request OTP (dev preview exposed when SMS_API_KEY unconfigured in development)
            req_otp = await client.post(
                "/api/notifications/verify-phone",
                json={
                    "action": "request_otp",
                    "country_code": "+91",
                    "mobile_number": "9876543210",
                    "whatsapp_same": True,
                },
                headers=headers,
            )
            assert req_otp.status_code == 200
            otp_payload = req_otp.json()
            assert otp_payload["is_mobile_verified"] is False
            otp = otp_payload["dev_preview_otp"]
            assert otp and len(otp) == 6

            # Wrong OTP rejected
            bad_otp = await client.post(
                "/api/notifications/verify-phone",
                json={
                    "action": "verify_otp",
                    "country_code": "+91",
                    "mobile_number": "9876543210",
                    "otp_code": "000000",
                },
                headers=headers,
            )
            assert bad_otp.status_code == 400

            # Valid OTP succeeds
            good_otp = await client.post(
                "/api/notifications/verify-phone",
                json={
                    "action": "verify_otp",
                    "country_code": "+91",
                    "mobile_number": "9876543210",
                    "otp_code": otp,
                },
                headers=headers,
            )
            assert good_otp.status_code == 200
            assert good_otp.json()["is_mobile_verified"] is True

            # 3. Connect WhatsApp with explicit opt-in consent
            wa_conn = await client.post(
                "/api/notifications/connect-whatsapp",
                json={
                    "country_code": "+91",
                    "whatsapp_number": "9876543210",
                    "consent_given": True,
                    "enable_sms_alerts": True,
                    "enable_whatsapp_alerts": True,
                },
                headers=headers,
            )
            assert wa_conn.status_code == 200
            assert wa_conn.json()["connected"] is True

            # 4. Register Push Token + update Sound & Advance Warning Preferences
            push_reg = await client.post(
                "/api/notifications/register-device",
                json={
                    "platform": "android",
                    "token": "ExponentPushToken[test_device_token_12345]",
                    "device_name": "Pixel Test",
                },
                headers=headers,
            )
            assert push_reg.status_code == 201

            pref_upd = await client.put(
                "/api/notifications/channel-preferences",
                json={
                    "sound_enabled": True,
                    "sound_volume": 85,
                    "critical_sound_only": False,
                    "voice_announcement_enabled": True,
                    "advance_warning_hours": [24, 12, 6, 3, 0],
                    "farmer_mode_enabled": True,
                    "city_mode_enabled": True,
                },
                headers=headers,
            )
            assert pref_upd.status_code == 200
            assert pref_upd.json()["sound_volume"] == 85

            # 5. Mock WhatsApp Cloud API, SMS Gateway & Expo Push for real multi-channel dispatch + Telugu/Hindi/English
            wa_mock = AsyncMock(return_value=("sent", "wamid.TEST_WA_1001", None))
            sms_mock = AsyncMock(return_value=("sent", "msg91_req_2002", None))
            push_mock = AsyncMock(return_value=("sent", "push_1_devices", None))

            with patch.object(mcn.WhatsAppNotificationService, "send_message", wa_mock), \
                 patch.object(mcn.SMSNotificationService, "send_alert_sms", sms_mock), \
                 patch.object(mcn.PushNotificationService, "send_push", push_mock):
                # Test Telugu Farmer Heavy Rain Alert
                te_res = await client.post(
                    "/api/notifications/test-channels",
                    json={
                        "category": "heavy_rain",
                        "priority_level": "LEVEL_3",
                        "language": "te",
                        "mode": "farmer",
                        "channels": ["whatsapp", "sms", "push", "in_app"],
                    },
                    headers=headers,
                )
                assert te_res.status_code == 200
                te_data = te_res.json()
                assert "వర్షం" in te_data["message"]
                statuses = {d["channel"]: d["status"] for d in te_data["deliveries"]}
                assert statuses["whatsapp"] == "sent"
                assert statuses["sms"] == "sent"
                assert statuses["push"] == "sent"
                assert statuses["in_app"] == "delivered"

                # Test Hindi City High Wind Alert
                hi_res = await client.post(
                    "/api/notifications/test-channels",
                    json={
                        "category": "high_wind",
                        "priority_level": "LEVEL_3",
                        "language": "hi",
                        "mode": "city",
                        "channels": ["whatsapp", "sms", "in_app"],
                    },
                    headers=headers,
                )
                assert hi_res.status_code == 200
                assert "हवा" in hi_res.json()["message"]

            # 6. Duplicate Alert Prevention via WeatherAlertScheduler
            fake_bundle = {
                "current": {
                    "location_name": "Vijayawada",
                    "temperature_c": 41.0,
                    "rain_probability": 85.0,
                    "wind_speed_kmh": 52.0,
                    "weather_code": 65,
                },
                "hourly": [{"temperature_c": 41.0, "rain_probability": 85.0, "wind_speed_kmh": 52.0, "weather_code": 65}],
            }
            with SessionLocal() as db:
                from app.models.models import User

                u = db.query(User).filter(User.id == user["id"]).first()
                with patch.object(mcn.WhatsAppNotificationService, "send_message", AsyncMock(return_value=("sent", "wamid.SCHED_1", None))), \
                     patch.object(mcn.SMSNotificationService, "send_alert_sms", AsyncMock(return_value=("sent", "sms.SCHED_1", None))):
                    first_run = await mcn.WeatherAlertScheduler.evaluate_and_dispatch(db, u, fake_bundle, official_warnings=[])
                    assert len(first_run) >= 2
                    second_run = await mcn.WeatherAlertScheduler.evaluate_and_dispatch(db, u, fake_bundle, official_warnings=[])
                    for ev in second_run:
                        for d in ev["deliveries"]:
                            assert d["status"] == "deduplicated"

            # 7. WhatsApp & SMS Delivery Webhooks update NotificationDeliveryStatus accurately
            test_cfg = Settings(
                WHATSAPP_VERIFY_TOKEN="wa_verify_123",
                WHATSAPP_APP_SECRET="wa_secret_456",
                SMS_WEBHOOK_SECRET="sms_secret_789",
            )
            with patch("app.api.notifications_channels.get_settings", return_value=test_cfg):
                chal = await client.get(
                    "/api/webhooks/whatsapp",
                    params={
                        "hub.mode": "subscribe",
                        "hub.verify_token": "wa_verify_123",
                        "hub.challenge": "998877",
                    },
                )
                assert chal.status_code == 200
                assert chal.text == "998877"

                wa_wh_body = json.dumps(
                    {
                        "entry": [
                            {
                                "changes": [
                                    {
                                        "value": {
                                            "statuses": [
                                                {"id": "wamid.TEST_WA_1001", "status": "delivered"}
                                            ]
                                        }
                                    }
                                ]
                            }
                        ]
                    }
                ).encode("utf-8")
                wa_sig = "sha256=" + hmac.new(b"wa_secret_456", wa_wh_body, hashlib.sha256).hexdigest()
                wa_wh = await client.post(
                    "/api/webhooks/whatsapp",
                    content=wa_wh_body,
                    headers={"X-Hub-Signature-256": wa_sig},
                )
                assert wa_wh.status_code == 200
                assert wa_wh.json()["updated"] == 2

                sms_wh = await client.post(
                    "/api/webhooks/sms",
                    json={"request_id": "msg91_req_2002", "status": "delivered"},
                    headers={"X-SMS-Webhook-Secret": "sms_secret_789"},
                )
                assert sms_wh.status_code == 200
                assert sms_wh.json()["updated"] == 2

            # 8. Failed provider handling (never claims delivered when provider fails)
            with patch.object(
                mcn.WhatsAppNotificationService,
                "send_message",
                AsyncMock(return_value=("failed", None, "Meta Cloud API 400: Invalid template")),
            ):
                fail_res = await client.post(
                    "/api/notifications/test-channels",
                    json={
                        "category": "heatwave",
                        "priority_level": "LEVEL_3",
                        "language": "en",
                        "mode": "city",
                        "channels": ["whatsapp"],
                    },
                    headers=headers,
                )
                assert fail_res.status_code == 200
                assert fail_res.json()["deliveries"][0]["status"] == "failed"

            # 9. Notification History endpoint shows enriched delivery states
            hist = await client.get("/api/notifications/history", headers=headers)
            assert hist.status_code == 200
            hist_data = hist.json()
            assert hist_data["total_count"] >= 3
            assert any(
                any(d["status"] == "delivered" and d["channel"] == "whatsapp" for d in n["deliveries"])
                for n in hist_data["notifications"]
            )

            # 10. Disconnect revokes consent and clears numbers cleanly
            disc = await client.post("/api/notifications/disconnect-phone", headers=headers)
            assert disc.status_code == 200
            after_settings = (await client.get("/api/notifications/channel-settings", headers=headers)).json()
            assert after_settings["is_mobile_verified"] is False
            assert after_settings["is_whatsapp_connected"] is False
            assert after_settings["whatsapp_opt_in"] is False
            assert after_settings["sms_enabled"] is False
            assert after_settings["whatsapp_enabled"] is False

    _run(scenario())


def test_never_classifies_cyclone_without_official_warning():
    # Wind-only high speed -> 'high_wind', NOT 'cyclone' even when cyclone formatting requested without is_official=True
    title, body = mcn.MultilingualNotificationFormatter.format_alert(
        category="cyclone",
        language="en",
        mode="city",
        location="Visakhapatnam",
        wind_kmh=95.0,
        is_official=False,
    )
    assert "Cyclone" not in title
    assert "High Wind" in title

    off_title, off_body = mcn.MultilingualNotificationFormatter.format_alert(
        category="cyclone",
        language="en",
        mode="city",
        location="Visakhapatnam",
        wind_kmh=95.0,
        is_official=True,
    )
    assert "Cyclone" in off_title
    assert "official cyclone-related warning" in off_body
