import React from 'react';

export default function AdministratorLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-lg bg-storm-200 dark:bg-matte-800" />
          <div className="h-4 w-96 max-w-full rounded-md bg-storm-200/70 dark:bg-matte-850" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-safety-500/20" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <div className="h-3 w-24 rounded bg-storm-200 dark:bg-matte-800" />
              <div className="h-9 w-9 rounded-xl bg-storm-200 dark:bg-matte-800" />
            </div>
            <div className="h-8 w-16 rounded bg-storm-200 dark:bg-matte-800" />
            <div className="h-3 w-32 rounded bg-storm-200/70 dark:bg-matte-850" />
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="h-5 w-52 rounded bg-storm-200 dark:bg-matte-800" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-12 w-full rounded-xl bg-storm-100 dark:bg-matte-850" />
        ))}
      </div>
    </div>
  );
}
