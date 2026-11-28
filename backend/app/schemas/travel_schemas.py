from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class PlacePoint(BaseModel):
    name: str = Field(..., min_length=1, max_length=240)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    country: Optional[str] = None
    state: Optional[str] = None


class PlanJourneyRequest(BaseModel):
    origin: PlacePoint
    destination: PlacePoint
    waypoints: List[PlacePoint] = Field(default_factory=list, max_length=5)
    transport_mode: str = Field(default="transit", pattern="^(transit|driving|walking|cycling)$")
    departure_iso: Optional[str] = None


class TransitStopSchema(BaseModel):
    name: str
    stop_type: str  # metro | bus | rail | transfer
    latitude: float
    longitude: float
    distance_from_point_m: Optional[int] = None
    source: str = "OpenStreetMap Overpass API"


class TransitLegSchema(BaseModel):
    mode: str  # WALK | METRO | BUS | RAIL | ROAD
    instruction: str
    line_name: Optional[str] = None
    boarding_stop: Optional[str] = None
    alighting_stop: Optional[str] = None
    departure_time: Optional[str] = None
    arrival_time: Optional[str] = None
    duration_minutes: Optional[float] = None
    distance_km: Optional[float] = None
    stops_count: Optional[int] = None
    fare_text: Optional[str] = None
    coordinates: List[List[float]] = Field(default_factory=list)  # [[lat, lon], ...]


class RouteOptionSchema(BaseModel):
    route_id: str
    label: str
    transport_mode: str
    distance_km: float
    duration_minutes: float
    coordinates: List[List[float]] = Field(default_factory=list)
    legs: List[TransitLegSchema] = Field(default_factory=list)
    provider: str


class RouteSegmentEnvironment(BaseModel):
    segment_index: int
    role: str  # origin | intermediate | destination | stop
    location_name: str
    latitude: float
    longitude: float
    distance_from_start_km: float
    eta_iso: str
    temperature_c: Optional[float] = None
    feels_like_c: Optional[float] = None
    condition_text: str = "Unknown"
    weather_code: Optional[int] = None
    rain_probability: Optional[float] = None
    precipitation_mm: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    wind_gusts_kmh: Optional[float] = None
    humidity: Optional[float] = None
    visibility_km: Optional[float] = None
    thunderstorm_risk: bool = False
    lightning_warning: bool = False
    fog_risk: bool = False
    extreme_heat_warning: bool = False
    hazard_level: str = "LOW"  # LOW | MODERATE | HIGH | SEVERE
    official_warnings: List[Dict[str, Any]] = Field(default_factory=list)
    reading_type: str = "forecast"  # observation | forecast | estimate
    forecast_source: str = "Open-Meteo Hourly Forecast API"
    # Air quality for this route point / nearby station
    aqi_available: bool = False
    aqi: Optional[int] = None
    aqi_category: str = "Unavailable"
    aqi_color: str = "#64748B"
    pm2_5: Optional[float] = None
    pm10: Optional[float] = None
    main_pollutant: Optional[str] = None
    aqi_standard: str = "India CPCB National AQI"
    aqi_station_note: str = ""
    aqi_updated_at: Optional[str] = None
    is_pollution_hotspot: bool = False


class PlanJourneyResponse(BaseModel):
    origin: Dict[str, Any]
    destination: Dict[str, Any]
    transport_mode: str
    primary_route: RouteOptionSchema
    alternatives: List[RouteOptionSchema] = Field(default_factory=list)
    transit_stops_origin: List[TransitStopSchema] = Field(default_factory=list)
    transit_stops_destination: List[TransitStopSchema] = Field(default_factory=list)
    schedules_available: bool = False
    fares_available: bool = False
    transit_coverage_note: str = ""
    segments: List[RouteSegmentEnvironment] = Field(default_factory=list)
    pollution_hotspots: List[RouteSegmentEnvironment] = Field(default_factory=list)
    overall_hazard_level: str = "LOW"
    summary_advice: str = ""
    data_disclaimer: str = (
        "Segment weather and AQI values are model forecasts aligned to estimated arrival times, "
        "not sensor measurements at every physical meter of road."
    )


class TravelPreferenceResponse(BaseModel):
    preferred_transport_mode: str = "transit"


class TravelPreferenceUpdate(BaseModel):
    preferred_transport_mode: str = Field(..., pattern="^(transit|driving|walking|cycling)$")


class TravelHistoryItem(BaseModel):
    id: int
    origin_name: str
    origin_lat: float
    origin_lon: float
    destination_name: str
    destination_lat: float
    destination_lon: float
    transport_mode: str
    distance_km: Optional[float] = None
    duration_minutes: Optional[float] = None
    overall_risk_level: str
    created_at: datetime
