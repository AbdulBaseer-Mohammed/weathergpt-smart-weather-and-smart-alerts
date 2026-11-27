# WeatherGPT — Smart Weather & Alert Assistant Agent

> **"Know the Weather. Understand the Risk. Decide with Confidence."**

## 1. Project Overview

WeatherGPT is an AI-powered smart weather and alert assistant that integrates real-time weather information, intelligent risk analysis, and personalized weather recommendations through a hybrid multi-agent architecture.

Built as a full-stack AI SaaS platform, WeatherGPT connects a futuristic React + Tailwind CSS dashboard to a FastAPI backend, SQLAlchemy (Neon PostgreSQL / SQLite fallback), Open-Meteo live meteorological APIs, official IMD & NDMA SACHET warning feed checks, and a LangGraph-orchestrated 4-agent pipeline.

---

## 2. Problem Statement

Conventional weather applications show raw numbers (temperature, humidity, rain probability) without translating them into actionable hazard risk scores, threshold-based alerts, or personalized guidance for travel, agriculture, and safety. Conversely, standalone LLM chatbots often hallucinate weather conditions when not strictly grounded in live meteorological APIs.

---

## 3. Project Objectives

- Deliver real-time weather observations, 24-hour hourly trends, and 7-day forecasts grounded strictly in Open-Meteo APIs.
- Eliminate AI weather hallucinations by separating deterministic weather retrieval and risk calculations from LLM-based understanding and synthesis.
- Coordinate specialized agents (`Weather Agent`, `Risk Analysis Agent`, `Smart Alert Agent`, `Advisory Agent`) via **LangGraph** with transparent per-agent execution tracing.
- Provide customizable threshold alerts, official warning feed checks (IMD & NDMA SACHET), JWT-secured user accounts, and multilingual advice (**English, Hindi, Telugu**).

---

## 4. Key Features

- **Live Weather Overview & Interactive Map:** Temperature, feels-like, humidity, wind speed & bearing, pressure, visibility, UV index, rain probability, sunrise/sunset, and OpenStreetMap location view.
- **24-Hour & 7-Day Forecast Charts:** Interactive Recharts visualizations for temperature trends, rain probability & accumulation, and wind speeds.
- **ChatGPT-Style AI Weather Assistant:** Conversational assistant with voice input, text-to-speech playback, persisted chat history, and live **AI Agent Activity Panel**.
- **Deterministic Risk Analysis Dashboard:** Transparent `LOW`, `MODERATE`, `HIGH`, and `SEVERE` scoring across Rainfall, Heat, Wind, and Lightning hazards with radar visualization and explicit non-official disclaimers.
- **Smart Alert Center:** Evaluates official IMD / NDMA SACHET feeds (where accessible) and user-configured thresholds with deduplication, alert history, notification preview, and in-app/browser/optional SMTP delivery.
- **Saved Locations & Multilingual Support:** Open-Meteo geocoding search, quick city switching, JSON weather report downloads, and English/Hindi/Telugu localization.

---

## 5. System Architecture

```text
┌──────────────────────────────┐        HTTP /api Proxy        ┌────────────────────────────────┐
│   React + Vite + Tailwind    │ ────────────────────────────▶ │         FastAPI Backend        │
│   Recharts + Framer Motion   │ ◀──────────────────────────── │   JWT Auth + Pydantic Schemas  │
└──────────────────────────────┘                               └───────────────┬────────────────┘
                                                                               │
                       ┌───────────────────────────────────────────────────────┼──────────────────────┐
                       ▼                                                       ▼                      ▼
       ┌───────────────────────────────┐                       ┌──────────────────────────┐  ┌───────────────────┐
       │   LangGraph Orchestrator      │                       │  SQLAlchemy ORM Models   │  │  External Feeds   │
       │  (4-Agent Hybrid Pipeline)    │                       │  Neon PostgreSQL / SQLite│  │ Open-Meteo, IMD,  │
       └───────────────────────────────┘                       └──────────────────────────┘  │   NDMA SACHET     │
                                                                                             └───────────────────┘
```

---

## 6. AI Multi-Agent Architecture

1. **LangGraph Orchestrator** (`backend/app/workflows/orchestrator.py`): Extracts location, timeframe, and user intent, routes execution across the four agents, and handles API failures gracefully.
2. **Weather Agent** (`backend/app/agents/weather_agent.py`): Retrieves real-time conditions, 48-hour hourly slices, and 7-day forecasts via Open-Meteo.
3. **Risk Analysis Agent** (`backend/app/agents/risk_agent.py`): Computes deterministic 0–100 risk scores (`LOW`, `MODERATE`, `HIGH`, `SEVERE`) for Rainfall, Heat, Wind, Lightning, and compound combinations.
4. **Smart Alert Agent** (`backend/app/agents/alert_agent.py`): Checks IMD & NDMA SACHET feeds, evaluates user thresholds, prevents duplicate alerts, and dispatches notifications.
5. **Advisory Agent** (`backend/app/agents/advisory_agent.py`): Produces practical travel, farming, umbrella, and heat/rain safety advice in English, Hindi, or Telugu using OpenAI (with grounded deterministic fallback when `OPENAI_API_KEY` is not set).

---

