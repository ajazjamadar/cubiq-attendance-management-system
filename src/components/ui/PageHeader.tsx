import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export default function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className = '',
}: PageHeaderProps) {
  return (
    <header
      className={`workspace-page-header pb-4 sm:pb-6 border-b border-storm-200 dark:border-white/[0.08] flex flex-wrap items-start justify-between gap-4 ${className}`.trim()}
    >
      <div className="min-w-0 flex-1 basis-64 space-y-1">
        {eyebrow && (
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B83609] dark:text-[#FF773D]">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-[#F4F5F7]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-storm-600 dark:text-[#A3AAB7] max-w-2xl">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 max-w-full">
          {actions}
        </div>
      )}
    </header>
  );
}
