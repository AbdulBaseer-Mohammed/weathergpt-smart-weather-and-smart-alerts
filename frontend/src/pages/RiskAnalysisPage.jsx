import { Info, ShieldAlert } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';
import { RiskRadarChart } from '../charts/RiskRadarChart';

export function RiskAnalysisPage() {
  const { riskAnalysis, loadingWeather } = useWeather();

  if (loadingWeather && !riskAnalysis) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">Computing risk analysis...</div>;
  }

  if (!riskAnalysis) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">No risk data available yet.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Weather Risk Analysis — {riskAnalysis.location_name}
          </h2>
          <p className="text-xs text-slate-400">
            Calculated at {new Date(riskAnalysis.calculated_at).toLocaleString()} • Source: {riskAnalysis.source}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">Overall Risk:</span>
          <RiskBadge level={riskAnalysis.overall_level} />
        </div>
      </div>

      {/* Mandatory Transparency Disclaimer */}
      <div className="rounded-2xl bg-blue-500/10 border border-blue-400/30 p-4 flex items-start gap-3 text-xs text-blue-100">
        <Info className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
        <p>{riskAnalysis.disclaimer}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Overall & Radar */}
        <div className="glass-card rounded-3xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-300" />
              Multi-Hazard Risk Profile
            </h3>
            <p className="mt-2 text-3xl font-display font-bold text-white">
              {riskAnalysis.overall_score}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </p>
          </div>
          <RiskRadarChart risks={riskAnalysis.risks} />
        </div>

        {/* 4 Individual Risk Cards */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {riskAnalysis.risks.map((risk) => (
            <div key={risk.risk_type} className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-white">{risk.risk_type}</h4>
                <RiskBadge level={risk.level} />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Risk Score</span>
                  <span className="text-white font-semibold">{risk.score} / 100</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                    style={{ width: `${risk.score}%` }}
                  />
                </div>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">{risk.explanation}</p>

              <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-1.5 text-xs">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Contributing Factors
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                  {risk.contributing_factors.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(risk.measurements || {}).map(([k, v]) => (
                  <span
                    key={k}
                    className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-cyan-200 font-mono"
                  >
                    {k}: {String(v)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
