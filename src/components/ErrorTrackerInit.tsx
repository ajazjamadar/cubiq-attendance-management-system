'use client';

import { useEffect } from 'react';

export default function ErrorTrackerInit() {
  useEffect(() => {
    const sendError = (message: string, stack?: string) => {
      fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'CLIENT',
          message,
          stack,
          path: window.location.pathname,
        }),
        keepalive: true,
      }).catch(() => {});
    };

    const handleWindowError = (event: ErrorEvent) => {
      sendError(event.message || 'Uncaught client error', event.error?.stack);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
      const stack = reason instanceof Error ? reason.stack : undefined;
      sendError(msg, stack);
    };

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return null;
}
