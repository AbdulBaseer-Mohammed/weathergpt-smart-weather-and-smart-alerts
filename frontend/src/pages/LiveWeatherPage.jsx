import {
  Droplets,
  Gauge,
  Navigation,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
  Eye,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { MetricCard } from '../components/MetricCard';
import { WeatherIcon } from '../components/WeatherIcon';
import { RiskBadge } from '../components/RiskBadge';
import { ReadAloudButton } from '../components/ReadAloudButton';

function formatSunTime(isoStr) {
  if (!isoStr) return '--';
  try {
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return String(isoStr).slice(11, 16) || '--';
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--';
  }
}

export function LiveWeatherPage() {
  const { t } = useTranslation();
  const {
    weatherBundle,
    riskAnalysis,
    loadingWeather,
    loadWeatherData,
    activeLocation,
    language,
    dir,
    speechPrefs,
  } = useWeather();

  const speechHook = useSpeech(language, speechPrefs);
  const current = weatherBundle?.current;
  const today = weatherBundle?.daily?.[0];

  if (!current) {
    return (
      <div className="wg-card rounded-3xl p-10 text-center text-[#64766C]" dir={dir}>
        {t('common.loading')}
      </div>
    );
  }

  const bbox = `${current.longitude - 0.12}%2C${current.latitude - 0.08}%2C${current.longitude + 0.12}%2C${current.latitude + 0.08}`;
  const sunriseStr = formatSunTime(today?.sunrise);
  const sunsetStr = formatSunTime(today?.sunset);
  const liveSpeechText = `${current.location_name}: ${current.temperature_c}°C, ${current.condition_text}. ${t('live.feelsLike')} ${current.feels_like_c}°C. ${t('live.humidity')} ${current.humidity}%. ${t('live.windSpeed')} ${current.wind_speed_kmh} km/h.`;

  return (
    <div className="max-w-6xl mx-auto space-y-6" dir={dir}>
      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#193D31] dark:text-white">
            {t('live.title')} — <span className="text-[#238B62]">{current.location_name}</span>
          </h2>
          <p className="text-xs text-[#64766C] dark:text-slate-400 mt-0.5 ltr-keep">
            Coordinates {current.latitude.toFixed(3)}, {current.longitude.toFixed(3)} • {weatherBundle.source}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReadAloudButton id="live-weather-summary" text={liveSpeechText} compact speechHook={speechHook} />
          <button
            type="button"
            onClick={() => loadWeatherData({ location: activeLocation })}
            disabled={loadingWeather}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700 text-xs font-bold text-[#193D31] dark:text-white hover:border-[#238B62]"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#238B62] ${loadingWeather ? 'animate-spin' : ''}`} />
            {t('live.syncNow')}
          </button>
        </div>
      </div>

      {/* Primary Hero + Geospatial Map */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 wg-card rounded-3xl p-6 flex flex-col justify-between bg-white dark:bg-[#132622] border border-[#DCE7E0]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#238B62]">
                {current.location_name}
              </p>
              <div className="mt-2 flex items-baseline gap-1.5 ltr-keep">
                <span className="font-display text-5xl sm:text-6xl font-black text-[#193D31] dark:text-white tabular-nums leading-none">
                  {current.temperature_c ?? '--'}
                </span>
                <span className="text-2xl font-extrabold text-[#238B62]">°C</span>
              </div>
              <p className="mt-2 text-base font-bold text-[#193D31] dark:text-slate-100">
                {current.condition_text}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#DCEFFA] shrink-0">
              <WeatherIcon code={current.weather_code} isDay={current.is_day} className="w-12 h-12" />
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#DCE7E0] dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#64766C] dark:text-slate-300 font-semibold ltr-keep">
              {t('live.feelsLike')}: <strong className="text-[#193D31] dark:text-white">{current.feels_like_c ?? '--'}°C</strong>
            </span>
            <div className="flex items-center gap-2">
              {current.uv_index != null && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF4E0] text-[#7A4A06] font-bold text-[11px] ltr-keep">
                  <Sun className="w-3 h-3" /> UV {current.uv_index}
                </span>
              )}
              {riskAnalysis && <RiskBadge level={riskAnalysis.overall_level} />}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 wg-card rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#132622] border border-[#DCE7E0]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#3799D0]" />
              {t('live.mapHeading')} — {current.location_name}
            </h3>
            <span className="text-[11px] font-semibold text-[#64766C]">OpenStreetMap</span>
          </div>
          <div className="rounded-2xl overflow-hidden border border-[#DCE7E0] h-64">
            <iframe
              title="OpenStreetMap Weather Location"
              className="w-full h-full border-0"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${current.latitude}%2C${current.longitude}`}
            />
          </div>
        </div>
      </div>

      {/* Uniform 8-Card Telemetry Grid (Temperature, Feels Like, Humidity, Wind Speed, Pressure, Visibility, Sunrise, Sunset) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={Thermometer}
          label={t('live.temperature')}
          value={current.temperature_c != null ? `${current.temperature_c}°C` : '--'}
          subtext={current.condition_text}
          accent="coral"
        />
        <MetricCard
          icon={Thermometer}
          label={t('live.feelsLike')}
          value={current.feels_like_c != null ? `${current.feels_like_c}°C` : '--'}
          subtext={current.uv_index != null ? `UV Index ${current.uv_index}` : undefined}
          accent="amber"
        />
        <MetricCard
          icon={Droplets}
          label={t('live.humidity')}
          value={current.humidity != null ? `${current.humidity}%` : '--'}
          subtext={`Cloud cover: ${current.cloud_cover ?? '--'}%`}
          accent="sky"
        />
        <MetricCard
          icon={Wind}
          label={t('live.windSpeed')}
          value={current.wind_speed_kmh != null ? `${current.wind_speed_kmh} km/h` : '--'}
          subtext={`Dir ${current.wind_direction ?? '--'}° • Gust ${current.wind_gusts_kmh ?? '--'} km/h`}
          accent="green"
        />
        <MetricCard
          icon={Gauge}
          label={t('live.pressure')}
          value={current.pressure_hpa != null ? `${current.pressure_hpa} hPa` : '--'}
          subtext="Surface atmospheric"
          accent="sky"
        />
        <MetricCard
          icon={Eye}
          label={t('live.visibility')}
          value={current.visibility_km != null ? `${current.visibility_km} km` : '--'}
          subtext="Horizontal visibility"
          accent="green"
        />
        <MetricCard
          icon={Sunrise}
          label={t('live.sunrise')}
          value={sunriseStr}
          subtext={today?.date}
          accent="amber"
        />
        <MetricCard
          icon={Sunset}
          label={t('live.sunset')}
          value={sunsetStr}
          subtext={today?.date}
          accent="coral"
        />
      </div>
    </div>
  );
}
