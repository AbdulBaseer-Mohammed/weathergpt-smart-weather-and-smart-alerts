-- WeatherGPT Consumer-Only Razorpay Payment & Subscription Migration
-- Target: Neon PostgreSQL (safe idempotent execution)

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'consumer';

CREATE TABLE IF NOT EXISTS subscription_plans (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(300) NOT NULL DEFAULT '',
    price_inr INTEGER NOT NULL,
    price_paise INTEGER NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    duration_days INTEGER NOT NULL,
    billing_label VARCHAR(40) NOT NULL DEFAULT '/month',
    features_json TEXT NOT NULL DEFAULT '[]',
    is_popular BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id INTEGER NOT NULL REFERENCES subscription_plans(id),
    plan_code VARCHAR(40) NOT NULL,
    razorpay_order_id VARCHAR(120) NOT NULL UNIQUE,
    razorpay_payment_id VARCHAR(120) UNIQUE,
    razorpay_signature VARCHAR(255),
    amount_paise INTEGER NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'created',
    payment_method VARCHAR(50),
    failure_reason VARCHAR(300),
    receipt VARCHAR(100) NOT NULL UNIQUE,
    notes_json TEXT NOT NULL DEFAULT '{}',
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS ix_payments_status ON payments(status);

CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id INTEGER NOT NULL REFERENCES subscription_plans(id),
    plan_code VARCHAR(40) NOT NULL,
    payment_id INTEGER REFERENCES payments(id),
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    cancelled_at TIMESTAMPTZ,
    auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_subscriptions_user_status_ends
    ON subscriptions(user_id, status, ends_at);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
    id SERIAL PRIMARY KEY,
    event_id VARCHAR(150) NOT NULL UNIQUE,
    event_type VARCHAR(80) NOT NULL,
    razorpay_order_id VARCHAR(120),
    razorpay_payment_id VARCHAR(120),
    payload_hash VARCHAR(64) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'processed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO subscription_plans
    (code, name, description, price_inr, price_paise, currency, duration_days, billing_label, features_json, is_popular, is_active, sort_order)
VALUES
    (
        'free',
        'Free Plan',
        'Essential live weather, forecasts, emergency alerts, and core AI assistant.',
        0,
        0,
        'INR',
        0,
        'Free Forever',
        '["Live weather & 7-day forecast", "IMD & NDMA emergency alerts", "Standard AI Weather Assistant", "My Day basic planning"]',
        FALSE,
        TRUE,
        1
    ),
    (
        'monthly',
        'Monthly Premium',
        'Full WeatherGPT consumer intelligence with multi-city radar & priority alerts.',
        99,
        9900,
        'INR',
        30,
        '/month',
        '["Unlimited saved locations & side-by-side compare", "Predictive Smart Weather Calendar alarms", "Priority severe storm & heatwave alerts", "Extended 16-day AI outlook & travel advisor"]',
        FALSE,
        TRUE,
        2
    ),
    (
        'quarterly',
        'Quarterly Premium',
        'Best value seasonal weather protection with 16% savings over monthly billing.',
        249,
        24900,
        'INR',
        90,
        '/3 months',
        '["Everything in Monthly Premium", "90-day uninterrupted WeatherGPT Premium", "Smart Calendar route & commute briefings", "Save ₹48 compared to monthly"]',
        TRUE,
        TRUE,
        3
    ),
    (
        'yearly',
        'Yearly Premium',
        'Year-round WeatherGPT intelligence at our lowest annual consumer rate.',
        799,
        79900,
        'INR',
        365,
        '/year',
        '["Everything in Quarterly Premium", "365-day uninterrupted WeatherGPT Premium", "Early access to 3D weather AI upgrades", "Save ₹389 per year"]',
        FALSE,
        TRUE,
        4
    )
ON CONFLICT (code) DO NOTHING;
