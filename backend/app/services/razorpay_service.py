import hashlib
import hmac
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import razorpay
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models.models import User
from app.models.payment_models import (
    Payment,
    PaymentWebhookEvent,
    Subscription,
    SubscriptionPlan,
)
from app.schemas.payment_schemas import (
    CreateOrderResponse,
    PaymentHistoryItem,
    PaymentHistoryResponse,
    RecordCheckoutOutcomeRequest,
    SubscriptionPlanResponse,
    SubscriptionResponse,
    VerifyPaymentRequest,
    VerifyPaymentResponse,
)

DEFAULT_PLANS: List[Dict[str, Any]] = [
    {
        "code": "free",
        "name": "Free Plan",
        "description": "Essential live weather, forecasts, emergency alerts, and core AI assistant.",
        "price_inr": 0,
        "price_paise": 0,
        "currency": "INR",
        "duration_days": 0,
        "billing_label": "Free Forever",
        "features": [
            "Live weather & 7-day forecast",
            "IMD & NDMA emergency alerts",
            "Standard AI Weather Assistant",
            "My Day basic planning",
        ],
        "is_popular": False,
        "sort_order": 1,
    },
    {
        "code": "monthly",
        "name": "Monthly Premium",
        "description": "Full WeatherGPT consumer intelligence with multi-city radar & priority alerts.",
        "price_inr": 99,
        "price_paise": 9900,
        "currency": "INR",
        "duration_days": 30,
        "billing_label": "/month",
        "features": [
            "Unlimited saved locations & side-by-side compare",
            "Predictive Smart Weather Calendar alarms",
            "Priority severe storm & heatwave alerts",
            "Extended 16-day AI outlook & travel advisor",
        ],
        "is_popular": False,
        "sort_order": 2,
    },
    {
        "code": "quarterly",
        "name": "Quarterly Premium",
        "description": "Best value seasonal weather protection with 16% savings over monthly billing.",
        "price_inr": 249,
        "price_paise": 24900,
        "currency": "INR",
        "duration_days": 90,
        "billing_label": "/3 months",
        "features": [
            "Everything in Monthly Premium",
            "90-day uninterrupted WeatherGPT Premium",
            "Smart Calendar route & commute briefings",
            "Save ₹48 compared to monthly",
        ],
        "is_popular": True,
        "sort_order": 3,
    },
    {
        "code": "yearly",
        "name": "Yearly Premium",
        "description": "Year-round WeatherGPT intelligence at our lowest annual consumer rate.",
        "price_inr": 799,
        "price_paise": 79900,
        "currency": "INR",
        "duration_days": 365,
        "billing_label": "/year",
        "features": [
            "Everything in Quarterly Premium",
            "365-day uninterrupted WeatherGPT Premium",
            "Early access to 3D weather AI upgrades",
            "Save ₹389 per year",
        ],
        "is_popular": False,
        "sort_order": 4,
    },
]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def seed_default_plans(db: Session) -> None:
    """Seed configurable default subscription plans if absent."""
    existing_codes = {
        row[0] for row in db.query(SubscriptionPlan.code).all()
    }
    added = False
    for plan_data in DEFAULT_PLANS:
        if plan_data["code"] in existing_codes:
            continue
        db.add(
            SubscriptionPlan(
                code=plan_data["code"],
                name=plan_data["name"],
                description=plan_data["description"],
                price_inr=plan_data["price_inr"],
                price_paise=plan_data["price_paise"],
                currency=plan_data["currency"],
                duration_days=plan_data["duration_days"],
                billing_label=plan_data["billing_label"],
                features_json=json.dumps(plan_data["features"]),
                is_popular=plan_data["is_popular"],
                is_active=True,
                sort_order=plan_data["sort_order"],
            )
        )
        added = True
    if added:
        db.commit()