## 7. Technology Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, React Router, Recharts, Framer Motion, Lucide React, Axios
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pydantic v2, HTTPX
- **AI & Orchestration:** LangGraph, LangChain Core, LangChain OpenAI, OpenAI API
- **Database & Auth:** Neon PostgreSQL (`psycopg2-binary`), SQLAlchemy 2.x, bcrypt, PyJWT
- **External APIs:** Open-Meteo Weather & Geocoding APIs, IMD District Warnings API, NDMA SACHET CAP Feed

---

## 8. Project Folder Structure

```text
weather-gpt/
├── frontend/
│   ├── src/
│   │   ├── charts/            # TemperatureChart, RainProbabilityChart, WindSpeedChart, RiskRadarChart
│   │   ├── components/        # AgentActivityPanel, MetricCard, NotificationToast, RiskBadge, WeatherIcon
│   │   ├── context/           # AuthContext, WeatherContext
│   │   ├── hooks/             # useSpeech (voice input & TTS)
│   │   ├── layouts/           # DashboardLayout
│   │   ├── pages/             # Auth, Dashboard, LiveWeather, Forecast, Assistant, Alerts, Risk, Locations, Settings, Profile
│   │   ├── services/          # api.js (Axios + JWT interceptor)
│   │   ├── utils/             # i18n.js (English, Hindi, Telugu)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── agents/            # weather_agent.py, risk_agent.py, alert_agent.py, advisory_agent.py
│   │   ├── api/               # auth.py, weather.py, assistant.py, alerts.py, risk.py, locations.py, settings.py
│   │   ├── core/              # config.py, security.py
│   │   ├── database/          # session.py
│   │   ├── models/            # models.py (7 ORM tables)
│   │   ├── schemas/           # schemas.py
│   │   ├── services/          # open_meteo.py, official_feeds.py, notifications.py
│   │   ├── workflows/         # orchestrator.py
│   │   └── main.py
│   ├── tests/
│   │   └── test_api.py
│   ├── requirements.txt
│   └── .env.example
├── README.md
└── .gitignore
```

---

## 9. Installation Instructions

```bash
git clone https://github.com/AbdulBaseer-Mohammed/WeatherGPT-Smart-Weather-Alert-Assistant.git
cd WeatherGPT-Smart-Weather-Alert-Assistant
```

---

## 10. Frontend Execution Commands

```bash
cd frontend
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd install` and `npm.cmd run dev`. To avoid port conflicts with port 5173, set `$env:VITE_PORT="5175"` and `$env:VITE_API_TARGET="http://127.0.0.1:8002"` before running `npm.cmd run dev`.)*

---

## 11. Backend Execution Commands

```bash
cd backend
python -m venv .venv
# Windows:
.\.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## 12. Environment Variable Configuration

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Description |
| :--- | :--- |
| `SECRET_KEY` | Strong random secret used to sign JWT tokens |
| `DATABASE_URL` | Neon PostgreSQL connection string (`postgresql://user:pass@host/db?sslmode=require`); leave empty for local SQLite fallback |
| `OPENAI_API_KEY` | OpenAI API key for natural-language synthesis (falls back to grounded deterministic mode if unset) |
| `OPENAI_MODEL` | OpenAI chat model (default: `gpt-4o-mini`) |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASSWORD` | Optional SMTP credentials for email alerts |

---

## 13. API Documentation Instructions

Once the FastAPI server is running, interactive API documentation is automatically available at:
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`

Key endpoints:
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/weather/current`, `GET /api/weather/forecast`, `GET /api/weather/hourly`, `GET /api/weather/search`
- `POST /api/assistant/chat`, `GET /api/assistant/history`, `DELETE /api/assistant/history`
- `GET /api/alerts`, `POST /api/alerts/check`, `GET /api/alerts/history`, `POST /api/alerts/preview`
- `GET /api/risk/analysis`
- `GET /api/locations`, `POST /api/locations`, `DELETE /api/locations/{location_id}`
- `GET /api/settings`, `PUT /api/settings`

---

## 14. Database Setup

WeatherGPT defines 7 SQLAlchemy tables (`users`, `saved_locations`, `weather_history`, `user_alert_preferences`, `weather_alerts`, `notification_history`, `chat_history`) automatically initialized on startup via `init_db()`.
- **Production / Cloud:** Provision a free database on [Neon](https://neon.tech) and set `DATABASE_URL` in `backend/.env`.
- **Local Dev:** Leave `DATABASE_URL` blank to automatically initialize `weathergpt.db` via SQLite.

---

## 15. Screenshots

- **Dashboard Overview:** Live telemetry KPI cards, 24h temperature & rain charts, and 7-day forecast snapshot.
- **AI Weather Assistant:** ChatGPT-style interface paired with the real-time LangGraph **AI Agent Activity Panel**.
- **Smart Alert Center & Risk Analysis:** Multi-hazard radar chart, deterministic risk cards, and official feed verification.

---

## 16. Future Enhancements

- Live animated precipitation radar tile layers (RainViewer / Mapbox integration).
- Scheduled background cron workers for autonomous multi-city push notifications.
- Expanded regional IMD / WMO meteorological bulletin parsers and WhatsApp/SMS alert channels.
