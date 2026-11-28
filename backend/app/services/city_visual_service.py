import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy.orm import Session

from app.models.city_visual_models import CityVisualAssets
from app.services.open_meteo import search_locations

WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
WIKIMEDIA_USER_AGENT = "WeatherGPT/3.0 (https://weathergpt.local; weather-visual-service)"

# Curated authoritative Wikipedia landmark/scenery titles covering major Indian cities, states, and global hubs.
# Photos are fetched dynamically via official Wikipedia PageImages / Wikimedia Commons metadata with attribution.
CURATED_CITY_LANDMARKS: Dict[str, Dict[str, str]] = {
    "hyderabad": {
        "landmark_name": "Charminar, Hyderabad",
        "wiki_title": "Charminar",
        "location_type": "city",
        "state": "Telangana",
        "country": "India",
    },
    "delhi": {
        "landmark_name": "India Gate, New Delhi",
        "wiki_title": "India Gate",
        "location_type": "city",
        "state": "Delhi",
        "country": "India",
    },
    "new delhi": {
        "landmark_name": "India Gate, New Delhi",
        "wiki_title": "India Gate",
        "location_type": "city",
        "state": "Delhi",
        "country": "India",
    },
    "mumbai": {
        "landmark_name": "Gateway of India & Marine Drive, Mumbai",
        "wiki_title": "Gateway of India",
        "location_type": "city",
        "state": "Maharashtra",
        "country": "India",
    },
    "bengaluru": {
        "landmark_name": "Vidhana Soudha, Bengaluru",
        "wiki_title": "Vidhana Soudha",
        "location_type": "city",
        "state": "Karnataka",
        "country": "India",
    },
    "bangalore": {
        "landmark_name": "Vidhana Soudha, Bengaluru",
        "wiki_title": "Vidhana Soudha",
        "location_type": "city",
        "state": "Karnataka",
        "country": "India",
    },
    "chennai": {
        "landmark_name": "Marina Beach, Chennai",
        "wiki_title": "Marina Beach",
        "location_type": "city",
        "state": "Tamil Nadu",
        "country": "India",
    },
    "kolkata": {
        "landmark_name": "Howrah Bridge, Kolkata",
        "wiki_title": "Howrah Bridge",
        "location_type": "city",
        "state": "West Bengal",
        "country": "India",
    },
    "jaipur": {
        "landmark_name": "Hawa Mahal, Pink City Jaipur",
        "wiki_title": "Hawa Mahal",
        "location_type": "city",
        "state": "Rajasthan",
        "country": "India",
    },
    "agra": {
        "landmark_name": "Taj Mahal, Agra",
        "wiki_title": "Taj Mahal",
        "location_type": "city",
        "state": "Uttar Pradesh",
        "country": "India",
    },
    "visakhapatnam": {
        "landmark_name": "Beach Road & Kailasagiri, Visakhapatnam",
        "wiki_title": "RK Beach",
        "location_type": "city",
        "state": "Andhra Pradesh",
        "country": "India",
    },
    "vijayawada": {
        "landmark_name": "Prakasam Barrage & Krishna River, Vijayawada",
        "wiki_title": "Prakasam Barrage",
        "location_type": "city",
        "state": "Andhra Pradesh",
        "country": "India",
    },
    "kochi": {
        "landmark_name": "Chinese Fishing Nets, Kochi Waterfront",
        "wiki_title": "Chinese fishing nets",
        "location_type": "city",
        "state": "Kerala",
        "country": "India",
    },
    "srinagar": {
        "landmark_name": "Dal Lake & Zabarwan Mountains, Srinagar",
        "wiki_title": "Dal Lake",
        "location_type": "city",
        "state": "Jammu and Kashmir",
        "country": "India",
    },
    "varanasi": {
        "landmark_name": "Dashashwamedh Ghat, Varanasi",
        "wiki_title": "Varanasi",
        "location_type": "city",
        "state": "Uttar Pradesh",
        "country": "India",
    },
    "pune": {
        "landmark_name": "Shaniwar Wada, Pune",
        "wiki_title": "Shaniwar Wada",
        "location_type": "city",
        "state": "Maharashtra",
        "country": "India",
    },
    "ahmedabad": {
        "landmark_name": "Sabarmati Riverfront, Ahmedabad",
        "wiki_title": "Ahmedabad",
        "location_type": "city",
        "state": "Gujarat",
        "country": "India",
    },
    "mysuru": {
        "landmark_name": "Mysore Palace, Mysuru",
        "wiki_title": "Mysore Palace",
        "location_type": "city",
        "state": "Karnataka",
        "country": "India",
    },
    "mysore": {
        "landmark_name": "Mysore Palace, Mysuru",
        "wiki_title": "Mysore Palace",
        "location_type": "city",
        "state": "Karnataka",
        "country": "India",
    },
    "tirupati": {
        "landmark_name": "Tirumala Hills, Tirupati",
        "wiki_title": "Tirumala",
        "location_type": "city",
        "state": "Andhra Pradesh",
        "country": "India",
    },
    "london": {
        "landmark_name": "Tower Bridge & Thames Skyline, London",
        "wiki_title": "Tower Bridge",
        "location_type": "city",
        "state": "England",
        "country": "United Kingdom",
    },
    "new york": {
        "landmark_name": "Manhattan Skyline, New York",
        "wiki_title": "New York City",
        "location_type": "city",
        "state": "New York",
        "country": "United States",
    },
    "dubai": {
        "landmark_name": "Burj Khalifa & Downtown Skyline, Dubai",
        "wiki_title": "Burj Khalifa",
        "location_type": "city",
        "state": "Dubai",
        "country": "United Arab Emirates",
    },
    "singapore": {
        "landmark_name": "Marina Bay Sands Waterfront, Singapore",
        "wiki_title": "Marina Bay Sands",
        "location_type": "city",
        "state": "Singapore",
        "country": "Singapore",
    },
    "tokyo": {
        "landmark_name": "Tokyo Skyline & Mount Fuji Horizon",
        "wiki_title": "Tokyo",
        "location_type": "city",
        "state": "Tokyo",
        "country": "Japan",
    },
}

