import asyncio
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, status

from app.core.config import Settings, get_settings
from app.schemas.travel_schemas import (
    PlacePoint,
    PlanJourneyRequest,
    PlanJourneyResponse,
    RouteOptionSchema,
    RouteSegmentEnvironment,
    TransitLegSchema,
    TransitStopSchema,
)
from app.services.air_quality import fetch_live_aqi
from app.services.official_feeds import check_official_warning_feeds
from app.services.open_meteo import fetch_weather_bundle, search_locations

NOMINATIM_HEADERS = {"User-Agent": "WeatherGPT-TravelMode/3.0 (https://weathergpt.local)"}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a)))


def _decode_google_polyline(polyline_str: str) -> List[List[float]]:
    """Decode Google Maps encoded polyline into [[lat, lon], ...]."""
    points: List[List[float]] = []
    index = 0
    lat = 0
    lng = 0
    length = len(polyline_str or "")
    while index < length:
        for is_lng in (False, True):
            shift = 0
            result = 0
            while index < length:
                b = ord(polyline_str[index]) - 63
                index += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += delta
            else:
                lat += delta
        points.append([lat / 1e5, lng / 1e5])
    return points


async def search_travel_places(
    query: str,
    limit: int = 7,
    settings: Optional[Settings] = None,
) -> List[Dict[str, Any]]:
    """
    Search addresses, landmarks, airports, transit hubs, villages & cities via
    Nominatim OpenStreetMap with Open-Meteo Geocoding fallback.
    """
    cfg = settings or get_settings()
    q = (query or "").strip()
    if not q:
        return []

    results: List[Dict[str, Any]] = []
    seen = set()

    try:
        async with httpx.AsyncClient(timeout=7.0, headers=NOMINATIM_HEADERS) as client:
            resp_in, resp_global = await asyncio.gather(
                client.get(
                    f"{cfg.NOMINATIM_URL}/search",
                    params={
                        "q": q,
                        "format": "jsonv2",
                        "addressdetails": 1,
                        "limit": limit,
                        "accept-language": "en",
                        "countrycodes": "in",
                    },
                ),
                client.get(
                    f"{cfg.NOMINATIM_URL}/search",
                    params={
                        "q": q,
                        "format": "jsonv2",
                        "addressdetails": 1,
                        "limit": limit,
                        "accept-language": "en",
                    },
                ),
                return_exceptions=True,
            )
            combined_raw = []
            if not isinstance(resp_in, Exception) and resp_in.status_code == 200:
                combined_raw.extend(resp_in.json())
            if not isinstance(resp_global, Exception) and resp_global.status_code == 200:
                combined_raw.extend(resp_global.json())

            for item in combined_raw:
                addr = item.get("address") or {}
                short_name = (
                    item.get("name")
                    or addr.get("city")
                    or addr.get("town")
                    or addr.get("village")
                    or q
                )
                state = addr.get("state") or addr.get("state_district") or ""
                country = addr.get("country") or ""
                lat = float(item["lat"])
                lon = float(item["lon"])
                key = f"{round(lat, 3)}:{round(lon, 3)}"
                if key in seen:
                    continue
                seen.add(key)
                results.append(
                    {
                        "name": short_name,
                        "display_name": item.get("display_name") or short_name,
                        "latitude": lat,
                        "longitude": lon,
                        "state": state,
                        "country": country,
                        "place_type": item.get("type") or "place",
                        "source": "OpenStreetMap Nominatim",
                    }
                )
    except Exception:
        pass

    if len(results) < 3:
        try:
            om_items = await search_locations(q, count=limit)
            for item in om_items:
                lat = float(item["latitude"])
                lon = float(item["longitude"])
                key = f"{round(lat, 3)}:{round(lon, 3)}"
                if key in seen:
                    continue
                seen.add(key)
                label_parts = [item["name"], item.get("admin1"), item.get("country")]
                results.append(
                    {
                        "name": item["name"],
                        "display_name": ", ".join([p for p in label_parts if p]),
                        "latitude": lat,
                        "longitude": lon,
                        "state": item.get("admin1") or "",
                        "country": item.get("country") or "",
                        "place_type": "city",
                        "source": "Open-Meteo Geocoding",
                    }
                )
        except Exception:
            pass

    return results[:limit]


