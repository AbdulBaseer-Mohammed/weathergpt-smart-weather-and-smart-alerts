-- WeatherGPT Smart Travel Mode persistence tables
-- Target: Neon PostgreSQL (idempotent)

CREATE TABLE IF NOT EXISTS travel_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    preferred_transport_mode VARCHAR(30) NOT NULL DEFAULT 'transit',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS travel_search_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    origin_name VARCHAR(220) NOT NULL,
    origin_lat DOUBLE PRECISION NOT NULL,
    origin_lon DOUBLE PRECISION NOT NULL,
    destination_name VARCHAR(220) NOT NULL,
    destination_lat DOUBLE PRECISION NOT NULL,
    destination_lon DOUBLE PRECISION NOT NULL,
    transport_mode VARCHAR(30) NOT NULL DEFAULT 'transit',
    waypoints_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    distance_km DOUBLE PRECISION,
    duration_minutes DOUBLE PRECISION,
    overall_risk_level VARCHAR(30) NOT NULL DEFAULT 'LOW',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_travel_search_history_user_created
    ON travel_search_history(user_id, created_at DESC);
