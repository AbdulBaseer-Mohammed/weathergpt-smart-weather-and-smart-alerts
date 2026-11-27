import { Calendar, Clock, MapPin } from 'lucide-react';
import { RiskBadge } from './RiskBadge';

export function EventWeatherCard({ plan, actions }) {
  return (
    <div className="wg-card wg-card-hover rounded-3xl p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-base font-display font-bold text-[#183A30] dark:text-white">
              {plan.title}
            </h4>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E]">
              {plan.category}
            </span>
            {plan.last_risk_level && <RiskBadge level={plan.last_risk_level} />}
          </div>
          <p className="text-xs text-[#71827B] dark:text-slate-300 mt-1.5 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#21865B]" /> {plan.location_name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#21865B]" /> {plan.planned_date}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#21865B]" /> {plan.start_time}–{plan.end_time}
            </span>
          </p>
        </div>
        {actions}
      </div>

      <div className="rounded-2xl bg-[#F7FBF8] dark:bg-slate-900/65 border border-[#D9EAE0] dark:border-slate-700 px-3.5 py-2.5 text-xs">
        <span className="font-semibold text-[#183A30] dark:text-slate-100">
          Status: {plan.monitoring_status}
        </span>
        <span className="text-[#71827B] dark:text-slate-400"> • {plan.forecast_status}</span>
      </div>
    </div>
  );
}
