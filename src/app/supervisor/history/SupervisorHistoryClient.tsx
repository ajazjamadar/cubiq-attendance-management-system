'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { SiteLocation, AttendanceRecord } from '@/types';
import { calculateHoursWorked } from '@/lib/attendance-utils';
import CheckoutButton from '@/components/CheckoutButton';
import { isOpenShift } from '@/lib/shifts';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  Calendar,
  Search,
  Clock,
  Download,
  CalendarCheck,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface Props {
  locations: SiteLocation[];
  assignedLocation: SiteLocation | null;
  attendanceRecords: AttendanceRecord[];
}

const PAGE_SIZE = 12;

export default function SupervisorHistoryClient({
  assignedLocation,
  locations,
  attendanceRecords,
}: Props) {
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [dateFilter, statusFilter, searchTerm]);

  const filtered = useMemo(() => {
    return [...attendanceRecords].sort((a,b) => b.date.localeCompare(a.date) || b.check_in.localeCompare(a.check_in)).filter((rec) => {
      if (dateFilter && rec.date !== dateFilter) return false;
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'OPEN') {
          if (!isOpenShift(rec)) return false;
        } else if (rec.status !== statusFilter) {
          return false;
        }
      }
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        rec.name.toLowerCase().includes(q) ||
        rec.employee_id.toLowerCase().includes(q)
      );
    });
  }, [attendanceRecords, dateFilter, statusFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const hasFilters = Boolean(dateFilter || statusFilter !== 'ALL' || searchTerm.trim());

  const handleExportCsv = () => {
    const headers = [
      'Attendance ID',
      'Employee ID',
      'Worker Name',
      'Site',
      'Date',
      'Check-In',
      'Check-Out',
      'Hours Worked',
      'Status',
    ];
    const rows = filtered.map((r) => {
      const hrs = calculateHoursWorked(r.check_in, r.check_out);
      return [
        r.attendance_id,
        r.employee_id,
        `"${r.name.replace(/"/g, '""')}"`,
        `"${(r.location_name || assignedLocation?.location_name || '').replace(/"/g, '""')}"`,
        r.date,
        r.check_in,
        r.check_out || '-',
        `"${hrs.formatted}"`,
        r.status,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `site_attendance_history_${dateFilter || 'all'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance History"
        description={`Historical attendance records for ${assignedLocation?.location_name || 'your assigned site'}.`}
        actions={
          <Link href="/supervisor" className="btn-primary">
            <CalendarCheck className="w-4 h-4" />
            <span>Mark Today</span>
          </Link>
        }
      />

      <FilterBar
        actions={
          <>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setStatusFilter('ALL');
                  setSearchTerm('');
                }}
                className="btn-ghost"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </>
        }
      >
        <div className="flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7]" />
          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="control-input text-xs w-40"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="control-input text-xs min-w-[150px]"
        >
          <option value="ALL">All statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="HALF_DAY">Half day</option>
          <option value="OPEN">Open shift</option>
        </select>

        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
          <input
            type="text"
            aria-label="Search worker name or ID"
            placeholder="Search worker name or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="control-input w-full pl-10 pr-8 text-xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-storm-500 hover:text-storm-900 dark:hover:text-white p-1"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </FilterBar>

      {/* Attendance Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">Worker</th>
                <th className="px-4 py-3.5">Site</th>
                <th className="px-4 py-3.5">Check-in</th>
                <th className="px-4 py-3.5">Check-out</th>
                <th className="px-4 py-3.5">Hours</th>
                <th className="px-5 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    No attendance records match the current filter.
                  </td>
                </tr>
              ) : (
                paginated.map((rec) => {
                  const hrs = calculateHoursWorked(rec.check_in, rec.check_out);
                  const openShift = isOpenShift(rec);
                  const site = locations.find(site => site.location_name === rec.location_name) || assignedLocation;
                  return (
                    <tr
                      key={rec.attendance_id}
                      className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="px-5 py-4">
                        <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                          {rec.name}
                        </div>
                        <div className="text-xs font-mono text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                          {rec.employee_id} • {rec.date}
                        </div>
                        {openShift && site && (
                          <div className="mt-2">
                            <CheckoutButton record={rec} timezone={site.timezone} locationId={site.location_id} />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs text-storm-700 dark:text-[#C5CBD6]">
                        {rec.location_name || assignedLocation?.location_name || '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono font-semibold text-storm-900 dark:text-[#F4F5F7]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
                          {rec.check_in}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-700 dark:text-[#C5CBD6]">
                        {openShift ? 'Pending' : rec.check_out}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-xs font-mono text-storm-800 dark:text-[#F4F5F7]">
                        {hrs.formatted}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <StatusBadge status={openShift ? 'OPEN' : rec.status === 'CHECKED_IN' ? 'PRESENT' : rec.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
          Showing{' '}
          <strong className="text-storm-900 dark:text-[#F4F5F7]">
            {filtered.length === 0 ? 0 : startIndex + 1}
          </strong>
          –
          <strong className="text-storm-900 dark:text-[#F4F5F7]">
            {Math.min(startIndex + PAGE_SIZE, filtered.length)}
          </strong>{' '}
          of <strong className="text-storm-900 dark:text-[#F4F5F7]">{filtered.length}</strong> records
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <span className="text-xs font-mono font-semibold text-storm-700 dark:text-[#F4F5F7] px-2">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
