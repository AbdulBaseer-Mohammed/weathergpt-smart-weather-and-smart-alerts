import {
  Activity,
  BellRing,
  Bot,
  CheckCircle2,
  CloudSun,
  Cpu,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

const AGENT_META = [
  {
    name: 'LangGraph Orchestrator',
    role: 'Intent, Timeframe & Agent Routing',
    icon: Cpu,
  },
  {
    name: 'Weather Agent',
    role: 'Open-Meteo Live & Forecast Telemetry',
    icon: CloudSun,
  },
  {
    name: 'Risk Analysis Agent',
    role: 'Deterministic Multi-Factor Risk Scoring',
    icon: ShieldAlert,
  },
  {
    name: 'Smart Alert Agent',
    role: 'IMD / NDMA Feeds & Threshold Check',
    icon: BellRing,
  },
  {
    name: 'Advisory Agent',
    role: 'Grounded Multilingual Guidance',
    icon: Sparkles,
  },
];

export function AgentActivityPanel({ trace = [], isRunning = false, activeStageLabel = '' }) {
  const traceMap = new Map(trace.map((item) => [item.agent, item]));

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">AI Agent Activity Panel</h3>
            <p className="text-xs text-slate-400">LangGraph Hybrid Multi-Agent Pipeline</p>
          </div>
        </div>
        {isRunning ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-2.5 py-1 rounded-full">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Running
          </span>
        ) : trace.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 rounded-full">
            <Activity className="w-3.5 h-3.5" />
            Verified Run
          </span>
        ) : (
          <span className="text-xs text-slate-400">Standby</span>
        )}
      </div>

      {isRunning && activeStageLabel && (
        <div className="rounded-xl bg-blue-500/10 border border-blue-400/25 px-3 py-2 text-xs text-blue-200 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-cyan-300" />
          <span>{activeStageLabel}</span>
        </div>
      )}

      <div className="space-y-2">
        {AGENT_META.map((meta) => {
          const Icon = meta.icon;
          const record = traceMap.get(meta.name);
          const completed = record?.status === 'completed';
          const degraded = record?.status === 'degraded';

          return (
            <div
              key={meta.name}
              className={`rounded-xl border p-3 transition-all ${
                completed
                  ? 'bg-slate-900/70 border-cyan-500/30'
                  : degraded
                  ? 'bg-rose-950/30 border-rose-500/35'
                  : 'bg-slate-950/40 border-slate-800/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg ${
                      completed
                        ? 'bg-cyan-500/15 text-cyan-300'
                        : degraded
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-white">{meta.name}</span>
                      {record && (
                        <span className="text-[11px] text-cyan-300/90 font-mono">
                          {record.duration_ms}ms
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{record?.stage || meta.role}</p>
                    {record?.summary && (
                      <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">
                        {record.summary}
                      </p>
                    )}
                  </div>
                </div>
                {completed && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
                {!record && isRunning && (
                  <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin shrink-0 mt-0.5" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
