import type { ReactNode } from 'react';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: ReactNode;
  trend?: string;
  trendTone?: 'positive' | 'warning' | 'neutral';
}

const TREND_CLASSES = {
  positive:
    'text-emerald-700 bg-emerald-50 border-emerald-200/90 dark:text-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-400/35',
  warning:
    'text-amber-800 bg-amber-50 border-amber-200/90 dark:text-amber-200 dark:bg-amber-500/15 dark:border-amber-400/35',
  neutral:
    'text-[#475569] bg-[#F6F8FB] border-[#E2E8F0] dark:text-slate-300 dark:bg-slate-800 dark:border-slate-700',
};

export function StatCard({
  label,
  value,
  helper,
  icon,
  trend,
  trendTone = 'neutral',
}: StatCardProps) {
  return (
    <Card className="group p-5 transition-all duration-150 hover:border-[#0D9488]/30 hover:shadow-[0_4px_14px_rgba(15,37,64,0.06)] dark:hover:border-teal-400/40">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-semibold tracking-[0.01em] text-[#64748B] dark:text-slate-400">
          {label}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] text-[#0F2540] transition-colors group-hover:border-[#0D9488]/25 group-hover:bg-[#F0FDFA] group-hover:text-[#0D9488] dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300 dark:group-hover:border-teal-400/40 dark:group-hover:bg-teal-500/15">
          {icon}
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <div className="tabular-nums font-[var(--font-display)] text-2xl font-bold tracking-[-0.025em] text-[#0F172A] dark:text-white">
          {value}
        </div>
        {trend && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TREND_CLASSES[trendTone]}`}
          >
            {trend}
          </span>
        )}
      </div>

      {helper && <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">{helper}</p>}
    </Card>
  );
}
