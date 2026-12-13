'use client';

import React, { useState } from 'react';
import { Database, CheckCircle2, ChevronRight, X, HardDrive } from 'lucide-react';
import { StorageDriverType } from '@/lib/db';

interface StorageModeBannerProps {
  mode: StorageDriverType;
}

export default function StorageModeBanner({ mode }: StorageModeBannerProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const isPostgres = mode === 'postgres_sql';
  const isSheets = mode === 'google_sheets';
  const isFile = mode === 'local_file';

  let title = 'Storage: Persistent Disk File Active';
  let subtitle = 'All records are saved immediately to data/cubic_database.json across restarts.';

  if (isPostgres) {
    title = 'Storage: PostgreSQL Connected';
    subtitle = 'All tables and records are actively managed in your SQL database.';
  } else if (isSheets) {
    title = 'Storage: Google Sheets Connected';
    subtitle = 'All rows are persisting directly into Google Sheets.';
  }

  return (
    <>
      <div className="px-4 py-2 border-b border-storm-200 dark:border-white/[0.08] bg-storm-100/80 dark:bg-matte-900/80 backdrop-blur-md text-xs flex items-center justify-between text-storm-800 dark:text-storm-200 transition-colors">
        <div className="flex items-center gap-2 max-w-4xl">
          {isPostgres || isSheets ? (
            <CheckCircle2 className="w-4 h-4 text-safety-500 shrink-0" />
          ) : (
            <HardDrive className="w-4 h-4 text-safety-500 shrink-0" />
          )}
          <span className="font-semibold">{title}</span>
          <span className="hidden sm:inline text-storm-500 dark:text-storm-400">• {subtitle}</span>
        </div>

        <div className="flex items-center gap-3">
          {isFile && (
            <button
              onClick={() => setShowDetails(true)}
              className="font-semibold text-safety-600 dark:text-safety-400 hover:underline flex items-center gap-0.5"
            >
              SQL Setup <ChevronRight className="w-3 h-3" />
            </button>
          )}
          <button
            onClick={() => setDismissed(true)}
            className="text-storm-400 hover:text-storm-800 dark:hover:text-white p-0.5"
            title="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showDetails && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[9999] flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-safety-500" />
                <h3 className="font-bold text-storm-900 dark:text-white">Database Configuration Guide</h3>
              </div>
              <button
                onClick={() => setShowDetails(false)}
                className="text-storm-400 hover:text-storm-700 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 text-sm text-storm-600 dark:text-storm-300 space-y-3">
              <p>
                To connect a production <strong>PostgreSQL database</strong>:
              </p>
              <ol className="list-decimal pl-5 space-y-2 text-xs text-storm-700 dark:text-storm-300 leading-relaxed">
                <li>
                  Provision a PostgreSQL instance (e.g., Neon or Vercel Postgres).
                </li>
                <li>
                  Configure <code>POSTGRES_URL</code> in your environment variables.
                </li>
                <li>
                  On boot, the application runs <code>CREATE TABLE IF NOT EXISTS</code> for all 5 tables and seeds initial data automatically.
                </li>
              </ol>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowDetails(false)}
                className="px-4 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-sm font-semibold transition"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
