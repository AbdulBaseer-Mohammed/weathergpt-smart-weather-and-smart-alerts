from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

# Official India CPCB National AQI breakpoints: (c_low, c_high, i_low, i_high)
CPCB_BREAKPOINTS: Dict[str, List[Tuple[float, float, int, int]]] = {
    "pm2_5": [
        (0.0, 30.0, 0, 50),
        (30.01, 60.0, 51, 100),
        (60.01, 90.0, 101, 200),
        (90.01, 120.0, 201, 300),
        (120.01, 250.0, 301, 400),
        (250.01, 1000.0, 401, 500),
    ],
    "pm10": [
        (0.0, 50.0, 0, 50),
        (50.01, 100.0, 51, 100),
        (100.01, 250.0, 101, 200),
        (250.01, 350.0, 201, 300),
        (350.01, 430.0, 301, 400),
        (430.01, 2000.0, 401, 500),
    ],
    "no2": [
        (0.0, 40.0, 0, 50),
        (40.01, 80.0, 51, 100),
        (80.01, 180.0, 101, 200),
        (180.01, 280.0, 201, 300),
        (280.01, 400.0, 301, 400),
        (400.01, 1500.0, 401, 500),
    ],
    "o3": [
        (0.0, 50.0, 0, 50),
        (50.01, 100.0, 51, 100),
        (100.01, 168.0, 101, 200),
        (168.01, 208.0, 201, 300),
        (208.01, 748.0, 301, 400),
        (748.01, 2000.0, 401, 500),
    ],
    "so2": [
        (0.0, 40.0, 0, 50),
        (40.01, 80.0, 51, 100),
        (80.01, 380.0, 101, 200),
        (380.01, 800.0, 201, 300),
        (800.01, 1600.0, 301, 400),
        (1600.01, 3000.0, 401, 500),
    ],
}


def _compute_sub_index(conc: Optional[float], table: List[Tuple[float, float, int, int]]) -> Optional[int]:
    if conc is None or conc < 0:
        return None
    for c_lo, c_hi, i_lo, i_hi in table:
        if c_lo <= conc <= c_hi:
            if c_hi == c_lo:
                return i_hi
            return round(((i_hi - i_lo) / (c_hi - c_lo)) * (conc - c_lo) + i_lo)
    return 500


def classify_cpcb_aqi(aqi: Optional[int]) -> Tuple[str, str]:
    if aqi is None:
        return "Unavailable", "#64748B"
    if aqi <= 50:
        return "Good", "#16A34A"
    if aqi <= 100:
        return "Satisfactory", "#84CC16"
    if aqi <= 200:
        return "Moderate", "#EAB308"
    if aqi <= 300:
        return "Poor", "#F97316"
    if aqi <= 400:
        return "Very Poor", "#EF4444"
    return "Severe", "#991B1B"


def compute_cpcb_index(
    pm2_5: Optional[float],
    pm10: Optional[float],
    no2: Optional[float] = None,
    o3: Optional[float] = None,
    so2: Optional[float] = None,
) -> Tuple[Optional[int], Optional[str]]:
    candidates: List[Tuple[int, str]] = []
    pairs = [
        (pm2_5, CPCB_BREAKPOINTS["pm2_5"], "PM2.5"),
        (pm10, CPCB_BREAKPOINTS["pm10"], "PM10"),
        (no2, CPCB_BREAKPOINTS["no2"], "NO2"),
        (o3, CPCB_BREAKPOINTS["o3"], "O3"),
        (so2, CPCB_BREAKPOINTS["so2"], "SO2"),
    ]
    for val, table, name in pairs:
        sub = _compute_sub_index(val, table)
        if sub is not None:
            candidates.append((sub, name))

    if not candidates:
        return None, None
    best_aqi, dominant = max(candidates, key=lambda x: x[0])
    return min(500, best_aqi), dominant


