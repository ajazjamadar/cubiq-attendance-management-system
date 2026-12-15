import React from 'react';

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  accent?: 'default' | 'success' | 'warning' | 'danger' | 'orange';
}

const iconToneClasses: Record<NonNullable<KpiCardProps['accent']>, string> = {
  default:
    'bg-storm-100 dark:bg-[#22262C] border-storm-200 dark:border-white/10 text-storm-700 dark:text-[#F4F5F7]',
  orange:
    'bg-safety-500/10 border-safety-500/30 text-[#B83609] dark:text-[#FF773D]',
  success:
    'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
  warning:
    'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
  danger:
    'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300',
};

export default function KpiCard({
  label,
  value,
  hint,
  icon,
  action,
  accent = 'default',
}: KpiCardProps) {
  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-storm-600 dark:text-[#A3AAB7]">
          {label}
        </span>
        {icon && (
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconToneClasses[accent]}`}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="workspace-kpi-value text-3xl sm:text-4xl font-extrabold tracking-tight text-storm-900 dark:text-[#F4F5F7]">
          {value}
        </span>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {hint && (
        <div className="text-xs text-storm-600 dark:text-[#A3AAB7] leading-snug">
          {hint}
        </div>
      )}
    </div>
  );
}
