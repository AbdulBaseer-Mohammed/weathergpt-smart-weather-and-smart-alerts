export function MetricCard({ icon: Icon, label, value, subtext, accent = 'green' }) {
  const iconBg =
    accent === 'sky'
      ? 'bg-[#DCEFFA] text-[#3799D0]'
      : accent === 'amber'
      ? 'bg-[#FEF4E0] text-[#B45309]'
      : accent === 'coral'
      ? 'bg-[#FEEAE5] text-[#E76F51]'
      : 'bg-[#EAF2ED] text-[#238B62]';

  return (
    <div className="wg-card wg-card-hover rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between min-h-[116px] bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64766C] dark:text-slate-400 truncate">
            {label}
          </p>
          <p className="mt-2 font-display text-xl sm:text-2xl font-extrabold text-[#193D31] dark:text-white ltr-keep tabular-nums leading-tight">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      {subtext ? (
        <p className="mt-2 text-[11px] font-medium text-[#64766C] dark:text-slate-400 truncate ltr-keep">
          {subtext}
        </p>
      ) : null}
    </div>
  );
}
