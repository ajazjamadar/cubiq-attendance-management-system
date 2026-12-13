import React from 'react';

interface FilterBarProps {
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export default function FilterBar({ children, actions, className = '' }: FilterBarProps) {
  return (
    <div
      className={`glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
        {children}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {actions}
        </div>
      )}
    </div>
  );
}
