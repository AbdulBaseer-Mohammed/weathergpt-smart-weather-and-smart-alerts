from datetime import datetime, timezone

from sqlalchemy import JSON, Column, DateTime, Float, ForeignKey, Integer, String

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TravelPreference(Base):
    """Stores the user's preferred Travel Mode transport mode (default: transit)."""

    __tablename__ = "travel_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    preferred_transport_mode = Column(String(30), default="transit", nullable=False)  # transit|driving|walking|cycling
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class TravelSearchHistory(Base):
    """Stores recent Travel Mode journey searches for quick replay."""

    __tablename__ = "travel_search_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    origin_name = Column(String(220), nullable=False)
    origin_lat = Column(Float, nullable=False)
    origin_lon = Column(Float, nullable=False)
    destination_name = Column(String(220), nullable=False)
    destination_lat = Column(Float, nullable=False)
    destination_lon = Column(Float, nullable=False)
    transport_mode = Column(String(30), default="transit", nullable=False)
    waypoints_json = Column(JSON, default=list, nullable=False)
    distance_km = Column(Float, nullable=True)
    duration_minutes = Column(Float, nullable=True)
    overall_risk_level = Column(String(30), default="LOW", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
