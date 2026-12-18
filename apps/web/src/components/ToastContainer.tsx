import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { dismissToast } from '../store/uiSlice.js';

export function ToastContainer() {
  const dispatch = useAppDispatch();
  const toasts = useAppSelector((s) => s.ui.toasts);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) => window.setTimeout(() => dispatch(dismissToast(t.id)), 4500));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts, dispatch]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const colors =
          toast.variant === 'success'
            ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-100'
            : toast.variant === 'error'
              ? 'border-rose-500/40 bg-rose-50 dark:bg-rose-950/90 text-rose-900 dark:text-rose-100'
              : toast.variant === 'warning'
                ? 'border-amber-500/40 bg-amber-50 dark:bg-amber-950/90 text-amber-900 dark:text-amber-100'
                : 'border-indigo-500/40 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';

        return (
          <div
            key={toast.id}
            role="alert"
            className={`rounded-xl border shadow-lg p-3.5 flex items-start gap-3 ${colors}`}
          >
            {toast.variant === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            ) : toast.variant === 'error' ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
            ) : (
              <Info className="h-5 w-5 shrink-0 text-indigo-500" />
            )}
            <div className="flex-1 text-sm">
              <p className="font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="text-xs opacity-85 mt-0.5">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dispatch(dismissToast(toast.id))}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
