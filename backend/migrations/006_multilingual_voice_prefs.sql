-- WeatherGPT Multilingual & Voice Preferences on existing user_alert_preferences table
-- Target: Neon PostgreSQL (idempotent)

ALTER TABLE user_alert_preferences
    ADD COLUMN IF NOT EXISTS preferred_voice_language VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    ADD COLUMN IF NOT EXISTS speech_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS automatic_critical_alert_speech BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS speech_speed DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    ADD COLUMN IF NOT EXISTS preferred_voice VARCHAR(150) NOT NULL DEFAULT '';
