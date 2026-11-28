-- WeatherGPT CityVisualAssets table for dynamic city & state landmark identity caching
-- Target: Neon PostgreSQL (idempotent)

CREATE TABLE IF NOT EXISTS city_visual_assets (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(180) NOT NULL UNIQUE,
    location_name VARCHAR(160) NOT NULL,
    location_type VARCHAR(40) NOT NULL DEFAULT 'city',
    state VARCHAR(140) NOT NULL DEFAULT '',
    country VARCHAR(140) NOT NULL DEFAULT '',
    landmark_name VARCHAR(220) NOT NULL,
    image_url TEXT NOT NULL,
    image_source VARCHAR(120) NOT NULL DEFAULT 'Wikimedia Commons',
    attribution TEXT NOT NULL DEFAULT 'Wikimedia Commons / Open License',
    fallback_image_url TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_city_visual_assets_name
    ON city_visual_assets(location_name);
