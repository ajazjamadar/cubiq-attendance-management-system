import React from 'react';

export default function GlobalLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50 p-6">
      <div className="glass-panel rounded-3xl p-8 flex flex-col items-center gap-4 max-w-xs w-full text-center">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-2xl border-2 border-storm-200 dark:border-white/10 border-t-safety-500 animate-spin" />
          <img
            src="/logo.png"
            alt="CUBIQ"
            className="w-8 h-8 object-contain absolute rounded-lg"
          />
        </div>
        <div>
          <p className="text-sm font-bold text-storm-900 dark:text-white tracking-tight">
            Loading CUBIQ Workspace
          </p>
          <p className="text-xs text-storm-500 dark:text-storm-400 mt-1">
            Syncing site telemetry and attendance logs...
          </p>
        </div>
      </div>
    </div>
  );
}
