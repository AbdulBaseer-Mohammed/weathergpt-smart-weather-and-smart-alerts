from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def apply_schema_migrations(engine: Engine) -> None:
    """
    Safely apply additive column migrations on existing SQLite or PostgreSQL
    databases so WeatherGPT 1.x databases upgrade cleanly to 2.0 without data loss.
    """
    inspector = inspect(engine)
    if not inspector.has_table("notification_history"):
        return

    existing_cols = {col["name"] for col in inspector.get_columns("notification_history")}
    is_pg = engine.dialect.name == "postgresql"
    json_type = "JSONB" if is_pg else "TEXT"

    stmts = []
    if "activity_id" not in existing_cols:
        stmts.append("ALTER TABLE notification_history ADD COLUMN activity_id INTEGER")
    if "alarm_id" not in existing_cols:
        stmts.append("ALTER TABLE notification_history ADD COLUMN alarm_id INTEGER")
    if "priority" not in existing_cols:
        stmts.append("ALTER TABLE notification_history ADD COLUMN priority VARCHAR(20) NOT NULL DEFAULT 'MODERATE'")
    if "delivery_status" not in existing_cols:
        stmts.append("ALTER TABLE notification_history ADD COLUMN delivery_status VARCHAR(30) NOT NULL DEFAULT 'delivered'")
    if "idempotency_key" not in existing_cols:
        stmts.append("ALTER TABLE notification_history ADD COLUMN idempotency_key VARCHAR(255)")
    if "payload" not in existing_cols:
        default_json = "'{}'::jsonb" if is_pg else "'{}'"
        stmts.append(f"ALTER TABLE notification_history ADD COLUMN payload {json_type} NOT NULL DEFAULT {default_json}")

    if not stmts:
        return

    with engine.begin() as conn:
        for stmt in stmts:
            conn.execute(text(stmt))
        if "idempotency_key" not in existing_cols:
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_notification_history_idempotency_key "
                    "ON notification_history (idempotency_key)"
                )
            )
