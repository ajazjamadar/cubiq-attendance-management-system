import React from 'react';

export type StatusVariant =
  | 'PRESENT'
  | 'CHECKED_IN'
  | 'LATE'
  | 'HALF_DAY'
  | 'ABSENT'
  | 'PENDING'
  | 'MISSING'
  | 'OPEN'
  | 'COMPLETED'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'VERIFIED'
  | 'INFO';

const badgeStyles: Record<StatusVariant, string> = {
  PRESENT:
    'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  VERIFIED:
    'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  ACTIVE:
    'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  COMPLETED:
    'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  CHECKED_IN:
    'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30',
  OPEN:
    'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30',
  LATE:
    'bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/35',
  HALF_DAY:
    'bg-safety-500/12 text-[#9A2E07] dark:text-[#FFA075] border-safety-500/35',
  PENDING:
    'bg-safety-500/12 text-[#9A2E07] dark:text-[#FFA075] border-safety-500/35',
  ABSENT:
    'bg-red-500/12 text-red-800 dark:text-red-300 border-red-500/30',
  MISSING:
    'bg-red-500/12 text-red-800 dark:text-red-300 border-red-500/30',
  INACTIVE:
    'bg-storm-200/80 dark:bg-white/[0.08] text-storm-700 dark:text-[#A3AAB7] border-storm-300 dark:border-white/15',
  INFO:
    'bg-storm-100 dark:bg-[#22262C] text-storm-700 dark:text-[#F4F5F7] border-storm-200 dark:border-white/10',
};

const dotColors: Record<StatusVariant, string> = {
  PRESENT: 'bg-emerald-600 dark:bg-emerald-400',
  VERIFIED: 'bg-emerald-600 dark:bg-emerald-400',
  ACTIVE: 'bg-emerald-600 dark:bg-emerald-400',
  COMPLETED: 'bg-emerald-600 dark:bg-emerald-400',
  CHECKED_IN: 'bg-sky-600 dark:bg-sky-400',
  OPEN: 'bg-sky-600 dark:bg-sky-400',
  LATE: 'bg-amber-600 dark:bg-amber-400',
  HALF_DAY: 'bg-[#C2410C] dark:bg-[#FF773D]',
  PENDING: 'bg-[#C2410C] dark:bg-[#FF773D]',
  ABSENT: 'bg-red-600 dark:bg-red-400',
  MISSING: 'bg-red-600 dark:bg-red-400',
  INACTIVE: 'bg-storm-500 dark:bg-storm-400',
  INFO: 'bg-storm-500 dark:bg-storm-400',
};

const labelText: Record<StatusVariant, string> = {
  PRESENT: 'Present',
  VERIFIED: 'Verified',
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  CHECKED_IN: 'Checked in',
  OPEN: 'Open shift',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  PENDING: 'Pending',
  ABSENT: 'Absent',
  MISSING: 'Missing check-in',
  INACTIVE: 'Inactive',
  INFO: 'Info',
};

export default function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const key = (status?.toUpperCase() in badgeStyles
    ? status.toUpperCase()
    : 'INFO') as StatusVariant;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${badgeStyles[key]}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${dotColors[key]}`} />
      <span>{label || labelText[key] || status}</span>
    </span>
  );
}