def get_razorpay_client(settings: Optional[Settings] = None) -> razorpay.Client:
    """Return configured official Razorpay SDK client or raise 503 if unconfigured."""
    cfg = settings or get_settings()
    key_id = (cfg.RAZORPAY_KEY_ID or "").strip()
    key_secret = (cfg.RAZORPAY_KEY_SECRET or "").strip()
    if not key_id or not key_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Razorpay payment gateway is not configured on the server. "
                "Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env."
            ),
        )
    return razorpay.Client(auth=(key_id, key_secret))


def list_subscription_plans(db: Session) -> List[SubscriptionPlanResponse]:
    """Return active configurable subscription plans ordered for display."""
    plans = (
        db.query(SubscriptionPlan)
        .filter(SubscriptionPlan.is_active.is_(True))
        .order_by(SubscriptionPlan.sort_order.asc(), SubscriptionPlan.id.asc())
        .all()
    )
    results: List[SubscriptionPlanResponse] = []
    for plan in plans:
        try:
            features = json.loads(plan.features_json or "[]")
        except json.JSONDecodeError:
            features = []
        results.append(
            SubscriptionPlanResponse(
                code=plan.code,
                name=plan.name,
                description=plan.description,
                price_inr=plan.price_inr,
                price_paise=plan.price_paise,
                currency=plan.currency,
                duration_days=plan.duration_days,
                billing_label=plan.billing_label,
                features=features,
                is_popular=plan.is_popular,
                is_active=plan.is_active,
            )
        )
    return results


def _expire_stale_subscriptions(db: Session, user_id: int, now: datetime) -> None:
    """Mark any active consumer subscriptions past ends_at as expired."""
    active_subs = (
        db.query(Subscription)
        .filter(Subscription.user_id == user_id, Subscription.status == "active")
        .all()
    )
    changed = False
    for sub in active_subs:
        ends_at = _ensure_utc(sub.ends_at)
        if ends_at and ends_at <= now:
            sub.status = "expired"
            changed = True
    if changed:
        db.flush()


def get_current_subscription(db: Session, user: User) -> SubscriptionResponse:
    """Return consumer's active subscription or free tier fallback."""
    now = utcnow()
    _expire_stale_subscriptions(db, user.id, now)
    db.commit()

    active_sub = (
        db.query(Subscription)
        .filter(Subscription.user_id == user.id, Subscription.status == "active")
        .order_by(Subscription.ends_at.desc(), Subscription.id.desc())
        .first()
    )

    consumer_eligible = (user.role or "consumer").lower() == "consumer"
    if not active_sub:
        return SubscriptionResponse(
            has_active_subscription=False,
            is_premium=False,
            plan_code="free",
            plan_name="Free Plan",
            status="free",
            starts_at=None,
            ends_at=None,
            days_remaining=0,
            auto_renew=False,
            consumer_role_eligible=consumer_eligible,
        )

    starts_at = _ensure_utc(active_sub.starts_at)
    ends_at = _ensure_utc(active_sub.ends_at)
    remaining_seconds = max(0.0, (ends_at - now).total_seconds()) if ends_at else 0.0
    days_remaining = max(1, int((remaining_seconds + 86399) // 86400)) if remaining_seconds > 0 else 0
    plan_name = active_sub.plan.name if active_sub.plan else active_sub.plan_code.title()

    return SubscriptionResponse(
        has_active_subscription=True,
        is_premium=True,
        plan_code=active_sub.plan_code,
        plan_name=plan_name,
        status=active_sub.status,
        starts_at=starts_at,
        ends_at=ends_at,
        days_remaining=days_remaining,
        auto_renew=active_sub.auto_renew,
        consumer_role_eligible=consumer_eligible,
    )


def create_razorpay_order(
    db: Session,
    user: User,
    plan_code: str,
    razorpay_client: Optional[Any] = None,
    settings: Optional[Settings] = None,
) -> CreateOrderResponse:
    """Create a Razorpay order strictly on the backend using authoritative DB pricing."""
    cfg = settings or get_settings()
    plan = (
        db.query(SubscriptionPlan)
        .filter(SubscriptionPlan.code == plan_code.strip().lower(), SubscriptionPlan.is_active.is_(True))
        .first()
    )
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected subscription plan was not found or is inactive.",
        )
    if plan.price_paise <= 0 or plan.duration_days <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The Free Plan does not require a Razorpay payment order.",
        )

    client = razorpay_client or get_razorpay_client(cfg)
    receipt = f"wgpt_{user.id}_{uuid.uuid4().hex[:12]}"
    notes = {
        "user_id": str(user.id),
        "plan_code": plan.code,
        "payment_flow": "consumer_one_way",
    }

    try:
        order = client.order.create(
            {
                "amount": plan.price_paise,
                "currency": plan.currency,
                "receipt": receipt,
                "notes": notes,
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create Razorpay order: {exc}",
        ) from exc

    order_id = order.get("id")
    if not order_id:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Razorpay did not return a valid order ID.",
        )

    payment = Payment(
        user_id=user.id,
        plan_id=plan.id,
        plan_code=plan.code,
        razorpay_order_id=order_id,
        amount_paise=plan.price_paise,
        currency=plan.currency,
        status="created",
        receipt=receipt,
        notes_json=json.dumps(notes),
    )
    try:
        db.add(payment)
        db.commit()
        db.refresh(payment)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not persist payment order record.",
        ) from exc

    return CreateOrderResponse(
        order_id=order_id,
        amount_paise=plan.price_paise,
        amount_inr=plan.price_inr,
        currency=plan.currency,
        key_id=(cfg.RAZORPAY_KEY_ID or "").strip(),
        plan_code=plan.code,
        plan_name=plan.name,
        receipt=receipt,
        merchant_name=cfg.RAZORPAY_MERCHANT_NAME,
        prefill_name=user.full_name,
        prefill_email=user.email,
    )


