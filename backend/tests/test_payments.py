import asyncio
import hashlib
import hmac
import json
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock

import httpx
import razorpay

# Configure isolated test DB if app.database.session has not been imported yet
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
from app.models.payment_models import Payment, Subscription  # noqa: E402
from app.services import razorpay_service  # noqa: E402

init_db()

TEST_KEY_ID = "rzp_test_weathergpt_123"
TEST_KEY_SECRET = "test_secret_weathergpt_987654"
TEST_WEBHOOK_SECRET = "whsec_test_weathergpt_555"


def _run(coro):
    return asyncio.run(coro)


def _client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
        timeout=30.0,
    )


def _sign_payment(order_id: str, payment_id: str, secret: str = TEST_KEY_SECRET) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _sign_webhook(raw_body: bytes, secret: str = TEST_WEBHOOK_SECRET) -> str:
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()


def _build_mock_razorpay_client(order_store: dict):
    """Build a Razorpay Client that uses real SDK signature crypto and mocked network calls."""
    client = razorpay.Client(auth=(TEST_KEY_ID, TEST_KEY_SECRET))

    def fake_order_create(payload):
        order_id = f"order_{uuid.uuid4().hex[:14]}"
        order_record = {
            "id": order_id,
            "amount": payload["amount"],
            "currency": payload["currency"],
            "receipt": payload["receipt"],
            "status": "created",
        }
        order_store[order_id] = order_record
        return order_record

    def fake_payment_fetch(payment_id):
        meta = order_store.get(f"pay:{payment_id}", {})
        return {
            "id": payment_id,
            "order_id": meta.get("order_id"),
            "amount": meta.get("amount"),
            "status": meta.get("status", "captured"),
            "method": meta.get("method", "upi"),
        }

    client.order = MagicMock()
    client.order.create = MagicMock(side_effect=fake_order_create)
    client.payment = MagicMock()
    client.payment.fetch = MagicMock(side_effect=fake_payment_fetch)
    return client


async def _register_user(client, role: str = "consumer"):
    email = f"{role}_{uuid.uuid4().hex[:8]}@example.com"
    resp = await client.post(
        "/api/auth/register",
        json={
            "email": email,
            "full_name": f"Test {role.title()}",
            "password": "Password123!",
            "preferred_language": "en",
            "default_location": "Hyderabad",
            "role": role,
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["access_token"], data["user"]


def _with_test_razorpay(fn):
    def wrapper(*args, **kwargs):
        order_store = {}
        mock_client = _build_mock_razorpay_client(order_store)
        test_cfg = Settings(
            RAZORPAY_KEY_ID=TEST_KEY_ID,
            RAZORPAY_KEY_SECRET=TEST_KEY_SECRET,
            RAZORPAY_WEBHOOK_SECRET=TEST_WEBHOOK_SECRET,
        )
        orig_get_settings = razorpay_service.get_settings
        orig_get_client = razorpay_service.get_razorpay_client
        razorpay_service.get_settings = lambda: test_cfg
        razorpay_service.get_razorpay_client = lambda settings=None: mock_client
        try:
            return fn(order_store, *args, **kwargs)
        finally:
            razorpay_service.get_settings = orig_get_settings
            razorpay_service.get_razorpay_client = orig_get_client
            get_settings.cache_clear()

    return wrapper


# Scenario 7: Unauthenticated user cannot initiate or inspect consumer payments
def test_07_unauthenticated_payment_endpoints_blocked():
    async def scenario():
        async with _client() as client:
            plans = await client.get("/api/subscriptions/plans")
            assert plans.status_code == 200
            codes = [p["code"] for p in plans.json()]
            assert set(["free", "monthly", "quarterly", "yearly"]).issubset(codes)

            assert (await client.get("/api/subscriptions/current")).status_code == 401
            assert (await client.post("/api/payments/create-order", json={"plan_code": "monthly"})).status_code == 401
            assert (
                await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": "order_123",
                        "razorpay_payment_id": "pay_123",
                        "razorpay_signature": "sig_12345678",
                    },
                )
            ).status_code == 401
            assert (await client.get("/api/payments/history")).status_code == 401

    _run(scenario())


