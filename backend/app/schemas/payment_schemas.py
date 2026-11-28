from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class SubscriptionPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    code: str
    name: str
    description: str
    price_inr: int
    price_paise: int
    currency: str
    duration_days: int
    billing_label: str
    features: List[str]
    is_popular: bool
    is_active: bool


class CreateOrderRequest(BaseModel):
    plan_code: str = Field(..., min_length=2, max_length=40)


class CreateOrderResponse(BaseModel):
    order_id: str
    amount_paise: int
    amount_inr: int
    currency: str
    key_id: str
    plan_code: str
    plan_name: str
    receipt: str
    merchant_name: str
    prefill_name: str
    prefill_email: str


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=4, max_length=120)
    razorpay_payment_id: str = Field(..., min_length=4, max_length=120)
    razorpay_signature: str = Field(..., min_length=8, max_length=255)
    payment_method: Optional[str] = Field(default=None, max_length=50)


class RecordCheckoutOutcomeRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=4, max_length=120)
    status: str = Field(..., pattern="^(cancelled|failed)$")
    reason: Optional[str] = Field(default=None, max_length=300)


class SubscriptionResponse(BaseModel):
    has_active_subscription: bool
    is_premium: bool
    plan_code: str
    plan_name: str
    status: str
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    days_remaining: int = 0
    auto_renew: bool = False
    consumer_role_eligible: bool = True


class VerifyPaymentResponse(BaseModel):
    success: bool
    already_processed: bool = False
    message: str
    payment_id: str
    order_id: str
    status: str
    subscription: SubscriptionResponse


class PaymentHistoryItem(BaseModel):
    id: int
    plan_code: str
    plan_name: str
    razorpay_order_id: str
    razorpay_payment_id: Optional[str] = None
    amount_paise: int
    amount_inr: int
    currency: str
    status: str
    payment_method: Optional[str] = None
    failure_reason: Optional[str] = None
    receipt: str
    verified_at: Optional[datetime] = None
    created_at: datetime


class PaymentHistoryResponse(BaseModel):
    payments: List[PaymentHistoryItem]
    total_count: int
