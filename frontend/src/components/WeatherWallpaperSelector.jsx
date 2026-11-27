import { HelpCircle, Moon, Sparkles, Sun } from 'lucide-react';
import { WALLPAPER_OPTIONS } from '../theme/tokens';
import { useWeather } from '../context/WeatherContext';

export function WeatherWallpaperSelector() {
  const {
    wallpaperMode,
    setWallpaperMode,
    animationsEnabled,
    setAnimationsEnabled,
    lightweightMode,
    setLightweightMode,
    colorMode,
    setColorMode,
    replayOnboarding,
    activeEnvironment,
  } = useWeather();

  return (
    <div className="wg-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#21865B]" />
            Weather Environments, Performance & Tutorial
          </h3>
          <p className="text-sm text-[#53675D] dark:text-slate-400">
            Active environment: <span className="font-semibold capitalize">{activeEnvironment}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={replayOnboarding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9F7EF] text-[#183A30] text-xs font-bold min-h-[44px]"
          >
            <HelpCircle className="w-4 h-4 text-[#21865B]" />
            Replay 3D Guide
          </button>
          <button
            type="button"
            onClick={() => setColorMode(colorMode === 'light' ? 'dark' : 'light')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAF5FC] dark:bg-slate-800 text-xs font-bold text-[#183A30] dark:text-slate-100 border border-[#75C8EA]/40 min-h-[44px]"
          >
            {colorMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            {colorMode === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {WALLPAPER_OPTIONS.map((opt) => {
          const active = wallpaperMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setWallpaperMode(opt.id)}
              className={`text-left rounded-2xl p-3.5 border transition-all min-h-[56px] ${
                active
                  ? 'bg-[#E9F7EF] dark:bg-[#16362C] border-[#21865B] text-[#183A30] dark:text-white'
                  : 'bg-[#F5FAF6] dark:bg-slate-900/60 border-[#DCE9DF] dark:border-slate-700 text-[#183A30] dark:text-slate-200 hover:border-[#21865B]/50'
              }`}
            >
              <p className="text-sm font-bold">{opt.label}</p>
              <p className="text-xs text-[#53675D] dark:text-slate-400 mt-0.5">{opt.description}</p>
            </button>
          );
        })}
      </div>

      <div className="space-y-3 pt-2 border-t border-[#DCE9DF] dark:border-slate-800 text-sm">
        <label className="flex items-center justify-between cursor-pointer min-h-[44px]">
          <span className="text-[#183A30] dark:text-slate-200 font-medium">
            Enable subtle 3D & atmospheric animations
          </span>
          <input
            type="checkbox"
            checked={animationsEnabled}
            onChange={(e) => setAnimationsEnabled(e.target.checked)}
            className="accent-[#21865B] w-5 h-5"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer min-h-[44px]">
          <span className="text-[#183A30] dark:text-slate-200 font-medium">
            Lightweight Mode (reduces 3D complexity for low-end phones & battery saving)
          </span>
          <input
            type="checkbox"
            checked={lightweightMode}
            onChange={(e) => setLightweightMode(e.target.checked)}
            className="accent-[#21865B] w-5 h-5"
          />
        </label>
      </div>
    </div>
  );
}
