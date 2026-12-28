import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const variantStyles: Record<ToastMessage['variant'], { border: string; icon: ReactNode }> = {
  info: {
    border: 'border-neutral-200',
    icon: <Info className="h-4 w-4 shrink-0 text-neutral-600" />,
  },
  success: {
    border: 'border-emerald-200',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />,
  },
  warning: {
    border: 'border-amber-200',
    icon: <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600" />,
  },
  error: {
    border: 'border-red-200',
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />,
  },
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const style = variantStyles[toast.variant];
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-lg border bg-white px-3.5 py-3 shadow-md ${style.border}`}
          >
            <div className="mt-0.5">{style.icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-neutral-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-neutral-600 break-words">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
