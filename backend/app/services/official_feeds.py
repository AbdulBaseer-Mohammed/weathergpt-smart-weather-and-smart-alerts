from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

from app.core.config import get_settings


async def check_official_warning_feeds(
    location_name: str,
    admin1: str = "",
    country: str = "",
) -> Dict[str, Any]:
    """
    Query IMD and NDMA SACHET official feeds when accessible.
    Never fabricates government warnings if a feed is unavailable or restricted.
    """
    settings = get_settings()
    checked_at = datetime.now(timezone.utc).isoformat()
    sources_status: List[Dict[str, Any]] = []
    matched_warnings: List[Dict[str, Any]] = []

    keywords = {k.lower() for k in [location_name, admin1] if k}

    async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
        imd_status = {
            "source": "India Meteorological Department (IMD)",
            "url": settings.IMD_WARNINGS_URL,
            "status": "unavailable",
            "detail": "",
            "matched_count": 0,
        }
        try:
            resp = await client.get(settings.IMD_WARNINGS_URL)
            if resp.status_code == 200:
                data = resp.json()
                imd_status["status"] = "ok"
                records = data if isinstance(data, list) else data.get("data", []) if isinstance(data, dict) else []
                for item in records:
                    if not isinstance(item, dict):
                        continue
                    blob = " ".join(str(v) for v in item.values()).lower()
                    if keywords and any(k in blob for k in keywords):
                        warning_text = (
                            item.get("warning")
                            or item.get("Warning")
                            or item.get("Day_1")
                            or item.get("message")
                            or ""
                        )
                        if warning_text and "no warning" not in str(warning_text).lower():
                            matched_warnings.append(
                                {
                                    "category": "Official Weather Warning",
                                    "severity": _infer_imd_severity(str(item)),
                                    "title": f"IMD Official Bulletin for {location_name}",
                                    "description": str(warning_text),
                                    "issuing_source": "India Meteorological Department (IMD)",
                                    "is_official": True,
                                }
                            )
                            imd_status["matched_count"] += 1
                imd_status["detail"] = f"Checked {len(records)} IMD district entries."
            else:
                imd_status["status"] = "restricted"
                imd_status["detail"] = f"HTTP {resp.status_code} returned by IMD endpoint."
        except Exception as exc:
            imd_status["status"] = "unavailable"
            imd_status["detail"] = f"IMD feed unreachable ({type(exc).__name__})."
        sources_status.append(imd_status)

        sachet_status = {
            "source": "NDMA SACHET (India CAP Alerts)",
            "url": settings.NDMA_SACHET_RSS_URL,
            "status": "unavailable",
            "detail": "",
            "matched_count": 0,
        }
        try:
            resp = await client.get(settings.NDMA_SACHET_RSS_URL)
            if resp.status_code == 200:
                data = resp.json()
                sachet_status["status"] = "ok"
                alerts_list = data if isinstance(data, list) else data.get("alerts", []) if isinstance(data, dict) else []
                for item in alerts_list:
                    if not isinstance(item, dict):
                        continue
                    blob = " ".join(str(v) for v in item.values()).lower()
                    if keywords and any(k in blob for k in keywords):
                        matched_warnings.append(
                            {
                                "category": str(item.get("disaster_type") or item.get("event") or "Disaster Alert"),
                                "severity": _normalize_cap_severity(str(item.get("severity", "MODERATE"))),
                                "title": str(item.get("headline") or item.get("event") or f"NDMA SACHET Alert: {location_name}"),
                                "description": str(item.get("description") or item.get("warning_message") or "Official NDMA SACHET alert."),
                                "issuing_source": "NDMA SACHET Official Feed",
                                "is_official": True,
                            }
                        )
                        sachet_status["matched_count"] += 1
                sachet_status["detail"] = f"Checked {len(alerts_list)} SACHET CAP alerts."
            else:
                sachet_status["status"] = "restricted"
                sachet_status["detail"] = f"HTTP {resp.status_code} returned by NDMA SACHET."
        except Exception as exc:
            sachet_status["status"] = "unavailable"
            sachet_status["detail"] = f"NDMA SACHET feed unreachable ({type(exc).__name__})."
        sources_status.append(sachet_status)

    return {
        "checked_at": checked_at,
        "location_name": location_name,
        "country": country,
        "sources": sources_status,
        "official_warnings": matched_warnings,
    }


def _infer_imd_severity(raw: str) -> str:
    lower = raw.lower()
    if "red" in lower or "extremely heavy" in lower or "severe" in lower:
        return "SEVERE"
    if "orange" in lower or "very heavy" in lower or "high" in lower:
        return "HIGH"
    if "yellow" in lower or "watch" in lower or "moderate" in lower:
        return "MODERATE"
    return "LOW"


def _normalize_cap_severity(raw: str) -> str:
    upper = raw.upper()
    if "EXTREME" in upper or "SEVERE" in upper or "RED" in upper:
        return "SEVERE"
    if "HIGH" in upper or "ORANGE" in upper:
        return "HIGH"
    if "MODERATE" in upper or "YELLOW" in upper:
        return "MODERATE"
    return "LOW"
