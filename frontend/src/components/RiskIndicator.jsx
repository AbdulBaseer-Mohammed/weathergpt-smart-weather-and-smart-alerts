import { RiskBadge } from './RiskBadge';

export function RiskIndicator({ level = 'LOW', score = 0, label = 'Weather Risk', explanation }) {
  const barColor =
    level === 'SEVERE'
      ? 'bg-rose-500'
      : level === 'HIGH'
      ? 'bg-orange-500'
      : level === 'MODERATE'
      ? 'bg-amber-500'
      : 'bg-[#21865B]';

  return (
    <div className="wg-card rounded-2xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-[#183A30] dark:text-white">{label}</span>
        <RiskBadge level={level} />
      </div>
      <div className="w-full h-2 rounded-full bg-[#E9F7EF] dark:bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${score}%` }} />
      </div>
      {explanation && <p className="text-xs text-[#71827B] dark:text-slate-300">{explanation}</p>}
    </div>
  );
}
