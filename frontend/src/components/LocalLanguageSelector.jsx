import { Globe } from 'lucide-react';
import { LANGUAGES } from '../utils/i18n';
import { useWeather } from '../context/WeatherContext';

export function LocalLanguageSelector({ compact = false }) {
  const { language, setLanguage } = useWeather();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 px-2.5 py-1.5 shadow-sm">
      <Globe className="w-3.5 h-3.5 text-[#21865B]" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        aria-label="Select Language"
        className="bg-transparent text-xs font-semibold text-[#183A30] dark:text-slate-100 focus:outline-none cursor-pointer"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900 text-[#183A30] dark:text-white">
            {compact ? l.code.toUpperCase() : l.label}
          </option>
        ))}
      </select>
    </div>
  );
}
