from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PasswordResetToken(Base):
    """Single-use, short-lived, hashed password reset tokens linked to existing users."""

    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(128), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
    is_revoked = Column(Boolean, default=False, nullable=False)
    request_ip_hash = Column(String(128), nullable=True)
    user_agent_summary = Column(String(200), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class AuthSecurityAuditLog(Base):
    """Non-sensitive security audit trail for recovery requests, resets, and notifications."""

    __tablename__ = "auth_security_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    event_type = Column(String(60), nullable=False, index=True)
    email_hash = Column(String(128), nullable=True, index=True)
    ip_hash = Column(String(128), nullable=True, index=True)
    channel = Column(String(30), default="auth", nullable=False)
    outcome = Column(String(30), default="recorded", nullable=False)
    detail = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
