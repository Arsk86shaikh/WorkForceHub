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
  teal: 'border-[#0D9488]/25 bg-[#F0FDFA] text-[#0F766E]',
  navy: 'border-[#0F2540]/20 bg-[#0F2540]/[0.06] text-[#0F2540]',
  success: 'border-emerald-200/90 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200/90 bg-amber-50 text-amber-800',
  danger: 'border-rose-200/90 bg-rose-50 text-rose-700',
  info: 'border-sky-200/90 bg-sky-50 text-sky-700',
  neutral: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
};

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const DOT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'bg-[#0D9488]',
  navy: 'bg-[#0F2540]',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
  neutral: 'bg-[#64748B]',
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
