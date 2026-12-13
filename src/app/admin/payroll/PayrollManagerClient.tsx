'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Employee,
  AttendanceRecord,
  SiteLocation,
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
  FinalizedPayrollRun,
} from '@/types';
import { calculateEmployeePayroll, EmployeePayroll, getDefaultMonthlyPay } from '@/lib/payroll';
import { formatMinutesAsHHMM, minutesToDecimalHours } from '@/lib/overtime-engine';
import {
  finalizePayrollRunAction,
  reopenPayrollRunAction,
} from '@/app/actions/overtime';
import PageHeader from '@/components/ui/PageHeader';
import FilterBar from '@/components/ui/FilterBar';
import KpiCard from '@/components/ui/KpiCard';
import StatusBadge from '@/components/ui/StatusBadge';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import PayslipModal from '@/components/PayslipModal';
import OvertimePolicyPanel from '@/components/OvertimePolicyPanel';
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
  CalendarCheck,
  ArrowRight,
  Plus,
  Calculator,
  Lock,
  Unlock,
  Sliders,
  Loader2,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  siteLocations?: SiteLocation[];
  initialPolicies?: OvertimePolicy[];
  initialHolidays?: HolidayRecord[];
  initialOvertimeRequests?: OvertimeRequest[];
  initialPayrollRuns?: FinalizedPayrollRun[];
}

