import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ENVIRONMENT_STYLES } from '../theme/tokens';
import { useWeather } from '../context/WeatherContext';
import { WeatherGlobe3D } from './WeatherGlobe3D';

export function DynamicWeatherBackground({ children, environmentOverride, showGlobe = true }) {
  const { activeEnvironment, visualWeatherState, colorMode, animationsEnabled, lightweightMode } = useWeather();
  const env = environmentOverride || activeEnvironment || 'sunny';
  const styleCfg = ENVIRONMENT_STYLES[env] || ENVIRONMENT_STYLES.sunny;
  const isDark = colorMode === 'dark';

  const rainCount = visualWeatherState?.rainIntensity === 'heavy' ? 26 : visualWeatherState?.rainIntensity === 'light' ? 10 : 16;
  const raindrops = useMemo(
    () =>
      Array.from({ length: rainCount }, (_, idx) => ({
        id: idx,
        left: `${(idx * (100 / rainCount)) % 100}%`,
        delay: `${(idx % 5) * 0.38}s`,
        duration: `${(visualWeatherState?.rainIntensity === 'heavy' ? 1.05 : 1.5) + (idx % 3) * 0.25}s`,
      })),
    [rainCount, visualWeatherState?.rainIntensity]
  );

  const backgroundStyle = {
    background: isDark ? styleCfg.darkBgGradient : styleCfg.bgGradient,
  };

  return (
    <div
      style={backgroundStyle}
      className={`min-h-dvh flex flex-col relative overflow-x-clip transition-all duration-700 ${
        env === 'night' && !isDark ? 'text-white' : ''
      }`}
    >
      {/* Fixed non-blocking 3D Weather Environment + Digital Weather Globe */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {showGlobe && !lightweightMode ? (
          <div className="absolute -right-24 sm:-right-16 top-10 w-[420px] h-[420px] sm:w-[640px] sm:h-[640px] opacity-40 dark:opacity-45 transition-opacity duration-700">
            <WeatherGlobe3D
              environment={env}
              visualState={visualWeatherState}
              interactive={false}
              className="w-full h-full"
            />
          </div>
        ) : (
          /* Clean Static Weather Fallback for Lightweight / Non-WebGL Devices */
          <div className="absolute inset-0 opacity-60">
            <div className="absolute right-8 top-14 w-56 h-56 rounded-full bg-[#75C8EA]/20 blur-2xl" />
            <div className="absolute left-8 bottom-12 w-72 h-40 rounded-full bg-[#40A875]/15 blur-2xl" />
          </div>
        )}

        {/* Condition-specific atmospheric tint accents */}
        {env === 'summer' && (
          <div className="absolute -top-20 right-1/4 w-96 h-96 rounded-full bg-amber-300/20 blur-3xl animate-pulse" />
        )}
        {env === 'winter' && (
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#E2F1FA]/60 to-transparent" />
        )}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#E9F7EF]/80 dark:bg-[#21865B]/15 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 rounded-full bg-[#EAF5FC]/80 dark:bg-[#75C8EA]/10 blur-3xl" />

        {(env === 'rainy' || env === 'storm') &&
          animationsEnabled &&
          raindrops.map((drop) => (
            <span
              key={drop.id}
              style={{
                left: drop.left,
                animationDelay: drop.delay,
                animationDuration: drop.duration,
              }}
              className="animate-wg-rain absolute top-0 w-[1.5px] h-6 rounded-full bg-[#75C8EA]/45"
            />
          ))}
      </div>

      {/* Official Severe / Cyclone Warning Overlay Badge (Triggered ONLY by Official Feeds) */}
      {visualWeatherState?.hasOfficialCycloneWarning && visualWeatherState.officialCycloneAlert && (
        <div className="relative z-20 mx-auto max-w-5xl px-4 pt-2 pointer-events-auto">
          <div className="rounded-2xl bg-red-600 text-white px-4 py-2.5 text-xs font-semibold flex items-center gap-2.5 shadow-md">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>OFFICIAL WARNING:</strong> {visualWeatherState.officialCycloneAlert.title} —{' '}
              {visualWeatherState.officialCycloneAlert.description}
            </span>
          </div>
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col">{children}</div>
    </div>
  );
}
