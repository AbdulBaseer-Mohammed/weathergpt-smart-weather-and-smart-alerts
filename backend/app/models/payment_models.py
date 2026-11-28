from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SubscriptionPlan(Base):
    """Configurable consumer-only WeatherGPT subscription plans."""

    __tablename__ = "subscription_plans"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    description = Column(String(300), default="", nullable=False)
    price_inr = Column(Integer, nullable=False)
    price_paise = Column(Integer, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    duration_days = Column(Integer, nullable=False)
    billing_label = Column(String(40), default="/month", nullable=False)
    features_json = Column(Text, default="[]", nullable=False)
    is_popular = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Payment(Base):
    """One-way consumer payment records (Consumer -> Razorpay -> WeatherGPT)."""

    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("subscription_plans.id"), nullable=False)
    plan_code = Column(String(40), nullable=False)
    razorpay_order_id = Column(String(120), unique=True, index=True, nullable=False)
    razorpay_payment_id = Column(String(120), unique=True, index=True, nullable=True)
    razorpay_signature = Column(String(255), nullable=True)
    amount_paise = Column(Integer, nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    status = Column(String(30), default="created", nullable=False, index=True)
    payment_method = Column(String(50), nullable=True)
    failure_reason = Column(String(300), nullable=True)
    receipt = Column(String(100), unique=True, nullable=False)
    notes_json = Column(Text, default="{}", nullable=False)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    plan = relationship("SubscriptionPlan")


class Subscription(Base):
    """Consumer subscription lifecycle records."""

    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("subscription_plans.id"), nullable=False)
    plan_code = Column(String(40), nullable=False)
    payment_id = Column(Integer, ForeignKey("payments.id"), nullable=True)
    status = Column(String(30), default="active", nullable=False, index=True)
    starts_at = Column(DateTime(timezone=True), nullable=False)
    ends_at = Column(DateTime(timezone=True), nullable=False)
    cancelled_at = Column(DateTime(timezone=True), nullable=True)
    auto_renew = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    plan = relationship("SubscriptionPlan")
    payment = relationship("Payment")


class PaymentWebhookEvent(Base):
    """Idempotency ledger for verified Razorpay webhook deliveries."""

    __tablename__ = "payment_webhook_events"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(150), unique=True, index=True, nullable=False)
    event_type = Column(String(80), nullable=False)
    razorpay_order_id = Column(String(120), nullable=True, index=True)
    razorpay_payment_id = Column(String(120), nullable=True, index=True)
    payload_hash = Column(String(64), nullable=False)
    status = Column(String(30), default="processed", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


Index("ix_subscriptions_user_status_ends", Subscription.user_id, Subscription.status, Subscription.ends_at)
