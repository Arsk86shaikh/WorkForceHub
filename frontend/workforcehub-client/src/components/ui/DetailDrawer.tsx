import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface DetailDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: DetailDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        className="flex-1 bg-[#142D4E]/40"
        onClick={onClose}
        aria-label="Close detail panel"
      />
      <aside className="flex h-full w-full max-w-xl flex-col border-l border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            {subtitle && (
              <div className="text-xs font-medium uppercase tracking-wide text-[#0D9488]">
                {subtitle}
              </div>
            )}
            <h2 className="mt-0.5 text-lg font-semibold text-[#172B4D]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}
