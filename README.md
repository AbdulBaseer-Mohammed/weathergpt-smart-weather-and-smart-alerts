# WeatherGPT 3.0 — Cross-Platform 3D AI Weather, Calendar & Alert Platform

> **"Weather Smarter. Plan Better. Live Better."**

## 1. Project Overview

WeatherGPT is an AI-powered smart weather and alert assistant that integrates real-time weather information, intelligent risk analysis, and personalized weather recommendations through a hybrid multi-agent architecture.

WeatherGPT 3.0 transforms the platform with a light-first botanical palette (`#F7FBF8`, `#FFFFFF`, `#21865B`, `#E9F7EF`, `#75C8EA`, `#EAF5FC`, `#183A30`), **selective 3D Three.js / React Three Fiber weather scenes** with automatic WebGL & reduced-motion fallbacks, **Dynamic Weather Environments & Wallpapers**, a **Public Marketing & Local City SEO Landing Experience**, **Professional Host Mode** (with Guest QR Invitations & Event Reports), **Simple Customer Mode**, **Premium Membership View**, and a matching **Expo React Native Mobile App** (`apps/mobile/`).

---

## 2. Key Features

- **Web PWA & Mobile Apps (Android + iOS):** Responsive dark-navy glassmorphism web app with Service Worker / FCM Web Push support, paired with an Expo Router TypeScript mobile app (`apps/mobile/`).
- **Hybrid Multi-Agent AI Assistant (LangGraph):** Coordinates `Weather Agent`, `Risk Analysis Agent`, `Smart Alert Agent`, and `Advisory Agent` grounded strictly in Open-Meteo APIs.
- **Smart Weather Calendar:** Plan future activities (Cricket match, Wedding, Travel, Farming, etc.) across Monthly, Weekly, Daily, and Upcoming views with timezone-aware UTC storage.
- **Predictive Weather Alarm & Persistent Scheduler:** Database-backed background scheduler (`weather_monitoring_jobs`) evaluates 16-day Open-Meteo forecasts + official IMD/NDMA SACHET feeds at `7d`, `3d`, `24h`, `3h`, and custom intervals, recovers stale jobs after restart, respects snooze, and prevents duplicate alerts via `idempotency_key`.
- **Alternative Plan Suggestions:** Compares lower-risk time windows on the planned date without ever mutating saved events automatically.
- **My Day & Emergency Ready Mode:** Morning/Midday/Evening/Night timeline guidance plus high-visibility hazard readiness and national helplines.

---

## 3. Folder Structure

```text
weather-gpt/
├── apps/
│   └── mobile/                 # Expo + Expo Router + TypeScript mobile app (15 screens)
├── packages/
│   └── shared/                 # Shared TypeScript types, validation, and API endpoints
├── frontend/                   # React + Vite + Tailwind CSS + PWA + FCM Web Push
├── backend/
│   ├── app/
│   │   ├── agents/             # Weather, Risk, Alert, Advisory agents
│   │   ├── api/                # 1.0 + 2.0 FastAPI routers
│   │   ├── monitoring/         # Activity-specific weather risk engine
│   │   ├── notifications/      # Central Expo + FCM + In-App dispatcher
│   │   ├── planner/            # My Day & Alternative Times planner
│   │   ├── scheduler/          # Persistent DB-backed background scheduler
│   │   └── workflows/          # LangGraph orchestrator
│   ├── migrations/
│   │   └── 001_weathergpt_2_0.sql
│   └── tests/
├── README.md
└── .gitignore
```

---

## 4. Installation & Execution

### Backend Setup
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate          # Windows
pip install -r requirements.txt
copy .env.example .env            # Configure DATABASE_URL, SECRET_KEY, OPENAI_API_KEY
uvicorn app.main:app --reload --port 8002
```
Interactive API Docs: `http://127.0.0.1:8002/docs` (Swagger) and `http://127.0.0.1:8002/redoc`.

### Web Frontend Setup (PWA)
```bash
cd frontend
npm.cmd install
$env:VITE_API_TARGET="http://127.0.0.1:8002"
$env:VITE_PORT="5175"
npm.cmd run dev
```
Open `http://127.0.0.1:5175` in your browser.

### Mobile Setup (`apps/mobile`)
```bash
cd apps/mobile
npm.cmd install --legacy-peer-deps
copy .env.example .env            # Set EXPO_PUBLIC_API_URL
npx.cmd expo start
```

---

## 5. Android & iOS Testing

- **Android Emulator:** Uses `http://10.0.2.2:8002` (default in `apps/mobile/.env.example`) to reach your host backend. Run `npx.cmd expo start --android` or scan the QR code in **Expo Go** on an Android phone on the same Wi-Fi LAN (using your machine's LAN IP in `EXPO_PUBLIC_API_URL`).
- **iOS Simulator / Device:** Run `npx.cmd expo start --ios` on macOS or scan via Expo Go on iPhone using your machine's LAN IP (`http://<LAN-IP>:8002`).
- **Physical Device Push Testing:** Expo push tokens (`ExponentPushToken[...]`) require running on a physical Android/iOS device or EAS Development Build (`eas build`).

---

## 6. Notification, Firebase & Expo Configuration

1. **Backend Secrets (`backend/.env`):**
   - `FCM_SERVER_KEY` & `FCM_PROJECT_ID`: For Firebase Cloud Messaging web push delivery.
   - `EXPO_ACCESS_TOKEN`: Optional Expo Push API access token.
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`: Optional email alerts.
2. **Web Firebase Configuration (`frontend/.env`):**
   - Set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_VAPID_KEY`.
   - Browser Web Push requires **HTTPS** in production (`localhost` / `127.0.0.1` works in local dev). If permission is denied or FCM keys are omitted, WeatherGPT falls back cleanly to in-app notifications.
3. **Expo Configuration (`apps/mobile/app.json`):**
   - Configured with `expo-notifications`, `expo-secure-store`, `POST_NOTIFICATIONS` permission on Android, and `remote-notification` background mode on iOS.

---

## 7. Database Migrations (Neon PostgreSQL)

Apply [001_weathergpt_2_0.sql](file:///C:/Users/Administrator/.gemini/antigravity/scratch/weather-gpt/backend/migrations/001_weathergpt_2_0.sql) against your Neon PostgreSQL instance, or let `init_db()` automatically create tables and apply additive column migrations (`app/database/migrate.py`) on startup.

Tables: `users`, `saved_locations`, `weather_history`, `user_alert_preferences`, `weather_alerts`, `chat_history`, `planned_activities`, `weather_monitoring_jobs`, `weather_alarm_preferences`, `notification_history`, `device_push_tokens`, `web_push_subscriptions`, `activity_weather_assessments`.

---

## 8. Running Tests

```bash
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## 9. Production Deployment Notes

- **Backend:** Deploy FastAPI with Uvicorn/Gunicorn (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`) connected to Neon PostgreSQL (`DATABASE_URL` with `sslmode=require`). Keep `MONITORING_ENABLED=true` on a single dedicated scheduler instance or scale workers safely using the database `locked_by` lock mechanism.
- **Web PWA:** Build with `npm run build` (`frontend/dist`) and serve over HTTPS (Vercel, Netlify, Cloudflare Pages) with `VITE_API_BASE_URL` pointing to your HTTPS backend.
- **Mobile:** Build signed Android APK/AAB and iOS IPA binaries using Expo Application Services (`eas build --platform all`).
