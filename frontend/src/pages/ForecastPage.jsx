import { CalendarDays, CloudRain, Thermometer, Wind } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { TemperatureChart } from '../charts/TemperatureChart';
import { RainProbabilityChart } from '../charts/RainProbabilityChart';
import { WindSpeedChart } from '../charts/WindSpeedChart';
import { WeatherIcon } from '../components/WeatherIcon';

export function ForecastPage() {
  const { weatherBundle, loadingWeather } = useWeather();
  const hourly = weatherBundle?.hourly || [];
  const daily = weatherBundle?.daily || [];

  if (loadingWeather && !weatherBundle) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">Loading forecast charts...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">24-Hour & 7-Day Forecast</h2>
        <p className="text-xs text-slate-400">
          {weatherBundle?.current?.location_name || 'City'} • Source: {weatherBundle?.source || 'Open-Meteo'}
        </p>
      </div>

      {/* 3 Core Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <Thermometer className="w-4 h-4 text-cyan-300" />
            Temperature Trend (24h)
          </h3>
          <TemperatureChart hourly={hourly} />
        </div>
        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <CloudRain className="w-4 h-4 text-blue-400" />
            Rain Probability (24h)
          </h3>
          <RainProbabilityChart hourly={hourly} />
        </div>
        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <Wind className="w-4 h-4 text-sky-300" />
            Wind Speed (24h)
          </h3>
          <WindSpeedChart hourly={hourly} />
        </div>
      </div>

      {/* 7-Day Forecast Grid */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-cyan-300" />
          7-Day Outlook
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {daily.map((d) => (
            <div
              key={d.date}
              className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 flex flex-col justify-between gap-3 hover:border-cyan-400/35 transition-colors"
            >
              <div>
                <p className="text-xs font-semibold text-cyan-300">{d.date}</p>
                <div className="my-3">
                  <WeatherIcon code={d.weather_code} className="w-8 h-8" />
                </div>
                <p className="text-xs text-slate-200 font-medium">{d.condition_text}</p>
              </div>
              <div className="space-y-1 text-xs border-t border-slate-800 pt-2.5">
                <p className="font-bold text-white">
                  {d.temp_max_c}°C <span className="text-slate-400 font-normal">/ {d.temp_min_c}°C</span>
                </p>
                <p className="text-blue-300">Rain: {d.rain_probability_max ?? 0}% ({d.precipitation_sum_mm ?? 0} mm)</p>
                <p className="text-slate-400">Wind: {d.wind_speed_max_kmh ?? '--'} km/h</p>
                <p className="text-amber-300">UV Max: {d.uv_index_max ?? '--'}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hourly Table */}
      <div className="glass-card rounded-3xl p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-white mb-3">Hourly Breakdown (Next 24 Hours)</h3>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4">Time</th>
              <th className="py-2 pr-4">Condition</th>
              <th className="py-2 pr-4">Temp</th>
              <th className="py-2 pr-4">Feels Like</th>
              <th className="py-2 pr-4">Rain %</th>
              <th className="py-2 pr-4">Rain mm</th>
              <th className="py-2 pr-4">Wind</th>
              <th className="py-2">UV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {hourly.slice(0, 24).map((h) => (
              <tr key={h.time} className="hover:bg-slate-900/50">
                <td className="py-2 pr-4 font-mono text-slate-200">{h.time?.slice(11, 16)}</td>
                <td className="py-2 pr-4 text-slate-300">{h.condition_text}</td>
                <td className="py-2 pr-4 font-semibold text-white">{h.temperature_c}°C</td>
                <td className="py-2 pr-4 text-slate-300">{h.feels_like_c}°C</td>
                <td className="py-2 pr-4 text-blue-300">{h.rain_probability ?? 0}%</td>
                <td className="py-2 pr-4 text-cyan-300">{h.precipitation_mm ?? 0}</td>
                <td className="py-2 pr-4 text-slate-300">{h.wind_speed_kmh ?? '--'} km/h</td>
                <td className="py-2 text-amber-300">{h.uv_index ?? '--'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
