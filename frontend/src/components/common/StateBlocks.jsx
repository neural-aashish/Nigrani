import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading records...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center border border-slate-200 bg-white px-6 py-12 text-center rounded-[4px]"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-slate-700">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="border border-red-200 bg-red-50/70 p-5 rounded-[4px] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-[#991B1B]">{title}</h3>
          {message ? <p className="mt-1 text-sm text-red-800">{message}</p> : null}
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-[4px] border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-red-50 transition-colors cursor-pointer"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title = 'No records found', description }) {
  return (
    <div className="border border-slate-200 bg-white px-6 py-10 text-center rounded-[4px]">
      <Inbox className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      {description ? <p className="mt-1 text-sm text-slate-600">{description}</p> : null}
    </div>
  );
}
