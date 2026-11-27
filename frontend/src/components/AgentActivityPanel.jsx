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
  { name: 'LangGraph Orchestrator', role: 'Intent, Timeframe & Agent Routing', icon: Cpu },
  { name: 'Weather Agent', role: 'Open-Meteo Live & Forecast Telemetry', icon: CloudSun },
  { name: 'Risk Analysis Agent', role: 'Deterministic Multi-Factor Risk Scoring', icon: ShieldAlert },
  { name: 'Smart Alert Agent', role: 'IMD / NDMA Feeds & Threshold Check', icon: BellRing },
  { name: 'Advisory Agent', role: 'Grounded Multilingual Guidance', icon: Sparkles },
];

export function AgentActivityPanel({ trace = [], isRunning = false, activeStageLabel = '' }) {
  const traceMap = new Map(trace.map((item) => [item.agent, item]));

  return (
    <div className="wg-card rounded-3xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E]">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white">
              AI Agent Activity Panel
            </h3>
            <p className="text-xs text-[#71827B] dark:text-slate-400">
              LangGraph Hybrid Multi-Agent Pipeline
            </p>
          </div>
        </div>
        {isRunning ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21865B] bg-[#E9F7EF] px-2.5 py-1 rounded-full">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Running
          </span>
        ) : trace.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21865B] bg-[#E9F7EF] px-2.5 py-1 rounded-full">
            <Activity className="w-3.5 h-3.5" />
            Verified Run
          </span>
        ) : (
          <span className="text-xs text-[#71827B] dark:text-slate-400">Standby</span>
        )}
      </div>

      {isRunning && activeStageLabel && (
        <div className="rounded-xl bg-[#EAF5FC] dark:bg-[#152B38] border border-[#75C8EA]/40 px-3 py-2 text-xs text-[#183A30] dark:text-slate-100 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#21865B]" />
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
              className={`rounded-2xl border p-3 transition-all ${
                completed
                  ? 'bg-[#F7FBF8] dark:bg-[#142923] border-[#21865B]/35'
                  : degraded
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300'
                  : 'bg-white dark:bg-slate-900/50 border-[#D9EAE0] dark:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg ${
                      completed
                        ? 'bg-[#E9F7EF] text-[#21865B] dark:bg-[#16362C] dark:text-[#34B37E]'
                        : degraded
                        ? 'bg-rose-100 text-rose-600'
                        : 'bg-[#EAF5FC] text-[#71827B] dark:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#183A30] dark:text-white">
                        {meta.name}
                      </span>
                      {record && (
                        <span className="text-[11px] text-[#21865B] dark:text-[#75C8EA] font-mono font-semibold">
                          {record.duration_ms}ms
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#71827B] dark:text-slate-400">
                      {record?.stage || meta.role}
                    </p>
                    {record?.summary && (
                      <p className="mt-1.5 text-xs text-[#183A30] dark:text-slate-200 leading-relaxed">
                        {record.summary}
                      </p>
                    )}
                  </div>
                </div>
                {completed && <CheckCircle2 className="w-4 h-4 text-[#21865B] shrink-0 mt-0.5" />}
                {!record && isRunning && (
                  <Loader2 className="w-3.5 h-3.5 text-[#71827B] animate-spin shrink-0 mt-0.5" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