# Scenario 9: Farmer role user is blocked from all consumer payment endpoints
def test_09_farmer_blocked_from_consumer_payments():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                farmer_token, farmer_user = await _register_user(client, role="farmer")
                assert farmer_user["role"] == "farmer"
                headers = {"Authorization": f"Bearer {farmer_token}"}

                assert (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).status_code == 403
                assert (await client.get("/api/subscriptions/current", headers=headers)).status_code == 403
                assert (await client.get("/api/payments/history", headers=headers)).status_code == 403
                assert (
                    await client.post(
                        "/api/payments/verify",
                        json={
                            "razorpay_order_id": "order_x",
                            "razorpay_payment_id": "pay_x",
                            "razorpay_signature": "sig_xxxxxxxx",
                        },
                        headers=headers,
                    )
                ).status_code == 403

        _run(scenario())

    run_test()


# Scenarios 1, 5, 11, 12: Successful payment verification, duplicate verification idempotency,
# renewal extending expiry, and state persistence across fresh fetches
def test_01_05_11_12_success_duplicate_verify_renewal_and_persistence():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token, user = await _register_user(client, role="consumer")
                headers = {"Authorization": f"Bearer {token}"}

                # 1. Create order for Monthly Premium (Rs 99 = 9900 paise)
                order_resp = await client.post(
                    "/api/payments/create-order",
                    json={"plan_code": "monthly"},
                    headers=headers,
                )
                assert order_resp.status_code == 201, order_resp.text
                order_data = order_resp.json()
                assert order_data["amount_paise"] == 9900
                assert order_data["amount_inr"] == 99
                assert order_data["key_id"] == TEST_KEY_ID
                order_id = order_data["order_id"]

                # Simulate Razorpay Checkout success + real HMAC signature
                payment_id = f"pay_{uuid.uuid4().hex[:12]}"
                order_store[f"pay:{payment_id}"] = {
                    "order_id": order_id,
                    "amount": 9900,
                    "status": "captured",
                    "method": "upi",
                }
                signature = _sign_payment(order_id, payment_id)

                verify_resp = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": order_id,
                        "razorpay_payment_id": payment_id,
                        "razorpay_signature": signature,
                    },
                    headers=headers,
                )
                assert verify_resp.status_code == 200, verify_resp.text
                vdata = verify_resp.json()
                assert vdata["success"] is True
                assert vdata["already_processed"] is False
                assert vdata["subscription"]["is_premium"] is True
                assert vdata["subscription"]["plan_code"] == "monthly"
                first_ends_at = datetime.fromisoformat(vdata["subscription"]["ends_at"])

                # 5. Duplicate verification request must be idempotent (must NOT extend ends_at again)
                dup_resp = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": order_id,
                        "razorpay_payment_id": payment_id,
                        "razorpay_signature": signature,
                    },
                    headers=headers,
                )
                assert dup_resp.status_code == 200
                dup_data = dup_resp.json()
                assert dup_data["already_processed"] is True
                assert datetime.fromisoformat(dup_data["subscription"]["ends_at"]) == first_ends_at

                # 11. Subscription renewal (Quarterly = +90 days) stacks on top of active ends_at
                renew_order = (
                    await client.post(
                        "/api/payments/create-order",
                        json={"plan_code": "quarterly"},
                        headers=headers,
                    )
                ).json()
                renew_pid = f"pay_{uuid.uuid4().hex[:12]}"
                order_store[f"pay:{renew_pid}"] = {
                    "order_id": renew_order["order_id"],
                    "amount": 24900,
                    "status": "captured",
                    "method": "card",
                }
                renew_verify = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": renew_order["order_id"],
                        "razorpay_payment_id": renew_pid,
                        "razorpay_signature": _sign_payment(renew_order["order_id"], renew_pid),
                    },
                    headers=headers,
                )
                assert renew_verify.status_code == 200
                renewed_sub = renew_verify.json()["subscription"]
                assert renewed_sub["plan_code"] == "quarterly"
                renewed_ends_at = datetime.fromisoformat(renewed_sub["ends_at"])
                assert abs((renewed_ends_at - first_ends_at).days - 90) <= 1

                # 12. Persistence across fresh API calls
                current_sub = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert current_sub["is_premium"] is True
                assert current_sub["plan_code"] == "quarterly"

                hist = (await client.get("/api/payments/history", headers=headers)).json()
                assert hist["total_count"] == 2
                assert hist["payments"][0]["payment_method"] == "card"
                assert hist["payments"][1]["payment_method"] == "upi"

        _run(scenario())

    run_test()


