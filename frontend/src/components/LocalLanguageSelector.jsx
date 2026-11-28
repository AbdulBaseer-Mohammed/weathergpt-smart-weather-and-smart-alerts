import { ChevronDown, Globe } from 'lucide-react';
import {
  formatLanguageOptionLabel,
  getLanguageOption,
  LANGUAGES,
  normalizeLanguageCode,
} from '../utils/i18n';
import { useWeather } from '../context/WeatherContext';

export function LocalLanguageSelector({ compact = false }) {
  const { language, setLanguage } = useWeather();
  const currentOption = getLanguageOption(language);

  return (
    <div
      className={`relative inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 text-[#193D31] dark:text-slate-100 hover:border-[#238B62] transition-colors ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
      }`}
    >
      <Globe className="w-4 h-4 text-[#238B62] shrink-0 pointer-events-none" />
      <span
        data-testid="language-selector-label"
        className="text-xs sm:text-sm font-bold text-[#193D31] dark:text-white whitespace-nowrap select-none pointer-events-none"
      >
        {currentOption.nativeLabel}
      </span>
      <ChevronDown className="w-3.5 h-3.5 text-[#64766C] shrink-0 pointer-events-none" />

      <select
        value={currentOption.code}
        onChange={(e) => setLanguage(normalizeLanguageCode(e.target.value))}
        aria-label="Preferred Language"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        {LANGUAGES.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-white text-[#193D31] dark:bg-slate-900 dark:text-white"
          >
            {formatLanguageOptionLabel(lang)}
          </option>
        ))}
      </select>
    </div>
  );
}
