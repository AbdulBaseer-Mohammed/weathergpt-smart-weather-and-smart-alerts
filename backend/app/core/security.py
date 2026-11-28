import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import bcrypt
import jwt

from app.core.config import get_settings


def hash_password(password: str) -> str:
    """Hash a plain-text password using bcrypt."""
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against its bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


def generate_reset_token() -> str:
    """Generate a cryptographically secure URL-safe reset token."""
    return secrets.token_urlsafe(32)


def hash_security_token(raw_value: str) -> str:
    """Hash tokens, emails, or client IPs with HMAC-SHA256 using backend SECRET_KEY."""
    settings = get_settings()
    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        (raw_value or "").encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def password_policy_errors(password: str) -> List[str]:
    """Return unmet strong-password rules for password resets."""
    errors: List[str] = []
    if not password or len(password) < 8:
        errors.append("Minimum 8 characters required.")
    if not re.search(r"[A-Z]", password or ""):
        errors.append("At least one uppercase letter (A-Z) required.")
    if not re.search(r"[a-z]", password or ""):
        errors.append("At least one lowercase letter (a-z) required.")
    if not re.search(r"\d", password or ""):
        errors.append("At least one number (0-9) required.")
    if not re.search(r"[^A-Za-z0-9]", password or ""):
        errors.append("At least one special character required.")
    return errors


def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Generate a signed JWT access token."""
    settings = get_settings()
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        return payload
    except jwt.PyJWTError:
        return None
