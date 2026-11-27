import { Check } from 'lucide-react';

export function PremiumFeatureCard({ icon: Icon, title, description, tier = 'Premium' }) {
  return (
    <div className="wg-card wg-card-hover rounded-3xl p-5 flex flex-col justify-between gap-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="p-2.5 rounded-2xl bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E]">
            {Icon ? <Icon className="w-5 h-5" /> : <Check className="w-5 h-5" />}
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF5FC] dark:bg-[#152B38] text-[#183A30] dark:text-[#75C8EA] border border-[#75C8EA]/40">
            {tier}
          </span>
        </div>
        <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white">{title}</h3>
        <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
