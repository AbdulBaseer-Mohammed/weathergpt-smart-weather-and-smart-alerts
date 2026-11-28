import { useState } from 'react';
import {
  Droplets,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wind,
} from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { weatherApi } from '../services/api';
import { CityWeatherOverlay3D } from './CityWeatherOverlay3D';
import { WeatherIcon } from './WeatherIcon';

const QUICK_PLACES = [
  'Hyderabad',
  'Delhi',
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Kolkata',
  'Jaipur',
  'Agra',
  'Visakhapatnam',
  'Vijayawada',
  'Telangana',
  'Andhra Pradesh',
  'Kerala',
  'Rajasthan',
  'Maharashtra',
];

const CPCB_SCALE_SEGMENTS = [
  { label: 'Good', range: '0–50', max: 50, color: '#16A34A' },
  { label: 'Satisfactory', range: '51–100', max: 100, color: '#84CC16' },
  { label: 'Moderate', range: '101–200', max: 200, color: '#EAB308' },
  { label: 'Poor', range: '201–300', max: 300, color: '#F97316' },
  { label: 'Very Poor', range: '301–400', max: 400, color: '#EF4444' },
  { label: 'Severe', range: '401–500', max: 500, color: '#991B1B' },
];

export function CityIdentityHero() {
  const {
    activeLocation,
    weatherBundle,
    cityIdentity,
    aqiData,
    visualWeatherState,
    loadingWeather,
    loadWeatherData,
    selectLocation,
  } = useWeather();

  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [imgFailed, setImgFailed] = useState(false);

  const cur = weatherBundle?.current;
  const scene = visualWeatherState?.scene || 'sunny';

  const handleSearch = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setImgFailed(false);
    setMatches([]);
    await selectLocation(q);
    setQuery('');
  };

  const handleQuickPick = async (place) => {
    setImgFailed(false);
    setMatches([]);
    await selectLocation(place);
  };

  const handleInputChange = async (val) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setMatches([]);
      return;
    }
    try {
      const res = await weatherApi.search(val.trim());
      setMatches(res || []);
    } catch {
      setMatches([]);
    }
  };

  const displayName = (cityIdentity?.location_name || cur?.location_name || activeLocation || 'Hyderabad').toUpperCase();
  const landmarkLine = cityIdentity?.landmark_name || `${cur?.location_name || activeLocation} Skyline`;
  const regionParts = [
    cityIdentity?.state && cityIdentity.state.toLowerCase() !== (cityIdentity?.location_name || '').toLowerCase()
      ? cityIdentity.state
      : cur?.admin1,
    cityIdentity?.country || cur?.country,
  ].filter(Boolean);
  const regionSubtitle = regionParts.join(' • ');

  const photoUrl = !loadingWeather && cityIdentity?.image_url && !imgFailed ? cityIdentity.image_url : '';

  // Weather-aware subtle photographic overlay
  const sceneTintClass =
    scene === 'summer'
      ? 'from-amber-950/65 via-amber-900/20 to-[#183A30]/75'
      : scene === 'rainy'
      ? 'from-slate-900/75 via-slate-800/35 to-slate-950/80'
      : scene === 'winter'
      ? 'from-sky-950/65 via-sky-200/20 to-slate-900/75'
      : scene === 'storm'
      ? 'from-slate-950/85 via-slate-900/50 to-slate-950/90'
      : scene === 'night'
      ? 'from-[#091224]/85 via-[#13223d]/45 to-[#091224]/90'
      : 'from-[#0B231D]/70 via-[#0B231D]/20 to-[#0B231D]/75';

  const aqiVal = aqiData?.available ? aqiData.aqi : null;
  const aqiPct = aqiVal !== null ? Math.min(98, Math.max(2, (aqiVal / 500) * 100)) : null;

  return (
    <div className="space-y-3">
      {/* City & State Search Bar + Quick City/State Pills */}
      <div className="wg-card rounded-3xl p-3.5 sm:p-4 space-y-2.5">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-2 relative">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-[#21865B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Search any city, district, or state (e.g. Hyderabad, Delhi, Mumbai, Kerala, Rajasthan)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F5FAF6] dark:bg-slate-900 border border-[#DCE9DF] dark:border-slate-700 text-sm text-[#183A30] dark:text-white focus:border-[#21865B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loadingWeather}
            className="px-5 py-2.5 rounded-2xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm transition-colors disabled:opacity-60"
          >
            {loadingWeather ? 'Updating...' : 'Switch City / State'}
          </button>

          {matches.length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-30 rounded-2xl bg-white dark:bg-slate-900 border border-[#DCE9DF] shadow-elevated p-1.5 flex flex-wrap gap-1.5">
              {matches.slice(0, 5).map((m, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickPick(m)}
                  className="px-3 py-1.5 rounded-xl bg-[#E9F7EF] hover:bg-[#21865B] hover:text-white text-[#183A30] text-xs font-semibold transition-colors"
                >
                  {m.name}
                  {m.admin1 ? `, ${m.admin1}` : ''}
                  {m.country ? ` (${m.country})` : ''}
                </button>
              ))}
            </div>
          )}
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_PLACES.map((place) => {
            const isActive = (cityIdentity?.location_name || activeLocation || '').toLowerCase() === place.toLowerCase();
            return (
              <button
                key={place}
                type="button"
                onClick={() => handleQuickPick(place)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                  isActive
                    ? 'bg-[#21865B] text-white border-[#21865B]'
                    : 'bg-[#F5FAF6] text-[#30483C] border-[#DCE9DF] hover:border-[#21865B]'
                }`}
              >
                {place}
              </button>
            );
          })}
        </div>
      </div>

      {/* Flagship Photographic City Weather & AQI Hero */}
      <section
        className="relative rounded-[2rem] overflow-hidden shadow-elevated border border-[#DCE9DF] min-h-[470px] sm:min-h-[500px] flex flex-col justify-between bg-gradient-to-br from-[#16382E] via-[#1C4B3E] to-[#173645]"
        aria-label={`Weather and AQI Dashboard for ${displayName}`}
      >
        {/* Background Real Landmark Photograph (Never shows previous city while loading) */}
        {photoUrl ? (
          <img
            key={photoUrl}
            src={photoUrl}
            alt={landmarkLine}
            onError={() => setImgFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${
              scene === 'cloudy' ? 'brightness-90 saturate-90' : scene === 'winter' ? 'brightness-95 saturate-75' : scene === 'storm' ? 'brightness-70 contrast-110' : ''
            }`}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#173A30] via-[#215C4A] to-[#1D4E63]" />
        )}

        {/* Readability Overlay & Atmospheric Scrim */}
        <div className={`absolute inset-0 bg-gradient-to-b ${sceneTintClass} transition-colors duration-700`} />

        {/* Dynamic 3D Weather Effects Layered Over City Photograph */}
        <CityWeatherOverlay3D visualState={visualWeatherState} />

        {/* Top Row: City Identity Heading (Left) + Floating Weather Card (Right) */}
        <div className="relative z-20 p-5 sm:p-7 flex flex-col md:flex-row md:items-start justify-between gap-5">
          {/* Top-Left City Identity Heading */}
          <div className="space-y-1.5 text-white max-w-xl drop-shadow-sm">
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-bold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5 text-[#75C8EA]" />
              Know your City. Understand your Weather.
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight leading-none pt-1">
              {displayName}
            </h1>
            <p className="text-sm sm:text-base font-semibold text-white/95 flex items-center gap-1.5 flex-wrap">
              <MapPin className="w-4 h-4 text-[#75C8EA] shrink-0" />
              <span>{landmarkLine}</span>
              {regionSubtitle && <span className="text-white/80">• {regionSubtitle}</span>}
            </p>
          </div>

          {/* Top-Right Translucent Weather Card */}
          <div className="w-full md:w-auto md:min-w-[270px] rounded-3xl bg-white/90 dark:bg-[#0F211C]/90 backdrop-blur-xl border border-white/60 shadow-elevated p-4 text-[#183A30] dark:text-white">
            {cur ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#EAF5FC]">
                      <WeatherIcon code={cur.weather_code} isDay={cur.is_day} className="w-10 h-10" />
                    </div>
                    <div>
                      <p className="font-display text-3xl font-extrabold leading-none">
                        {cur.temperature_c ?? '--'}°C
                      </p>
                      <p className="text-xs font-bold text-[#21865B] mt-1">{cur.condition_text}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-extrabold truncate max-w-[110px]">{cur.location_name}</p>
                    <p className="text-[11px] text-[#53675D] dark:text-slate-300">
                      Feels {cur.feels_like_c ?? '--'}°C
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE9DF] dark:border-slate-700 text-[11px]">
                  <div className="flex items-center gap-1 font-semibold">
                    <Droplets className="w-3.5 h-3.5 text-[#75C8EA]" />
                    <span>{cur.humidity ?? '--'}%</span>
                  </div>
                  <div className="flex items-center gap-1 font-semibold">
                    <Wind className="w-3.5 h-3.5 text-[#21865B]" />
                    <span>{cur.wind_speed_kmh ?? '--'} km/h</span>
                  </div>
                  <div className="text-right font-bold text-[#21865B] capitalize">
                    {visualWeatherState?.scene || 'live'}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs font-semibold text-[#53675D]">Loading live weather...</p>
            )}
          </div>
        </div>

        {/* Bottom Row: Floating CPCB AQI Card (Bottom-Left) + Photo Attribution (Bottom-Right) */}
        <div className="relative z-20 p-5 sm:p-7 pt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="w-full lg:max-w-xl rounded-3xl bg-white/92 dark:bg-[#0F211C]/92 backdrop-blur-xl border border-white/70 shadow-elevated p-4 sm:p-5 text-[#183A30] dark:text-white space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#53675D] dark:text-slate-300">
                  {aqiData?.standard || 'India CPCB National AQI'} • {aqiData?.location_name || activeLocation}
                </p>

                {aqiVal !== null ? (
                  <div className="flex items-baseline gap-3 mt-1 flex-wrap">
                    <span
                      className="font-display text-4xl sm:text-5xl font-black leading-none"
                      style={{ color: aqiData.category_color || '#21865B' }}
                    >
                      {aqiVal}
                    </span>
                    <span
                      className="px-3 py-1 rounded-full text-xs font-extrabold text-white"
                      style={{ backgroundColor: aqiData.category_color || '#21865B' }}
                    >
                      {aqiData.category}
                    </span>
                    {typeof aqiData.aqi_change === 'number' && aqiData.aqi_change !== 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#53675D]">
                        {aqiData.aqi_change > 0 ? (
                          <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5 text-[#21865B]" />
                        )}
                        {aqiData.aqi_change > 0 ? `+${aqiData.aqi_change}` : aqiData.aqi_change} vs prev hr
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-sm font-bold text-[#53675D] mt-1">
                    {loadingWeather ? 'Fetching live AQI readings...' : aqiData?.station_note || 'Live AQI currently unavailable.'}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => loadWeatherData({ location: activeLocation })}
                disabled={loadingWeather}
                aria-label="Refresh weather and AQI"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5FAF6] hover:bg-[#E9F7EF] border border-[#DCE9DF] text-xs font-bold text-[#183A30] shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#21865B] ${loadingWeather ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {/* Pollutant Readouts */}
            {aqiVal !== null && (
              <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/70 border border-[#DCE9DF] dark:border-slate-700 p-3 text-xs">
                <div>
                  <p className="text-[11px] text-[#53675D] font-semibold">Main Pollutant</p>
                  <p className="font-extrabold text-[#183A30] dark:text-white mt-0.5">
                    {aqiData.main_pollutant || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#53675D] font-semibold">PM2.5</p>
                  <p className="font-extrabold text-[#183A30] dark:text-white mt-0.5">
                    {aqiData.pm2_5 !== null ? `${aqiData.pm2_5} µg/m³` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#53675D] font-semibold">PM10</p>
                  <p className="font-extrabold text-[#183A30] dark:text-white mt-0.5">
                    {aqiData.pm10 !== null ? `${aqiData.pm10} µg/m³` : '—'}
                  </p>
                </div>
              </div>
            )}

            {/* Official CPCB Color-Coded AQI Scale Bar */}
            <div className="space-y-1.5">
              <div className="relative h-2.5 w-full rounded-full overflow-hidden flex">
                {CPCB_SCALE_SEGMENTS.map((seg) => (
                  <div
                    key={seg.label}
                    className="h-full flex-1"
                    style={{ backgroundColor: seg.color }}
                    title={`${seg.label}: ${seg.range}`}
                  />
                ))}
                {aqiPct !== null && (
                  <span
                    className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#183A30] shadow"
                    style={{ left: `calc(${aqiPct}% - 7px)` }}
                  />
                )}
              </div>
              <div className="flex justify-between text-[10px] font-bold text-[#53675D] dark:text-slate-300 gap-1 overflow-x-auto">
                {CPCB_SCALE_SEGMENTS.map((seg) => (
                  <span key={seg.label} className="whitespace-nowrap">
                    {seg.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Honest Source, Station Note & Timestamp */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#53675D] dark:text-slate-400">
              <span>{aqiData?.station_note || 'Open-Meteo Air Quality Model'}</span>
              {aqiData?.updated_at && (
                <span>Updated: {new Date(aqiData.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              )}
            </div>
          </div>

          {cityIdentity?.attribution && (
            <div className="self-start lg:self-end px-3 py-1.5 rounded-xl bg-black/45 backdrop-blur-md text-[10px] text-white/90 max-w-xs truncate">
              Photo: {cityIdentity.attribution}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