async def resolve_place_point(point: PlacePoint, settings: Optional[Settings] = None) -> Dict[str, Any]:
    if point.latitude is not None and point.longitude is not None:
        return {
            "name": point.name,
            "latitude": float(point.latitude),
            "longitude": float(point.longitude),
            "state": point.state or "",
            "country": point.country or "",
        }
    matches = await search_travel_places(point.name, limit=2, settings=settings)
    if not matches:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Could not resolve location '{point.name}'. Please select from suggestions.",
        )
    top = matches[0]
    return {
        "name": top["name"],
        "display_name": top["display_name"],
        "latitude": top["latitude"],
        "longitude": top["longitude"],
        "state": top.get("state") or "",
        "country": top.get("country") or "",
    }


async def _reverse_geocode_place(lat: float, lon: float, cfg: Settings) -> str:
    try:
        async with httpx.AsyncClient(timeout=4.5, headers=NOMINATIM_HEADERS) as client:
            resp = await client.get(
                f"{cfg.NOMINATIM_URL}/reverse",
                params={"lat": lat, "lon": lon, "format": "jsonv2", "zoom": 10, "accept-language": "en"},
            )
            if resp.status_code == 200:
                data = resp.json()
                addr = data.get("address") or {}
                return (
                    addr.get("city")
                    or addr.get("town")
                    or addr.get("village")
                    or addr.get("suburb")
                    or addr.get("county")
                    or addr.get("state_district")
                    or data.get("name")
                    or f"{lat:.2f}, {lon:.2f}"
                )
    except Exception:
        pass
    return f"{lat:.2f}, {lon:.2f}"


async def _fetch_osm_transit_stops(lat: float, lon: float, cfg: Settings, radius_m: int = 3400) -> List[TransitStopSchema]:
    """Query Overpass API (with mirror fallback) for real Metro, Railway, and Bus stations near a coordinate."""
    query = (
        f"[out:json][timeout:8];("
        f'node["railway"~"station|halt|subway_entrance"](around:{radius_m},{lat},{lon});'
        f'node["station"="subway"](around:{radius_m},{lat},{lon});'
        f'node["amenity"="bus_station"](around:{radius_m},{lat},{lon});'
        f");out body 15;"
    )
    stops: List[TransitStopSchema] = []
    seen_names = set()
    endpoints = [cfg.OVERPASS_URL, "https://overpass.kumi.systems/api/interpreter"]
    for ep in endpoints:
        try:
            async with httpx.AsyncClient(timeout=8.5, headers=NOMINATIM_HEADERS) as client:
                resp = await client.post(ep, data={"data": query})
                if resp.status_code == 200:
                    elements = resp.json().get("elements") or []
                    for el in elements:
                        tags = el.get("tags") or {}
                        name = (tags.get("name:en") or tags.get("name") or "").strip()
                        if not name or name.lower() in seen_names:
                            continue
                        seen_names.add(name.lower())
                        slat = float(el["lat"])
                        slon = float(el["lon"])
                        dist_m = int(haversine_km(lat, lon, slat, slon) * 1000)
                        stop_type = (
                            "metro"
                            if tags.get("station") == "subway" or tags.get("railway") == "subway_entrance"
                            else "rail"
                            if tags.get("railway") in ("station", "halt")
                            else "bus"
                        )
                        stops.append(
                            TransitStopSchema(
                                name=name,
                                stop_type=stop_type,
                                latitude=slat,
                                longitude=slon,
                                distance_from_point_m=dist_m,
                                source="OpenStreetMap Overpass API",
                            )
                        )
                    if stops:
                        break
        except Exception:
            continue
    stops.sort(key=lambda s: s.distance_from_point_m or 999999)
    return stops[:8]


