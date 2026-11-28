import { useEffect, useState } from 'react';
import { CheckSquare, Clock, RefreshCw, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { plannerApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';

export function MyDayPage() {
  const { activeLocation } = useWeather();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchPlan = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await plannerApi.myDay(activeLocation);
      setPlan(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load My Day planner.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, [activeLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
            <Sun className="w-6 h-6 text-[#F3B44A]" />
            My Day Activity Planner — <span className="text-[#238B62]">{activeLocation}</span>
          </h2>
          <p className="text-xs text-[#64766C] dark:text-slate-400">
            24-hour time-window guidance grounded in Open-Meteo hourly telemetry
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchPlan}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/25 text-xs font-medium text-cyan-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => navigate('/calendar')}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-xs shadow-glow"
          >
            Open Weather Calendar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {plan && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {plan.blocks.map((block) => (
              <div key={block.window} className="glass-card glass-card-hover rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {block.window}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      block.suitability === 'Optimal'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                    }`}
                  >
                    {block.suitability}
                  </span>
                </div>

                <div>
                  <p className="text-2xl font-display font-bold text-white">
                    {block.temp_avg_c ?? '--'}°C
                  </p>
                  <p className="text-xs text-slate-300">{block.condition}</p>
                </div>

                <div className="text-xs text-slate-400 flex justify-between border-t border-slate-800 pt-2.5">
                  <span>Rain: {block.rain_prob_max}%</span>
                  <span>Wind: {block.wind_max_kmh} km/h</span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{block.advice}</p>
              </div>
            ))}
          </div>

          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-cyan-300" />
                Today&apos;s Readiness Checklist
              </h3>
              <RiskBadge level={plan.overall_risk} />
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-200">
              {plan.daily_checklist.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-xl bg-slate-900/75 border border-slate-800 px-3.5 py-2.5"
                >
                  • {item}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-400">
              Source: {plan.source} • Observed: {plan.observed_at}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
