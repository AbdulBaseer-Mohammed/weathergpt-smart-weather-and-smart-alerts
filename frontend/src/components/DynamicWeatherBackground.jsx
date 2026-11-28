import { useMemo } from 'react';
import { ENVIRONMENT_STYLES } from '../theme/tokens';
import { useWeather } from '../context/WeatherContext';
import { WeatherGlobe3D } from './WeatherGlobe3D';

export function DynamicWeatherBackground({ children, environmentOverride, showGlobe = true }) {
  const { activeEnvironment, colorMode, animationsEnabled, lightweightMode } = useWeather();
  const env = environmentOverride || activeEnvironment || 'sunny';
  const styleCfg = ENVIRONMENT_STYLES[env] || ENVIRONMENT_STYLES.sunny;
  const isDark = colorMode === 'dark';

  const raindrops = useMemo(
    () =>
      Array.from({ length: 16 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 6.2) % 100}%`,
        delay: `${(idx % 5) * 0.45}s`,
        duration: `${1.5 + (idx % 3) * 0.35}s`,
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
      {/* Fixed non-blocking 3D Digital Weather Globe + Atmospheric Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {showGlobe && !lightweightMode && (
          <div className="absolute -right-24 sm:-right-16 top-10 w-[420px] h-[420px] sm:w-[620px] sm:h-[620px] opacity-35 dark:opacity-45">
            <WeatherGlobe3D environment={env} interactive={false} className="w-full h-full" />
          </div>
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

      <div className="relative z-10">{children}</div>
    </div>
  );
}
