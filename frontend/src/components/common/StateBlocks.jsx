import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

export function LoadingState({ label = 'Loading records...' }) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="border border-[#DCE7E0] bg-white p-6 rounded-[4px] space-y-4"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <Loader2 className="h-4 w-4 animate-spin text-[#047857]" aria-hidden="true" />
          <p className="text-sm font-medium text-[#092218]">{label}</p>
        </div>
        {isSlow ? (
          <p className="pl-7 text-xs text-[#435A4F]">
            Still waiting for backend response — cold starts or restarts may take up to 20s before timing out.
          </p>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3" aria-hidden="true">
        <div className="h-16 rounded-[3px] skeleton-sweep sm:col-span-2" />
        <div className="h-16 rounded-[3px] skeleton-sweep" />
        <div className="h-10 rounded-[3px] skeleton-sweep" />
        <div className="h-10 rounded-[3px] skeleton-sweep sm:col-span-2" />
      </div>
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="border border-red-200 bg-red-50/80 p-5 rounded-[4px] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-[#991B1B]">{title}</h3>
          {message ? <p className="mt-1 text-sm text-red-900">{message}</p> : null}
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
    <div className="border border-[#DCE7E0] bg-white px-6 py-10 text-center rounded-[4px]">
      <Inbox className="mx-auto h-6 w-6 text-[#435A4F]" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-[#092218]">{title}</h3>
      {description ? <p className="mt-1 text-sm text-[#435A4F]">{description}</p> : null}
    </div>
  );
}
