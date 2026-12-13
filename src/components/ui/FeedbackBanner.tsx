import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface FeedbackBannerProps {
  type: 'success' | 'error';
  message: string;
  details?: string;
  onDismiss?: () => void;
}

export default function FeedbackBanner({
  type,
  message,
  details,
  onDismiss,
}: FeedbackBannerProps) {
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
        type === 'success'
          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
          : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-500/35 text-red-900 dark:text-red-200'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold">{message}</p>
          {details && (
            <p className="text-xs mt-1 font-mono opacity-90 break-words">{details}</p>
          )}
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
