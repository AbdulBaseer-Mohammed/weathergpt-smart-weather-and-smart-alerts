const STYLES = {
  LOW: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  MODERATE: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  HIGH: 'bg-orange-500/20 text-orange-300 border-orange-400/45',
  SEVERE: 'bg-rose-500/20 text-rose-300 border-rose-400/50 animate-pulse',
};

export function RiskBadge({ level = 'LOW', className = '' }) {
  const normalized = String(level).toUpperCase();
  const style = STYLES[normalized] || STYLES.LOW;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide border ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {normalized}
    </span>
  );
}
