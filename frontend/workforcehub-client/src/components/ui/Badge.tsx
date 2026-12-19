import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'teal'
  | 'navy'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'border-[#0D9488]/25 bg-[#F0FDFA] text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200',
  navy: 'border-[#0F2540]/20 bg-[#0F2540]/[0.06] text-[#0F2540] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
  success: 'border-emerald-200/90 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200',
  warning: 'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200',
  danger: 'border-rose-200/90 bg-rose-50 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200',
  info: 'border-sky-200/90 bg-sky-50 text-sky-700 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
  neutral: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200',
};

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const DOT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'bg-[#0D9488] dark:bg-teal-300',
  navy: 'bg-[#0F2540] dark:bg-sky-300',
  success: 'bg-emerald-500 dark:bg-emerald-300',
  warning: 'bg-amber-500 dark:bg-amber-300',
  danger: 'bg-rose-500 dark:bg-rose-300',
  info: 'bg-sky-500 dark:bg-sky-300',
  neutral: 'bg-[#64748B] dark:bg-slate-400',
};

export function Badge({
  variant = 'neutral',
  dot = false,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}
