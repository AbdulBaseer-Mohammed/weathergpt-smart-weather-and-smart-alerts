-- WeatherGPT 2.0 Neon PostgreSQL Schema Migration
-- Safe additive migration extending WeatherGPT 1.0 tables

CREATE TABLE IF NOT EXISTS planned_activities (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    location_name VARCHAR(150) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    timezone VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    planned_date VARCHAR(10) NOT NULL,
    start_time VARCHAR(5) NOT NULL,
    end_time VARCHAR(5),
    duration_minutes INTEGER NOT NULL DEFAULT 120,
    start_at_utc TIMESTAMPTZ NOT NULL,
    end_at_utc TIMESTAMPTZ NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Outdoor Event',
    description TEXT NOT NULL DEFAULT '',
    reminder_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    monitoring_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    monitoring_status VARCHAR(80) NOT NULL DEFAULT 'Waiting for forecast',
    forecast_status VARCHAR(80) NOT NULL DEFAULT 'Pending initial check',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    last_forecast_check_at TIMESTAMPTZ,
    last_risk_level VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weather_monitoring_jobs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_id INTEGER NOT NULL REFERENCES planned_activities(id) ON DELETE CASCADE,
    job_type VARCHAR(40) NOT NULL,
    scheduled_for_utc TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    locked_by VARCHAR(80),
    locked_at TIMESTAMPTZ,
    last_error TEXT,
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    idempotency_key VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weather_alarm_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_id INTEGER REFERENCES planned_activities(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    location_name VARCHAR(150) NOT NULL,
    monitored_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    priority VARCHAR(20) NOT NULL DEFAULT 'MODERATE',
    reminder_intervals JSONB NOT NULL DEFAULT '[]'::jsonb,
    custom_reminder_minutes INTEGER,
    rain_threshold_pct DOUBLE PRECISION NOT NULL DEFAULT 60.0,
    temp_threshold_c DOUBLE PRECISION NOT NULL DEFAULT 39.0,
    wind_threshold_kmh DOUBLE PRECISION NOT NULL DEFAULT 40.0,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    snoozed_until_utc TIMESTAMPTZ,
    monitoring_status VARCHAR(80) NOT NULL DEFAULT 'Waiting for forecast',
    trigger_reason TEXT,
    last_triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_weather_assessments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_id INTEGER NOT NULL REFERENCES planned_activities(id) ON DELETE CASCADE,
    forecast_available BOOLEAN NOT NULL DEFAULT FALSE,
    forecast_status VARCHAR(80) NOT NULL,
    overall_risk_level VARCHAR(20),
    risk_score INTEGER NOT NULL DEFAULT 0,
    rain_probability_pct DOUBLE PRECISION,
    precipitation_mm DOUBLE PRECISION,
    temp_max_c DOUBLE PRECISION,
    temp_min_c DOUBLE PRECISION,
    wind_speed_kmh DOUBLE PRECISION,
    visibility_km DOUBLE PRECISION,
    uv_index DOUBLE PRECISION,
    official_warning_received BOOLEAN NOT NULL DEFAULT FALSE,
    official_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    risk_summary TEXT NOT NULL DEFAULT '',
    recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
    alternative_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
    raw_snapshot JSONB,
    assessed_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS device_push_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform VARCHAR(20) NOT NULL,
    push_token VARCHAR(512) UNIQUE NOT NULL,
    device_name VARCHAR(120) NOT NULL DEFAULT '',
    app_version VARCHAR(40) NOT NULL DEFAULT '2.0.0',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS web_push_subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fcm_token VARCHAR(512) UNIQUE NOT NULL,
    browser_info VARCHAR(200) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS activity_id INTEGER REFERENCES planned_activities(id) ON DELETE SET NULL;
ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS alarm_id INTEGER REFERENCES weather_alarm_preferences(id) ON DELETE SET NULL;
ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'MODERATE';
ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(30) NOT NULL DEFAULT 'delivered';
ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255);
ALTER TABLE notification_history ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS ix_notification_history_idempotency_key ON notification_history (idempotency_key);
