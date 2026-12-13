'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Employee, AttendanceRecord, SiteLocation } from '@/types';
import { calculateEmployeePayroll, EmployeePayroll } from '@/lib/payroll';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import KpiCard from '@/components/ui/KpiCard';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  Banknote,
  Calendar,
  Clock,
  Download,
  Search,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  X,
  Printer,
  ArrowRight,
  CalendarCheck,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  siteLocations?: SiteLocation[];
}

export default function PayrollManagerClient({
  employees,
  attendanceRecords,
  siteLocations = [],
}: Props) {
  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [standardWorkingDays, setStandardWorkingDays] = useState<number>(26);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [customPayMap, setCustomPayMap] = useState<Record<string, number>>({});
  const [selectedPayslip, setSelectedPayslip] = useState<EmployeePayroll | null>(null);

  const locations = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((emp) => {
      if (emp.location_name) set.add(emp.location_name);
    });
    return Array.from(set);
  }, [employees]);

  const monthRecords = useMemo(() => {
    return attendanceRecords.filter((r) => r.date.startsWith(selectedMonth));
  }, [attendanceRecords, selectedMonth]);

  // Real unresolved issues in selected pay period
  const empLocationMap = useMemo(() => {
    const m = new Map<string, SiteLocation>();
    employees.forEach((emp) => {
      const site = siteLocations.find((l) => l.location_id === emp.location_id);
      if (site) m.set(emp.employee_id, site);
    });
    return m;
  }, [employees, siteLocations]);

  const unresolvedIssues = useMemo(() => {
    return monthRecords.filter((r) => {
      const site = empLocationMap.get(r.employee_id);
      const locName = site?.location_name || r.location_name;
      if (locationFilter !== 'ALL' && locName !== locationFilter) {
        return false;
      }
      const missingCheckout = r.status !== 'ABSENT' && (!r.check_out || r.check_out === '-');
      const isLateOrHalf = r.status === 'LATE' || r.status === 'HALF_DAY';
      return missingCheckout || isLateOrHalf;
    });
  }, [monthRecords, locationFilter, empLocationMap]);

  const allPayrolls = useMemo(() => {
    const recordsByEmp = new Map<string, AttendanceRecord[]>();
    monthRecords.forEach((r) => {
      const list = recordsByEmp.get(r.employee_id) || [];
      list.push(r);
      recordsByEmp.set(r.employee_id, list);
    });

    return employees.map((emp) => {
      const empRecords = recordsByEmp.get(emp.employee_id) || [];
      const overridePay = customPayMap[emp.employee_id];
      const siteLoc = siteLocations.find((l) => l.location_id === emp.location_id);
      return calculateEmployeePayroll(emp, empRecords, overridePay, standardWorkingDays, siteLoc);
    });
  }, [employees, monthRecords, standardWorkingDays, customPayMap, siteLocations]);

  const filteredPayrolls = useMemo(() => {
    return allPayrolls.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.designation.toLowerCase().includes(searchTerm.toLowerCase());
      const matchLoc = locationFilter === 'ALL' || p.locationName === locationFilter;
      return matchSearch && matchLoc;
    });
  }, [allPayrolls, searchTerm, locationFilter]);

  const summaryTotals = useMemo(() => {
    let totalNet = 0;
    let totalHours = 0;
    let totalFullDays = 0;
    let totalHalfDays = 0;
    let totalLeaves = 0;

    filteredPayrolls.forEach((p) => {
      totalNet += p.netSalary;
      totalHours += p.hoursWorked;
      totalFullDays += p.fullDays;
      totalHalfDays += p.halfDays;
      totalLeaves += p.leavesTaken;
    });

    return {
      totalNet,
      totalHours: parseFloat(totalHours.toFixed(1)),
      totalFullDays,
      totalHalfDays,
      totalLeaves,
      employeeCount: filteredPayrolls.length,
    };
  }, [filteredPayrolls]);

  const handleCustomPayChange = (employeeId: string, val: string) => {
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      setCustomPayMap((prev) => ({ ...prev, [employeeId]: num }));
    } else if (val === '') {
      setCustomPayMap((prev) => {
        const copy = { ...prev };
        delete copy[employeeId];
        return copy;
      });
    }
  };

  const handleExportPayrollCsv = () => {
    const headers = [
      'Employee ID',
      'Employee Name',
      'Designation',
      'Site Location',
      'Month',
      'Monthly Pay (Base)',
      'Hours Worked',
      'Full Days',
      'Half Days',
      'Leaves Taken (Auto)',
      'Standard Working Days',
      'Daily Rate (INR)',
      'Payable Days',
      'Leave & Half-Day Deductions (INR)',
      'Net Salary (INR)',
    ];

    const rows = filteredPayrolls.map((p) => [
      p.employeeId,
      `"${p.name}"`,
      `"${p.designation}"`,
      `"${p.locationName}"`,
      selectedMonth,
      p.monthlyPay,
      p.hoursWorked,
      p.fullDays,
      p.halfDays,
      p.leavesTaken,
      p.standardWorkingDays,
      p.dailyRate,
      p.payableDays,
      p.leaveDeductions,
      p.netSalary,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cubiq_payroll_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const hasFilters = Boolean(searchTerm.trim()) || locationFilter !== 'ALL';

  return (
    <div className="space-y-6">
      {/* 1. Page Title and Pay Period */}
      <PageHeader
        title="Payroll"
        description="Compute monthly pay from verified attendance hours, half days, and leaves."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="payroll-period"
                className="text-xs font-semibold text-storm-600 dark:text-[#A3AAB7] flex items-center gap-1.5"
              >
                <Calendar className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D]" />
                <span>Pay period</span>
              </label>
              <input
                id="payroll-period"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="control-input text-xs font-semibold"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="working-days"
                className="text-xs font-semibold text-storm-600 dark:text-[#A3AAB7]"
              >
                Working days
              </label>
              <input
                id="working-days"
                type="number"
                min={1}
                max={31}
                value={standardWorkingDays}
                onChange={(e) => setStandardWorkingDays(parseInt(e.target.value, 10) || 26)}
                className="control-input w-20 text-xs font-mono font-semibold text-center"
              />
            </div>
          </div>
        }
      />

      {/* 2. Totals & Unresolved Issues */}
      <section aria-label="Payroll totals">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <KpiCard
            label="Total net payroll"
            value={`₹${summaryTotals.totalNet.toLocaleString('en-IN')}`}
            hint={`Calculated for ${summaryTotals.employeeCount} workers`}
            icon={<Banknote className="w-4 h-4" />}
            accent="orange"
          />
          <KpiCard
            label="Hours worked"
            value={`${summaryTotals.totalHours}h`}
            hint="Verified shift timestamps"
            icon={<Clock className="w-4 h-4" />}
          />
          <KpiCard
            label="Shift breakdown"
            value={`${summaryTotals.totalFullDays}F / ${summaryTotals.totalHalfDays}H`}
            hint={`${summaryTotals.totalLeaves} auto-deducted leave day(s)`}
            icon={<CheckCircle2 className="w-4 h-4" />}
            accent="success"
          />
          <KpiCard
            label="Unresolved issues"
            value={unresolvedIssues.length}
            hint={
              unresolvedIssues.length > 0
                ? 'Open shifts, late arrivals, or half-day reviews'
                : 'No flagged attendance issues in period'
            }
            icon={<AlertTriangle className="w-4 h-4" />}
            accent={unresolvedIssues.length > 0 ? 'warning' : 'success'}
            action={
              unresolvedIssues.length > 0 ? (
                <Link
                  href="/admin/attendance"
                  className="text-xs font-semibold text-[#B83609] dark:text-[#FF773D] hover:underline"
                >
                  Review
                </Link>
              ) : undefined
            }
          />
        </div>
      </section>

      {unresolvedIssues.length > 0 && (
        <section
          aria-labelledby="unresolved-issues-heading"
          className="glass-panel rounded-2xl overflow-hidden"
        >
          <div className="p-4 sm:px-5 border-b border-storm-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D] shrink-0" />
              <div>
                <h2 id="unresolved-issues-heading" className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7]">
                  Unresolved attendance issues ({unresolvedIssues.length})
                </h2>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Verify open check-outs or late shifts in Attendance before exporting payroll.
                </p>
              </div>
            </div>
            <Link href="/admin/attendance" className="btn-secondary min-h-[38px] px-3 py-1.5 text-xs">
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Review attendance</span>
            </Link>
          </div>

          <div className="divide-y divide-storm-200 dark:divide-white/[0.06]">
            {unresolvedIssues.slice(0, 5).map((rec) => {
              const missingCheckout = !rec.check_out || rec.check_out === '-';
              return (
                <div
                  key={rec.attendance_id}
                  className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                      {rec.name}
                    </span>
                    <span className="font-mono text-storm-500 dark:text-[#A3AAB7]">
                      {rec.date}
                    </span>
                    <StatusBadge status={missingCheckout ? 'OPEN' : rec.status} />
                    <span className="text-storm-600 dark:text-[#A3AAB7]">
                      {rec.location_name || 'Assigned site'}
                    </span>
                  </div>
                  <Link
                    href={`/admin/attendance?date=${encodeURIComponent(rec.date)}&location=${encodeURIComponent(
                      empLocationMap.get(rec.employee_id)?.location_id || 'ALL'
                    )}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#B83609] dark:text-[#FF773D] hover:underline shrink-0"
                  >
                    <span>Inspect record</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Filter, Review & Export Bar adjacent to Payroll Table */}
      <FilterBar
        actions={
          <>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setLocationFilter('ALL');
                }}
                className="btn-ghost"
              >
                Clear filters
              </button>
            )}
            <Link href="/admin/attendance" className="btn-secondary">
              <CalendarCheck className="w-4 h-4" />
              <span>Review attendance</span>
            </Link>
            <button
              type="button"
              onClick={handleExportPayrollCsv}
              disabled={filteredPayrolls.length === 0}
              className="btn-primary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </>
        }
      >
        {locations.length > 0 && (
          <select
            aria-label="Filter by site"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="control-input text-xs min-w-[170px]"
          >
            <option value="ALL">All sites ({locations.length})</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        )}

        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
          <input
            type="text"
            aria-label="Search worker or designation"
            placeholder="Search worker name, ID, role..."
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

      {/* 4. Employee Payroll Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-storm-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-storm-900 dark:text-[#F4F5F7] text-base">
              Worker payroll table
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              Calculated on {standardWorkingDays} working days/month. Adjust base pay inline to preview totals.
            </p>
          </div>
          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-storm-100 dark:bg-[#22262C] border border-storm-200 dark:border-white/10 text-storm-800 dark:text-[#F4F5F7] w-fit">
            Period: {selectedMonth}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/80 dark:bg-[#121416] text-storm-700 dark:text-[#A3AAB7] text-xs font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">Worker</th>
                <th className="px-4 py-3.5">Monthly Pay (₹)</th>
                <th className="px-4 py-3.5">Hours</th>
                <th className="px-4 py-3.5 text-center">Full</th>
                <th className="px-4 py-3.5 text-center">Half</th>
                <th className="px-4 py-3.5 text-center">Leaves</th>
                <th className="px-4 py-3.5">Deductions</th>
                <th className="px-4 py-3.5">Net Salary (₹)</th>
                <th className="px-5 py-3.5 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {filteredPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    No workers match the selected period or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredPayrolls.map((p) => (
                  <tr
                    key={p.employeeId}
                    className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                  >
                    <td className="px-5 py-4">
                      <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">{p.name}</div>
                      <div className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                        <span className="font-mono">{p.employeeId}</span> • {p.designation} •{' '}
                        {p.locationName}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-storm-500 dark:text-[#A3AAB7]">₹</span>
                        <input
                          type="number"
                          aria-label={`Monthly pay for ${p.name}`}
                          value={p.monthlyPay}
                          onChange={(e) => handleCustomPayChange(p.employeeId, e.target.value)}
                          className="control-input min-h-[38px] w-24 px-2.5 py-1 text-xs font-bold font-mono"
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs font-mono font-semibold">
                      {p.hoursWorked}h
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-center font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {p.fullDays}d
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-center font-mono text-xs font-bold text-[#9A2E07] dark:text-[#FFA075]">
                      {p.halfDays}d
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-center font-mono text-xs font-bold text-red-700 dark:text-red-300">
                      {p.leavesTaken}d
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap font-mono text-xs text-red-700 dark:text-red-300 font-semibold">
                      {p.leaveDeductions > 0
                        ? `-₹${p.leaveDeductions.toLocaleString('en-IN')}`
                        : '₹0'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap font-mono text-sm font-extrabold text-storm-900 dark:text-[#F4F5F7]">
                      ₹{p.netSalary.toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPayslip(p)}
                        className="btn-secondary min-h-[38px] px-3 py-1.5 text-xs"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#FF773D]" />
                        <span>Payslip</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payslip Modal */}
      {selectedPayslip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 sm:p-8 relative">
            <button
              type="button"
              onClick={() => setSelectedPayslip(null)}
              className="absolute top-5 right-5 p-2 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white transition"
              aria-label="Close payslip modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-storm-200 dark:border-white/[0.08] pb-4">
              <img
                src="/logo.png"
                alt="CUBIQ"
                className="h-10 w-10 object-contain rounded-xl border border-storm-200 dark:border-white/10 bg-white p-0.5"
              />
              <div>
                <h3 className="text-lg font-bold text-storm-900 dark:text-[#F4F5F7]">
                  CUBIQ OPS Salary Slip
                </h3>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Period: {selectedMonth}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs bg-storm-50 dark:bg-[#121416] p-4 rounded-xl border border-storm-200 dark:border-white/[0.08]">
              <div>
                <span className="text-storm-600 dark:text-[#A3AAB7] block text-[11px] font-semibold">
                  Worker Name
                </span>
                <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                  {selectedPayslip.name}
                </span>
              </div>
              <div>
                <span className="text-storm-600 dark:text-[#A3AAB7] block text-[11px] font-semibold">
                  Worker ID
                </span>
                <span className="font-bold font-mono text-storm-900 dark:text-[#F4F5F7]">
                  {selectedPayslip.employeeId}
                </span>
              </div>
              <div>
                <span className="text-storm-600 dark:text-[#A3AAB7] block text-[11px] font-semibold">
                  Role
                </span>
                <span className="font-semibold text-storm-800 dark:text-[#C5CBD6]">
                  {selectedPayslip.designation}
                </span>
              </div>
              <div>
                <span className="text-storm-600 dark:text-[#A3AAB7] block text-[11px] font-semibold">
                  Assigned Site
                </span>
                <span className="font-semibold text-storm-800 dark:text-[#C5CBD6]">
                  {selectedPayslip.locationName}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 bg-storm-50 dark:bg-[#121416] rounded-xl border border-storm-200 dark:border-white/[0.08]">
                <span className="text-storm-600 dark:text-[#A3AAB7] block text-[11px]">Hours</span>
                <span className="font-bold font-mono text-storm-900 dark:text-[#F4F5F7] text-sm">
                  {selectedPayslip.hoursWorked}h
                </span>
              </div>
              <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/30">
                <span className="text-emerald-800 dark:text-emerald-300 block text-[11px]">
                  Full Days
                </span>
                <span className="font-bold font-mono text-emerald-800 dark:text-emerald-300 text-sm">
                  {selectedPayslip.fullDays}
                </span>
              </div>
              <div className="p-2.5 bg-safety-500/10 rounded-xl border border-safety-500/30">
                <span className="text-[#9A2E07] dark:text-[#FFA075] block text-[11px]">
                  Half Days
                </span>
                <span className="font-bold font-mono text-[#9A2E07] dark:text-[#FFA075] text-sm">
                  {selectedPayslip.halfDays}
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-storm-200 dark:border-white/[0.08] pt-4 space-y-2 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-storm-600 dark:text-[#A3AAB7]">Monthly Base Pay</span>
                <span className="font-bold font-mono text-storm-900 dark:text-[#F4F5F7]">
                  ₹{selectedPayslip.monthlyPay.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-storm-600 dark:text-[#A3AAB7]">Payable / Working Days</span>
                <span className="font-mono text-storm-800 dark:text-[#C5CBD6]">
                  {selectedPayslip.payableDays} / {selectedPayslip.standardWorkingDays} days
                </span>
              </div>
              <div className="flex justify-between py-1 text-red-700 dark:text-red-300">
                <span>Leave &amp; Half-Day Deductions</span>
                <span className="font-mono font-semibold">
                  -₹{selectedPayslip.leaveDeductions.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-3 border-t border-storm-200 dark:border-white/[0.12] text-sm">
                <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">Net Payable Salary</span>
                <span className="font-extrabold font-mono text-[#B83609] dark:text-[#FF773D] text-base">
                  ₹{selectedPayslip.netSalary.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary"
              >
                <Printer className="w-4 h-4" />
                <span>Print Payslip</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPayslip(null)}
                className="btn-primary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
