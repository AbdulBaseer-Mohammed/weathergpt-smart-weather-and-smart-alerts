const STYLES = {
  LOW: 'bg-[#E9F7EF] text-[#21865B] border-[#21865B]/30 dark:bg-emerald-950/50 dark:text-emerald-300',
  MODERATE: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300',
  HIGH: 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/50 dark:text-orange-300',
  SEVERE: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300',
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
