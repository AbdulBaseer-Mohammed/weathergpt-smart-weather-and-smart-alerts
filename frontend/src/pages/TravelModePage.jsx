import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  Clock,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  Footprints,
  History,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrainFront,
  Trash2,
  Wind,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { useTranslation } from 'react-i18next';
import { useSpeech } from '../hooks/useSpeech';
import { travelApi } from '../services/api';
import { TravelMap } from '../components/TravelMap';
import { RiskBadge } from '../components/RiskBadge';
import { ReadAloudButton } from '../components/ReadAloudButton';

const TRANSPORT_MODES = [
  { id: 'transit', key: 'travel.publicTransit', icon: TrainFront },
  { id: 'driving', key: 'travel.driving', icon: Car },
  { id: 'walking', key: 'travel.walking', icon: Footprints },
  { id: 'cycling', key: 'travel.cycling', icon: Bike },
];

export function TravelModePage() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { activeLocation, savedLocations, setFloatingAssistantOpen, setActiveJourney, language, dir, speechPrefs } = useWeather();
  const speechHook = useSpeech(language, speechPrefs);

  const [transportMode, setTransportMode] = useState(() => {
    const saved = localStorage.getItem('wg_travel_mode');
    return saved || 'transit';
  });

  const [fromQuery, setFromQuery] = useState(activeLocation || 'Hyderabad');
  const [fromPoint, setFromPoint] = useState(null);
  const [fromSuggestions, setFromSuggestions] = useState([]);

  const [toQuery, setToQuery] = useState('');
  const [toPoint, setToPoint] = useState(null);
  const [toSuggestions, setToSuggestions] = useState([]);

  const [waypointQuery, setWaypointQuery] = useState('');
  const [showWaypoint, setShowWaypoint] = useState(false);

  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');

  const [journey, setJourney] = useState(null);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [recentSearches, setRecentSearches] = useState([]);
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState('');

  // Load saved preference (default: 'transit') & recent searches when signed in
  useEffect(() => {
    if (!isAuthenticated) return;
    travelApi
      .getPreferences()
      .then((res) => {
        if (res?.preferred_transport_mode) {
          setTransportMode(res.preferred_transport_mode);
          localStorage.setItem('wg_travel_mode', res.preferred_transport_mode);
        }
      })
      .catch(() => {});
    travelApi
      .recent(8)
      .then(setRecentSearches)
      .catch(() => {});
  }, [isAuthenticated]);

  const handleModeChange = async (modeId) => {
    setTransportMode(modeId);
    localStorage.setItem('wg_travel_mode', modeId);
    if (isAuthenticated) {
      travelApi.updatePreferences(modeId).catch(() => {});
    }
    if (fromQuery.trim() && toQuery.trim()) {
      await runPlanJourney({ modeOverride: modeId });
    }
  };

  const fetchAutocomplete = async (q, setter) => {
    if (q.trim().length < 2) {
      setter([]);
      return;
    }
    try {
      const items = await travelApi.autocomplete(q.trim());
      setter(items || []);
    } catch {
      setter([]);
    }
  };

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is unavailable in this browser.');
      return;
    }
    setGpsStatus('Requesting GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        setGpsCoords(coords);
        setFromQuery('My Current GPS Location');
        setFromPoint({
          name: 'Current GPS Location',
          latitude: coords.lat,
          longitude: coords.lon,
        });
        setFromSuggestions([]);
        setGpsStatus(`GPS locked (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)})`);
      },
      () => {
        setGpsStatus('Location permission denied. Enter starting city or landmark.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSwap = () => {
    const tmpQ = fromQuery;
    const tmpP = fromPoint;
    setFromQuery(toQuery);
    setFromPoint(toPoint);
    setToQuery(tmpQ);
    setToPoint(tmpP);
    setFromSuggestions([]);
    setToSuggestions([]);
  };

  const handleClear = () => {
    setFromQuery('');
    setFromPoint(null);
    setToQuery('');
    setToPoint(null);
    setWaypointQuery('');
    setShowWaypoint(false);
    setJourney(null);
    setError('');
    setActiveJourney(null);
  };

  const runPlanJourney = useCallback(
    async ({ modeOverride, originOverride, destOverride } = {}) => {
      const originName = (originOverride?.name || fromQuery).trim();
      const destName = (destOverride?.name || toQuery).trim();
      if (!originName || !destName) {
        setError('Please enter both a starting point (FROM) and destination (TO).');
        return;
      }

      const mode = modeOverride || transportMode || 'transit';
      setPlanning(true);
      setError('');
      setSelectedRouteIdx(0);

      try {
        const payload = {
          origin: originOverride || (fromPoint && fromPoint.name ? fromPoint : { name: originName }),
          destination: destOverride || (toPoint && toPoint.name ? toPoint : { name: destName }),
          waypoints: showWaypoint && waypointQuery.trim() ? [{ name: waypointQuery.trim() }] : [],
          transport_mode: mode,
        };
        const res = await travelApi.planJourney(payload);
        setJourney(res);
        setActiveJourney(res);
        if (isAuthenticated) {
          travelApi.recent(8).then(setRecentSearches).catch(() => {});
        }
      } catch (err) {
        setError(err?.response?.data?.detail || 'Unable to plan journey right now.');
      } finally {
        setPlanning(false);
      }
    },
    [fromQuery, toQuery, fromPoint, toPoint, showWaypoint, waypointQuery, transportMode, isAuthenticated, setActiveJourney]
  );

  const allRoutes = journey ? [journey.primary_route, ...(journey.alternatives || [])] : [];
  const activeRoute = allRoutes[selectedRouteIdx] || journey?.primary_route;

  return (
    <div className="space-y-5" dir={dir}>
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
            <Navigation className="w-6 h-6 text-[#238B62]" />
            {t('travel.title')}
          </h2>
          <p className="text-xs text-[#64766C] dark:text-slate-300">
            {t('travel.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFloatingAssistantOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#EAF2ED] hover:bg-[#d6ebe0] text-[#193D31] border border-[#238B62]/30 text-xs font-bold"
        >
          <Sparkles className="w-4 h-4 text-[#238B62]" />
          {t('nav.assistant')}
        </button>
      </div>

      {/* Main Split Desktop Canvas: Left Controls (~33%) + Right Large Interactive Map (~67%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Journey Search & Mode Selector */}
        <div className="xl:col-span-4 space-y-4">
          <div className="wg-card rounded-3xl p-4 sm:p-5 space-y-4">
            {/* Module 1: 4 Transport Modes (Public Transit default) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2">
              {TRANSPORT_MODES.map((m) => {
                const Icon = m.icon;
                const active = transportMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleModeChange(m.id)}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold border transition-colors ${
                      active
                        ? 'bg-[#238B62] text-white border-[#238B62] shadow-sm'
                        : 'bg-[#F2F6F3] text-[#193D31] border-[#DCE7E0] hover:border-[#238B62]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t(m.key)}
                  </button>
                );
              })}
            </div>

            {/* Module 2: FROM & TO Inputs + Autocomplete + GPS + Swap + Waypoint */}
            <div className="space-y-3 relative">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-extrabold uppercase text-[#238B62]">{t('travel.fromLabel')}</label>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3799D0] hover:underline"
                  >
                    <LocateFixed className="w-3.5 h-3.5" /> {t('travel.useGps')}
                  </button>
                </div>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#238B62] absolute start-3 top-3" />
                  <input
                    type="text"
                    value={fromQuery}
                    onChange={(e) => {
                      setFromQuery(e.target.value);
                      setFromPoint(null);
                      fetchAutocomplete(e.target.value, setFromSuggestions);
                    }}
                    placeholder="e.g. Hyderabad Airport, Telangana"
                    className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-xs text-[#193D31] focus:border-[#238B62] focus:outline-none"
                  />
                  {fromSuggestions.length > 0 && (
                    <div className="mt-1 rounded-xl bg-white border border-[#DCE9DF] shadow-md max-h-44 overflow-y-auto z-30 relative">
                      {fromSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setFromQuery(s.display_name || s.name);
                            setFromPoint({
                              name: s.name,
                              latitude: s.latitude,
                              longitude: s.longitude,
                              state: s.state,
                              country: s.country,
                            });
                            setFromSuggestions([]);
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-[#E9F7EF] border-b border-[#F0F7F2] last:border-b-0"
                        >
                          <p className="font-bold text-[#183A30]">{s.name}</p>
                          <p className="text-[10px] text-[#53675D] truncate">{s.display_name}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {gpsStatus && <p className="text-[10px] text-[#53675D] mt-1">{gpsStatus}</p>}
              </div>

              {/* Swap Button */}
              <div className="flex justify-center -my-1">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap starting location and destination"
                  className="p-2 rounded-full bg-[#E9F7EF] hover:bg-[#21865B] hover:text-white text-[#21865B] border border-[#DCE9DF] transition-colors"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#E76F51] mb-1">{t('travel.toLabel')}</label>
                <div className="relative">
                  <Compass className="w-4 h-4 text-[#E76F51] absolute start-3 top-3" />
                  <input
                    type="text"
                    value={toQuery}
                    onChange={(e) => {
                      setToQuery(e.target.value);
                      setToPoint(null);
                      fetchAutocomplete(e.target.value, setToSuggestions);
                    }}
                    placeholder="e.g. Charminar, Hyderabad or Vijayawada"
                    className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-xs text-[#193D31] focus:border-[#238B62] focus:outline-none"
                  />
                  {toSuggestions.length > 0 && (
                    <div className="mt-1 rounded-xl bg-white border border-[#DCE9DF] shadow-md max-h-44 overflow-y-auto z-30 relative">
                      {toSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setToQuery(s.display_name || s.name);
                            setToPoint({
                              name: s.name,
                              latitude: s.latitude,
                              longitude: s.longitude,
                              state: s.state,
                              country: s.country,
                            });
                            setToSuggestions([]);
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-[#E9F7EF] border-b border-[#F0F7F2] last:border-b-0"
                        >
                          <p className="font-bold text-[#183A30]">{s.name}</p>
                          <p className="text-[10px] text-[#53675D] truncate">{s.display_name}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Intermediate Stop */}
              {showWaypoint ? (
                <div>
                  <label className="block text-[11px] font-bold text-[#53675D] mb-1">Intermediate Stop (Optional)</label>
                  <input
                    type="text"
                    value={waypointQuery}
                    onChange={(e) => setWaypointQuery(e.target.value)}
                    placeholder="e.g. Suryapet"
                    className="w-full px-3 py-2 rounded-xl bg-[#F5FAF6] border border-[#DCE9DF] text-xs text-[#183A30]"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowWaypoint(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#21865B] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Intermediate Stop
                </button>
              )}

              {/* Quick Examples + Saved Locations */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFromQuery('Hyderabad Airport, Telangana');
                    setFromPoint(null);
                    setToQuery('Charminar, Hyderabad');
                    setToPoint(null);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#EAF5FC] text-[#183A30] text-[10px] font-bold border border-[#75C8EA]/40"
                >
                  HYD Airport → Charminar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromQuery('Hyderabad');
                    setFromPoint(null);
                    setToQuery('Vijayawada');
                    setToPoint(null);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#E9F7EF] text-[#183A30] text-[10px] font-bold border border-[#DCE9DF]"
                >
                  Hyderabad → Vijayawada
                </button>
                {(savedLocations || []).slice(0, 3).map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setToQuery(loc.city_name);
                      setToPoint({
                        name: loc.city_name,
                        latitude: loc.latitude,
                        longitude: loc.longitude,
                        country: loc.country,
                        state: loc.admin1,
                      });
                    }}
                    className="px-2.5 py-1 rounded-full bg-white text-[#53675D] text-[10px] font-semibold border border-[#DCE9DF]"
                  >
                    To: {loc.city_name}
                  </button>
                ))}
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 font-medium">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => runPlanJourney()}
                  disabled={planning}
                  className="flex-1 py-3 px-4 rounded-2xl bg-[#238B62] hover:bg-[#193D31] text-white font-display font-extrabold text-sm shadow-sm disabled:opacity-60"
                >
                  {planning ? t('travel.planningButton') : t('travel.planButton')}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  title={t('common.clear')}
                  aria-label={t('common.clear')}
                  className="p-3 rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#64766C] hover:text-[#E76F51]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <div className="wg-card rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#183A30] flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#21865B]" /> Recent Searches
                </span>
                <button
                  type="button"
                  onClick={() => {
                    travelApi.clearRecent().then(() => setRecentSearches([])).catch(() => {});
                  }}
                  className="text-[11px] text-[#53675D] hover:text-rose-600 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {recentSearches.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFromQuery(item.origin_name);
                      setToQuery(item.destination_name);
                      setTransportMode(item.transport_mode);
                      runPlanJourney({
                        modeOverride: item.transport_mode,
                        originOverride: { name: item.origin_name, latitude: item.origin_lat, longitude: item.origin_lon },
                        destOverride: { name: item.destination_name, latitude: item.destination_lat, longitude: item.destination_lon },
                      });
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl bg-[#F5FAF6] hover:bg-[#E9F7EF] border border-[#DCE9DF] text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-[#183A30] truncate">
                      {item.origin_name} → {item.destination_name}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-[#21865B] shrink-0">
                      {item.transport_mode}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Large Interactive Map (65–70% desktop area) */}
        <div className="xl:col-span-8">
          <TravelMap journey={journey} selectedRoute={activeRoute} gpsCoords={gpsCoords} />
        </div>
      </div>

      {/* Journey Results Section: Transit Legs + Between A & B Weather + Route CPCB AQI */}
      {journey && (
        <div className="space-y-5">
          {/* Overall Journey Intelligence Banner */}
          <div className="wg-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#E9F7EF]/75 via-white to-[#EAF5FC]/75">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-lg font-extrabold text-[#183A30]">
                  {journey.origin.name} → {journey.destination.name}
                </span>
                <RiskBadge level={journey.overall_hazard_level} />
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#DCE9DF] text-xs font-bold text-[#21865B] uppercase">
                  {journey.transport_mode}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#30483C]">{journey.summary_advice}</p>
              <p className="text-[11px] text-[#53675D]">{journey.data_disclaimer}</p>
            </div>

            {activeRoute && (
              <div className="flex items-center gap-4 text-end shrink-0">
                <ReadAloudButton
                  id="travel-journey-summary"
                  text={`${journey.origin.name} to ${journey.destination.name}. ${journey.summary_advice}. Distance ${activeRoute.distance_km} km.`}
                  compact
                  speechHook={speechHook}
                />
                <div>
                  <p className="text-[11px] font-bold text-[#64766C]">Distance</p>
                  <p className="font-display text-xl font-black text-[#193D31] ltr-keep">{activeRoute.distance_km} km</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-[#64766C]">Est. Time</p>
                  <p className="font-display text-xl font-black text-[#238B62] ltr-keep">{Math.round(activeRoute.duration_minutes)} min</p>
                </div>
              </div>
            )}
          </div>

          {/* Alternative Routes Tabs (if multiple options) */}
          {allRoutes.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {allRoutes.map((r, idx) => (
                <button
                  key={r.route_id}
                  type="button"
                  onClick={() => setSelectedRouteIdx(idx)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    selectedRouteIdx === idx
                      ? 'bg-[#21865B] text-white border-[#21865B]'
                      : 'bg-white text-[#183A30] border-[#DCE9DF]'
                  }`}
                >
                  {r.label} • {r.distance_km} km • {Math.round(r.duration_minutes)} min
                </button>
              ))}
            </div>
          )}

          {/* Module 3: Public Transit Legs & Real Mapped Metro/Bus/Rail Stations */}
          {journey.transport_mode === 'transit' && (
            <div className="wg-card rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-[#183A30] flex items-center gap-2">
                  <Bus className="w-5 h-5 text-[#21865B]" />
                  Public Transit Connections & Nearby Stations
                </h3>
                <span className="text-[11px] font-semibold text-[#53675D]">
                  {activeRoute?.provider}
                </span>
              </div>

              {journey.transit_coverage_note && (
                <div className="rounded-2xl bg-[#EAF5FC] border border-[#75C8EA]/50 p-3 text-xs text-[#183A30]">
                  {journey.transit_coverage_note}
                </div>
              )}

              {/* Step-by-step Transit Legs */}
              <div className="space-y-2">
                {(activeRoute?.legs || []).map((leg, i) => (
                  <div
                    key={i}
                    className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#21865B] text-white font-bold text-[10px] mr-2">
                        {leg.mode}
                      </span>
                      <span className="font-bold text-[#183A30]">{leg.instruction}</span>
                      {(leg.line_name || leg.boarding_stop || leg.alighting_stop) && (
                        <p className="text-[11px] text-[#53675D] mt-1">
                          {leg.line_name && `Line: ${leg.line_name} • `}
                          {leg.boarding_stop && `Board: ${leg.boarding_stop} `}
                          {leg.alighting_stop && `→ Alight: ${leg.alighting_stop}`}
                          {leg.stops_count ? ` (${leg.stops_count} stops)` : ''}
                        </p>
                      )}
                    </div>
                    <div className="text-right font-semibold text-[#183A30]">
                      {leg.departure_time && leg.arrival_time && (
                        <p className="text-[11px] text-[#21865B]">{leg.departure_time} → {leg.arrival_time}</p>
                      )}
                      <p>
                        {leg.distance_km ?? '--'} km • {leg.duration_minutes ?? '--'} min
                        {leg.fare_text ? ` • ${leg.fare_text}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Nearby Mapped Stops at Origin & Destination */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#183A30]">Mapped Transit Stops Near {journey.origin.name}</p>
                  {journey.transit_stops_origin.length === 0 ? (
                    <p className="text-xs text-[#53675D]">No mapped stops within 2.4 km in OpenStreetMap.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {journey.transit_stops_origin.map((s, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-xl bg-white border border-[#DCE9DF] text-[11px] font-semibold text-[#183A30]">
                          <strong className="uppercase text-[#21865B]">{s.stop_type}</strong>: {s.name} ({s.distance_from_point_m} m)
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#183A30]">Mapped Transit Stops Near {journey.destination.name}</p>
                  {journey.transit_stops_destination.length === 0 ? (
                    <p className="text-xs text-[#53675D]">No mapped stops within 2.4 km in OpenStreetMap.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {journey.transit_stops_destination.map((s, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-xl bg-white border border-[#DCE9DF] text-[11px] font-semibold text-[#183A30]">
                          <strong className="uppercase text-[#0284C7]">{s.stop_type}</strong>: {s.name} ({s.distance_from_point_m} m)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Module 6: Pollution Hotspots Highlight */}
          {journey.pollution_hotspots?.length > 0 && (
            <div className="rounded-3xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-xs text-amber-950">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Air Quality Hotspots Detected Along Route</p>
                <p className="mt-1">
                  {journey.pollution_hotspots
                    .map((h) => `${h.location_name}: AQI ${h.aqi} (${h.aqi_category}, Main: ${h.main_pollutant || 'PM2.5'})`)
                    .join(' • ')}
                </p>
              </div>
            </div>
          )}

          {/* Module 5 & 6: Segment-by-Segment Weather & AQI Along Entire Journey */}
          <div className="wg-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-[#183A30] flex items-center gap-2">
                <CloudRain className="w-5 h-5 text-[#21865B]" />
                What Is Happening Between {journey.origin.name} and {journey.destination.name}
              </h3>
              <span className="text-xs text-[#53675D]">
                {journey.segments.length} geographic segments sampled along actual route geometry
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {journey.segments.map((seg) => (
                <div
                  key={seg.segment_index}
                  className={`rounded-3xl border p-4 space-y-3 ${
                    seg.hazard_level === 'SEVERE' || seg.hazard_level === 'HIGH'
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-[#F5FAF6] border-[#DCE9DF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#21865B]">
                        {seg.role} • km {seg.distance_from_start_km}
                      </span>
                      <h4 className="font-display text-base font-extrabold text-[#183A30]">
                        {seg.location_name}
                      </h4>
                      <p className="text-[11px] text-[#53675D] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        ETA {new Date(seg.eta_iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •{' '}
                        <span className="capitalize">{seg.reading_type}</span>
                      </p>
                    </div>
                    <RiskBadge level={seg.hazard_level} />
                  </div>

                  {/* Weather Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-white rounded-2xl p-3 border border-[#DCE9DF]">
                    <div>
                      <p className="text-[10px] text-[#53675D]">Temp / Feels</p>
                      <p className="font-bold text-[#183A30]">
                        {seg.temperature_c ?? '--'}°C / {seg.feels_like_c ?? '--'}°C
                      </p>
                      <p className="text-[11px] text-[#21865B] font-semibold">{seg.condition_text}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#53675D]">Rain Chance & Amount</p>
                      <p className="font-bold text-[#183A30]">
                        {seg.rain_probability ?? 0}% ({seg.precipitation_mm ?? 0} mm)
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[#30483C]">
                      <Wind className="w-3.5 h-3.5 text-[#21865B]" />
                      <span>
                        {seg.wind_speed_kmh ?? '--'} km/h (gust {seg.wind_gusts_kmh ?? '--'})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[#30483C]">
                      <span className="inline-flex items-center gap-0.5"><Droplets className="w-3 h-3 text-[#0284C7]" /> {seg.humidity ?? '--'}%</span>
                      <span className="inline-flex items-center gap-0.5"><Eye className="w-3 h-3 text-[#53675D]" /> {seg.visibility_km ?? '--'} km</span>
                    </div>
                  </div>

                  {/* Hazard Badges */}
                  {(seg.thunderstorm_risk || seg.fog_risk || seg.extreme_heat_warning || seg.official_warnings?.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {seg.thunderstorm_risk && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 inline-flex items-center gap-1">
                          <CloudLightning className="w-3 h-3" /> Thunderstorm & Lightning Risk
                        </span>
                      )}
                      {seg.fog_risk && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                          Low Visibility / Fog Risk
                        </span>
                      )}
                      {seg.extreme_heat_warning && (
                        <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-900">
                          Extreme Heat Risk
                        </span>
                      )}
                      {(seg.official_warnings || []).map((w, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-full bg-red-600 text-white inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Official: {w.title}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Segment CPCB AQI Breakdown */}
                  <div className="rounded-2xl bg-white border border-[#DCE9DF] p-3 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold text-[#53675D] uppercase">{seg.aqi_standard}</p>
                      {seg.aqi_available ? (
                        <p className="font-bold text-[#183A30] mt-0.5">
                          AQI <span style={{ color: seg.aqi_color }}>{seg.aqi}</span> ({seg.aqi_category})
                        </p>
                      ) : (
                        <p className="text-[#53675D]">AQI Unavailable</p>
                      )}
                    </div>
                    {seg.aqi_available && (
                      <div className="text-right text-[11px] text-[#30483C]">
                        <p>Main: <strong>{seg.main_pollutant || '—'}</strong></p>
                        <p>PM2.5: {seg.pm2_5 ?? '—'} • PM10: {seg.pm10 ?? '—'}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
