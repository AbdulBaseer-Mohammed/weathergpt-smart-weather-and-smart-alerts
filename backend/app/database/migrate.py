from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def apply_schema_migrations(engine: Engine) -> None:
    """
    Safely apply additive column migrations on existing SQLite or PostgreSQL
    databases so WeatherGPT databases upgrade cleanly without data loss.
    """
    inspector = inspect(engine)

    # 1. Consumer-only role column on users (backward-compatible default: 'consumer')
    if inspector.has_table("users"):
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "role" not in user_cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'consumer'")
                )

    # 1b. Multilingual & voice preference columns on user_alert_preferences
    if inspector.has_table("user_alert_preferences"):
        pref_cols = {col["name"] for col in inspector.get_columns("user_alert_preferences")}
        pref_stmts = []
        if "preferred_voice_language" not in pref_cols:
            pref_stmts.append("ALTER TABLE user_alert_preferences ADD COLUMN preferred_voice_language VARCHAR(16) NOT NULL DEFAULT 'en-IN'")
        if "speech_enabled" not in pref_cols:
            pref_stmts.append("ALTER TABLE user_alert_preferences ADD COLUMN speech_enabled BOOLEAN NOT NULL DEFAULT TRUE")
        if "automatic_critical_alert_speech" not in pref_cols:
            pref_stmts.append("ALTER TABLE user_alert_preferences ADD COLUMN automatic_critical_alert_speech BOOLEAN NOT NULL DEFAULT FALSE")
        if "speech_speed" not in pref_cols:
            pref_stmts.append("ALTER TABLE user_alert_preferences ADD COLUMN speech_speed FLOAT NOT NULL DEFAULT 1.0")
        if "preferred_voice" not in pref_cols:
            pref_stmts.append("ALTER TABLE user_alert_preferences ADD COLUMN preferred_voice VARCHAR(150) NOT NULL DEFAULT ''")
        if pref_stmts:
            with engine.begin() as conn:
                for stmt in pref_stmts:
                    conn.execute(text(stmt))

    # 2. WeatherGPT 2.0 notification_history additive columns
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