def _activate_or_extend_subscription(
    db: Session,
    user_id: int,
    payment: Payment,
    now: datetime,
) -> Subscription:
    """Activate a consumer subscription or extend remaining active duration on renewal/upgrade."""
    _expire_stale_subscriptions(db, user_id, now)
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payment.plan_id).first()
    duration_days = plan.duration_days if plan else 30

    existing_active = (
        db.query(Subscription)
        .filter(Subscription.user_id == user_id, Subscription.status == "active")
        .order_by(Subscription.ends_at.desc(), Subscription.id.desc())
        .first()
    )

    anchor_end = now
    if existing_active:
        existing_end = _ensure_utc(existing_active.ends_at)
        if existing_end and existing_end > now:
            anchor_end = existing_end
        existing_active.status = "renewed"

    new_sub = Subscription(
        user_id=user_id,
        plan_id=payment.plan_id,
        plan_code=payment.plan_code,
        payment_id=payment.id,
        status="active",
        starts_at=now,
        ends_at=anchor_end + timedelta(days=duration_days),
        auto_renew=False,
    )
    db.add(new_sub)
    db.flush()
    return new_sub


def _verify_signature_strict(
    client: Any,
    order_id: str,
    payment_id: str,
    signature: str,
    key_secret: str,
) -> bool:
    """Verify Razorpay payment signature using SDK utility + constant-time HMAC check."""
    if hasattr(client, "utility") and hasattr(client.utility, "verify_payment_signature"):
        try:
            client.utility.verify_payment_signature(
                {
                    "razorpay_order_id": order_id,
                    "razorpay_payment_id": payment_id,
                    "razorpay_signature": signature,
                }
            )
            return True
        except Exception:
            return False
    if not key_secret:
        return False
    body = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(key_secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_and_activate_payment(
    db: Session,
    user: User,
    payload: VerifyPaymentRequest,
    razorpay_client: Optional[Any] = None,
    settings: Optional[Settings] = None,
) -> VerifyPaymentResponse:
    """Verify Razorpay payment signature + gateway state and activate subscription atomically."""
    cfg = settings or get_settings()
    payment = (
        db.query(Payment)
        .filter(Payment.razorpay_order_id == payload.razorpay_order_id)
        .first()
    )
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment order not found.",
        )

    if payment.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to verify this payment order.",
        )

    if payment.status == "captured":
        if payment.razorpay_payment_id == payload.razorpay_payment_id:
            current_sub = get_current_subscription(db, user)
            return VerifyPaymentResponse(
                success=True,
                already_processed=True,
                message="Payment already verified and subscription is active.",
                payment_id=payment.razorpay_payment_id or payload.razorpay_payment_id,
                order_id=payment.razorpay_order_id,
                status="captured",
                subscription=current_sub,
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This order has already been paid with another payment ID.",
        )

    client = razorpay_client or get_razorpay_client(cfg)
    if not _verify_signature_strict(
        client=client,
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
        key_secret=(cfg.RAZORPAY_KEY_SECRET or "").strip(),
    ):
        payment.status = "failed"
        payment.failure_reason = "Invalid Razorpay payment signature."
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment verification failed: invalid Razorpay signature.",
        )

    detected_method = payload.payment_method
    if hasattr(client, "payment") and hasattr(client.payment, "fetch"):
        try:
            gateway_payment = client.payment.fetch(payload.razorpay_payment_id)
            if isinstance(gateway_payment, dict) and gateway_payment:
                gw_order = gateway_payment.get("order_id")
                gw_amount = gateway_payment.get("amount")
                gw_status = gateway_payment.get("status")
                if gw_order and gw_order != payment.razorpay_order_id:
                    payment.status = "failed"
                    payment.failure_reason = "Order ID mismatch reported by payment gateway."
                    db.commit()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Payment order mismatch with Razorpay.",
                    )
                if gw_amount is not None and int(gw_amount) != payment.amount_paise:
                    payment.status = "failed"
                    payment.failure_reason = "Paid amount mismatch."
                    db.commit()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Paid amount does not match subscription price.",
                    )
                if gw_status and gw_status not in ("captured", "authorized"):
                    payment.status = "failed"
                    payment.failure_reason = f"Gateway reported payment status: {gw_status}."
                    db.commit()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Payment was not completed (gateway status: {gw_status}).",
                    )
                detected_method = gateway_payment.get("method") or detected_method
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Unable to confirm payment status with Razorpay: {exc}",
            ) from exc

    now = utcnow()
    try:
        payment.razorpay_payment_id = payload.razorpay_payment_id
        payment.razorpay_signature = payload.razorpay_signature
        payment.payment_method = detected_method
        payment.status = "captured"
        payment.failure_reason = None
        payment.verified_at = now
        _activate_or_extend_subscription(db, user.id, payment, now)
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database transaction failed while activating subscription; changes rolled back.",
        ) from exc

    sub_response = get_current_subscription(db, user)
    return VerifyPaymentResponse(
        success=True,
        already_processed=False,
        message="Payment verified successfully and WeatherGPT Premium is now active.",
        payment_id=payload.razorpay_payment_id,
        order_id=payment.razorpay_order_id,
        status="captured",
        subscription=sub_response,
    )


