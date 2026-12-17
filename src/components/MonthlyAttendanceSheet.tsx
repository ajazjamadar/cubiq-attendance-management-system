'use client';

import { saveWithLocation } from '@/lib/gps';

import { isActiveSite } from '@/lib/sites';
import React, { useState, useMemo, useEffect } from 'react';
import { Employee, SiteLocation, AttendanceRecord, AttendanceStatus } from '@/types';
import { calculateHoursWorked, classifyShiftType, dailyHours } from '@/lib/attendance-utils';
import { EmployeePayroll, getDefaultMonthlyPay } from '@/lib/payroll';
import { computeOvertimeAmountPaise, paiseToRupees } from '@/lib/overtime-engine';
import {
  adminSaveMonthlySheetAction,
  MonthlySheetEntryInput,
} from '@/app/actions/attendance';
import FilterBar from '@/components/ui/FilterBar';
import KpiCard from '@/components/ui/KpiCard';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import PayslipModal from '@/components/PayslipModal';
import MonthlySheetExportModal from '@/components/MonthlySheetExportModal';
import {
  Save,
  Loader2,
  Download,
  Receipt,
  Calendar,
  Clock,
  Timer,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trash2,
  FileText,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  locations: SiteLocation[];
  allRecords: AttendanceRecord[];
  onRecordsUpdated: (records: AttendanceRecord[]) => void;
}

type DayRowMode = AttendanceStatus | 'CLEAR';

interface DayRowState {
  day: number;
  date: string; // YYYY-MM-DD
  weekday: string;
  isSunday: boolean;
  mode: DayRowMode;
  checkIn: string;
  checkOut: string;
  overtimeOverride: string; // blank = auto-compute
  notes: string;
  hadExistingRecord: boolean;
  shifts?: AttendanceRecord[];
}

function getDaysInMonthCount(monthStr: string): number {
  const [y, m] = monthStr.split('-').map((n) => parseInt(n, 10));
  if (!y || !m) return 31;
  return new Date(y, m, 0).getDate();
}

function toInputTime(val?: string): string {
  if (!val || val === '-' || val.trim() === '') return '';
  return val.trim().slice(0, 5);
}

