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
  teal: 'border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0F766E]',
  navy: 'border-[#142D4E]/25 bg-[#142D4E]/10 text-[#142D4E]',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
  info: 'border-sky-200 bg-sky-50 text-sky-700',
  neutral: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]',
};

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const DOT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'bg-[#0D9488]',
  navy: 'bg-[#142D4E]',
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
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}