async def _fetch_osrm_routes(
    points: List[Dict[str, Any]],
    mode: str,
    cfg: Settings,
) -> List[RouteOptionSchema]:
    profile = {"driving": "driving", "walking": "foot", "cycling": "bike", "transit": "driving"}.get(mode, "driving")
    coords_str = ";".join(f"{p['longitude']},{p['latitude']}" for p in points)
    url = f"{cfg.OSRM_BASE_URL}/route/v1/{profile}/{coords_str}"
    params = {
        "overview": "full",
        "geometries": "geojson",
        "alternatives": "true" if len(points) == 2 else "false",
        "steps": "true",
    }

    routes_out: List[RouteOptionSchema] = []
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            if resp.status_code == 200:
                data = resp.json()
                for idx, route in enumerate(data.get("routes") or []):
                    geom = (route.get("geometry") or {}).get("coordinates") or []
                    lat_lon_coords = [[float(c[1]), float(c[0])] for c in geom]
                    dist_km = round(float(route.get("distance", 0)) / 1000.0, 2)
                    dur_min = round(float(route.get("duration", 0)) / 60.0, 1)

                    legs_out: List[TransitLegSchema] = []
                    for leg in route.get("legs") or []:
                        step_names = [
                            s.get("name")
                            for s in (leg.get("steps") or [])
                            if s.get("name") and len(s.get("name")) > 2
                        ]
                        summary_road = ", ".join(list(dict.fromkeys(step_names))[:4]) or "Corridor Road"
                        legs_out.append(
                            TransitLegSchema(
                                mode="WALK" if mode == "walking" else "ROAD",
                                instruction=f"Via {summary_road}",
                                duration_minutes=round(float(leg.get("duration", 0)) / 60.0, 1),
                                distance_km=round(float(leg.get("distance", 0)) / 1000.0, 2),
                                coordinates=lat_lon_coords,
                            )
                        )

                    routes_out.append(
                        RouteOptionSchema(
                            route_id=f"osrm-{profile}-{idx}",
                            label="Primary Corridor Route" if idx == 0 else f"Alternative Route {idx}",
                            transport_mode=mode,
                            distance_km=dist_km,
                            duration_minutes=dur_min,
                            coordinates=lat_lon_coords,
                            legs=legs_out,
                            provider="OSRM OpenStreetMap Routing",
                        )
                    )
    except Exception:
        pass

    if not routes_out:
        # Straight-line great-circle fallback clearly labeled when routing server is unavailable
        pts = [[float(p["latitude"]), float(p["longitude"])] for p in points]
        dist_km = sum(haversine_km(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) for i in range(len(pts) - 1))
        speed_kmh = 5.0 if mode == "walking" else 16.0 if mode == "cycling" else 42.0
        dur_min = round((dist_km / speed_kmh) * 60.0, 1)
        routes_out.append(
            RouteOptionSchema(
                route_id="corridor-fallback-0",
                label="Direct Corridor Estimate (OSRM temporarily unavailable)",
                transport_mode=mode,
                distance_km=round(dist_km, 2),
                duration_minutes=dur_min,
                coordinates=pts,
                legs=[
                    TransitLegSchema(
                        mode="WALK" if mode == "walking" else "ROAD",
                        instruction="Estimated direct corridor path",
                        distance_km=round(dist_km, 2),
                        duration_minutes=dur_min,
                        coordinates=pts,
                    )
                ],
                provider="Corridor Estimate Fallback",
            )
        )

    return routes_out


