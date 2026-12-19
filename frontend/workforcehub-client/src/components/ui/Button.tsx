import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'navy' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0D9488] text-white hover:bg-[#0F766E] border border-[#0D9488] shadow-[0_1px_2px_rgba(13,148,136,0.25)] hover:shadow-[0_4px_12px_rgba(13,148,136,0.22)]',
  secondary:
    'bg-white text-[#0F2540] hover:bg-[#F6F8FB] hover:border-[#CBD5E1] border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,37,64,0.04)] dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-700 dark:hover:border-slate-600',
  navy:
    'bg-[#0F2540] text-white hover:bg-[#163254] border border-[#0F2540] shadow-[0_1px_2px_rgba(15,37,64,0.22)] dark:bg-sky-600 dark:border-sky-500 dark:hover:bg-sky-500',
  ghost:
    'bg-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] border border-transparent dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
  danger:
    'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-400/35 dark:hover:bg-rose-500/25',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-4.5 py-2.5 text-[13px]',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold tracking-[-0.005em] transition-all duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
