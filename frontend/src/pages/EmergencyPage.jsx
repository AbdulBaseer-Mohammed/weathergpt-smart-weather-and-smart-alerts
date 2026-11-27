import { useEffect, useState } from 'react';
import { AlertOctagon, PhoneCall, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { plannerApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';

export function EmergencyPage() {
  const { activeLocation } = useWeather();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await plannerApi.emergency(activeLocation);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activeLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <AlertOctagon className="w-6 h-6 text-rose-400" />
            Emergency Ready Mode — {activeLocation}
          </h2>
          <p className="text-xs text-slate-400">
            High-visibility hazard status, official feed checks, and emergency preparedness checklist
          </p>
        </div>

        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/80 border border-rose-400/35 text-xs font-semibold text-rose-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-check Emergency Status
        </button>
      </div>

      {data && (
        <>
          <div
            className={`rounded-3xl p-6 border ${
              data.emergency_mode_recommended
                ? 'bg-rose-500/15 border-rose-500/50'
                : 'bg-emerald-500/10 border-emerald-400/30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {data.emergency_mode_recommended ? (
                  <ShieldAlert className="w-10 h-10 text-rose-300" />
                ) : (
                  <ShieldCheck className="w-10 h-10 text-emerald-300" />
                )}
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {data.emergency_mode_recommended
                      ? 'Elevated Hazard Readiness Active'
                      : 'Normal Conditions — Standby Readiness'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Overall Risk Score: {data.overall_score}/100 • Observed: {data.observed_at}
                  </p>
                </div>
              </div>
              <RiskBadge level={data.overall_risk} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Preparedness Checklist</h3>
              <ul className="space-y-2 text-xs text-slate-200">
                {data.checklist.map((item, idx) => (
                  <li key={idx} className="rounded-xl bg-slate-900/75 border border-slate-800 px-3.5 py-2.5">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-cyan-300" />
                Emergency Helpline Numbers (India)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {data.emergency_contacts_india.map((c) => (
                  <div key={c.number} className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
                    <p className="text-xs text-slate-400">{c.label}</p>
                    <p className="text-xl font-display font-bold text-cyan-300 mt-1">{c.number}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