# Scenarios 2, 3, 4: Cancelled payment, Failed payment, and Invalid signature do NOT activate subscription
def test_02_03_04_cancel_fail_and_invalid_signature_do_not_activate():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token, _ = await _register_user(client, role="consumer")
                headers = {"Authorization": f"Bearer {token}"}

                # 2. Cancelled payment
                o1 = (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).json()
                cancel_res = await client.post(
                    "/api/payments/checkout-outcome",
                    json={"razorpay_order_id": o1["order_id"], "status": "cancelled", "reason": "User closed checkout"},
                    headers=headers,
                )
                assert cancel_res.status_code == 200
                assert cancel_res.json()["status"] == "cancelled"
                sub_after_cancel = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert sub_after_cancel["is_premium"] is False

                # 3. Failed payment
                o2 = (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).json()
                fail_res = await client.post(
                    "/api/payments/checkout-outcome",
                    json={"razorpay_order_id": o2["order_id"], "status": "failed", "reason": "UPI PIN declined"},
                    headers=headers,
                )
                assert fail_res.status_code == 200
                assert fail_res.json()["status"] == "failed"
                sub_after_fail = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert sub_after_fail["is_premium"] is False

                # 4. Invalid signature rejected with 400
                o3 = (await client.post("/api/payments/create-order", json={"plan_code": "yearly"}, headers=headers)).json()
                bad_pid = f"pay_{uuid.uuid4().hex[:12]}"
                order_store[f"pay:{bad_pid}"] = {
                    "order_id": o3["order_id"],
                    "amount": 79900,
                    "status": "captured",
                    "method": "netbanking",
                }
                bad_verify = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": o3["order_id"],
                        "razorpay_payment_id": bad_pid,
                        "razorpay_signature": "forged_invalid_signature_0000",
                    },
                    headers=headers,
                )
                assert bad_verify.status_code == 400
                sub_after_forged = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert sub_after_forged["is_premium"] is False

        _run(scenario())

    run_test()


# Scenario 6: Duplicate webhook handling + signature check
def test_06_webhook_verification_and_duplicate_delivery():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token, _ = await _register_user(client, role="consumer")
                headers = {"Authorization": f"Bearer {token}"}
                order = (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).json()

                pay_id = f"pay_{uuid.uuid4().hex[:12]}"
                body = json.dumps(
                    {
                        "event": "payment.captured",
                        "payload": {
                            "payment": {
                                "entity": {
                                    "id": pay_id,
                                    "order_id": order["order_id"],
                                    "amount": 9900,
                                    "method": "upi",
                                    "status": "captured",
                                }
                            }
                        },
                    }
                ).encode("utf-8")
                sig = _sign_webhook(body)
                event_id = f"evt_{uuid.uuid4().hex[:10]}"

                # Invalid webhook signature blocked
                bad_wh = await client.post(
                    "/api/payments/webhook",
                    content=body,
                    headers={"X-Razorpay-Signature": "bad_sig", "X-Razorpay-Event-Id": event_id},
                )
                assert bad_wh.status_code == 400

                # Valid first webhook delivery
                wh1 = await client.post(
                    "/api/payments/webhook",
                    content=body,
                    headers={"X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id},
                )
                assert wh1.status_code == 200
                assert wh1.json()["status"] == "processed"

                sub1 = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert sub1["is_premium"] is True
                ends1 = sub1["ends_at"]

                # Duplicate webhook delivery ignored safely
                wh2 = await client.post(
                    "/api/payments/webhook",
                    content=body,
                    headers={"X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id},
                )
                assert wh2.status_code == 200
                assert wh2.json()["status"] == "ignored"
                assert wh2.json()["reason"] == "duplicate_event"

                sub2 = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert sub2["ends_at"] == ends1

        _run(scenario())

    run_test()


# Scenario 8: Cross-user order ownership check
def test_08_cross_user_order_verification_blocked():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token_a, _ = await _register_user(client, role="consumer")
                token_b, _ = await _register_user(client, role="consumer")

                order_a = (
                    await client.post(
                        "/api/payments/create-order",
                        json={"plan_code": "monthly"},
                        headers={"Authorization": f"Bearer {token_a}"},
                    )
                ).json()

                pay_id = f"pay_{uuid.uuid4().hex[:12]}"
                sig = _sign_payment(order_a["order_id"], pay_id)

                resp_b = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": order_a["order_id"],
                        "razorpay_payment_id": pay_id,
                        "razorpay_signature": sig,
                    },
                    headers={"Authorization": f"Bearer {token_b}"},
                )
                assert resp_b.status_code == 403

        _run(scenario())

    run_test()


