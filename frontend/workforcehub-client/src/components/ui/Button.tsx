import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'navy' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0D9488] text-white hover:bg-[#0F766E] border border-[#0D9488] shadow-xs',
  secondary:
    'bg-white text-[#172B4D] hover:bg-[#F8FAFC] border border-[#E2E8F0] shadow-xs',
  navy: 'bg-[#142D4E] text-white hover:bg-[#0F233D] border border-[#142D4E] shadow-xs',
  ghost: 'bg-transparent text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D] border border-transparent',
  danger: 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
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
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