async def fetch_live_aqi(
    latitude: float,
    longitude: float,
    location_name: str,
    country: str = "",
) -> Dict[str, Any]:
    """
    Fetch real-time pollutant concentrations from Open-Meteo Air Quality API
    and compute CPCB AQI scores honestly without inventing ground station counts.
    """
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi",
        "hourly": "pm10,pm2_5,nitrogen_dioxide,ozone",
        "timezone": "auto",
        "past_days": 1,
        "forecast_days": 1,
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(AIR_QUALITY_URL, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        return {
            "available": False,
            "location_name": location_name,
            "aqi": None,
            "category": "Unavailable",
            "category_color": "#64748B",
            "aqi_change": None,
            "main_pollutant": None,
            "pm2_5": None,
            "pm10": None,
            "no2": None,
            "o3": None,
            "so2": None,
            "co": None,
            "reporting_stations": None,
            "station_note": "Live AQI service is temporarily unavailable.",
            "standard": "India CPCB AQI" if "india" in (country or "").lower() else "CPCB-aligned AQI",
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "source": f"Open-Meteo Air Quality API ({type(exc).__name__})",
        }

    cur = payload.get("current") or {}
    hourly = payload.get("hourly") or {}

    pm2_5 = cur.get("pm2_5")
    pm10 = cur.get("pm10")
    no2 = cur.get("nitrogen_dioxide")
    o3 = cur.get("ozone")
    so2 = cur.get("sulphur_dioxide")
    co = cur.get("carbon_monoxide")

    is_india = "india" in (country or "").lower() or (6.0 <= latitude <= 38.0 and 68.0 <= longitude <= 98.0)
    cpcb_aqi, main_pollutant = compute_cpcb_index(pm2_5, pm10, no2, o3, so2)
    aqi_val = cpcb_aqi if is_india else (cpcb_aqi or cur.get("us_aqi"))

    if aqi_val is None:
        return {
            "available": False,
            "location_name": location_name,
            "aqi": None,
            "category": "Unavailable",
            "category_color": "#64748B",
            "aqi_change": None,
            "main_pollutant": None,
            "pm2_5": pm2_5,
            "pm10": pm10,
            "no2": no2,
            "o3": o3,
            "so2": so2,
            "co": co,
            "reporting_stations": None,
            "station_note": "Live air quality readings unavailable for this location.",
            "standard": "India CPCB AQI" if is_india else "Global AQI",
            "updated_at": cur.get("time") or datetime.now(timezone.utc).isoformat(),
            "source": "Open-Meteo Air Quality API",
        }

    # Calculate honest change from previous hour's reading when present
    aqi_change: Optional[int] = None
    h_times = hourly.get("time") or []
    h_pm25 = hourly.get("pm2_5") or []
    h_pm10 = hourly.get("pm10") or []
    h_no2 = hourly.get("nitrogen_dioxide") or []
    h_o3 = hourly.get("ozone") or []
    cur_hour_prefix = (cur.get("time") or "")[:13]
    if cur_hour_prefix and cur_hour_prefix in [t[:13] for t in h_times]:
        idx = [t[:13] for t in h_times].index(cur_hour_prefix)
        if idx > 0:
            prev_aqi, _ = compute_cpcb_index(
                h_pm25[idx - 1] if idx - 1 < len(h_pm25) else None,
                h_pm10[idx - 1] if idx - 1 < len(h_pm10) else None,
                h_no2[idx - 1] if idx - 1 < len(h_no2) else None,
                h_o3[idx - 1] if idx - 1 < len(h_o3) else None,
            )
            if prev_aqi is not None:
                aqi_change = int(aqi_val) - int(prev_aqi)

    category, category_color = classify_cpcb_aqi(int(aqi_val))
    return {
        "available": True,
        "location_name": location_name,
        "aqi": int(aqi_val),
        "category": category,
        "category_color": category_color,
        "aqi_change": aqi_change,
        "main_pollutant": main_pollutant or "PM2.5",
        "pm2_5": round(float(pm2_5), 1) if pm2_5 is not None else None,
        "pm10": round(float(pm10), 1) if pm10 is not None else None,
        "no2": round(float(no2), 1) if no2 is not None else None,
        "o3": round(float(o3), 1) if o3 is not None else None,
        "so2": round(float(so2), 1) if so2 is not None else None,
        "co": round(float(co), 1) if co is not None else None,
        "reporting_stations": None,
        "station_note": "Calculated from live Open-Meteo Copernicus CAMS pollutant model (station count unavailable).",
        "standard": "India CPCB National AQI" if is_india else "CPCB-aligned AQI",
        "updated_at": cur.get("time") or datetime.now(timezone.utc).isoformat(),
        "source": "Open-Meteo Air Quality API",
    }
