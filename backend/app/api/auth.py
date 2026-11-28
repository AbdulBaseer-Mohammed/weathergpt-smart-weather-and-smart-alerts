from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.models import SavedLocation, User, UserAlertPreference
from app.schemas.schemas import (
    ForgotPasswordRequest,
    GenericMessageResponse,
    ResendResetEmailRequest,
    ResetPasswordRequest,
    SecurityNotificationsResponse,
    SecurityNotificationsUpdateRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
    VerifyResetTokenResponse,
)
from app.services.security_recovery_service import (
    get_security_notification_settings,
    request_password_reset,
    reset_password_with_token,
    update_security_notification_settings,
    verify_reset_token_status,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    """Register a new WeatherGPT user, initialize alert preferences, and issue a JWT."""
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        default_location=payload.default_location.strip(),
        role=payload.role,
        token_version=1,
    )
    db.add(user)
    db.flush()

    prefs = UserAlertPreference(
        user_id=user.id,
        monitored_locations=[user.default_location],
    )
    db.add(prefs)

    if user.default_location.lower() == "hyderabad":
        db.add(
            SavedLocation(
                user_id=user.id,
                city_name="Hyderabad",
                country="India",
                admin1="Telangana",
                latitude=17.385,
                longitude=78.4867,
                timezone="Asia/Kolkata",
                is_primary=True,
            )
        )

    db.commit()
    db.refresh(user)

    token = create_access_token(
        {"sub": str(user.id), "email": user.email, "tv": int(user.token_version or 1)}
    )
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login_user(payload: UserLogin, db: Session = Depends(get_db)):
    """Authenticate an existing user and return a JWT access token."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )

    token = create_access_token(
        {"sub": str(user.id), "email": user.email, "tv": int(user.token_version or 1)}
    )
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return current_user


@router.post(
    "/forgot-password",
    response_model=GenericMessageResponse,
    dependencies=[Depends(rate_limit("forgot_password", max_requests=8, window_seconds=60))],
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Send a short-lived password reset link to the registered email without revealing account existence."""
    client_ip = request.client.host if request.client else ""
    user_agent = request.headers.get("user-agent", "")
    return await request_password_reset(
        db=db,
        email=payload.email,
        language=payload.language or "en",
        client_ip=client_ip,
        user_agent=user_agent,
        is_resend=False,
    )


@router.post(
    "/resend-reset-email",
    response_model=GenericMessageResponse,
    dependencies=[Depends(rate_limit("resend_reset_email", max_requests=5, window_seconds=60))],
)
async def resend_reset_email(
    payload: ResendResetEmailRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Re-issue a fresh single-use password reset link while preserving anti-enumeration behavior."""
    client_ip = request.client.host if request.client else ""
    user_agent = request.headers.get("user-agent", "")
    return await request_password_reset(
        db=db,
        email=payload.email,
        language=payload.language or "en",
        client_ip=client_ip,
        user_agent=user_agent,
        is_resend=True,
    )


@router.get(
    "/verify-reset-token",
    response_model=VerifyResetTokenResponse,
    dependencies=[Depends(rate_limit("verify_reset_token", max_requests=20, window_seconds=60))],
)
def verify_reset_token(
    token: str = Query(..., min_length=10, max_length=300),
    db: Session = Depends(get_db),
):
    """Verify whether a password reset token is currently valid, expired, or already used."""
    valid, reason, _ = verify_reset_token_status(db=db, raw_token=token)
    return VerifyResetTokenResponse(valid=valid, reason=reason)


@router.post(
    "/reset-password",
    response_model=GenericMessageResponse,
    dependencies=[Depends(rate_limit("reset_password", max_requests=10, window_seconds=60))],
)
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Validate single-use reset token, enforce strong password rules, update hash, invalidate sessions."""
    client_ip = request.client.host if request.client else ""
    return await reset_password_with_token(
        db=db,
        token=payload.token,
        new_password=payload.new_password,
        confirm_password=payload.confirm_password,
        client_ip=client_ip,
    )


@router.get("/security-notifications", response_model=SecurityNotificationsResponse)
def get_security_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve WhatsApp account security status, phone verification state, consent, and audit log."""
    return get_security_notification_settings(db=db, user=current_user)


@router.post("/security-notifications", response_model=SecurityNotificationsResponse)
async def update_security_notifications(
    payload: SecurityNotificationsUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Enable or disable optional WhatsApp security alerts (requires verified mobile + explicit consent)."""
    client_ip = request.client.host if request.client else ""
    return await update_security_notification_settings(
        db=db,
        user=current_user,
        whatsapp_security_enabled=payload.whatsapp_security_enabled,
        consent_given=payload.consent_given,
        client_ip=client_ip,
    )