async def _fetch_google_transit_routes(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    waypoints: List[Dict[str, Any]],
    cfg: Settings,
) -> List[RouteOptionSchema]:
    """Call official Google Maps Directions API (mode=transit) when GOOGLE_MAPS_API_KEY is configured."""
    api_key = (cfg.GOOGLE_MAPS_API_KEY or "").strip()
    if not api_key:
        return []

    params: Dict[str, Any] = {
        "origin": f"{origin['latitude']},{origin['longitude']}",
        "destination": f"{destination['latitude']},{destination['longitude']}",
        "mode": "transit",
        "alternatives": "true",
        "key": api_key,
    }
    if waypoints:
        params["waypoints"] = "|".join(f"{w['latitude']},{w['longitude']}" for w in waypoints)

    routes_out: List[RouteOptionSchema] = []
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get("https://maps.googleapis.com/maps/api/directions/json", params=params)
            if resp.status_code != 200:
                return []
            data = resp.json()
            if data.get("status") != "OK":
                return []

            for idx, r in enumerate(data.get("routes") or []):
                poly = _decode_google_polyline((r.get("overview_polyline") or {}).get("points") or "")
                leg = (r.get("legs") or [{}])[0]
                dist_km = round(float((leg.get("distance") or {}).get("value", 0)) / 1000.0, 2)
                dur_min = round(float((leg.get("duration") or {}).get("value", 0)) / 60.0, 1)
                fare_text = (r.get("fare") or {}).get("text")

                legs_out: List[TransitLegSchema] = []
                for step in leg.get("steps") or []:
                    tmode = step.get("travel_mode", "WALKING")
                    tdet = step.get("transit_details") or {}
                    step_poly = _decode_google_polyline((step.get("polyline") or {}).get("points") or "")
                    if tmode == "TRANSIT":
                        line = tdet.get("line") or {}
                        vehicle = ((line.get("vehicle") or {}).get("type") or "BUS").upper()
                        mapped_mode = "METRO" if "SUBWAY" in vehicle or "METRO" in vehicle else "RAIL" if "RAIL" in vehicle or "TRAIN" in vehicle else "BUS"
                        legs_out.append(
                            TransitLegSchema(
                                mode=mapped_mode,
                                instruction=step.get("html_instructions") or f"{mapped_mode} Transit",
                                line_name=line.get("short_name") or line.get("name"),
                                boarding_stop=(tdet.get("departure_stop") or {}).get("name"),
                                alighting_stop=(tdet.get("arrival_stop") or {}).get("name"),
                                departure_time=(tdet.get("departure_time") or {}).get("text"),
                                arrival_time=(tdet.get("arrival_time") or {}).get("text"),
                                duration_minutes=round(float((step.get("duration") or {}).get("value", 0)) / 60.0, 1),
                                distance_km=round(float((step.get("distance") or {}).get("value", 0)) / 1000.0, 2),
                                stops_count=tdet.get("num_stops"),
                                fare_text=fare_text,
                                coordinates=step_poly,
                            )
                        )
                    else:
                        legs_out.append(
                            TransitLegSchema(
                                mode="WALK",
                                instruction=step.get("html_instructions") or "Walk to connecting stop",
                                duration_minutes=round(float((step.get("duration") or {}).get("value", 0)) / 60.0, 1),
                                distance_km=round(float((step.get("distance") or {}).get("value", 0)) / 1000.0, 2),
                                coordinates=step_poly,
                            )
                        )

                routes_out.append(
                    RouteOptionSchema(
                        route_id=f"gmaps-transit-{idx}",
                        label=f"Transit Option {idx + 1}" + (f" ({fare_text})" if fare_text else ""),
                        transport_mode="transit",
                        distance_km=dist_km,
                        duration_minutes=dur_min,
                        coordinates=poly,
                        legs=legs_out,
                        provider="Google Maps Platform Transit API",
                    )
                )
    except Exception:
        return []
    return routes_out


def _sample_route_checkpoints(
    coords: List[List[float]],
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    total_km: float,
) -> List[Tuple[float, float, float, str, Optional[str]]]:
    """Return evenly sampled geographic checkpoints along actual route geometry: (lat, lon, km_mark, role, explicit_name)."""
    if len(coords) < 2:
        return [
            (origin["latitude"], origin["longitude"], 0.0, "origin", origin["name"]),
            (destination["latitude"], destination["longitude"], total_km, "destination", destination["name"]),
        ]

    cum_dists = [0.0]
    for i in range(1, len(coords)):
        cum_dists.append(
            cum_dists[-1] + haversine_km(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1])
        )
    geom_total = cum_dists[-1] or max(0.1, total_km)

    intermediate_count = 4 if total_km >= 80 else 3 if total_km >= 18 else 2
    fractions = [i / (intermediate_count + 1) for i in range(1, intermediate_count + 1)]

    checkpoints: List[Tuple[float, float, float, str, Optional[str]]] = [
        (origin["latitude"], origin["longitude"], 0.0, "origin", origin["name"])
    ]
    for frac in fractions:
        target_d = frac * geom_total
        idx = 0
        for i, d in enumerate(cum_dists):
            if d >= target_d:
                idx = i
                break
        lat, lon = coords[idx]
        checkpoints.append((lat, lon, round(frac * total_km, 1), "intermediate", None))

    checkpoints.append(
        (destination["latitude"], destination["longitude"], round(total_km, 1), "destination", destination["name"])
    )
    return checkpoints


