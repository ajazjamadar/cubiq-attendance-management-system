'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import Link from 'next/link';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Operational error encountered:', error);
    fetch('/api/errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'CLIENT',
        message: error.message || 'Unhandled route error',
        stack: error.stack,
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
      }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50">
      <div className="max-w-md w-full glass-panel rounded-3xl p-8 text-center space-y-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-safety-500" />
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/12 border border-red-500/30 flex items-center justify-center text-red-500">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-red-600 dark:text-red-400">
            System Error
          </span>
          <h1 className="text-2xl font-extrabold text-storm-900 dark:text-white mt-1">
            Something Went Wrong
          </h1>
          <p className="text-xs text-storm-500 dark:text-storm-400 mt-2 leading-relaxed">
            An unexpected error occurred during execution. Use the retry control below to recover.
          </p>
          {error.message && (
            <div className="mt-3 p-3 rounded-xl bg-storm-100 dark:bg-matte-850 border border-storm-200 dark:border-white/10 text-left font-mono text-[11px] text-storm-700 dark:text-storm-300 overflow-x-auto">
              {error.message}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-storm-100 dark:bg-matte-800 hover:bg-storm-200 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 rounded-xl text-xs font-semibold border border-storm-200 dark:border-white/10 transition"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
        </div>

        <div className="pt-4 border-t border-storm-200 dark:border-white/[0.08] text-[11px] text-storm-400 dark:text-storm-500">
          CUBIQ Attendance & Field Management Platform
        </div>
      </div>
    </div>
  );
}
