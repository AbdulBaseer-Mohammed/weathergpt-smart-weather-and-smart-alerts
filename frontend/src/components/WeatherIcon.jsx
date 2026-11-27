import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Moon,
  Sun,
} from 'lucide-react';

export function WeatherIcon({ code, isDay = true, className = 'w-8 h-8' }) {
  if (code === undefined || code === null) {
    return isDay ? (
      <Sun className={`${className} text-amber-300`} />
    ) : (
      <Moon className={`${className} text-cyan-200`} />
    );
  }
  if (code === 0 || code === 1) {
    return isDay ? (
      <Sun className={`${className} text-amber-300 drop-shadow-[0_0_8px_rgba(252,211,77,0.45)]`} />
    ) : (
      <Moon className={`${className} text-cyan-200 drop-shadow-[0_0_8px_rgba(165,243,252,0.4)]`} />
    );
  }
  if (code === 2 || code === 3) {
    return <Cloud className={`${className} text-sky-300`} />;
  }
  if (code === 45 || code === 48) {
    return <CloudFog className={`${className} text-slate-300`} />;
  }
  if (code >= 51 && code <= 57) {
    return <CloudDrizzle className={`${className} text-cyan-300`} />;
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={`${className} text-blue-400`} />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <CloudSnow className={`${className} text-cyan-100`} />;
  }
  if (code >= 95) {
    return <CloudLightning className={`${className} text-amber-400`} />;
  }
  return <Cloud className={`${className} text-sky-300`} />;
}
