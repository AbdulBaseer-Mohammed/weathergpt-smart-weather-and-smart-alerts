import { motion } from 'framer-motion';

export function MetricCard({ icon: Icon, label, value, subtext, accent = 'green' }) {
  const accentColors = {
    green: 'text-[#21865B] bg-[#E9F7EF] border-[#21865B]/20 dark:bg-[#16362C] dark:text-[#34B37E]',
    cyan: 'text-[#0284c7] bg-[#EAF5FC] border-[#75C8EA]/40 dark:bg-[#152B38] dark:text-[#75C8EA]',
    blue: 'text-[#0369a1] bg-[#EAF5FC] border-[#75C8EA]/40 dark:bg-[#152B38] dark:text-[#75C8EA]',
    amber: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700/40',
    emerald: 'text-[#21865B] bg-[#E9F7EF] border-[#21865B]/25 dark:bg-[#16362C] dark:text-[#34B37E]',
    violet: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-700/40',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="wg-card wg-card-hover rounded-2xl p-4 flex items-start justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wider text-[#71827B] dark:text-slate-400 font-semibold">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-display font-extrabold text-[#183A30] dark:text-white truncate">
          {value}
        </p>
        {subtext && <p className="mt-1 text-xs text-[#71827B] dark:text-slate-400 truncate">{subtext}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-xl border shrink-0 ${accentColors[accent] || accentColors.green}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </motion.div>
  );
}