export default function MonthlyAttendanceSheet({
  employees,
  locations,
  allRecords,
  onRecordsUpdated,
}: Props) {
  const defaultMonth = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [sheetSourceMode, setSheetSourceMode] = useState<'EXISTING' | 'CUSTOM'>(
    employees.length > 0 ? 'EXISTING' : 'CUSTOM'
  );
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.employee_id || 'CI25-001');
  const [customSheetEmpId, setCustomSheetEmpId] = useState('CI25-001');
  const [customSheetEmpName, setCustomSheetEmpName] = useState('Md Afnan');
  const [customSheetEmpRole, setCustomSheetEmpRole] = useState('Site Engineer');
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);

  const selectedEmployee = useMemo(() => {
    if (sheetSourceMode === 'CUSTOM' || employees.length === 0) {
      return {
        employee_id: customSheetEmpId.trim() || 'CI25-001',
        name: customSheetEmpName.trim() || 'Employee 01',
        phone: '',
        designation: customSheetEmpRole.trim() || 'Technician',
        location_id: locations[0]?.location_id || '',
        location_name: locations[0]?.location_name || 'Main Site',
        status: 'ACTIVE' as const,
      };
    }
    return employees.find((e) => e.employee_id === selectedEmpId) || employees[0];
  }, [
    sheetSourceMode,
    employees,
    selectedEmpId,
    customSheetEmpId,
    customSheetEmpName,
    customSheetEmpRole,
    locations,
  ]);

  const [selectedLocationId, setSelectedLocationId] = useState(
    selectedEmployee?.location_id || locations[0]?.location_id || ''
  );

  const activeLocation = useMemo(
    () =>
      locations.find((l) => l.location_id === selectedLocationId) ||
      locations.find((l) => l.location_id === selectedEmployee?.location_id) ||
      locations[0] ||
      null,
    [locations, selectedLocationId, selectedEmployee]
  );

  // Pay & Overtime settings
  const [monthlyPay, setMonthlyPay] = useState<number>(() =>
    getDefaultMonthlyPay(selectedEmployee?.designation)
  );
  const [workingDaysBase, setWorkingDaysBase] = useState<number>(26);
  const [standardShiftHours, setStandardShiftHours] = useState<number>(8);
  const [customOtRate, setCustomOtRate] = useState<string>('');

  // Bulk Quick-Fill defaults
  const [bulkCheckIn, setBulkCheckIn] = useState('09:00');
  const [bulkCheckOut, setBulkCheckOut] = useState('18:00');

  // 31-Day Sheet State
  const [rows, setRows] = useState<DayRowState[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(
    null
  );
  const [payslipPreview, setPayslipPreview] = useState<{
    payroll: EmployeePayroll;
    overtimePay: number;
  } | null>(null);
  const [showBulkSheetExport, setShowBulkSheetExport] = useState(false);

  // Sync location & base pay defaults when employee switches
  useEffect(() => {
    if (!selectedEmployee) return;
    setSelectedLocationId(selectedEmployee.location_id || locations[0]?.location_id || '');
    setMonthlyPay(getDefaultMonthlyPay(selectedEmployee.designation));
    const empLoc = locations.find((l) => l.location_id === selectedEmployee.location_id);
    if (empLoc) {
      setBulkCheckIn(empLoc.shift_start || '09:00');
      setBulkCheckOut(empLoc.shift_end || '18:00');
      setStandardShiftHours(empLoc.full_day_hours ?? 8);
    }
    setCustomOtRate('');
  }, [selectedEmpId]);

  // Build 1..daysInMonth rows whenever employee / month / allRecords changes
  const rebuildRows = () => {
    if (!selectedEmployee) {
      setRows([]);
      return;
    }
    const daysCount = getDaysInMonthCount(selectedMonth);
    const [y, m] = selectedMonth.split('-').map((n) => parseInt(n, 10));

    const recordMap = new Map<string, AttendanceRecord[]>();
    allRecords.forEach((rec) => {
      if (rec.employee_id === selectedEmployee.employee_id && rec.date.startsWith(selectedMonth)) {
        if (!recordMap.has(rec.date)) recordMap.set(rec.date, []);
        recordMap.get(rec.date)!.push(rec);
      }
    });

    const nextRows: DayRowState[] = [];
    for (let day = 1; day <= daysCount; day++) {
      const dd = String(day).padStart(2, '0');
      const dateStr = `${selectedMonth}-${dd}`;
      const dObj = new Date(y, m - 1, day);
      const weekday = dObj.toLocaleDateString('en-US', { weekday: 'short' });
      const isSunday = dObj.getDay() === 0;
      const shifts = recordMap.get(dateStr)?.sort((a, b) => a.check_in.localeCompare(b.check_in));
      const existing = shifts?.[0];

      nextRows.push({
        day,
        date: dateStr,
        weekday,
        isSunday,
        mode: existing ? existing.status : 'CLEAR',
        checkIn: existing ? toInputTime(existing.check_in) : '',
        checkOut: existing ? toInputTime(existing.check_out) : '',
        overtimeOverride: '',
        notes: existing?.notes || '',
        hadExistingRecord: Boolean(existing),
        shifts: shifts && shifts.length > 1 ? shifts : undefined,
      });
    }
    setRows(nextRows);
  };

  useEffect(() => {
    rebuildRows();
  }, [selectedEmpId, selectedMonth, allRecords]);

  const effectiveOtHourlyRate = useMemo(() => {
    if (customOtRate.trim() !== '' && !isNaN(Number(customOtRate))) {
      return Math.max(0, Number(customOtRate));
    }
    const denom = Math.max(1, workingDaysBase * Math.max(1, standardShiftHours));
    return Math.round((monthlyPay / denom) * 100) / 100;
  }, [customOtRate, monthlyPay, workingDaysBase, standardShiftHours]);

  // Row calculations + monthly totals
  const computed = useMemo(() => {
    const fullThreshold = activeLocation?.full_day_hours ?? 7.0;
    const halfThreshold = activeLocation?.half_day_hours ?? 4.0;

    let totalWorkedHours = 0;
    let totalOvertimeHours = 0;
    let fullDays = 0;
    let halfDays = 0;
    let markedAbsent = 0;

    const perRow = rows.map((row) => {
      if (row.mode === 'CLEAR' || row.mode === 'ABSENT' || !row.checkIn) {
        if (row.mode === 'ABSENT') markedAbsent += 1;
        return {
          hoursDecimal: 0,
          hoursFormatted: row.mode === 'ABSENT' ? 'Absent' : '—',
          autoOtHours: 0,
          effectiveOtHours: 0,
          isActive: false,
        };
      }

      const calc = row.shifts ? dailyHours(row.shifts, activeLocation?.unpaid_break_minutes)
        : calculateHoursWorked(row.checkIn, row.checkOut || '-');
      const autoOt = calc.isComplete
        ? Math.max(0, parseFloat((calc.hoursDecimal - standardShiftHours).toFixed(2)))
        : 0;
      const effectiveOt =
        row.overtimeOverride.trim() !== '' && !isNaN(Number(row.overtimeOverride))
          ? Math.max(0, Number(row.overtimeOverride))
          : autoOt;

      if (row.mode === 'HALF_DAY') {
        halfDays += 1;
      } else {
        const shift = classifyShiftType(
          calc.hoursDecimal,
          calc.isComplete,
          fullThreshold,
          halfThreshold
        );
        if (shift === 'FULL_DAY') fullDays += 1;
        else if (shift === 'HALF_DAY') halfDays += 1;
      }

      totalWorkedHours += calc.hoursDecimal;
      totalOvertimeHours += effectiveOt;

      return {
        hoursDecimal: calc.hoursDecimal,
        hoursFormatted: calc.formatted,
        autoOtHours: autoOt,
        effectiveOtHours: effectiveOt,
        isActive: true,
      };
    });

    const daysBase = Math.max(1, workingDaysBase);
    const leavesTaken = Math.max(0, daysBase - (fullDays + halfDays));
    const dailyRate = Math.round((monthlyPay / daysBase) * 100) / 100;
    const payableDays = Math.min(daysBase, fullDays + halfDays * 0.5);
    const baseEarnedPay = Math.max(0, Math.min(monthlyPay, Math.round(payableDays * dailyRate)));
    const leaveDeductions = Math.max(0, monthlyPay - baseEarnedPay);
    const otTotalMinutes = Math.round(totalOvertimeHours * 60);
    const overtimePay = Math.round(
      paiseToRupees(computeOvertimeAmountPaise(otTotalMinutes, effectiveOtHourlyRate))
    );
    const totalCalculatedPay = baseEarnedPay + overtimePay;

    return {
      perRow,
      totalWorkedHours: parseFloat(totalWorkedHours.toFixed(1)),
      totalOvertimeHours: parseFloat(totalOvertimeHours.toFixed(2)),
      fullDays,
      halfDays,
      markedAbsent,
      leavesTaken,
      dailyRate,
      payableDays,
      baseEarnedPay,
      leaveDeductions,
      overtimePay,
      totalCalculatedPay,
    };
  }, [rows, activeLocation, standardShiftHours, workingDaysBase, monthlyPay, effectiveOtHourlyRate]);

  const updateRow = (dayIndex: number, patch: Partial<DayRowState>) => {
    setRows((prev) =>
      prev.map((r, idx) => (idx === dayIndex ? { ...r, ...patch } : r))
    );
  };

  const handleModeChange = (dayIndex: number, mode: DayRowMode) => {
    const current = rows[dayIndex];
    if (!current) return;

    if (mode === 'CLEAR') {
      updateRow(dayIndex, {
        mode: 'CLEAR',
        checkIn: '',
        checkOut: '',
        overtimeOverride: '',
        notes: '',
      });
      return;
    }

    if (mode === 'ABSENT') {
      updateRow(dayIndex, {
        mode: 'ABSENT',
        checkIn: '',
        checkOut: '',
        overtimeOverride: '0',
      });
      return;
    }

    // Auto-fill shift times if previously blank
    const fallbackOut = mode === 'HALF_DAY' ? '13:30' : bulkCheckOut;
    updateRow(dayIndex, {
      mode,
      checkIn: current.checkIn || bulkCheckIn,
      checkOut: current.checkOut || (mode === 'CHECKED_IN' ? '' : fallbackOut),
    });
  };

  const handleBulkFill = (includeSundays: boolean) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.shifts || (!includeSundays && row.isSunday)) return row;
        return {
          ...row,
          mode: 'PRESENT',
          checkIn: bulkCheckIn,
          checkOut: bulkCheckOut,
          overtimeOverride: '',
        };
      })
    );
    setFeedback({
      type: 'success',
      msg: includeSundays
        ? `Filled all days with ${bulkCheckIn}–${bulkCheckOut}. Click "Save 31-Day Sheet" to store.`
        : `Filled Mon–Sat shifts with ${bulkCheckIn}–${bulkCheckOut}. Click "Save 31-Day Sheet" to store.`,
    });
  };

  const handleClearSundays = () => {
    setRows((prev) =>
      prev.map((row) =>
        row.isSunday && !row.shifts
          ? {
              ...row,
              mode: 'CLEAR',
              checkIn: '',
              checkOut: '',
              overtimeOverride: '',
              notes: '',
            }
          : row
      )
    );
  };

  const handleClearAll = () => {
    setRows((prev) =>
      prev.map((row) => row.shifts ? row : ({
        ...row,
        mode: 'CLEAR',
        checkIn: '',
        checkOut: '',
        overtimeOverride: '',
        notes: '',
      }))
    );
  };

  const handleSaveSheet = async () => {
    if (sheetSourceMode === 'CUSTOM' || !employees.some((e) => e.employee_id === selectedEmployee.employee_id)) {
      setFeedback({
        type: 'error',
        msg: 'To persist 31-day attendance records into the database, select a saved employee and site (or export Sheet CSV / Preview Payslip right away).',
      });
      return;
    }
    if (!selectedEmployee || !activeLocation) {
      setFeedback({ type: 'error', msg: 'Please create a site location and select an employee to save to the database.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload: MonthlySheetEntryInput[] = [];
    rows.forEach((row, idx) => {
      if (row.shifts) return;
      const ot = computed.perRow[idx]?.effectiveOtHours || 0;
      if (row.mode === 'CLEAR') {
        if (row.hadExistingRecord) {
          payload.push({ date: row.date, action: 'CLEAR' });
        }
        return;
      }

      const otNote = ot > 0 ? `OT: ${ot}h` : '';
      const combinedNote = [row.notes.trim(), otNote].filter(Boolean).join(' • ');

      payload.push({
        date: row.date,
        action: 'UPSERT',
        checkIn: row.checkIn,
        checkOut: row.checkOut || '-',
        status: row.mode,
        notes: combinedNote || undefined,
      });
    });

    const res = await saveWithLocation(position => adminSaveMonthlySheetAction({
      position,
      employeeId: selectedEmployee.employee_id,
      locationId: activeLocation.location_id,
      month: selectedMonth,
      entries: payload,
    }));

    if (!res.success) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to save monthly sheet.' });
      setSaving(false);
      return;
    }

    if (res.records) {
      onRecordsUpdated(res.records);
    }

    const s = res.summary;
    setFeedback({
      type: 'success',
      msg: `Saved ${selectedEmployee.name} (${selectedEmployee.employee_id}) for ${selectedMonth}: ${s?.createdCount || 0} created, ${s?.updatedCount || 0} updated, ${s?.deletedCount || 0} cleared.`,
    });
    setSaving(false);
  };

  const handleOpenPayslipFromSheet = () => {
    if (!selectedEmployee) return;
    const payroll: EmployeePayroll = {
      employeeId: selectedEmployee.employee_id,
      name: selectedEmployee.name,
      designation: selectedEmployee.designation,
      locationName: activeLocation?.location_name || selectedEmployee.location_name || 'Main Site',
      dateOfJoining: selectedEmployee.created_at,
      monthlyPay,
      hoursWorked: computed.totalWorkedHours,
      fullDays: computed.fullDays,
      halfDays: computed.halfDays,
      leavesTaken: computed.leavesTaken,
      standardWorkingDays: workingDaysBase,
      dailyRate: computed.dailyRate,
      payableDays: computed.payableDays,
      leaveDeductions: computed.leaveDeductions,
      otPayableMinutes: Math.round((computed.totalOvertimeHours || 0) * 60),
      otAmountInr: Math.round(computed.overtimePay || 0),
      otRateLines:
        computed.overtimePay > 0
          ? [
              {
                label: `Sheet Overtime @ ₹${effectiveOtHourlyRate}/hr`,
                dayType: 'REGULAR',
                hourlyRateInr: effectiveOtHourlyRate,
                payableMinutes: Math.round((computed.totalOvertimeHours || 0) * 60),
                payableHours: computed.totalOvertimeHours || 0,
                amountInr: Math.round(computed.overtimePay || 0),
              },
            ]
          : [],
      otPendingCount: 0,
      otDisputedCount: 0,
      netSalary: computed.totalCalculatedPay,
      recordsCount: computed.fullDays + computed.halfDays,
    };

    setPayslipPreview({ payroll, overtimePay: computed.overtimePay });
  };

  const handleExportSheetCsv = () => {
    if (!selectedEmployee) return;
    const headers = [
      'Employee ID',
      'Employee Name',
      'Date',
      'Day',
      'Status',
      'Check-In',
      'Check-Out',
      'Worked Hours',
      'Overtime Hours',
      'Notes',
    ];
    const dataRows = rows.map((row, idx) => {
      const calc = computed.perRow[idx];
      return [
        selectedEmployee.employee_id,
        `"${selectedEmployee.name}"`,
        row.date,
        row.weekday,
        row.mode === 'CLEAR' ? 'OFF/UNMARKED' : row.mode,
        row.shifts?.map(s => s.check_in).join(' / ') || row.checkIn || '-',
        row.shifts?.map(s => s.check_out).join(' / ') || row.checkOut || '-',
        calc.hoursDecimal,
        calc.effectiveOtHours,
        `"${(row.notes || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const summaryFooter = [
      '',
      `"SUMMARY FOR ${selectedMonth}",Monthly Base Pay,${monthlyPay},Total Hours,${computed.totalWorkedHours},Overtime Hours,${computed.totalOvertimeHours},Overtime Pay,${computed.overtimePay},Calculated Total Pay,${computed.totalCalculatedPay}`,
    ];

    const csv = [headers.join(','), ...dataRows, ...summaryFooter].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_sheet_${selectedEmployee.employee_id}_${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const currentEmpIndex =
    sheetSourceMode === 'EXISTING'
      ? Math.max(0, employees.findIndex((e) => e.employee_id === selectedEmpId))
      : 0;

  const stepEmployee = (delta: number) => {
    if (employees.length === 0) return;
    const nextIdx = (currentEmpIndex + delta + employees.length) % employees.length;
    setSelectedEmpId(employees[nextIdx].employee_id);
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 1. Sheet Scope & Employee Switcher */}
      <FilterBar
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkSheetExport(true)}
              className="btn-secondary"
            >
              <FileText className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <span>Download Bulk Sheet</span>
            </button>
            <button
              type="button"
              onClick={handleExportSheetCsv}
              className="btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export Sheet CSV</span>
            </button>
            <button
              type="button"
              onClick={handleOpenPayslipFromSheet}
              className="btn-secondary"
            >
              <Receipt className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <span>Preview Payslip</span>
            </button>
            <button
              type="button"
              onClick={handleSaveSheet}
              disabled={saving || (!!activeLocation && !isActiveSite(activeLocation))}
              className="btn-primary"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save {rows.length}-Day Sheet</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-storm-100 dark:bg-[#1C1D20] border border-storm-200 dark:border-white/[0.08]">
            <button
              type="button"
              disabled={employees.length === 0}
              onClick={() => setSheetSourceMode('EXISTING')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
                sheetSourceMode === 'EXISTING'
                  ? 'bg-white dark:bg-[#22262C] text-brand-800 dark:text-brand-300 shadow-xs'
                  : 'text-storm-600 dark:text-[#A3AAB7]'
              }`}
            >
              Saved Worker
            </button>
            <button
              type="button"
              onClick={() => setSheetSourceMode('CUSTOM')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                sheetSourceMode === 'CUSTOM'
                  ? 'bg-white dark:bg-[#22262C] text-brand-800 dark:text-brand-300 shadow-xs'
                  : 'text-storm-600 dark:text-[#A3AAB7]'
              }`}
            >
              Custom Sheet
            </button>
          </div>

          {sheetSourceMode === 'EXISTING' && employees.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepEmployee(-1)}
                className="btn-secondary min-h-[40px] px-2.5 py-1.5"
                aria-label="Previous employee sheet"
                title="Previous employee"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                aria-label="Select employee sheet"
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="control-input text-xs font-semibold min-w-[220px]"
              >
                {employees.map((emp, idx) => (
                  <option key={emp.employee_id} value={emp.employee_id}>
                    Sheet {String(idx + 1).padStart(2, '0')}: {emp.name} ({emp.employee_id})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => stepEmployee(1)}
                className="btn-secondary min-h-[40px] px-2.5 py-1.5"
                aria-label="Next employee sheet"
                title="Next employee"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Employee ID"
                placeholder="CI25-001"
                value={customSheetEmpId}
                onChange={(e) => setCustomSheetEmpId(e.target.value)}
                className="control-input text-xs font-mono uppercase w-28"
              />
              <input
                type="text"
                aria-label="Employee Name"
                placeholder="Md Afnan"
                value={customSheetEmpName}
                onChange={(e) => setCustomSheetEmpName(e.target.value)}
                className="control-input text-xs w-40"
              />
              <input
                type="text"
                aria-label="Employee Designation"
                placeholder="Designation"
                value={customSheetEmpRole}
                onChange={(e) => setCustomSheetEmpRole(e.target.value)}
                className="control-input text-xs w-36"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7]" />
          <input
            type="month"
            aria-label="Select attendance month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="control-input text-xs font-semibold"
          />
        </div>

        {locations.length > 0 && (
          <select
            aria-label="Select work site"
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="control-input text-xs min-w-[180px]"
          >
            {locations.map((loc) => (
              <option key={loc.location_id} value={loc.location_id}>
                {loc.location_name}{!isActiveSite(loc) && ' · Closed'}
              </option>
            ))}
          </select>
        )}
      </FilterBar>

      {/* 2. Live Pay, Overtime & Attendance KPIs */}
      <section aria-label="Monthly sheet totals and calculated pay">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Worked & Shifts"
            value={`${computed.totalWorkedHours}h`}
            hint={`${computed.fullDays} full • ${computed.halfDays} half • ${computed.leavesTaken} leaves`}
            icon={<Clock className="w-4 h-4" />}
          />
          <KpiCard
            label="Overtime Hours"
            value={`${computed.totalOvertimeHours}h`}
            hint={`Extra past ${standardShiftHours}h/day @ ₹${effectiveOtHourlyRate}/hr`}
            icon={<Timer className="w-4 h-4" />}
            accent="warning"
          />
          <KpiCard
            label="Overtime Pay"
            value={`₹${computed.overtimePay.toLocaleString('en-IN')}`}
            hint={`Base Earned: ₹${computed.baseEarnedPay.toLocaleString('en-IN')}`}
            icon={<Banknote className="w-4 h-4" />}
          />
          <KpiCard
            label="Calculated Pay"
            value={`₹${computed.totalCalculatedPay.toLocaleString('en-IN')}`}
            hint={`Net Base + OT (Deductions: ₹${computed.leaveDeductions.toLocaleString('en-IN')})`}
            icon={<Banknote className="w-4 h-4" />}
            accent="orange"
          />
        </div>
      </section>

      {/* 3. Pay Parameters & Quick-Fill Toolbar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
              Monthly Base Pay (₹)
            </label>
            <input
              type="number"
              min={0}
              value={monthlyPay}
              onChange={(e) => setMonthlyPay(Math.max(0, Number(e.target.value) || 0))}
              className="control-input w-full text-xs font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
              Working Days Base
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={workingDaysBase}
              onChange={(e) => setWorkingDaysBase(Math.max(1, Number(e.target.value) || 26))}
              className="control-input w-full text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
              Regular Shift (hrs/day)
            </label>
            <input
              type="number"
              min={1}
              max={24}
              step="0.5"
              value={standardShiftHours}
              onChange={(e) => setStandardShiftHours(Math.max(1, Number(e.target.value) || 8))}
              className="control-input w-full text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1">
              OT Rate (₹/hr)
            </label>
            <input
              type="number"
              min={0}
              placeholder={`Auto (${effectiveOtHourlyRate})`}
              value={customOtRate}
              onChange={(e) => setCustomOtRate(e.target.value)}
              className="control-input w-full text-xs font-mono"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-storm-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-storm-700 dark:text-[#A3AAB7] uppercase">
              Quick fill:
            </span>
            <input
              type="time"
              aria-label="Quick fill check-in"
              value={bulkCheckIn}
              onChange={(e) => setBulkCheckIn(e.target.value)}
              className="control-input min-h-[36px] text-xs font-mono px-2.5 py-1"
            />
            <span className="text-storm-500">to</span>
            <input
              type="time"
              aria-label="Quick fill check-out"
              value={bulkCheckOut}
              onChange={(e) => setBulkCheckOut(e.target.value)}
              className="control-input min-h-[36px] text-xs font-mono px-2.5 py-1"
            />
            <button
              type="button"
              onClick={() => handleBulkFill(false)}
              className="btn-secondary min-h-[36px] px-3 py-1 text-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
              <span>Fill Mon–Sat</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkFill(true)}
              className="btn-secondary min-h-[36px] px-3 py-1 text-xs"
            >
              <span>Fill All {rows.length} Days</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearSundays}
              className="btn-ghost min-h-[36px] text-xs"
            >
              Clear Sundays
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="btn-ghost min-h-[36px] text-xs text-red-700 dark:text-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Full Month Single-Sheet Table (Days 01..31) */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-storm-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-storm-900 dark:text-[#F4F5F7]">
              Employee {String(currentEmpIndex + 1).padStart(2, '0')} Sheet — {selectedEmployee?.name}{' '}
              <span className="font-mono text-xs text-storm-500 dark:text-[#A3AAB7]">
                ({selectedEmployee?.employee_id})
              </span>
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              {selectedMonth} ({rows.length} days) • Hours beyond {standardShiftHours}h/day count as overtime automatically (or override any day&apos;s OT hours).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-4 py-3">Day</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Check-In</th>
                <th className="px-3 py-3">Check-Out</th>
                <th className="px-3 py-3">Worked</th>
                <th className="px-3 py-3">Overtime (hrs)</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {rows.map((row, idx) => {
                const calc = computed.perRow[idx];
                if (row.shifts) return (
                  <tr key={row.date}>
                    <td className="px-4 py-3">{row.date}</td>
                    <td colSpan={3} className="px-3 py-3">
                      {row.shifts.map(shift => <div key={shift.attendance_id}>{shift.check_in} – {shift.check_out}</div>)}
                    </td>
                    <td className="px-3">{calc.hoursFormatted}</td>
                    <td className="px-3">{calc.effectiveOtHours}</td>
                    <td className="px-4">Edit individual shifts in Attendance logs.</td>
                  </tr>
                );
                return (
                  <tr
                    key={row.date}
                    className={`${
                      row.isSunday
                        ? 'bg-storm-50/90 dark:bg-white/[0.025]'
                        : 'hover:bg-storm-50 dark:hover:bg-white/[0.02]'
                    } transition`}
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-storm-900 dark:text-[#F4F5F7]">
                          Day {String(row.day).padStart(2, '0')}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            row.isSunday
                              ? 'text-brand-700 dark:text-brand-400'
                              : 'text-storm-500 dark:text-[#A3AAB7]'
                          }`}
                        >
                          {row.weekday}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-storm-500 dark:text-[#8E96A4]">
                        {row.date}
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Status for ${row.date}`}
                        value={row.mode}
                        onChange={(e) => handleModeChange(idx, e.target.value as DayRowMode)}
                        className="control-input min-h-[36px] text-xs py-1 px-2 min-w-[120px]"
                      >
                        <option value="CLEAR">— Off / Clear</option>
                        <option value="PRESENT">Present</option>
                        <option value="LATE">Late</option>
                        <option value="HALF_DAY">Half day</option>
                        <option value="CHECKED_IN">Checked in</option>
                        <option value="ABSENT">Absent</option>
                      </select>
                    </td>

                    <td className="px-3 py-2.5">
                      <input
                        type="time"
                        aria-label={`Check-in for ${row.date}`}
                        disabled={row.mode === 'ABSENT'}
                        value={row.checkIn}
                        onChange={(e) =>
                          updateRow(idx, {
                            checkIn: e.target.value,
                            mode: row.mode === 'CLEAR' && e.target.value ? 'PRESENT' : row.mode,
                          })
                        }
                        className="control-input min-h-[36px] text-xs font-mono py-1 px-2 w-28 disabled:opacity-40"
                      />
                    </td>

                    <td className="px-3 py-2.5">
                      <input
                        type="time"
                        aria-label={`Check-out for ${row.date}`}
                        disabled={row.mode === 'ABSENT'}
                        value={row.checkOut}
                        onChange={(e) =>
                          updateRow(idx, {
                            checkOut: e.target.value,
                            mode:
                              row.mode === 'CLEAR' && e.target.value ? 'PRESENT' : row.mode,
                          })
                        }
                        className="control-input min-h-[36px] text-xs font-mono py-1 px-2 w-28 disabled:opacity-40"
                      />
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap font-mono font-semibold text-storm-800 dark:text-[#F4F5F7]">
                      {calc?.hoursFormatted || '—'}
                    </td>

                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        aria-label={`Overtime hours for ${row.date}`}
                        disabled={row.mode === 'CLEAR' || row.mode === 'ABSENT'}
                        placeholder={calc ? String(calc.autoOtHours) : '0'}
                        value={row.overtimeOverride}
                        onChange={(e) => updateRow(idx, { overtimeOverride: e.target.value })}
                        className="control-input min-h-[36px] text-xs font-mono py-1 px-2 w-20 disabled:opacity-40"
                      />
                    </td>

                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        aria-label={`Notes for ${row.date}`}
                        placeholder="Optional note"
                        value={row.notes}
                        onChange={(e) => updateRow(idx, { notes: e.target.value })}
                        className="control-input min-h-[36px] text-xs py-1 px-2.5 min-w-[140px] w-full"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Sticky Sheet Footer Summary & Primary Save */}
        <div className="p-4 sm:px-5 border-t border-storm-200 dark:border-white/[0.08] bg-storm-50 dark:bg-[#1C1D20] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span>
              Worked: <strong className="font-mono">{computed.totalWorkedHours}h</strong>
            </span>
            <span>
              Overtime:{' '}
              <strong className="font-mono text-brand-700 dark:text-brand-400">
                {computed.totalOvertimeHours}h (₹{computed.overtimePay.toLocaleString('en-IN')})
              </strong>
            </span>
            <span>
              Calculated Pay:{' '}
              <strong className="font-mono text-sm text-storm-900 dark:text-[#F4F5F7]">
                ₹{computed.totalCalculatedPay.toLocaleString('en-IN')}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenPayslipFromSheet}
              className="btn-secondary min-h-[40px] text-xs"
            >
              <Receipt className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              <span>Generate Payslip</span>
            </button>
            <button
              type="button"
              onClick={handleSaveSheet}
              disabled={saving || (!!activeLocation && !isActiveSite(activeLocation))}
              className="btn-primary min-h-[40px] text-xs"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Full Month Attendance</span>
            </button>
          </div>
        </div>
      </div>

      {/* Payslip Modal directly from Calculated Pay */}
      {payslipPreview && (
        <PayslipModal
          payslip={payslipPreview.payroll}
          selectedMonth={selectedMonth}
          initialOvertimeBonus={payslipPreview.overtimePay}
          onClose={() => setPayslipPreview(null)}
        />
      )}

      {/* Official Printable/PDF Bulk 31-Day Sheet Export */}
      {showBulkSheetExport && (
        <MonthlySheetExportModal
          employeeName={selectedEmployee.name}
          employeeId={selectedEmployee.employee_id}
          locationName={
            activeLocation?.location_name || selectedEmployee.location_name || 'Main Site'
          }
          selectedMonth={selectedMonth}
          rows={rows.map((row, idx) => ({
            day: row.day,
            date: row.date,
            checkIn: row.shifts?.map(s => s.check_in).join(' / ') || row.checkIn,
            checkOut: row.shifts?.map(s => s.check_out).join(' / ') || row.checkOut,
            overtimeMinutes: Math.round((computed.perRow[idx]?.effectiveOtHours || 0) * 60),
            status: row.mode,
          }))}
          onExportCsv={handleExportSheetCsv}
          onClose={() => setShowBulkSheetExport(false)}
        />
      )}
    </div>
  );
}