# Scenario 10: Subscription expiration transitions active -> expired cleanly
def test_10_subscription_expiration():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token, user = await _register_user(client, role="consumer")
                headers = {"Authorization": f"Bearer {token}"}

                order = (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).json()
                pay_id = f"pay_{uuid.uuid4().hex[:12]}"
                order_store[f"pay:{pay_id}"] = {
                    "order_id": order["order_id"],
                    "amount": 9900,
                    "status": "captured",
                    "method": "upi",
                }
                v = await client.post(
                    "/api/payments/verify",
                    json={
                        "razorpay_order_id": order["order_id"],
                        "razorpay_payment_id": pay_id,
                        "razorpay_signature": _sign_payment(order["order_id"], pay_id),
                    },
                    headers=headers,
                )
                assert v.status_code == 200

                # Backdate ends_at in DB to simulate elapsed time
                with SessionLocal() as db:
                    sub = db.query(Subscription).filter(Subscription.user_id == user["id"]).first()
                    sub.ends_at = datetime.now(timezone.utc) - timedelta(hours=2)
                    db.commit()

                after_exp = (await client.get("/api/subscriptions/current", headers=headers)).json()
                assert after_exp["is_premium"] is False
                assert after_exp["plan_code"] == "free"
                assert after_exp["status"] == "free"

                with SessionLocal() as db:
                    sub = db.query(Subscription).filter(Subscription.user_id == user["id"]).first()
                    assert sub.status == "expired"

        _run(scenario())

    run_test()


# Scenario 13: Database transaction rollback prevents half-activated state
def test_13_database_failure_rollback():
    @_with_test_razorpay
    def run_test(order_store):
        async def scenario():
            async with _client() as client:
                token, user = await _register_user(client, role="consumer")
                headers = {"Authorization": f"Bearer {token}"}

                order = (await client.post("/api/payments/create-order", json={"plan_code": "monthly"}, headers=headers)).json()
                pay_id = f"pay_{uuid.uuid4().hex[:12]}"
                order_store[f"pay:{pay_id}"] = {
                    "order_id": order["order_id"],
                    "amount": 9900,
                    "status": "captured",
                    "method": "upi",
                }
                sig = _sign_payment(order["order_id"], pay_id)

                orig_activate = razorpay_service._activate_or_extend_subscription

                def fail_activate(*args, **kwargs):
                    raise RuntimeError("Simulated database outage during activation")

                razorpay_service._activate_or_extend_subscription = fail_activate
                try:
                    resp = await client.post(
                        "/api/payments/verify",
                        json={
                            "razorpay_order_id": order["order_id"],
                            "razorpay_payment_id": pay_id,
                            "razorpay_signature": sig,
                        },
                        headers=headers,
                    )
                    assert resp.status_code == 500
                finally:
                    razorpay_service._activate_or_extend_subscription = orig_activate

                # Verify payment remained 'created' and no subscription row was committed
                with SessionLocal() as db:
                    p = db.query(Payment).filter(Payment.razorpay_order_id == order["order_id"]).first()
                    assert p.status == "created"
                    assert p.razorpay_payment_id is None
                    subs = db.query(Subscription).filter(Subscription.user_id == user["id"]).all()
                    assert len(subs) == 0

        _run(scenario())

    run_test()