# State-level representative scenery (distinct from single-city markers)
CURATED_STATE_SCENERY: Dict[str, Dict[str, Any]] = {
    "telangana": {
        "location_name": "Telangana",
        "landmark_name": "Deccan Heritage, Charminar & Telangana Landscape",
        "wiki_title": "Telangana",
        "country": "India",
        "lat": 17.85,
        "lon": 79.10,
    },
    "andhra pradesh": {
        "location_name": "Andhra Pradesh",
        "landmark_name": "Tirumala Hills & Andhra Coastline",
        "wiki_title": "Andhra Pradesh",
        "country": "India",
        "lat": 15.91,
        "lon": 79.74,
    },
    "kerala": {
        "location_name": "Kerala",
        "landmark_name": "Kerala Backwaters & Tropical Greenery",
        "wiki_title": "Kerala backwaters",
        "country": "India",
        "lat": 9.49,
        "lon": 76.33,
    },
    "rajasthan": {
        "location_name": "Rajasthan",
        "landmark_name": "Forts, Aravalli Hills & Thar Desert Scenery",
        "wiki_title": "Rajasthan",
        "country": "India",
        "lat": 26.91,
        "lon": 75.78,
    },
    "maharashtra": {
        "location_name": "Maharashtra",
        "landmark_name": "Sahyadri Mountains & Maharashtra Coastline",
        "wiki_title": "Maharashtra",
        "country": "India",
        "lat": 19.07,
        "lon": 73.85,
    },
    "karnataka": {
        "location_name": "Karnataka",
        "landmark_name": "Mysore Palace, Western Ghats & Karnataka Heritage",
        "wiki_title": "Karnataka",
        "country": "India",
        "lat": 14.52,
        "lon": 75.72,
    },
    "tamil nadu": {
        "location_name": "Tamil Nadu",
        "landmark_name": "Meenakshi Amman Temple & Coromandel Heritage",
        "wiki_title": "Meenakshi Temple",
        "country": "India",
        "lat": 11.12,
        "lon": 78.65,
    },
    "gujarat": {
        "location_name": "Gujarat",
        "landmark_name": "Statue of Unity & Rann of Kutch, Gujarat",
        "wiki_title": "Statue of Unity",
        "country": "India",
        "lat": 22.25,
        "lon": 71.19,
    },
    "uttar pradesh": {
        "location_name": "Uttar Pradesh",
        "landmark_name": "Varanasi Ghats & Heritage Architecture",
        "wiki_title": "Uttar Pradesh",
        "country": "India",
        "lat": 26.85,
        "lon": 80.94,
    },
    "west bengal": {
        "location_name": "West Bengal",
        "landmark_name": "Victoria Memorial & Darjeeling Landscapes",
        "wiki_title": "Victoria Memorial, Kolkata",
        "country": "India",
        "lat": 22.98,
        "lon": 87.85,
    },
    "jammu and kashmir": {
        "location_name": "Jammu and Kashmir",
        "landmark_name": "Himalayan Valleys & Dal Lake",
        "wiki_title": "Jammu and Kashmir (union territory)",
        "country": "India",
        "lat": 34.08,
        "lon": 74.79,
    },
    "goa": {
        "location_name": "Goa",
        "landmark_name": "Konkan Coastline & Palm Beaches, Goa",
        "wiki_title": "Goa",
        "country": "India",
        "lat": 15.29,
        "lon": 74.12,
    },
    "himachal pradesh": {
        "location_name": "Himachal Pradesh",
        "landmark_name": "Himalayan Valleys, Himachal Pradesh",
        "wiki_title": "Himachal Pradesh",
        "country": "India",
        "lat": 31.10,
        "lon": 77.17,
    },
}


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (value or "").strip().lower()).strip("-")


