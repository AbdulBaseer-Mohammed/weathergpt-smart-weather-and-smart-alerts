import { useMemo } from 'react';
import { ENVIRONMENT_STYLES } from '../theme/tokens';
import { useWeather } from '../context/WeatherContext';

export function DynamicWeatherBackground({ children, environmentOverride }) {
  const { activeEnvironment, colorMode, animationsEnabled } = useWeather();
  const env = environmentOverride || activeEnvironment || 'sunny';
  const styleCfg = ENVIRONMENT_STYLES[env] || ENVIRONMENT_STYLES.sunny;
  const isDark = colorMode === 'dark';

  const raindrops = useMemo(
    () =>
      Array.from({ length: 18 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 5.7) % 100}%`,
        delay: `${(idx % 6) * 0.45}s`,
        duration: `${1.4 + (idx % 4) * 0.35}s`,
      })),
    []
  );

  const stars = useMemo(
    () =>
      Array.from({ length: 22 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 9.1 + 4) % 96}%`,
        top: `${(idx * 7.3 + 5) % 45}%`,
        size: idx % 3 === 0 ? 3 : 2,
      })),
    []
  );

  const backgroundStyle = {
    background: isDark ? styleCfg.darkBgGradient : styleCfg.bgGradient,
  };

  return (
    <div
      style={backgroundStyle}
      className={`min-h-screen relative transition-colors duration-500 ${
        env === 'night' && !isDark ? 'text-white' : ''
      }`}
    >
      {/* Subtle atmospheric layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {(env === 'sunny' || env === 'fresh-green' || env === 'clear-sky') && (
          <>
            <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#75C8EA]/20 blur-3xl" />
            <div className="absolute top-1/3 -left-24 w-80 h-80 rounded-full bg-[#21865B]/10 blur-3xl" />
          </>
        )}

        {(env === 'cloudy' || env === 'rainy' || env === 'storm') && (
          <div
            className={`absolute top-12 right-12 w-72 h-24 rounded-full bg-white/45 blur-2xl ${
              animationsEnabled ? 'animate-wg-cloud' : ''
            }`}
          />
        )}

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
              className="animate-wg-rain absolute top-0 w-[1.5px] h-6 rounded-full bg-[#75C8EA]/50"
            />
          ))}

        {env === 'storm' && (
          <div className="absolute inset-0 bg-gradient-to-b from-slate-700/10 via-transparent to-transparent" />
        )}

        {env === 'night' &&
          stars.map((s) => (
            <span
              key={s.id}
              style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
              className="absolute rounded-full bg-indigo-100/70"
            />
          ))}
      </div>

      <div className="relative z-10">{children}</div>
    </div>
  );
}