async def _evaluate_segment_environment(
    seg_idx: int,
    lat: float,
    lon: float,
    km_mark: float,
    role: str,
    explicit_name: Optional[str],
    departure_dt: datetime,
    total_km: float,
    total_duration_min: float,
    cfg: Settings,
) -> RouteSegmentEnvironment:
    fraction = (km_mark / total_km) if total_km > 0 else 0.0
    eta_dt = departure_dt + timedelta(minutes=total_duration_min * fraction)
    eta_prefix = eta_dt.strftime("%Y-%m-%dT%H")

    # Resolve location name + weather + CPCB AQI concurrently
    name_task = (
        asyncio.sleep(0, result=explicit_name)
        if explicit_name
        else _reverse_geocode_place(lat, lon, cfg)
    )
    weather_task = fetch_weather_bundle(latitude=lat, longitude=lon, location_name=explicit_name or "Route Point", hourly_hours=48, forecast_days=3)
    aqi_task = fetch_live_aqi(latitude=lat, longitude=lon, location_name=explicit_name or "Route Point")

    loc_name, bundle, aqi = await asyncio.gather(name_task, weather_task, aqi_task, return_exceptions=True)
    if isinstance(loc_name, Exception) or not loc_name:
        loc_name = explicit_name or f"{lat:.2f}, {lon:.2f}"

    if isinstance(bundle, Exception):
        bundle = {"current": {}, "hourly": []}
    if isinstance(aqi, Exception):
        aqi = {"available": False, "aqi": None, "category": "Unavailable", "category_color": "#64748B", "station_note": "AQI feed unavailable."}

    cur = bundle.get("current") or {}
    hourly = bundle.get("hourly") or []
    matched_hour = next((h for h in hourly if (h.get("time") or "").startswith(eta_prefix)), None) or (hourly[0] if hourly else cur)

    reading_type = "observation" if seg_idx == 0 and fraction < 0.05 else "forecast"
    temp = matched_hour.get("temperature_c") if matched_hour else cur.get("temperature_c")
    feels = matched_hour.get("feels_like_c") if matched_hour else cur.get("feels_like_c")
    rain_prob = matched_hour.get("rain_probability") if matched_hour else cur.get("rain_probability")
    precip = matched_hour.get("precipitation_mm") if matched_hour else cur.get("precipitation_mm")
    wind = matched_hour.get("wind_speed_kmh") if matched_hour else cur.get("wind_speed_kmh")
    gusts = matched_hour.get("wind_gusts_kmh") if matched_hour else cur.get("wind_gusts_kmh")
    humidity = matched_hour.get("humidity") if matched_hour else cur.get("humidity")
    vis_km = cur.get("visibility_km")
    w_code = matched_hour.get("weather_code") if matched_hour else cur.get("weather_code")
    cond_text = matched_hour.get("condition_text") if matched_hour else cur.get("condition_text", "Unknown")

    thunder = bool(w_code is not None and int(w_code) >= 95)
    fog = bool((w_code in (45, 48)) or (vis_km is not None and vis_km < 2.0))
    heat = bool(temp is not None and temp >= 38.0)

    official = await check_official_warning_feeds(location_name=loc_name, country="India")
    official_warnings = official.get("warnings") or []

    score = 0
    if rain_prob and rain_prob >= 70:
        score += 45
    elif rain_prob and rain_prob >= 45:
        score += 22
    if wind and wind >= 45:
        score += 30
    elif gusts and gusts >= 55:
        score += 25
    if thunder:
        score += 40
    if fog:
        score += 25
    if heat:
        score += 25
    if official_warnings:
        score = max(score, 80)

    hazard = "SEVERE" if score >= 75 else "HIGH" if score >= 50 else "MODERATE" if score >= 25 else "LOW"
    aqi_val = aqi.get("aqi") if aqi.get("available") else None
    is_hotspot = bool(aqi_val is not None and aqi_val >= 150)

    return RouteSegmentEnvironment(
        segment_index=seg_idx,
        role=role,
        location_name=loc_name,
        latitude=lat,
        longitude=lon,
        distance_from_start_km=km_mark,
        eta_iso=eta_dt.isoformat(),
        temperature_c=temp,
        feels_like_c=feels,
        condition_text=cond_text,
        weather_code=w_code,
        rain_probability=rain_prob,
        precipitation_mm=precip,
        wind_speed_kmh=wind,
        wind_gusts_kmh=gusts,
        humidity=humidity,
        visibility_km=vis_km,
        thunderstorm_risk=thunder,
        lightning_warning=thunder,
        fog_risk=fog,
        extreme_heat_warning=heat,
        hazard_level=hazard,
        official_warnings=official_warnings,
        reading_type=reading_type,
        forecast_source="Open-Meteo Weather API",
        aqi_available=bool(aqi.get("available")),
        aqi=aqi_val,
        aqi_category=aqi.get("category") or "Unavailable",
        aqi_color=aqi.get("category_color") or "#64748B",
        pm2_5=aqi.get("pm2_5"),
        pm10=aqi.get("pm10"),
        main_pollutant=aqi.get("main_pollutant"),
        aqi_standard=aqi.get("standard") or "India CPCB National AQI",
        aqi_station_note=aqi.get("station_note") or "Open-Meteo Air Quality feed",
        aqi_updated_at=aqi.get("updated_at"),
        is_pollution_hotspot=is_hotspot,
    )