def record_checkout_outcome(
    db: Session,
    user: User,
    payload: RecordCheckoutOutcomeRequest,
) -> Dict[str, Any]:
    """Record user cancellation or gateway failure without activating any subscription."""
    payment = (
        db.query(Payment)
        .filter(Payment.razorpay_order_id == payload.razorpay_order_id)
        .first()
    )
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment order not found.",
        )
    if payment.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this payment order.",
        )
    if payment.status == "captured":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Captured payment cannot be overwritten as cancelled or failed.",
        )

    payment.status = payload.status
    payment.failure_reason = (
        payload.reason
        or ("Payment cancelled by consumer." if payload.status == "cancelled" else "Payment failed during checkout.")
    )
    db.commit()
    return {
        "order_id": payment.razorpay_order_id,
        "status": payment.status,
        "message": payment.failure_reason,
    }


def get_payment_history(db: Session, user: User) -> PaymentHistoryResponse:
    """Return authenticated consumer's payment history (latest first)."""
    rows = (
        db.query(Payment)
        .filter(Payment.user_id == user.id)
        .order_by(Payment.created_at.desc(), Payment.id.desc())
        .all()
    )
    items = [
        PaymentHistoryItem(
            id=row.id,
            plan_code=row.plan_code,
            plan_name=row.plan.name if row.plan else row.plan_code.title(),
            razorpay_order_id=row.razorpay_order_id,
            razorpay_payment_id=row.razorpay_payment_id,
            amount_paise=row.amount_paise,
            amount_inr=row.amount_paise // 100,
            currency=row.currency,
            status=row.status,
            payment_method=row.payment_method,
            failure_reason=row.failure_reason,
            receipt=row.receipt,
            verified_at=_ensure_utc(row.verified_at),
            created_at=_ensure_utc(row.created_at) or utcnow(),
        )
        for row in rows
    ]
    return PaymentHistoryResponse(payments=items, total_count=len(items))


