from typing import Optional

from fastapi import APIRouter, Depends, Header, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_consumer_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.payment_schemas import (
    CreateOrderRequest,
    CreateOrderResponse,
    PaymentHistoryResponse,
    RecordCheckoutOutcomeRequest,
    SubscriptionPlanResponse,
    SubscriptionResponse,
    VerifyPaymentRequest,
    VerifyPaymentResponse,
)
from app.services import razorpay_service

router = APIRouter(tags=["Consumer Payments & Subscriptions"])


@router.get("/api/subscriptions/plans", response_model=list[SubscriptionPlanResponse])
def list_plans(db: Session = Depends(get_db)):
    """Publicly readable configurable consumer subscription plans."""
    razorpay_service.seed_default_plans(db)
    return razorpay_service.list_subscription_plans(db)


@router.get("/api/subscriptions/current", response_model=SubscriptionResponse)
def get_current_subscription(
    current_user: User = Depends(require_consumer_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated consumer's current subscription status."""
    return razorpay_service.get_current_subscription(db, current_user)


@router.post("/api/payments/create-order", response_model=CreateOrderResponse, status_code=status.HTTP_201_CREATED)
def create_payment_order(
    payload: CreateOrderRequest,
    current_user: User = Depends(require_consumer_user),
    db: Session = Depends(get_db),
):
    """Create a one-way Consumer -> Razorpay order for a paid WeatherGPT plan."""
    razorpay_service.seed_default_plans(db)
    return razorpay_service.create_razorpay_order(db, current_user, payload.plan_code)


@router.post("/api/payments/verify", response_model=VerifyPaymentResponse)
def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(require_consumer_user),
    db: Session = Depends(get_db),
):
    """Verify Razorpay payment signature and activate the consumer's subscription."""
    return razorpay_service.verify_and_activate_payment(db, current_user, payload)


@router.post("/api/payments/checkout-outcome")
def record_checkout_outcome(
    payload: RecordCheckoutOutcomeRequest,
    current_user: User = Depends(require_consumer_user),
    db: Session = Depends(get_db),
):
    """Record cancelled or failed consumer checkout attempts without activating premium."""
    return razorpay_service.record_checkout_outcome(db, current_user, payload)


@router.get("/api/payments/history", response_model=PaymentHistoryResponse)
def get_payment_history(
    current_user: User = Depends(require_consumer_user),
    db: Session = Depends(get_db),
):
    """Return payment history exclusively for the authenticated consumer."""
    return razorpay_service.get_payment_history(db, current_user)


@router.post("/api/payments/webhook")
async def razorpay_webhook(
    request: Request,
    db: Session = Depends(get_db),
    x_razorpay_signature: Optional[str] = Header(default=None, alias="X-Razorpay-Signature"),
    x_razorpay_event_id: Optional[str] = Header(default=None, alias="X-Razorpay-Event-Id"),
):
    """Handle signed Razorpay webhook notifications idempotently."""
    raw_body = await request.body()
    return razorpay_service.handle_razorpay_webhook(
        db=db,
        raw_body=raw_body,
        signature=x_razorpay_signature or "",
        event_id_header=x_razorpay_event_id,
    )
