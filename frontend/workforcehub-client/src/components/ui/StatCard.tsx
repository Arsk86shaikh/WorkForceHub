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
  positive: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  warning: 'text-amber-800 bg-amber-50 border-amber-200',
  neutral: 'text-[#64748B] bg-[#F8FAFC] border-[#E2E8F0]',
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
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium text-[#64748B]">{label}</div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#142D4E]">
          {icon}
        </div>
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2">
        <div className="tabular-nums text-2xl font-semibold tracking-tight text-[#172B4D]">
          {value}
        </div>
        {trend && (
          <span
            className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${TREND_CLASSES[trendTone]}`}
          >
            {trend}
          </span>
        )}
      </div>

      {helper && <p className="mt-1.5 text-xs text-[#64748B]">{helper}</p>}
    </Card>
  );
}
