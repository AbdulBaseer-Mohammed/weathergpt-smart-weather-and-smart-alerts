import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BookmarkPlus,
  Bot,
  CloudRain,
  Compass,
  Download,
  Droplets,
  Eye,
  Gauge,
  RefreshCw,
  ShieldAlert,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { MetricCard } from '../components/MetricCard';
import { WeatherIcon } from '../components/WeatherIcon';
import { RiskBadge } from '../components/RiskBadge';
import { TemperatureChart } from '../charts/TemperatureChart';
import { RainProbabilityChart } from '../charts/RainProbabilityChart';
import { t } from '../utils/i18n';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    activeLocation,
    language,
    weatherBundle,
    riskAnalysis,
    alerts,
    loadingWeather,
    weatherError,
    loadWeatherData,
    saveLocationItem,
    runAlertCheck,
  } = useWeather();

  const current = weatherBundle?.current;
  const hourly = weatherBundle?.hourly || [];
  const daily = weatherBundle?.daily || [];

  const handleDownloadReport = () => {
    if (!weatherBundle) return;
    const report = {
      generated_at: new Date().toISOString(),
      location: current?.location_name,
      source: weatherBundle.source,
      current,
      risk_analysis: riskAnalysis,
      forecast_7_days: daily,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weathergpt-report-${(current?.location_name || 'city').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-cyan-300 font-semibold">
            WeatherGPT Intelligence Suite
          </p>
          <h2 className="font-display text-2xl lg:text-3xl font-bold text-white mt-0.5">
            {current ? `${current.location_name}${current.country ? `, ${current.country}` : ''}` : activeLocation}
          </h2>
          <p className="text-xs text-slate-400 mt-1">{t(language, 'tagline')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => loadWeatherData({ location: activeLocation })}
            disabled={loadingWeather}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/25 hover:border-cyan-400 text-xs font-medium text-cyan-200 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingWeather ? 'animate-spin' : ''}`} />
            Refresh Live Data
          </button>

          {current && (
            <button
              onClick={() =>
                saveLocationItem({
                  name: current.location_name,
                  country: current.country,
                  admin1: current.admin1,
                  latitude: current.latitude,
                  longitude: current.longitude,
                  timezone: current.timezone,
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-cyan-400/40 text-xs font-medium text-slate-200"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-cyan-300" />
              Save City
            </button>
          )}

          <button
            onClick={handleDownloadReport}
            disabled={!weatherBundle}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-cyan-400/40 text-xs font-medium text-slate-200 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300" />
            {t(language, 'downloadReport')}
          </button>

          <button
            onClick={() => navigate('/assistant')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-xs shadow-glow"
          >
            <Bot className="w-4 h-4" />
            Ask AI Assistant
          </button>
        </div>
      </div>

      {weatherError && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 p-4 text-sm text-rose-200">
          {weatherError}
        </div>
      )}

      {loadingWeather && !current ? (
        <div className="glass-card rounded-3xl p-12 text-center text-slate-300">
          Fetching real-time telemetry from Open-Meteo...
        </div>
      ) : (
        current && (
          <>
            {/* Hero Overview + Risk Summary */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="xl:col-span-2 glass-card rounded-3xl p-6 relative overflow-hidden"
              >
                <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-cyan-400/10 blur-3xl pointer-events-none" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative">
                  <div className="flex items-center gap-5">
                    <div className="p-4 rounded-2xl bg-slate-900/80 border border-cyan-400/25">
                      <WeatherIcon code={current.weather_code} isDay={current.is_day} className="w-14 h-14" />
                    </div>
                    <div>
                      <div className="flex items-baseline gap-3">
                        <span className="font-display text-5xl font-extrabold text-white">
                          {current.temperature_c ?? '--'}°C
                        </span>
                        <span className="text-sm text-cyan-300 font-medium">
                          Feels like {current.feels_like_c ?? '--'}°C
                        </span>
                      </div>
                      <p className="text-lg font-semibold text-slate-200 mt-1">
                        {current.condition_text}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Source: {current.source} • Observed {current.observed_at}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-900/75 border border-slate-800 px-3.5 py-2.5">
                      <p className="text-slate-400 flex items-center gap-1.5">
                        <Sunrise className="w-3.5 h-3.5 text-amber-300" /> Sunrise
                      </p>
                      <p className="text-sm font-semibold text-white mt-1">
                        {current.sunrise ? current.sunrise.slice(11, 16) : '--'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-900/75 border border-slate-800 px-3.5 py-2.5">
                      <p className="text-slate-400 flex items-center gap-1.5">
                        <Sunset className="w-3.5 h-3.5 text-orange-300" /> Sunset
                      </p>
                      <p className="text-sm font-semibold text-white mt-1">
                        {current.sunset ? current.sunset.slice(11, 16) : '--'}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Risk & Smart Alert Card */}
              <div className="glass-card rounded-3xl p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-cyan-300" />
                      Risk Classification
                    </span>
                    {riskAnalysis && <RiskBadge level={riskAnalysis.overall_level} />}
                  </div>
                  <p className="mt-3 text-3xl font-display font-bold text-white">
                    {riskAnalysis?.overall_score ?? 0}
                    <span className="text-sm text-slate-400 font-normal"> / 100</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    Advisory risk estimate across rain, heat, wind, and lightning. Not an official warning.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => runAlertCheck(current.location_name)}
                    className="flex-1 py-2 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-semibold text-cyan-200 transition-colors"
                  >
                    {t(language, 'checkAlerts')}
                  </button>
                  <button
                    onClick={() => navigate('/risk')}
                    className="py-2 px-3 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-cyan-400/35 text-xs font-medium text-slate-200"
                  >
                    Details
                  </button>
                </div>
              </div>
            </div>

            {/* Telemetry Metric Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <MetricCard
                icon={Droplets}
                label="Humidity"
                value={`${current.humidity ?? '--'}%`}
                subtext="Relative humidity"
                accent="cyan"
              />
              <MetricCard
                icon={Wind}
                label="Wind Speed"
                value={`${current.wind_speed_kmh ?? '--'} km/h`}
                subtext={`Dir ${current.wind_direction_deg ?? '--'}°`}
                accent="blue"
              />
              <MetricCard
                icon={Gauge}
                label="Pressure"
                value={`${current.pressure_hpa ?? '--'} hPa`}
                subtext="Surface pressure"
                accent="violet"
              />
              <MetricCard
                icon={Eye}
                label="Visibility"
                value={`${current.visibility_km ?? '--'} km`}
                subtext="Horizontal range"
                accent="emerald"
              />
              <MetricCard
                icon={Sun}
                label="UV Index"
                value={`${current.uv_index ?? '--'}`}
                subtext="Current UV load"
                accent="amber"
              />
              <MetricCard
                icon={CloudRain}
                label="Rain Prob"
                value={`${current.rain_probability ?? 0}%`}
                subtext={`${current.precipitation_mm ?? 0} mm/hr`}
                accent="blue"
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="glass-card rounded-3xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Thermometer className="w-4 h-4 text-cyan-300" />
                      24-Hour Temperature Trend
                    </h3>
                    <p className="text-xs text-slate-400">Actual vs Feels-Like (°C)</p>
                  </div>
                </div>
                <TemperatureChart hourly={hourly} />
              </div>

              <div className="glass-card rounded-3xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <CloudRain className="w-4 h-4 text-blue-400" />
                      24-Hour Rain Probability & Volume
                    </h3>
                    <p className="text-xs text-slate-400">Probability (%) & Rainfall (mm)</p>
                  </div>
                </div>
                <RainProbabilityChart hourly={hourly} />
              </div>
            </div>

            {/* Active Alerts & 7-Day Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="glass-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-300" />
                    Active Smart Alerts ({alerts.length})
                  </h3>
                  <button
                    onClick={() => navigate('/alerts')}
                    className="text-xs text-cyan-300 hover:underline"
                  >
                    Open Alert Center
                  </button>
                </div>
                {alerts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">
                    No active alerts right now. Click &ldquo;Run Smart Alert Check&rdquo; to evaluate thresholds and official feeds.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {alerts.slice(0, 3).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-white">{a.title}</span>
                            <RiskBadge level={a.severity} />
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{a.description}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{a.issuing_source}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Compass className="w-4 h-4 text-cyan-300" />
                    7-Day Forecast Snapshot
                  </h3>
                  <button
                    onClick={() => navigate('/forecast')}
                    className="text-xs text-cyan-300 hover:underline"
                  >
                    Full Forecast
                  </button>
                </div>
                <div className="space-y-2">
                  {daily.slice(0, 5).map((d) => (
                    <div
                      key={d.date}
                      className="flex items-center justify-between rounded-xl bg-slate-900/65 border border-slate-800/80 px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-200 w-24">{d.date}</span>
                      <span className="flex items-center gap-2 text-slate-300 flex-1">
                        <WeatherIcon code={d.weather_code} className="w-4 h-4" />
                        <span className="truncate">{d.condition_text}</span>
                      </span>
                      <span className="text-blue-300 w-14 text-right">{d.rain_probability_max ?? 0}%</span>
                      <span className="font-semibold text-white w-20 text-right">
                        {d.temp_min_c}° / {d.temp_max_c}°
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
