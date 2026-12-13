'use client';

import React, { useState, useMemo } from 'react';
import { Employee, AttendanceRecord } from '@/types';
import {
  calculateEmployeePayroll,
  getDefaultMonthlyPay,
  EmployeePayroll,
} from '@/lib/payroll';
import {
  Banknote,
  Calendar,
  Clock,
  Download,
  Search,
  Receipt,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  X,
  Printer,
  ChevronRight,
  User,
  Building,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
}

export default function PayrollManagerClient({ employees, attendanceRecords }: Props) {
  // Current month string YYYY-MM
  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [standardWorkingDays, setStandardWorkingDays] = useState<number>(26);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');

  // Custom pay overrides keyed by employee_id
  const [customPayMap, setCustomPayMap] = useState<Record<string, number>>({});

  // Active Payslip Modal
  const [selectedPayslip, setSelectedPayslip] = useState<EmployeePayroll | null>(null);

  // Distinct locations for filter dropdown
  const locations = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((emp) => {
      if (emp.location_name) set.add(emp.location_name);
    });
    return Array.from(set);
  }, [employees]);

  // Compute payroll for all employees in selected month
  const allPayrolls = useMemo(() => {
    // Filter records by selected month prefix (YYYY-MM)
    const monthRecords = attendanceRecords.filter((r) =>
      r.date.startsWith(selectedMonth)
    );

    // Group records by employeeId
    const recordsByEmp = new Map<string, AttendanceRecord[]>();
    monthRecords.forEach((r) => {
      const list = recordsByEmp.get(r.employee_id) || [];
      list.push(r);
      recordsByEmp.set(r.employee_id, list);
    });

    return employees.map((emp) => {
      const empRecords = recordsByEmp.get(emp.employee_id) || [];
      const overridePay = customPayMap[emp.employee_id];
      return calculateEmployeePayroll(emp, empRecords, overridePay, standardWorkingDays);
    });
  }, [employees, attendanceRecords, selectedMonth, standardWorkingDays, customPayMap]);

  // Filtered by search and location
  const filteredPayrolls = useMemo(() => {
    return allPayrolls.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.designation.toLowerCase().includes(searchTerm.toLowerCase());
      const matchLoc =
        locationFilter === 'ALL' || p.locationName === locationFilter;
      return matchSearch && matchLoc;
    });
  }, [allPayrolls, searchTerm, locationFilter]);

  // Aggregated totals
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
      'Full Days (>=7h)',
      'Half Days (4-7h)',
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
  };

  return (
    <div className="space-y-6">
      {/* Month & Parameter Control Bar */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div className="flex flex-wrap items-center gap-4">
          {/* Month Picker */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-storm-500 dark:text-storm-400 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-safety-500" />
              Payroll Month:
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
            />
          </div>

          {/* Standard Working Days */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-storm-500 dark:text-storm-400 uppercase tracking-wider">
              Working Days:
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={standardWorkingDays}
              onChange={(e) => setStandardWorkingDays(parseInt(e.target.value, 10) || 26)}
              className="w-16 px-2 py-1.5 text-xs font-semibold bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500 text-center"
            />
          </div>

          {/* Location Filter */}
          {locations.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-storm-500 dark:text-storm-400 uppercase tracking-wider">
                Site:
              </label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
              >
                <option value="ALL">All Sites ({locations.length})</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Search & Export Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-storm-400" />
            <input
              type="text"
              placeholder="Search staff, role..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-lg text-storm-900 dark:text-white placeholder-storm-400 focus:outline-none focus:ring-2 focus:ring-safety-500"
            />
          </div>

          <button
            onClick={handleExportPayrollCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export Payroll CSV
          </button>
        </div>
      </div>

      {/* Metric Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Net Payroll */}
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Total Payroll
            </span>
            <div className="w-8 h-8 rounded-lg bg-safety-500/12 border border-safety-500/25 text-safety-500 flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-storm-900 dark:text-white">
            ₹{summaryTotals.totalNet.toLocaleString('en-IN')}
          </div>
          <p className="mt-1 text-[11px] text-storm-500 dark:text-storm-400">For {summaryTotals.employeeCount} staff</p>
        </div>

        {/* Total Hours Worked */}
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Total Hours
            </span>
            <div className="w-8 h-8 rounded-lg bg-storm-100 dark:bg-matte-800 border border-storm-200 dark:border-white/10 text-safety-500 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-storm-900 dark:text-white">
            {summaryTotals.totalHours} hrs
          </div>
          <p className="mt-1 text-[11px] text-storm-500 dark:text-storm-400">GPS verified shifts</p>
        </div>

        {/* Full Days */}
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Full Days (≥7h)
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {summaryTotals.totalFullDays}
          </div>
          <p className="mt-1 text-[11px] text-storm-500 dark:text-storm-400">100% pay rate</p>
        </div>

        {/* Half Days */}
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Half Days (4-7h)
            </span>
            <div className="w-8 h-8 rounded-lg bg-safety-500/12 border border-safety-500/25 text-safety-500 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-safety-600 dark:text-safety-400">
            {summaryTotals.totalHalfDays}
          </div>
          <p className="mt-1 text-[11px] text-storm-500 dark:text-storm-400">50% pay rate</p>
        </div>

        {/* Leaves Taken */}
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
              Leaves Taken
            </span>
            <div className="w-8 h-8 rounded-lg bg-red-500/12 border border-red-500/25 text-red-500 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-600 dark:text-red-400">
            {summaryTotals.totalLeaves}
          </div>
          <p className="mt-1 text-[11px] text-storm-500 dark:text-storm-400">Auto-deducted days</p>
        </div>
      </div>

      {/* Salary & Attendance Calculation Table */}
      <div className="glass-panel rounded-2xl overflow-hidden transition-colors">
        <div className="p-4 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-bold text-storm-900 dark:text-white text-base">
              Monthly Employee Salary Calculation
            </h2>
            <p className="text-xs text-storm-500 dark:text-storm-400">
              Calculated based on standard {standardWorkingDays} working days/month. Adjust base pay inline to simulate adjustments.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-safety-500/12 text-safety-600 dark:text-safety-400 border border-safety-500/25">
            Period: {selectedMonth}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-storm-100/70 dark:bg-matte-850/80 text-storm-600 dark:text-storm-400 text-xs font-semibold border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">Employee</th>
                <th className="px-4 py-3.5">Monthly Pay (₹)</th>
                <th className="px-4 py-3.5">Hours Worked</th>
                <th className="px-4 py-3.5 text-center">Full Days</th>
                <th className="px-4 py-3.5 text-center">Half Days</th>
                <th className="px-4 py-3.5 text-center">Leaves (Auto)</th>
                <th className="px-4 py-3.5">Daily Rate</th>
                <th className="px-4 py-3.5">Deductions</th>
                <th className="px-4 py-3.5">Net Salary (₹)</th>
                <th className="px-5 py-3.5 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-700 dark:text-storm-300">
              {filteredPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-storm-400 dark:text-storm-500 text-sm">
                    No employees matching the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredPayrolls.map((p) => (
                  <tr
                    key={p.employeeId}
                    className="hover:bg-storm-100/50 dark:hover:bg-matte-800/50 transition"
                  >
                    {/* Employee Info */}
                    <td className="px-5 py-4">
                      <div className="font-bold text-storm-900 dark:text-white">{p.name}</div>
                      <div className="text-[11px] text-storm-500 dark:text-storm-400 font-mono">
                        {p.employeeId} • <span className="text-safety-600 dark:text-safety-400">{p.designation}</span>
                      </div>
                      <div className="text-[11px] text-storm-500 dark:text-storm-400">
                        {p.locationName}
                      </div>
                    </td>

                    {/* Monthly Base Pay (Editable) */}
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-storm-400">₹</span>
                        <input
                          type="number"
                          value={p.monthlyPay}
                          onChange={(e) => handleCustomPayChange(p.employeeId, e.target.value)}
                          className="w-24 px-2 py-1 text-xs font-bold font-mono bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-md text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-safety-500"
                          title="Click to customize monthly base salary"
                        />
                      </div>
                    </td>

                    {/* Hours Worked */}
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold font-mono bg-storm-100 dark:bg-matte-800 text-storm-900 dark:text-white border border-storm-200 dark:border-white/10">
                        <Clock className="w-3.5 h-3.5 text-safety-500" />
                        {p.hoursWorked}h
                      </span>
                    </td>

                    {/* Full Days */}
                    <td className="px-4 py-4 whitespace-nowrap text-center">
                      <span className="px-2 py-0.5 rounded text-xs font-bold font-mono bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                        {p.fullDays}d
                      </span>
                    </td>

                    {/* Half Days */}
                    <td className="px-4 py-4 whitespace-nowrap text-center">
                      {p.halfDays > 0 ? (
                        <span className="px-2 py-0.5 rounded text-xs font-bold font-mono bg-safety-500/12 text-safety-600 dark:text-safety-400 border border-safety-500/25">
                          {p.halfDays}d
                        </span>
                      ) : (
                        <span className="text-xs text-storm-400 dark:text-storm-500 font-mono">0</span>
                      )}
                    </td>

                    {/* Leaves Taken (Auto-calculated) */}
                    <td className="px-4 py-4 whitespace-nowrap text-center">
                      {p.leavesTaken > 0 ? (
                        <span className="px-2 py-0.5 rounded text-xs font-bold font-mono bg-red-500/12 text-red-600 dark:text-red-400 border border-red-500/25">
                          {p.leavesTaken}d
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs font-bold font-mono bg-storm-100 dark:bg-matte-800 text-storm-600 dark:text-storm-400">
                          0d
                        </span>
                      )}
                    </td>

                    {/* Daily Rate */}
                    <td className="px-4 py-4 whitespace-nowrap font-mono text-xs text-storm-600 dark:text-storm-300">
                      ₹{p.dailyRate}
                    </td>

                    {/* Deductions */}
                    <td className="px-4 py-4 whitespace-nowrap font-mono text-xs text-red-600 dark:text-red-400 font-semibold">
                      {p.leaveDeductions > 0 ? `-₹${p.leaveDeductions.toLocaleString('en-IN')}` : '₹0'}
                    </td>

                    {/* Net Salary */}
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm font-extrabold font-mono text-safety-600 dark:text-safety-400">
                        ₹{p.netSalary.toLocaleString('en-IN')}
                      </span>
                    </td>

                    {/* Payslip View */}
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <button
                        onClick={() => setSelectedPayslip(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-safety-600 dark:text-safety-400 bg-safety-500/12 hover:bg-safety-500/20 border border-safety-500/25 rounded-lg transition"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        Payslip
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="glass-modal rounded-3xl max-w-lg w-full p-6 sm:p-8 relative transition-colors">
            {/* Close Button */}
            <button
              onClick={() => setSelectedPayslip(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-storm-400 hover:text-storm-900 dark:hover:text-white hover:bg-storm-100 dark:hover:bg-matte-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Payslip Header */}
            <div className="flex items-center gap-3 border-b border-storm-200 dark:border-white/[0.08] pb-5">
              <img
                src="/logo.png"
                alt="CUBIQ"
                className="h-10 w-10 object-contain rounded-xl border border-storm-200 dark:border-white/10 bg-white dark:bg-matte-800 p-0.5"
              />
              <div>
                <h3 className="text-lg font-bold text-storm-900 dark:text-white">
                  CUBIQ Interior & Modular
                </h3>
                <p className="text-xs text-storm-500 dark:text-storm-400">
                  Monthly Salary Slip • Period: {selectedMonth}
                </p>
              </div>
            </div>

            {/* Employee Particulars */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs bg-storm-100/70 dark:bg-matte-850/90 p-4 rounded-xl border border-storm-200 dark:border-white/[0.08]">
              <div>
                <span className="text-storm-500 dark:text-storm-400 block text-[10px] uppercase font-semibold">
                  Employee Name
                </span>
                <span className="font-bold text-storm-900 dark:text-white">
                  {selectedPayslip.name}
                </span>
              </div>
              <div>
                <span className="text-storm-500 dark:text-storm-400 block text-[10px] uppercase font-semibold">
                  Employee ID
                </span>
                <span className="font-bold font-mono text-storm-900 dark:text-white">
                  {selectedPayslip.employeeId}
                </span>
              </div>
              <div>
                <span className="text-storm-500 dark:text-storm-400 block text-[10px] uppercase font-semibold">
                  Designation
                </span>
                <span className="font-semibold text-storm-800 dark:text-storm-200">
                  {selectedPayslip.designation}
                </span>
              </div>
              <div>
                <span className="text-storm-500 dark:text-storm-400 block text-[10px] uppercase font-semibold">
                  Assigned Site
                </span>
                <span className="font-semibold text-storm-800 dark:text-storm-200">
                  {selectedPayslip.locationName}
                </span>
              </div>
            </div>

            {/* Attendance & Shift Breakdown */}
            <div className="mt-5 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-storm-500 dark:text-storm-400">
                Attendance & Time Breakdown
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 bg-storm-100/70 dark:bg-matte-850 rounded-lg border border-storm-200 dark:border-white/[0.08]">
                  <span className="text-storm-500 dark:text-storm-400 block text-[10px]">Total Hours</span>
                  <span className="font-bold font-mono text-storm-900 dark:text-white text-sm">
                    {selectedPayslip.hoursWorked}h
                  </span>
                </div>
                <div className="p-2.5 bg-emerald-500/10 rounded-lg border border-emerald-500/25">
                  <span className="text-emerald-700 dark:text-emerald-400 block text-[10px]">
                    Full Days (≥7h)
                  </span>
                  <span className="font-bold font-mono text-emerald-700 dark:text-emerald-300 text-sm">
                    {selectedPayslip.fullDays}
                  </span>
                </div>
                <div className="p-2.5 bg-safety-500/10 rounded-lg border border-safety-500/25">
                  <span className="text-safety-700 dark:text-safety-400 block text-[10px]">
                    Half Days (4-7h)
                  </span>
                  <span className="font-bold font-mono text-safety-600 dark:text-safety-400 text-sm">
                    {selectedPayslip.halfDays}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center text-xs pt-1">
                <div className="p-2 bg-storm-100/70 dark:bg-matte-850 rounded-lg border border-storm-200 dark:border-white/[0.08]">
                  <span className="text-storm-500 dark:text-storm-400 block text-[10px]">Working Days</span>
                  <span className="font-bold font-mono text-storm-900 dark:text-white">
                    {selectedPayslip.standardWorkingDays} days
                  </span>
                </div>
                <div className="p-2 bg-red-500/10 rounded-lg border border-red-500/25">
                  <span className="text-red-700 dark:text-red-400 block text-[10px]">
                    Auto Leaves Taken
                  </span>
                  <span className="font-bold font-mono text-red-700 dark:text-red-300">
                    {selectedPayslip.leavesTaken} days
                  </span>
                </div>
              </div>
            </div>

            {/* Salary Computation Ledger */}
            <div className="mt-5 border-t border-storm-200 dark:border-white/[0.08] pt-4 space-y-2 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-storm-500 dark:text-storm-400">Monthly Base Pay</span>
                <span className="font-bold font-mono text-storm-900 dark:text-white">
                  ₹{selectedPayslip.monthlyPay.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-storm-500 dark:text-storm-400">Daily Pay Rate</span>
                <span className="font-mono text-storm-700 dark:text-storm-300">
                  ₹{selectedPayslip.dailyRate} / day
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-storm-500 dark:text-storm-400">Payable Days</span>
                <span className="font-mono text-storm-700 dark:text-storm-300">
                  {selectedPayslip.payableDays} days
                </span>
              </div>
              <div className="flex justify-between py-1 text-red-600 dark:text-red-400">
                <span>Leave & Half-Day Deductions</span>
                <span className="font-mono font-semibold">
                  -₹{selectedPayslip.leaveDeductions.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-3 border-t-2 border-dashed border-storm-300 dark:border-white/15 text-sm">
                <span className="font-bold text-storm-900 dark:text-white">Net Payable Salary</span>
                <span className="font-extrabold font-mono text-safety-600 dark:text-safety-400 text-base">
                  ₹{selectedPayslip.netSalary.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-storm-100 dark:bg-matte-800 hover:bg-storm-200 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 rounded-xl text-xs font-semibold border border-storm-200 dark:border-white/10 transition"
              >
                <Printer className="w-4 h-4" />
                Print Payslip
              </button>
              <button
                onClick={() => setSelectedPayslip(null)}
                className="px-4 py-2 bg-safety-500 hover:bg-safety-600 text-white rounded-xl text-xs font-semibold transition"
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
