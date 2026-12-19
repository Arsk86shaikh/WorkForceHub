import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-[#E2E8F0]/90 bg-white shadow-[0_1px_3px_rgba(15,37,64,0.04),0_1px_2px_rgba(15,37,64,0.02)] dark:border-slate-800 dark:bg-[#111A2E] dark:shadow-none ${className}`}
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
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF2F6] px-5 py-4 dark:border-slate-800">
      <div>
        <h2 className="font-[var(--font-display)] text-[14px] font-bold tracking-[-0.015em] text-[#0F172A] dark:text-white">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