async def plan_smart_journey(
    payload: PlanJourneyRequest,
    settings: Optional[Settings] = None,
) -> PlanJourneyResponse:
    cfg = settings or get_settings()
    origin, destination, *resolved_waypoints = await asyncio.gather(
        resolve_place_point(payload.origin, cfg),
        resolve_place_point(payload.destination, cfg),
        *[resolve_place_point(w, cfg) for w in payload.waypoints],
    )

    mode = payload.transport_mode or "transit"
    points = [origin, *resolved_waypoints, destination]

    schedules_available = False
    fares_available = False
    coverage_note = ""
    stops_origin: List[TransitStopSchema] = []
    stops_dest: List[TransitStopSchema] = []
    routes: List[RouteOptionSchema] = []

    if mode == "transit":
        gmaps_routes = await _fetch_google_transit_routes(origin, destination, resolved_waypoints, cfg)
        stops_origin, stops_dest, osrm_fallback = await asyncio.gather(
            _fetch_osm_transit_stops(origin["latitude"], origin["longitude"], cfg),
            _fetch_osm_transit_stops(destination["latitude"], destination["longitude"], cfg),
            _fetch_osrm_routes(points, "transit", cfg) if not gmaps_routes else asyncio.sleep(0, result=[]),
        )
        if gmaps_routes:
            routes = gmaps_routes
            schedules_available = True
            fares_available = any(l.fare_text for r in routes for l in r.legs)
            coverage_note = "Live public transit schedule retrieved from Google Maps Platform."
        else:
            corridor = osrm_fallback[0]
            legs: List[TransitLegSchema] = []
            if stops_origin:
                first_stop = stops_origin[0]
                walk_km = round((first_stop.distance_from_point_m or 300) / 1000.0, 2)
                legs.append(
                    TransitLegSchema(
                        mode="WALK",
                        instruction=f"Walk to nearest {first_stop.stop_type} stop: {first_stop.name}",
                        alighting_stop=first_stop.name,
                        distance_km=walk_km,
                        duration_minutes=round(max(2.0, (walk_km / 4.5) * 60.0), 1),
                        coordinates=[[origin["latitude"], origin["longitude"]], [first_stop.latitude, first_stop.longitude]],
                    )
                )
            board_name = stops_origin[0].name if stops_origin else origin["name"]
            alight_name = stops_dest[0].name if stops_dest else destination["name"]
            transit_type = (
                "METRO"
                if (stops_origin and stops_origin[0].stop_type == "metro") or (stops_dest and stops_dest[0].stop_type == "metro")
                else "RAIL"
                if (stops_origin and stops_origin[0].stop_type == "rail") or (stops_dest and stops_dest[0].stop_type == "rail")
                else "BUS"
            )
            legs.append(
                TransitLegSchema(
                    mode=transit_type,
                    instruction=f"Transit corridor from {board_name} toward {alight_name} (live schedule unavailable)",
                    boarding_stop=board_name,
                    alighting_stop=alight_name,
                    distance_km=corridor.distance_km,
                    duration_minutes=corridor.duration_minutes,
                    coordinates=corridor.coordinates,
                )
            )
            if stops_dest:
                last_stop = stops_dest[0]
                walk_km = round((last_stop.distance_from_point_m or 300) / 1000.0, 2)
                legs.append(
                    TransitLegSchema(
                        mode="WALK",
                        instruction=f"Walk from {last_stop.name} to {destination['name']}",
                        boarding_stop=last_stop.name,
                        distance_km=walk_km,
                        duration_minutes=round(max(2.0, (walk_km / 4.5) * 60.0), 1),
                        coordinates=[[last_stop.latitude, last_stop.longitude], [destination["latitude"], destination["longitude"]]],
                    )
                )
            corridor.label = "Mapped Transit Stations & Corridor (OpenStreetMap)"
            corridor.legs = legs
            corridor.provider = "OpenStreetMap Overpass + OSRM Corridor"
            routes = [corridor]
            coverage_note = (
                "Real mapped metro/bus/railway stops loaded from OpenStreetMap. "
                "Live timetable schedules, route numbers, and ticket fares are unavailable without a transit feed key (GOOGLE_MAPS_API_KEY) and are not invented."
            )
    else:
        routes = await _fetch_osrm_routes(points, mode, cfg)

    primary = routes[0]
    alternatives = routes[1:]

    try:
        dep_dt = datetime.fromisoformat(payload.departure_iso) if payload.departure_iso else datetime.now(timezone.utc)
        if dep_dt.tzinfo is None:
            dep_dt = dep_dt.replace(tzinfo=timezone.utc)
    except Exception:
        dep_dt = datetime.now(timezone.utc)

    checkpoints = _sample_route_checkpoints(
        coords=primary.coordinates,
        origin=origin,
        destination=destination,
        total_km=primary.distance_km,
    )

    segments = list(
        await asyncio.gather(
            *[
                _evaluate_segment_environment(
                    seg_idx=i,
                    lat=lat,
                    lon=lon,
                    km_mark=km_mark,
                    role=role,
                    explicit_name=ename,
                    departure_dt=dep_dt,
                    total_km=primary.distance_km,
                    total_duration_min=primary.duration_minutes,
                    cfg=cfg,
                )
                for i, (lat, lon, km_mark, role, ename) in enumerate(checkpoints)
            ]
        )
    )

    rank = {"LOW": 0, "MODERATE": 1, "HIGH": 2, "SEVERE": 3}
    overall_hazard = max(segments, key=lambda s: rank.get(s.hazard_level, 0)).hazard_level if segments else "LOW"
    hotspots = [s for s in segments if s.is_pollution_hotspot]

    rain_segs = [s.location_name for s in segments if (s.rain_probability or 0) >= 50]
    wind_segs = [s.location_name for s in segments if (s.wind_speed_kmh or 0) >= 35]
    if rain_segs or wind_segs or hotspots:
        parts = []
        if rain_segs:
            parts.append(f"Rain expected near {', '.join(rain_segs[:3])}")
        if wind_segs:
            parts.append(f"stronger winds near {', '.join(wind_segs[:2])}")
        if hotspots:
            parts.append(f"elevated AQI hotspot(s) near {', '.join(h.location_name for h in hotspots[:2])}")
        summary = f"Journey alerts along route: {'; '.join(parts)}."
    else:
        summary = f"Weather conditions along the {primary.distance_km} km route look generally manageable ({overall_hazard} hazard)."

    return PlanJourneyResponse(
        origin=origin,
        destination=destination,
        transport_mode=mode,
        primary_route=primary,
        alternatives=alternatives,
        transit_stops_origin=stops_origin,
        transit_stops_destination=stops_dest,
        schedules_available=schedules_available,
        fares_available=fares_available,
        transit_coverage_note=coverage_note,
        segments=segments,
        pollution_hotspots=hotspots,
        overall_hazard_level=overall_hazard,
        summary_advice=summary,
    )
