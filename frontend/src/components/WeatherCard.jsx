import { motion } from 'framer-motion';

export function WeatherCard({ title, value, subtitle, icon: Icon, badge, children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={`wg-card wg-card-hover rounded-3xl p-5 ${className}`}
    >
      {(title || Icon || badge) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <p className="text-xs font-semibold uppercase tracking-wider text-[#71827B] dark:text-slate-400">
                {title}
              </p>
            )}
            {value !== undefined && (
              <p className="mt-1.5 text-2xl font-display font-extrabold text-[#183A30] dark:text-white truncate">
                {value}
              </p>
            )}
            {subtitle && (
              <p className="mt-1 text-xs text-[#71827B] dark:text-slate-400 truncate">{subtitle}</p>
            )}
          </div>
          {badge}
          {Icon && (
            <div className="p-2.5 rounded-2xl bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E] shrink-0">
              <Icon className="w-5 h-5" />
            </div>
          )}
        </div>
      )}
      {children}
    </motion.div>
  );
}
