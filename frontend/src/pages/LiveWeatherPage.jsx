import { Compass, Droplets, Eye, Gauge, MapPin, Navigation, Sun, Wind } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { WeatherIcon } from '../components/WeatherIcon';
import { MetricCard } from '../components/MetricCard';

export function LiveWeatherPage() {
  const { weatherBundle, loadingWeather, loadWeatherData, activeLocation } = useWeather();
  const current = weatherBundle?.current;

  if (loadingWeather && !current) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">Loading live telemetry...</div>;
  }

  if (!current) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">Search a city to view live telemetry.</div>;
  }

  const bbox = `${current.longitude - 0.25},${current.latitude - 0.25},${current.longitude + 0.25},${current.latitude + 0.25}`;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${current.latitude},${current.longitude}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Live Weather Telemetry</h2>
          <p className="text-xs text-slate-400">
            Real-time observation for {current.location_name} ({current.latitude.toFixed(4)}, {current.longitude.toFixed(4)})
          </p>
        </div>
        <button
          onClick={() => loadWeatherData({ location: activeLocation })}
          className="px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
        >
          Sync Now
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="glass-card rounded-3xl p-6 flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <WeatherIcon code={current.weather_code} isDay={current.is_day} className="w-16 h-16" />
            <div>
              <p className="text-4xl font-display font-extrabold text-white">{current.temperature_c}°C</p>
              <p className="text-sm text-cyan-300 font-medium">{current.condition_text}</p>
              <p className="text-xs text-slate-400 mt-1">Feels like {current.feels_like_c}°C</p>
            </div>
          </div>

          <div className="mt-6 space-y-2 text-xs text-slate-300 border-t border-slate-800 pt-4">
            <div className="flex justify-between">
              <span className="text-slate-400">Timezone</span>
              <span className="font-medium text-white">{current.timezone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Observed At</span>
              <span className="font-medium text-white">{current.observed_at}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Data Source</span>
              <span className="font-medium text-cyan-300">{current.source}</span>
            </div>
          </div>
        </div>

        {/* Interactive Weather Map Visualization */}
        <div className="lg:col-span-2 glass-card rounded-3xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MapPin className="w-4 h-4 text-cyan-300" />
              Geospatial Weather Map — {current.location_name}
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {current.latitude.toFixed(3)}°N, {current.longitude.toFixed(3)}°E
            </span>
          </div>
          <div className="rounded-2xl overflow-hidden border border-cyan-500/20 h-64 bg-slate-900 relative">
            <iframe
              title={`Map of ${current.location_name}`}
              src={mapUrl}
              className="w-full h-full border-0 opacity-90"
              loading="lazy"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <MetricCard icon={Droplets} label="Humidity" value={`${current.humidity ?? '--'}%`} accent="cyan" />
        <MetricCard icon={Wind} label="Wind" value={`${current.wind_speed_kmh ?? '--'} km/h`} accent="blue" />
        <MetricCard icon={Navigation} label="Wind Bearing" value={`${current.wind_direction_deg ?? '--'}°`} accent="violet" />
        <MetricCard icon={Gauge} label="Pressure" value={`${current.pressure_hpa ?? '--'} hPa`} accent="emerald" />
        <MetricCard icon={Eye} label="Visibility" value={`${current.visibility_km ?? '--'} km`} accent="cyan" />
        <MetricCard icon={Sun} label="UV Index" value={`${current.uv_index ?? '--'}`} accent="amber" />
      </div>
    </div>
  );
}