def handle_razorpay_webhook(
    db: Session,
    raw_body: bytes,
    signature: str,
    event_id_header: Optional[str] = None,
    razorpay_client: Optional[Any] = None,
    settings: Optional[Settings] = None,
) -> Dict[str, Any]:
    """Verify Razorpay webhook HMAC signature and process payment events idempotently."""
    cfg = settings or get_settings()
    webhook_secret = (cfg.RAZORPAY_WEBHOOK_SECRET or "").strip()
    if not webhook_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAZORPAY_WEBHOOK_SECRET is not configured on the server.",
        )

    if not signature:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing X-Razorpay-Signature header.",
        )

    body_text = raw_body.decode("utf-8")
    verified = False
    if razorpay_client is not None and hasattr(razorpay_client, "utility"):
        try:
            razorpay_client.utility.verify_webhook_signature(body_text, signature, webhook_secret)
            verified = True
        except Exception:
            verified = False
    else:
        expected = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        verified = hmac.compare_digest(expected, signature)

    if not verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay webhook signature.",
        )

    try:
        payload = json.loads(body_text)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON webhook payload.",
        ) from exc

    payload_hash = hashlib.sha256(raw_body).hexdigest()
    event_type = str(payload.get("event") or "unknown")
    payment_entity = (
        payload.get("payload", {}).get("payment", {}).get("entity", {})
        if isinstance(payload.get("payload"), dict)
        else {}
    )
    order_id = payment_entity.get("order_id")
    payment_id = payment_entity.get("id")
    event_id = (event_id_header or "").strip() or f"{event_type}:{payment_id or order_id or payload_hash}"

    existing_event = (
        db.query(PaymentWebhookEvent)
        .filter(PaymentWebhookEvent.event_id == event_id)
        .first()
    )
    if existing_event:
        return {
            "status": "ignored",
            "reason": "duplicate_event",
            "event_id": event_id,
        }

    try:
        payment = None
        if order_id:
            payment = (
                db.query(Payment)
                .filter(Payment.razorpay_order_id == order_id)
                .first()
            )

        if payment and event_type in ("payment.captured", "order.paid"):
            if payment.status != "captured":
                now = utcnow()
                payment.razorpay_payment_id = payment_id or payment.razorpay_payment_id
                payment.payment_method = payment_entity.get("method") or payment.payment_method
                payment.status = "captured"
                payment.failure_reason = None
                payment.verified_at = now
                _activate_or_extend_subscription(db, payment.user_id, payment, now)
        elif payment and event_type == "payment.failed":
            if payment.status != "captured":
                payment.razorpay_payment_id = payment_id or payment.razorpay_payment_id
                payment.status = "failed"
                payment.failure_reason = (
                    payment_entity.get("error_description")
                    or payment_entity.get("error_reason")
                    or "Payment failed via Razorpay webhook."
                )

        db.add(
            PaymentWebhookEvent(
                event_id=event_id,
                event_type=event_type,
                razorpay_order_id=order_id,
                razorpay_payment_id=payment_id,
                payload_hash=payload_hash,
                status="processed",
            )
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process Razorpay webhook transaction.",
        ) from exc

    return {
        "status": "processed",
        "event_id": event_id,
        "event_type": event_type,
    }
