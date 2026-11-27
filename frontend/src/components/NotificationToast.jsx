import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, X } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from './RiskBadge';

export function NotificationToast() {
  const { toasts, dismissToast } = useWeather();

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.96 }}
            className="pointer-events-auto wg-card rounded-2xl p-4 shadow-elevated border-[#21865B]/30"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-[#E9F7EF] text-[#21865B] shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-[#183A30] dark:text-white truncate">
                      {toast.title}
                    </h4>
                    {toast.severity && <RiskBadge level={toast.severity} />}
                  </div>
                  <p className="mt-1 text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">
                    {toast.message}
                  </p>
                </div>
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="text-[#71827B] hover:text-[#183A30] dark:hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
