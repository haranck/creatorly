import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function ToastNotification({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-4 top-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-[0_12px_32px_rgba(23,23,23,0.14)] transition-all ${
              isError
                ? 'border-[#fecaca] bg-[#FCFBF8] text-[#991b1b]'
                : 'border-[#242424] bg-[#171717] text-[#FCFBF8]'
            }`}
          >
            <Icon
              size={18}
              className={`mt-0.5 shrink-0 ${
                isError ? 'text-[#b91c1c]' : isSuccess ? 'text-[#E8DDCA]' : 'text-[#E8DDCA]'
              }`}
            />
            <div className="min-w-0 flex-1 text-sm font-medium leading-snug">{toast.message}</div>
            <button
              type="button"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Dismiss notification"
              className={`rounded p-0.5 transition-opacity hover:opacity-75 ${
                isError ? 'text-[#991b1b]' : 'text-[#E8DDCA]'
              }`}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
