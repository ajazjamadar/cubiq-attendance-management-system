'use client';

import React from 'react';
import Link from 'next/link';
import { Compass, ArrowLeft, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50">
      <div className="max-w-md w-full glass-panel rounded-3xl p-8 text-center space-y-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-safety-500" />
        <div className="w-16 h-16 mx-auto rounded-2xl bg-safety-500/12 border border-safety-500/30 flex items-center justify-center text-safety-500">
          <Compass className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-safety-600 dark:text-safety-400">
            Error 404 • Out of Range
          </span>
          <h1 className="text-2xl font-extrabold text-storm-900 dark:text-white mt-1">
            Page Not Found
          </h1>
          <p className="text-xs text-storm-500 dark:text-storm-400 mt-2 leading-relaxed">
            The page or resource you requested is outside our system boundaries or has been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            <Home className="w-4 h-4" />
            Go to Home
          </Link>
          <button
            onClick={() => window.history.back()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-storm-100 dark:bg-matte-800 hover:bg-storm-200 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 rounded-xl text-xs font-semibold border border-storm-200 dark:border-white/10 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </button>
        </div>

        <div className="pt-4 border-t border-storm-200 dark:border-white/[0.08] text-[11px] text-storm-400 dark:text-storm-500">
          CUBIQ Attendance & Field Management Platform
        </div>
      </div>
    </div>
  );
}
