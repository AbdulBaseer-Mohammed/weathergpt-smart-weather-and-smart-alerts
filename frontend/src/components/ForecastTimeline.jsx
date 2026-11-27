import { WeatherIcon } from './WeatherIcon';

export function ForecastTimeline({ hourly = [] }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {hourly.slice(0, 16).map((item) => (
        <div
          key={item.time}
          className="shrink-0 w-24 rounded-2xl bg-[#F7FBF8] dark:bg-slate-900/70 border border-[#D9EAE0] dark:border-slate-700 p-3 text-center space-y-1.5"
        >
          <p className="text-xs font-semibold text-[#71827B] dark:text-slate-400">
            {item.time?.slice(11, 16)}
          </p>
          <div className="flex justify-center">
            <WeatherIcon code={item.weather_code} className="w-7 h-7" />
          </div>
          <p className="text-sm font-display font-bold text-[#183A30] dark:text-white">
            {item.temperature_c ?? '--'}°C
          </p>
          <p className="text-[11px] font-medium text-[#21865B] dark:text-[#75C8EA]">
            {item.rain_probability ?? 0}% rain
          </p>
        </div>
      ))}
    </div>
  );
}
