from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import get_settings

settings = get_settings()
database_url = settings.resolved_database_url

engine_kwargs = {"pool_pre_ping": True}
if database_url.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(database_url, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db() -> Generator:
    """Provide a transactional database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create database tables, apply additive migrations, and seed default plans."""
    from app.database.migrate import apply_schema_migrations
    from app.models import auth_recovery_models, city_visual_models, models, notification_models, payment_models, travel_models  # noqa: F401
    from app.services.razorpay_service import seed_default_plans

    Base.metadata.create_all(bind=engine)
    apply_schema_migrations(engine)
    with SessionLocal() as db:
        seed_default_plans(db)
