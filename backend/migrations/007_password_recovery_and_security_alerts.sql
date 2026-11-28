-- Additive migration 007: Password reset tokens, session invalidation, security audit log,
-- and WhatsApp account security notification preferences.

ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notification_consent ADD COLUMN IF NOT EXISTS whatsapp_security_opt_in BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE notification_preferences ADD COLUMN IF NOT EXISTS whatsapp_security_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    request_ip_hash VARCHAR(128) NULL,
    user_agent_summary VARCHAR(200) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS ix_password_reset_tokens_token_hash ON password_reset_tokens(token_hash);

CREATE TABLE IF NOT EXISTS auth_security_audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(60) NOT NULL,
    email_hash VARCHAR(128) NULL,
    ip_hash VARCHAR(128) NULL,
    channel VARCHAR(30) NOT NULL DEFAULT 'auth',
    outcome VARCHAR(30) NOT NULL DEFAULT 'recorded',
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_auth_security_audit_logs_event_type ON auth_security_audit_logs(event_type);
CREATE INDEX IF NOT EXISTS ix_auth_security_audit_logs_user_id ON auth_security_audit_logs(user_id);
