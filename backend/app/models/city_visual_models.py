from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Integer, String, Text

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CityVisualAssets(Base):
    """Cached representative landmark photography & geographic identity for cities, states, and countries."""

    __tablename__ = "city_visual_assets"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(String(180), unique=True, index=True, nullable=False)
    location_name = Column(String(160), index=True, nullable=False)
    location_type = Column(String(40), default="city", nullable=False)  # city | state | district | country
    state = Column(String(140), default="", nullable=False)
    country = Column(String(140), default="", nullable=False)
    landmark_name = Column(String(220), nullable=False)
    image_url = Column(Text, nullable=False)
    image_source = Column(String(120), default="Wikimedia Commons", nullable=False)
    attribution = Column(Text, default="Wikimedia Commons / Open License", nullable=False)
    fallback_image_url = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
