import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,45,78,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function CardHeader({ title, description, action }: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-[#172B4D]">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-[#64748B]">{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
