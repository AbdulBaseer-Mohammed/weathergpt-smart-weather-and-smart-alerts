import { Share2, Download, Sunrise, Sunset, MapPin } from 'lucide-react';
import { WeatherScene3D } from './WeatherScene3D';
import { getSimpleWeatherPhrase } from '../theme/tokens';
import { useWeather } from '../context/WeatherContext';

export function WeatherHero({ current, onDownloadReport }) {
  const { language, activeEnvironment } = useWeather();
  if (!current) return null;

  const phrase = getSimpleWeatherPhrase(current, language);
  const shareText = encodeURIComponent(
    `WeatherGPT Update for ${current.location_name}: ${current.temperature_c}°C (${current.condition_text}), Rain Prob ${current.rain_probability ?? 0}%. ${phrase}`
  );
  const whatsappUrl = `https://wa.me/?text=${shareText}`;

  return (
    <div className="wg-card rounded-3xl p-6 lg:p-7 overflow-hidden relative bg-gradient-to-br from-white via-[#F7FBF8] to-[#EAF5FC] dark:from-[#132622] dark:via-[#112320] dark:to-[#152B38]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E] text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5" />
            {current.location_name}
            {current.country ? `, ${current.country}` : ''}
          </div>

          <div className="flex flex-wrap items-baseline gap-4">
            <span className="font-display text-5xl sm:text-6xl font-extrabold text-[#183A30] dark:text-white tracking-tight">
              {current.temperature_c ?? '--'}°C
            </span>
            <div>
              <p className="text-lg font-bold text-[#183A30] dark:text-slate-100">
                {current.condition_text}
              </p>
              <p className="text-xs text-[#71827B] dark:text-slate-400">
                Feels like {current.feels_like_c ?? '--'}°C • Rain chance {current.rain_probability ?? 0}%
              </p>
            </div>
          </div>

          <p className="text-sm font-medium text-[#183A30] dark:text-slate-200 bg-white/80 dark:bg-slate-900/60 border border-[#D9EAE0] dark:border-slate-700 rounded-2xl px-4 py-3">
            {phrase}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/70 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-slate-200">
              <Sunrise className="w-3.5 h-3.5 text-amber-500" />
              Sunrise {current.sunrise ? current.sunrise.slice(11, 16) : '--'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/70 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-slate-200">
              <Sunset className="w-3.5 h-3.5 text-orange-500" />
              Sunset {current.sunset ? current.sunset.slice(11, 16) : '--'}
            </span>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-semibold transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share via WhatsApp
            </a>
            {onDownloadReport && (
              <button
                type="button"
                onClick={onDownloadReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EAF5FC] dark:bg-slate-800 text-[#183A30] dark:text-slate-100 font-semibold border border-[#75C8EA]/40"
              >
                <Download className="w-3.5 h-3.5 text-[#21865B]" />
                Summary
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#71827B] dark:text-slate-400">
            Source: {current.source} • Updated {current.observed_at}
          </p>
        </div>

        <div className="lg:col-span-5">
          <WeatherScene3D environment={activeEnvironment} className="h-56 sm:h-64 w-full" />
        </div>
      </div>
    </div>
  );
}
