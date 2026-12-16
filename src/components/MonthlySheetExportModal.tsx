'use client';

import React, { useEffect, useMemo } from 'react';
import { X, Printer, Download } from 'lucide-react';
import { formatMinutesAsHHMM } from '@/lib/overtime-engine';

export interface BulkSheetExportRow {
  day: number;
  date: string;
  checkIn: string;
  checkOut: string;
  overtimeMinutes: number;
  status: string;
}

interface Props {
  employeeName: string;
  employeeId: string;
  locationName: string;
  selectedMonth: string; // YYYY-MM
  rows: BulkSheetExportRow[];
  onExportCsv: () => void;
  onClose: () => void;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map((v) => parseInt(v, 10));
  if (!y || !m) return ym;
  const d = new Date(y, m - 1, 1);
  return `${d.toLocaleString('en-US', { month: 'long' })} ${y}`;
}

export default function MonthlySheetExportModal({
  employeeName,
  employeeId,
  locationName,
  selectedMonth,
  rows,
  onExportCsv,
  onClose,
}: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const monthLabel = useMemo(() => formatMonthLabel(selectedMonth), [selectedMonth]);

  // Always pad or render full 31-day sheet (01..31) matching CUBIQ Monthly Attendance template
  const normalized31Rows = useMemo(() => {
    const map = new Map<number, BulkSheetExportRow>();
    rows.forEach((r) => map.set(r.day, r));
    const list: Array<{
      dayLabel: string;
      checkIn: string;
      checkOut: string;
      overtime: string;
    }> = [];

    for (let day = 1; day <= 31; day++) {
      const found = map.get(day);
      const isOff = !found || found.status === 'CLEAR';
      list.push({
        dayLabel: String(day).padStart(2, '0'),
        checkIn: isOff
          ? ''
          : found.status === 'ABSENT'
          ? 'ABSENT'
          : found.checkIn || '',
        checkOut: isOff
          ? ''
          : found.status === 'ABSENT'
          ? '-'
          : found.checkOut || '',
        overtime:
          isOff || found.overtimeMinutes <= 0
            ? ''
            : formatMinutesAsHHMM(found.overtimeMinutes),
      });
    }
    return list;
  }, [rows]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Monthly Attendance Sheet Export"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] max-h-[92vh] flex flex-col rounded-2xl bg-storm-100 dark:bg-matte-800 border border-storm-200 dark:border-white/[0.12] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Toolbar (hidden on print) */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-white dark:bg-matte-800 border-b border-storm-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7]">
              Bulk 31-Day Attendance Sheet
            </span>
            <span className="text-xs font-mono text-storm-600 dark:text-[#A3AAB7]">
              • {employeeId}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              className="btn-secondary min-h-[38px] px-3 py-1.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-primary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download Bulk Sheet (PDF)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white hover:bg-storm-100 dark:hover:bg-white/[0.06] transition"
              aria-label="Close bulk sheet preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Official A4 Monthly Attendance Document */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <article
            id="cubiq-monthly-sheet-doc"
            className="mx-auto w-full bg-white text-[#111827] shadow-md border border-[#CBD5E1] px-6 sm:px-9 py-6 sm:py-8"
          >
            {/* Brand Header */}
            <header className="flex items-center gap-3.5 pb-6">
              <img
                src="/brand/cubiq-symbol-light.svg"
                alt="CUBIQ Logo"
                className="h-11 w-11 object-contain shrink-0"
              />
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E4D7B] leading-tight">
                  Monthly Attendance
                </h1>
                <p className="text-xs font-medium text-[#4B5563]">
                  CUBIQ Interior &amp; Modular
                </p>
              </div>
            </header>

            {/* Employee Metadata Lines */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 pb-6 text-xs">
              <div className="flex items-baseline gap-2">
                <span className="text-[#374151] font-medium shrink-0">Employee name</span>
                <span className="flex-1 border-b border-[#CBD5E1] pb-0.5 font-semibold text-[#111827] px-1">
                  {employeeName}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[#374151] font-medium shrink-0">Month / year</span>
                <span className="flex-1 border-b border-[#CBD5E1] pb-0.5 font-semibold text-[#111827] px-1">
                  {monthLabel}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[#374151] font-medium shrink-0">Site / project</span>
                <span className="flex-1 border-b border-[#CBD5E1] pb-0.5 font-semibold text-[#111827] px-1">
                  {locationName}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[#374151] font-medium shrink-0">Employee ID</span>
                <span className="flex-1 border-b border-[#CBD5E1] pb-0.5 font-mono font-semibold text-[#111827] px-1">
                  {employeeId}
                </span>
              </div>
            </div>

            {/* Official 31-Row Sheet Table */}
            <table className="w-full border-collapse border border-[#CBD5E1] text-xs">
              <thead>
                <tr className="bg-[#0D4A78] text-white">
                  <th className="w-20 border border-[#0D4A78] py-2 px-3 text-center font-semibold">
                    Date
                  </th>
                  <th className="border border-[#0D4A78] py-2 px-3 text-left font-semibold">
                    Check-in Time
                  </th>
                  <th className="border border-[#0D4A78] py-2 px-3 text-left font-semibold">
                    Check-out Time
                  </th>
                  <th className="border border-[#0D4A78] py-2 px-3 text-left font-semibold">
                    Overtime Time
                  </th>
                </tr>
              </thead>
              <tbody>
                {normalized31Rows.map((row, i) => (
                  <tr key={row.dayLabel} className={i % 2 === 1 ? 'bg-[#F0F6FA]' : 'bg-white'}>
                    <td className="border border-[#D1DBE5] py-1.5 px-3 text-center font-mono font-semibold text-[#1E3A5F] bg-[#EAF2F8]/70">
                      {row.dayLabel}
                    </td>
                    <td className="border border-[#D1DBE5] py-1.5 px-3 font-mono text-[#111827]">
                      {row.checkIn}
                    </td>
                    <td className="border border-[#D1DBE5] py-1.5 px-3 font-mono text-[#111827]">
                      {row.checkOut}
                    </td>
                    <td className="border border-[#D1DBE5] py-1.5 px-3 font-mono text-[#111827]">
                      {row.overtime}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        </div>
      </div>
    </div>
  );
}
