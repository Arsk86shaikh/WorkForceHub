import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ message = 'Loading workspace data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#111A2E]">
      <Loader2 className="h-6 w-6 animate-spin text-[#0D9488] dark:text-teal-300" />
      <p className="mt-3 text-sm text-[#64748B] dark:text-slate-400">{message}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-[#111A2E]">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#64748B] dark:bg-slate-800 dark:text-slate-300">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#172B4D] dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#64748B] dark:text-slate-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" />
        <div>
          <div className="font-semibold">{title}</div>
          <div className="mt-0.5 text-xs">{message}</div>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
      <span>{message}</span>
    </div>
  );
}