export default function PayrollManagerClient({
  employees,
  attendanceRecords,
  siteLocations = [],
  initialPolicies = [],
  initialHolidays = [],
  initialOvertimeRequests = [],
  initialPayrollRuns = [],
}: Props) {
  const [policies, setPolicies] = useState<OvertimePolicy[]>(initialPolicies);
  const [holidays, setHolidays] = useState<HolidayRecord[]>(initialHolidays);
  const [overtimeRequests] = useState<OvertimeRequest[]>(initialOvertimeRequests);
  const [payrollRuns, setPayrollRuns] = useState<FinalizedPayrollRun[]>(initialPayrollRuns);
  const [showPolicyPanel, setShowPolicyPanel] = useState(false);
  const [runActionLoading, setRunActionLoading] = useState(false);
  const [runFeedback, setRunFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(
    null
  );
  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [standardWorkingDays, setStandardWorkingDays] = useState<number>(26);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [customPayMap, setCustomPayMap] = useState<Record<string, number>>({});
  const [manualEntriesMap, setManualEntriesMap] = useState<Record<string, EmployeePayroll>>({});
  const [selectedPayslip, setSelectedPayslip] = useState<EmployeePayroll | null>(null);

  // Manual Payroll Entry Modal State
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualWorkerMode, setManualWorkerMode] = useState<'EXISTING' | 'CUSTOM'>(
    employees.length > 0 ? 'EXISTING' : 'CUSTOM'
  );
  const [manualSelectedEmpId, setManualSelectedEmpId] = useState(
    employees[0]?.employee_id || ''
  );
  const [manualCustomId, setManualCustomId] = useState('CI25-001');
  const [manualCustomName, setManualCustomName] = useState('');
  const [manualCustomRole, setManualCustomRole] = useState('Technician');
  const [manualCustomSite, setManualCustomSite] = useState(
    siteLocations[0]?.location_name || 'Main Site'
  );
  const [manualMonthlyPay, setManualMonthlyPay] = useState<number>(20000);
  const [manualHours, setManualHours] = useState<number>(144);
  const [manualFullDays, setManualFullDays] = useState<number>(18);
  const [manualHalfDays, setManualHalfDays] = useState<number>(0);
  const [manualLeaves, setManualLeaves] = useState<number>(8);
  const [manualDeductions, setManualDeductions] = useState<number>(0);
  const [manualNetSalary, setManualNetSalary] = useState<number>(20000);
  const [manualFormError, setManualFormError] = useState<string | null>(null);

  const locations = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((emp) => {
      if (emp.location_name) set.add(emp.location_name);
    });
    Object.values(manualEntriesMap).forEach((m) => {
      if (m.locationName) set.add(m.locationName);
    });
    return Array.from(set);
  }, [employees, manualEntriesMap]);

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

  const monthOtRequests = useMemo(() => {
    return overtimeRequests.filter((r) => r.work_date.startsWith(selectedMonth));
  }, [overtimeRequests, selectedMonth]);

  const computedPayrolls = useMemo(() => {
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
      return calculateEmployeePayroll(emp, empRecords, overridePay, standardWorkingDays, siteLoc, {
        policies,
        holidays,
        overtimeRequests: monthOtRequests,
      });
    });
  }, [
    employees,
    monthRecords,
    standardWorkingDays,
    customPayMap,
    siteLocations,
    policies,
    holidays,
    monthOtRequests,
  ]);

  // Merge computed payrolls with any manual overrides or custom entries
  const allPayrolls = useMemo(() => {
    const merged = computedPayrolls.map((p) => manualEntriesMap[p.employeeId] || p);
    const existingIds = new Set(merged.map((m) => m.employeeId));
    Object.values(manualEntriesMap).forEach((entry) => {
      if (!existingIds.has(entry.employeeId)) {
        merged.unshift(entry);
      }
    });
    return merged;
  }, [computedPayrolls, manualEntriesMap]);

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
    let totalOtMinutes = 0;
    let totalOtAmountInr = 0;
    let totalPendingOt = 0;
    let totalDisputedOt = 0;

    filteredPayrolls.forEach((p) => {
      totalNet += p.netSalary;
      totalHours += p.hoursWorked;
      totalFullDays += p.fullDays;
      totalHalfDays += p.halfDays;
      totalLeaves += p.leavesTaken;
      totalOtMinutes += p.otPayableMinutes || 0;
      totalOtAmountInr += p.otAmountInr || 0;
      totalPendingOt += p.otPendingCount || 0;
      totalDisputedOt += p.otDisputedCount || 0;
    });

    return {
      totalNet: Math.round(totalNet * 100) / 100,
      totalHours: parseFloat(totalHours.toFixed(1)),
      totalFullDays,
      totalHalfDays,
      totalLeaves,
      totalOtMinutes,
      totalOtAmountInr: Math.round(totalOtAmountInr * 100) / 100,
      totalPendingOt,
      totalDisputedOt,
      employeeCount: filteredPayrolls.length,
    };
  }, [filteredPayrolls]);

  const activeFinalizedRun = useMemo(() => {
    const scope = locationFilter === 'ALL' ? 'ALL' : locationFilter;
    return (
      payrollRuns.find((r) => r.month === selectedMonth && r.location_scope === scope) ||
      payrollRuns.find((r) => r.month === selectedMonth) ||
      null
    );
  }, [payrollRuns, selectedMonth, locationFilter]);

  const handleFinalizeRun = async () => {
    setRunActionLoading(true);
    setRunFeedback(null);
    const res = await finalizePayrollRunAction({
      month: selectedMonth,
      locationScope: locationFilter === 'ALL' ? 'ALL' : locationFilter,
      standardWorkingDays,
      customPayMap,
    });
    setRunActionLoading(false);
    if (!res.success || !res.run) {
      setRunFeedback({ type: 'error', msg: res.error || 'Could not finalize payroll run.' });
      return;
    }
    setPayrollRuns((prev) => [
      res.run!,
      ...prev.filter((r) => r.run_id !== res.run!.run_id),
    ]);
    setRunFeedback({
      type: 'success',
      msg: `Payroll run ${res.run.run_id} finalized cleanly with frozen policy snapshot.`,
    });
  };

  const handleReopenRun = async () => {
    if (!activeFinalizedRun) return;
    const reason = window.prompt('Enter reason for reopening finalized payroll run:');
    if (!reason || reason.trim().length < 5) {
      setRunFeedback({ type: 'error', msg: 'A reopening reason (min 5 chars) is required.' });
      return;
    }
    setRunActionLoading(true);
    setRunFeedback(null);
    const res = await reopenPayrollRunAction({
      runId: activeFinalizedRun.run_id,
      expectedVersion: activeFinalizedRun.version,
      reason: reason.trim(),
    });
    setRunActionLoading(false);
    if (!res.success || !res.run) {
      setRunFeedback({ type: 'error', msg: res.error || 'Could not reopen payroll run.' });
      return;
    }
    setPayrollRuns((prev) =>
      prev.map((r) => (r.run_id === res.run!.run_id ? res.run! : r))
    );
    setRunFeedback({
      type: 'success',
      msg: `Payroll run ${res.run.run_id} reopened for controlled corrections.`,
    });
  };

  const prefillManualFromWorker = (empId: string) => {
    const existingRow = allPayrolls.find((p) => p.employeeId === empId);
    if (existingRow) {
      setManualMonthlyPay(existingRow.monthlyPay);
      setManualHours(existingRow.hoursWorked);
      setManualFullDays(existingRow.fullDays);
      setManualHalfDays(existingRow.halfDays);
      setManualLeaves(existingRow.leavesTaken);
      setManualDeductions(existingRow.leaveDeductions);
      setManualNetSalary(existingRow.netSalary);
    } else {
      const emp = employees.find((e) => e.employee_id === empId);
      const base = getDefaultMonthlyPay(emp?.designation);
      setManualMonthlyPay(base);
      setManualHours(0);
      setManualFullDays(0);
      setManualHalfDays(0);
      setManualLeaves(standardWorkingDays);
      setManualDeductions(base);
      setManualNetSalary(0);
    }
  };

  const openManualPayrollModal = () => {
    setManualFormError(null);
    if (employees.length > 0) {
      setManualWorkerMode('EXISTING');
      const firstId = manualSelectedEmpId || employees[0].employee_id;
      setManualSelectedEmpId(firstId);
      prefillManualFromWorker(firstId);
    } else {
      setManualWorkerMode('CUSTOM');
    }
    setIsManualOpen(true);
  };

  const handleRecalculateManual = () => {
    const base = Math.max(0, manualMonthlyPay);
    const days = Math.max(1, standardWorkingDays);
    const leaves = Math.max(0, days - (manualFullDays + manualHalfDays));
    const payable = Math.min(days, manualFullDays + manualHalfDays * 0.5);
    const net = Math.max(0, Math.round((base / days) * payable));
    const deductions = Math.max(0, base - net);
    setManualLeaves(leaves);
    setManualDeductions(deductions);
    setManualNetSalary(net);
  };

  const handleSaveManualPayroll = (andGeneratePayslip: boolean) => {
    setManualFormError(null);

    let empId = manualCustomId.trim() || `CI25-${String(allPayrolls.length + 1).padStart(3, '0')}`;
    let name = manualCustomName.trim();
    let designation = manualCustomRole.trim() || 'Technician';
    let locationName = manualCustomSite.trim() || 'Main Site';
    let dateOfJoining: string | undefined;

    if (manualWorkerMode === 'EXISTING') {
      const emp = employees.find((e) => e.employee_id === manualSelectedEmpId);
      if (!emp) {
        setManualFormError('Please select a worker.');
        return;
      }
      empId = emp.employee_id;
      name = emp.name;
      designation = emp.designation;
      locationName = emp.location_name || 'Main Site';
      dateOfJoining = emp.created_at;
    } else if (!name) {
      setManualFormError('Please enter the worker name.');
      return;
    }

    const monthlyPay = Math.max(0, Math.round(manualMonthlyPay));
    const hoursWorked = Math.max(0, parseFloat(String(manualHours)) || 0);
    const fullDays = Math.max(0, Number(manualFullDays) || 0);
    const halfDays = Math.max(0, Number(manualHalfDays) || 0);
    const leavesTaken = Math.max(0, Number(manualLeaves) || 0);
    const leaveDeductions = Math.max(0, Math.round(manualDeductions));
    const netSalary = Math.max(0, Math.round(manualNetSalary));
    const payableDays = fullDays + halfDays * 0.5;
    const dailyRate = Math.round((monthlyPay / Math.max(1, standardWorkingDays)) * 100) / 100;

    const entry: EmployeePayroll = {
      employeeId: empId,
      name,
      designation,
      locationName,
      dateOfJoining,
      monthlyPay,
      hoursWorked,
      fullDays,
      halfDays,
      leavesTaken,
      standardWorkingDays,
      dailyRate,
      payableDays,
      leaveDeductions,
      otPayableMinutes: 0,
      otAmountInr: 0,
      otRateLines: [],
      otPendingCount: 0,
      otDisputedCount: 0,
      netSalary,
      recordsCount: fullDays + halfDays,
    };

    setManualEntriesMap((prev) => ({ ...prev, [empId]: entry }));
    setIsManualOpen(false);

    if (andGeneratePayslip) {
      setSelectedPayslip(entry);
    }
  };

  const handleCustomPayChange = (employeeId: string, val: string) => {
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      setCustomPayMap((prev) => ({ ...prev, [employeeId]: num }));
      setManualEntriesMap((prev) => {
        if (!prev[employeeId]) return prev;
        const copy = { ...prev };
        delete copy[employeeId];
        return copy;
      });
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
      'Payable OT (HH:MM)',
      'OT Decimal Hours',
      'OT Rate Breakdown',
      'OT Pay (INR)',
      'Pending OT Count',
      'Disputed OT Count',
      'Net Salary (INR)',
    ];

    const rows = filteredPayrolls.map((p) => {
      const otBreakdown = p.otRateLines
        .map((l) => `${l.label} (${formatMinutesAsHHMM(l.payableMinutes)} = INR ${l.amountInr})`)
        .join(' | ');
      return [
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
        formatMinutesAsHHMM(p.otPayableMinutes || 0),
        minutesToDecimalHours(p.otPayableMinutes || 0),
        `"${otBreakdown.replace(/"/g, '""')}"`,
        p.otAmountInr || 0,
        p.otPendingCount || 0,
        p.otDisputedCount || 0,
        p.netSalary,
      ];
    });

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
        description="Compute monthly pay & grouped overtime from verified attendance, manage OT policies, or finalize pay runs."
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

            <button
              type="button"
              onClick={() => setShowPolicyPanel((v) => !v)}
              className={showPolicyPanel ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
            >
              <Sliders className="w-4 h-4" />
              <span>OT Policy &amp; Holidays</span>
            </button>

            {activeFinalizedRun?.status === 'FINALIZED' ? (
              <button
                type="button"
                onClick={handleReopenRun}
                disabled={runActionLoading}
                className="btn-secondary text-xs"
              >
                {runActionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D]" />
                )}
                <span>Reopen Finalized Run</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalizeRun}
                disabled={
                  runActionLoading ||
                  summaryTotals.totalPendingOt + summaryTotals.totalDisputedOt > 0
                }
                title={
                  summaryTotals.totalPendingOt + summaryTotals.totalDisputedOt > 0
                    ? 'Resolve all pending/disputed overtime requests before finalizing payroll'
                    : 'Freeze reproducible payroll run snapshot'
                }
                className="btn-primary text-xs disabled:opacity-50"
              >
                {runActionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>Finalize Payroll</span>
              </button>
            )}
          </div>
        }
      />

      {runFeedback && (
        <FeedbackBanner
          type={runFeedback.type}
          message={runFeedback.msg}
          onDismiss={() => setRunFeedback(null)}
        />
      )}

      {activeFinalizedRun && (
        <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#FF661F]">
          <div className="text-xs">
            <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">
              Payroll Run {activeFinalizedRun.run_id}: {activeFinalizedRun.status}
            </span>
            <span className="text-storm-600 dark:text-[#A3AAB7] ml-2 font-mono">
              Net ₹{activeFinalizedRun.total_net_inr.toLocaleString('en-IN')} • OT ₹
              {activeFinalizedRun.total_ot_inr.toLocaleString('en-IN')} • Policy Snapshot (
              {activeFinalizedRun.policy_snapshot.length}) • v{activeFinalizedRun.version}
            </span>
          </div>
          <StatusBadge
            status={activeFinalizedRun.status === 'FINALIZED' ? 'COMPLETED' : 'PENDING'}
            label={activeFinalizedRun.status}
          />
        </div>
      )}

      {showPolicyPanel && (
        <OvertimePolicyPanel
          locations={siteLocations}
          initialPolicies={policies}
          initialHolidays={holidays}
          onPoliciesChange={(next) => setPolicies(next)}
          onHolidaysChange={(next) => setHolidays(next)}
        />
      )}

      {summaryTotals.totalPendingOt + summaryTotals.totalDisputedOt > 0 && (
        <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                Unresolved Overtime Before Payroll Close ({summaryTotals.totalPendingOt} Pending,{' '}
                {summaryTotals.totalDisputedOt} Disputed/Returned)
              </div>
              <p className="text-storm-700 dark:text-[#C5CBD6] mt-0.5">
                Pending or disputed overtime is excluded from payable totals and must be reviewed before finalizing payroll.
              </p>
            </div>
          </div>
          <Link href="/admin/attendance?view=ot" className="btn-secondary text-xs shrink-0">
            <span>Review Overtime Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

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
            label="Payable overtime"
            value={formatMinutesAsHHMM(summaryTotals.totalOtMinutes)}
            hint={`₹${summaryTotals.totalOtAmountInr.toLocaleString('en-IN')} (${summaryTotals.totalHours}h total worked)`}
            icon={<Clock className="w-4 h-4" />}
          />
          <KpiCard
            label="Shift breakdown"
            value={`${summaryTotals.totalFullDays}F / ${summaryTotals.totalHalfDays}H`}
            hint={`${summaryTotals.totalLeaves} leave day(s)`}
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
                <h2
                  id="unresolved-issues-heading"
                  className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7]"
                >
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
                    <span className="font-mono text-storm-500 dark:text-[#A3AAB7]">{rec.date}</span>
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

      {/* 3. Filter, Manual Entry & Export Bar adjacent to Payroll Table */}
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
              className="btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openManualPayrollModal}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Add Manual Data</span>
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
              Calculated on {standardWorkingDays} working days/month, or overridden via &ldquo;Add Manual Data&rdquo;.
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
                <th className="px-4 py-3.5">Overtime</th>
                <th className="px-4 py-3.5">Deductions</th>
                <th className="px-4 py-3.5">Net Salary (₹)</th>
                <th className="px-5 py-3.5 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {filteredPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    No workers match the selected period or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredPayrolls.map((p) => {
                  const isManual = Boolean(manualEntriesMap[p.employeeId]);
                  return (
                    <tr
                      key={p.employeeId}
                      className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-storm-900 dark:text-[#F4F5F7]">
                            {p.name}
                          </span>
                          {isManual && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-safety-500/15 text-[#9A2E07] dark:text-[#FFA075] border border-safety-500/30">
                              Manual
                            </span>
                          )}
                        </div>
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
                      <td className="px-4 py-4 whitespace-nowrap font-mono text-xs">
                        {p.otPayableMinutes > 0 ? (
                          <div>
                            <span className="font-bold text-[#C2410C] dark:text-[#FF773D]">
                              {formatMinutesAsHHMM(p.otPayableMinutes)} (+₹
                              {p.otAmountInr.toLocaleString('en-IN')})
                            </span>
                            {p.otRateLines.length > 0 && (
                              <div className="text-[10px] text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                                {p.otRateLines
                                  .map(
                                    (l) =>
                                      `${formatMinutesAsHHMM(l.payableMinutes)} @ ₹${l.hourlyRateInr}/hr`
                                  )
                                  .join(' • ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-storm-500">00:00</span>
                        )}
                        {(p.otPendingCount > 0 || p.otDisputedCount > 0) && (
                          <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            {p.otPendingCount > 0 ? `${p.otPendingCount} pending` : ''}
                            {p.otPendingCount > 0 && p.otDisputedCount > 0 ? ' • ' : ''}
                            {p.otDisputedCount > 0 ? `${p.otDisputedCount} disputed` : ''}
                          </div>
                        )}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Payroll Entry Modal */}
      {isManualOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Manual Payroll Data Entry"
          onClick={() => setIsManualOpen(false)}
        >
          <div
            className="glass-modal rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base text-storm-900 dark:text-[#F4F5F7]">
                  Manual Payroll Entry
                </h2>
                <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Select a worker or enter worker details, set attendance &amp; pay values, then generate the payslip.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                className="p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white"
                aria-label="Close manual payroll modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {manualFormError && (
                <div className="p-3 rounded-xl border border-red-300 dark:border-red-500/35 bg-red-50 dark:bg-red-950/40 text-xs font-semibold text-red-800 dark:text-red-200">
                  {manualFormError}
                </div>
              )}

              {/* Worker Source Toggle */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-storm-100 dark:bg-[#121416] border border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setManualWorkerMode('EXISTING');
                    if (manualSelectedEmpId) prefillManualFromWorker(manualSelectedEmpId);
                  }}
                  disabled={employees.length === 0}
                  className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                    manualWorkerMode === 'EXISTING'
                      ? 'bg-white dark:bg-[#22262C] text-[#9A2E07] dark:text-[#FFA075] shadow-xs'
                      : 'text-storm-600 dark:text-[#A3AAB7]'
                  }`}
                >
                  Select Existing Worker
                </button>
                <button
                  type="button"
                  onClick={() => setManualWorkerMode('CUSTOM')}
                  className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                    manualWorkerMode === 'CUSTOM'
                      ? 'bg-white dark:bg-[#22262C] text-[#9A2E07] dark:text-[#FFA075] shadow-xs'
                      : 'text-storm-600 dark:text-[#A3AAB7]'
                  }`}
                >
                  Enter Custom Worker
                </button>
              </div>

              {manualWorkerMode === 'EXISTING' ? (
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Select Worker *
                  </label>
                  <select
                    value={manualSelectedEmpId}
                    onChange={(e) => {
                      setManualSelectedEmpId(e.target.value);
                      prefillManualFromWorker(e.target.value);
                    }}
                    className="control-input w-full"
                  >
                    {employees.map((emp) => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.name} ({emp.employee_id}) — {emp.designation}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                      Worker Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Md Afnan"
                      value={manualCustomName}
                      onChange={(e) => setManualCustomName(e.target.value)}
                      className="control-input w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                      Employee ID
                    </label>
                    <input
                      type="text"
                      placeholder="CI25-001"
                      value={manualCustomId}
                      onChange={(e) => setManualCustomId(e.target.value)}
                      className="control-input w-full text-xs font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      placeholder="Technician"
                      value={manualCustomRole}
                      onChange={(e) => setManualCustomRole(e.target.value)}
                      className="control-input w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                      Site Name
                    </label>
                    <input
                      type="text"
                      placeholder="Main Site"
                      value={manualCustomSite}
                      onChange={(e) => setManualCustomSite(e.target.value)}
                      className="control-input w-full text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Payroll Columns Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Monthly Pay (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualMonthlyPay}
                    onChange={(e) => setManualMonthlyPay(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Hours
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={manualHours}
                    onChange={(e) => setManualHours(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Full (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualFullDays}
                    onChange={(e) => setManualFullDays(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Half (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualHalfDays}
                    onChange={(e) => setManualHalfDays(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Leaves (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualLeaves}
                    onChange={(e) => setManualLeaves(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Deductions (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualDeductions}
                    onChange={(e) => setManualDeductions(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono text-red-700 dark:text-red-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
                    Net Salary (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualNetSalary}
                    onChange={(e) => setManualNetSalary(Math.max(0, Number(e.target.value) || 0))}
                    className="control-input w-full text-xs font-mono font-extrabold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleRecalculateManual}
                  className="btn-ghost text-xs text-[#B83609] dark:text-[#FF773D]"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Auto-calculate deductions &amp; net pay</span>
                </button>
              </div>
            </div>

            <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-storm-200 dark:border-white/[0.08] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                className="btn-ghost"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveManualPayroll(false)}
                className="btn-secondary"
              >
                Save to Table
              </button>
              <button
                type="button"
                onClick={() => handleSaveManualPayroll(true)}
                className="btn-primary"
              >
                <Receipt className="w-4 h-4" />
                <span>Save &amp; Generate Payslip</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payslip Modal */}
      {selectedPayslip && (
        <PayslipModal
          payslip={selectedPayslip}
          selectedMonth={selectedMonth}
          onClose={() => setSelectedPayslip(null)}
        />
      )}
    </div>
  );
}
