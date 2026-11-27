import { motion } from 'framer-motion';

export function MetricCard({ icon: Icon, label, value, subtext, accent = 'cyan' }) {
  const accentColors = {
    cyan: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/20',
    blue: 'text-blue-300 bg-blue-500/10 border-blue-400/20',
    amber: 'text-amber-300 bg-amber-500/10 border-amber-400/20',
    emerald: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/20',
    violet: 'text-violet-300 bg-violet-500/10 border-violet-400/20',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="glass-card glass-card-hover rounded-2xl p-4 flex items-start justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-slate-400 font-medium">{label}</p>
        <p className="mt-1.5 text-2xl font-display font-bold text-white truncate">{value}</p>
        {subtext && <p className="mt-1 text-xs text-slate-400 truncate">{subtext}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-xl border shrink-0 ${accentColors[accent] || accentColors.cyan}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </motion.div>
  );
}
