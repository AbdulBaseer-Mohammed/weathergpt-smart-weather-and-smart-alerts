-- WeatherGPT Multi-Channel Notifications (WhatsApp Cloud API, SMS/MSG91, Push & Sound)
-- Target: Neon PostgreSQL (idempotent)

CREATE TABLE IF NOT EXISTS user_contact_details (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    country_code VARCHAR(10) NOT NULL DEFAULT '+91',
    mobile_number VARCHAR(30),
    whatsapp_number VARCHAR(30),
    is_mobile_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_whatsapp_connected BOOLEAN NOT NULL DEFAULT FALSE,
    otp_code_hash VARCHAR(128),
    otp_expires_at TIMESTAMPTZ,
    otp_attempts INTEGER NOT NULL DEFAULT 0,
    verified_at TIMESTAMPTZ,
    disconnected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_consent (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    sms_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
    whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
    push_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
    sound_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
    consent_text TEXT NOT NULL DEFAULT '',
    consent_ip VARCHAR(64) NOT NULL DEFAULT '',
    consented_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sound_volume INTEGER NOT NULL DEFAULT 70,
    critical_sound_only BOOLEAN NOT NULL DEFAULT FALSE,
    voice_announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    advance_warning_hours JSONB NOT NULL DEFAULT '[24, 12, 6, 3, 0]'::jsonb,
    farmer_mode_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    farmer_categories JSONB NOT NULL DEFAULT '["heavy_rain","strong_wind","cyclone","thunderstorm","lightning","extreme_heat","flood"]'::jsonb,
    city_mode_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    city_categories JSONB NOT NULL DEFAULT '["strong_wind","heavy_rain","extreme_heat","thunderstorm","flood","official_severe"]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weather_alert_events (
    id SERIAL PRIMARY KEY,
    event_key VARCHAR(180) NOT NULL UNIQUE,
    location_name VARCHAR(150) NOT NULL,
    category VARCHAR(60) NOT NULL,
    priority_level VARCHAR(20) NOT NULL,
    is_official BOOLEAN NOT NULL DEFAULT FALSE,
    mode_target VARCHAR(20) NOT NULL DEFAULT 'all',
    lead_hours INTEGER NOT NULL DEFAULT 0,
    measurements_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_delivery_status (
    id SERIAL PRIMARY KEY,
    notification_id INTEGER REFERENCES notification_history(id) ON DELETE SET NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_key VARCHAR(180) NOT NULL,
    channel VARCHAR(30) NOT NULL,
    provider_name VARCHAR(50) NOT NULL,
    provider_message_id VARCHAR(180),
    status VARCHAR(30) NOT NULL DEFAULT 'queued',
    error_detail VARCHAR(400),
    recipient_masked VARCHAR(60),
    attempt_count INTEGER NOT NULL DEFAULT 1,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_delivery_user_event_channel UNIQUE (user_id, event_key, channel)
);

CREATE INDEX IF NOT EXISTS ix_delivery_status_user_sent
    ON notification_delivery_status(user_id, sent_at);