async def _fetch_wikipedia_page_image(wiki_title: str) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    """
    Query Wikipedia / Wikimedia official MediaWiki API for a high-resolution verified image
    and attribution text. Never scrapes Google Images.
    """
    params = {
        "action": "query",
        "titles": wiki_title,
        "prop": "pageimages|info",
        "inprop": "url",
        "piprop": "thumbnail|name",
        "pithumbsize": 1600,
        "redirects": 1,
        "format": "json",
    }
    headers = {"User-Agent": WIKIMEDIA_USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
            resp = await client.get(WIKIPEDIA_API, params=params)
            if resp.status_code != 200:
                return None, None, None
            data = resp.json()
            pages = (data.get("query") or {}).get("pages") or {}
            for _, page in pages.items():
                thumb = (page.get("thumbnail") or {}).get("source")
                page_image_name = page.get("pageimage")
                full_url = page.get("fullurl") or f"https://en.wikipedia.org/wiki/{wiki_title.replace(' ', '_')}"
                if thumb:
                    attr = f"Wikimedia Commons / Wikipedia ({page_image_name or wiki_title}) — {full_url}"
                    return thumb, "Wikimedia Commons / Wikipedia", attr
    except Exception:
        pass
    return None, None, None


async def _search_wikimedia_image(query: str) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    """Search Wikipedia articles matching a geographic location and retrieve its verified image."""
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": query,
        "gsrlimit": 3,
        "prop": "pageimages|info",
        "inprop": "url",
        "piprop": "thumbnail|name",
        "pithumbsize": 1600,
        "format": "json",
    }
    headers = {"User-Agent": WIKIMEDIA_USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
            resp = await client.get(WIKIPEDIA_API, params=params)
            if resp.status_code != 200:
                return None, None, None
            pages = (resp.json().get("query") or {}).get("pages") or {}
            sorted_pages = sorted(pages.values(), key=lambda p: p.get("index", 99))
            for page in sorted_pages:
                thumb = (page.get("thumbnail") or {}).get("source")
                title = page.get("title") or query
                if thumb:
                    return (
                        thumb,
                        "Wikimedia Commons Search API",
                        f"Wikimedia Commons ({title})",
                    )
    except Exception:
        pass
    return None, None, None


class CityVisualService:
    """Resolves city/state/country geographic identity, landmarks, and cached Wikimedia photography."""

    @staticmethod
    async def resolve_city_visual(
        db: Session,
        location_query: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
    ) -> Dict[str, Any]:
        raw = (location_query or "Hyderabad").strip()
        norm = raw.lower()

        # 1. Check state-level curated match first when user explicitly searches a state
        if norm in CURATED_STATE_SCENERY:
            st = CURATED_STATE_SCENERY[norm]
            loc_id = f"state:{_slugify(st['location_name'])}"
            return await CityVisualService._get_or_fetch_asset(
                db=db,
                location_id=loc_id,
                location_name=st["location_name"],
                location_type="state",
                state=st["location_name"],
                country=st["country"],
                landmark_name=st["landmark_name"],
                wiki_title=st["wiki_title"],
                lat=latitude if latitude is not None else st["lat"],
                lon=longitude if longitude is not None else st["lon"],
            )

        # 2. Check curated major Indian & International cities
        if norm in CURATED_CITY_LANDMARKS:
            c = CURATED_CITY_LANDMARKS[norm]
            display_name = "Bengaluru" if norm == "bangalore" else ("New Delhi" if norm == "new delhi" else raw.title())
            loc_id = f"city:{_slugify(display_name)}"
            geo = await search_locations(display_name, count=1)
            lat_val = latitude if latitude is not None else (geo[0]["latitude"] if geo else None)
            lon_val = longitude if longitude is not None else (geo[0]["longitude"] if geo else None)
            return await CityVisualService._get_or_fetch_asset(
                db=db,
                location_id=loc_id,
                location_name=display_name,
                location_type=c["location_type"],
                state=c["state"],
                country=c["country"],
                landmark_name=c["landmark_name"],
                wiki_title=c["wiki_title"],
                lat=lat_val,
                lon=lon_val,
            )

        # 3. Dynamic Geocoding resolution for any city, district, state, or country globally
        matches = await search_locations(raw, count=3)
        if matches:
            top = matches[0]
            resolved_name = top["name"]
            state_name = top.get("admin1") or ""
            country_name = top.get("country") or ""
            lat_val = latitude if latitude is not None else top["latitude"]
            lon_val = longitude if longitude is not None else top["longitude"]

            # Detect if geocoder returned a state/admin match
            is_state_match = resolved_name.lower() == state_name.lower() or resolved_name.lower() in CURATED_STATE_SCENERY
            loc_type = "state" if is_state_match else "city"
            loc_id = f"{loc_type}:{_slugify(resolved_name)}:{_slugify(state_name or country_name)}"
            search_term = (
                f"{resolved_name} landmark tourism India"
                if "india" in country_name.lower()
                else f"{resolved_name} {state_name} {country_name}".strip()
            )
            return await CityVisualService._get_or_fetch_asset(
                db=db,
                location_id=loc_id,
                location_name=resolved_name,
                location_type=loc_type,
                state=state_name,
                country=country_name,
                landmark_name=f"{resolved_name} Scenery & Skyline",
                wiki_title=resolved_name,
                fallback_search=search_term,
                lat=lat_val,
                lon=lon_val,
            )

        # 4. Graceful non-mismatched regional fallback when geocoder returns nothing
        loc_id = f"city:{_slugify(raw)}"
        return await CityVisualService._get_or_fetch_asset(
            db=db,
            location_id=loc_id,
            location_name=raw.title(),
            location_type="city",
            state="",
            country="",
            landmark_name=f"{raw.title()} Regional View",
            wiki_title=raw,
            lat=latitude,
            lon=longitude,
        )

    @staticmethod
    async def _get_or_fetch_asset(
        db: Session,
        location_id: str,
        location_name: str,
        location_type: str,
        state: str,
        country: str,
        landmark_name: str,
        wiki_title: str,
        fallback_search: Optional[str] = None,
        lat: Optional[float] = None,
        lon: Optional[float] = None,
    ) -> Dict[str, Any]:
        cached = (
            db.query(CityVisualAssets)
            .filter(CityVisualAssets.location_id == location_id)
            .first()
        )
        if cached and cached.image_url:
            return {
                "location_id": cached.location_id,
                "location_name": cached.location_name,
                "location_type": cached.location_type,
                "state": cached.state,
                "country": cached.country,
                "landmark_name": cached.landmark_name,
                "image_url": cached.image_url,
                "image_source": cached.image_source,
                "attribution": cached.attribution,
                "fallback_image_url": cached.fallback_image_url,
                "latitude": lat,
                "longitude": lon,
            }

        img_url, source_label, attribution = await _fetch_wikipedia_page_image(wiki_title)
        if not img_url and fallback_search:
            img_url, source_label, attribution = await _search_wikimedia_image(fallback_search)

        # State-level fallback if exact city image couldn't be retrieved (never swaps in an unrelated city!)
        fallback_url = ""
        if not img_url and state and state.lower() in CURATED_STATE_SCENERY:
            st_title = CURATED_STATE_SCENERY[state.lower()]["wiki_title"]
            img_url, source_label, attribution = await _fetch_wikipedia_page_image(st_title)
            if img_url:
                fallback_url = img_url
                source_label = "Wikimedia Commons (Regional State Fallback)"

        if img_url:
            if cached:
                cached.image_url = img_url
                cached.image_source = source_label or "Wikimedia Commons"
                cached.attribution = attribution or "Wikimedia Commons"
                cached.updated_at = datetime.now(timezone.utc)
            else:
                db.add(
                    CityVisualAssets(
                        location_id=location_id,
                        location_name=location_name,
                        location_type=location_type,
                        state=state,
                        country=country,
                        landmark_name=landmark_name,
                        image_url=img_url,
                        image_source=source_label or "Wikimedia Commons",
                        attribution=attribution or "Wikimedia Commons",
                        fallback_image_url=fallback_url,
                    )
                )
            try:
                db.commit()
            except Exception:
                db.rollback()

        return {
            "location_id": location_id,
            "location_name": location_name,
            "location_type": location_type,
            "state": state,
            "country": country,
            "landmark_name": landmark_name,
            "image_url": img_url or "",
            "image_source": source_label or "Unavailable",
            "attribution": attribution or "",
            "fallback_image_url": fallback_url,
            "latitude": lat,
            "longitude": lon,
        }
