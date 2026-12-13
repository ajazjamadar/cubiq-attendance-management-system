import {
  Employee,
  AttendanceRecord,
  SiteLocation,
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
  OvertimeRateLine,
} from '@/types';
import { calculateHoursWorked, classifyShiftType } from './attendance-utils';
import {
  DEFAULT_BASELINE_POLICY,
  evaluateAttendanceOvertime,
  groupPayableOvertimeRates,
  reconcileDailyAndWeeklyOvertime,
  paiseToRupees,
} from './overtime-engine';

export interface EmployeePayroll {
  employeeId: string;
  name: string;
  designation: string;
  locationName: string;
  dateOfJoining?: string;
  monthlyPay: number;
  hoursWorked: number;
  fullDays: number;
  halfDays: number;
  leavesTaken: number;
  standardWorkingDays: number;
  dailyRate: number;
  payableDays: number;
  leaveDeductions: number;
  otPayableMinutes: number;
  otAmountInr: number;
  otRateLines: OvertimeRateLine[];
  otPendingCount: number;
  otDisputedCount: number;
  netSalary: number;
  recordsCount: number;
}

export const DEFAULT_DESIGNATION_PAY: Record<string, number> = {
  'Site Engineer': 35000,
  'Safety Officer': 28000,
  'Quality Inspector': 30000,
  'Foreman': 24000,
  'Mason': 20000,
  'Electrician': 22000,
  'Carpenter': 21000,
  'Default': 25000,
};

export function getDefaultMonthlyPay(designation?: string): number {
  if (!designation) return DEFAULT_DESIGNATION_PAY['Default'];
  for (const [key, pay] of Object.entries(DEFAULT_DESIGNATION_PAY)) {
    if (designation.toLowerCase().includes(key.toLowerCase())) {
      return pay;
    }
  }
  return DEFAULT_DESIGNATION_PAY['Default'];
}

export function calculateEmployeePayroll(
  employee: Employee,
  records: AttendanceRecord[],
  customMonthlyPay?: number,
  standardWorkingDays: number = 26,
  siteLocation?: SiteLocation,
  overtimeContext?: {
    policies?: OvertimePolicy[];
    holidays?: HolidayRecord[];
    overtimeRequests?: OvertimeRequest[];
  }
): EmployeePayroll {
  const monthlyPay = customMonthlyPay ?? employee.monthly_pay ?? getDefaultMonthlyPay(employee.designation);
  const fullDayHours = siteLocation?.full_day_hours ?? 7.0;
  const halfDayHours = siteLocation?.half_day_hours ?? 4.0;
  const defaultBreak = siteLocation?.unpaid_break_minutes ?? 0;

  let totalHours = 0;
  let fullDays = 0;
  let halfDays = 0;

  const daysMap = new Map<string, { hours: number; isComplete: boolean; record: AttendanceRecord }>();

  for (const rec of records) {
    if (rec.status === 'ABSENT') continue;
    const { hoursDecimal, isComplete } = calculateHoursWorked(rec.check_in, rec.check_out, {
      workDate: rec.date,
      checkOutDate: rec.check_out_date,
      isOvernight: rec.is_overnight,
      unpaidBreakMinutes: rec.unpaid_break_minutes ?? defaultBreak,
    });
    const existing = daysMap.get(rec.date);
    if (!existing || hoursDecimal > existing.hours) {
      daysMap.set(rec.date, { hours: hoursDecimal, isComplete, record: rec });
    }
  }

  daysMap.forEach((dayData) => {
    totalHours += dayData.hours;
    const shift = classifyShiftType(dayData.hours, dayData.isComplete, fullDayHours, halfDayHours);
    if (shift === 'FULL_DAY') {
      fullDays += 1;
    } else if (shift === 'HALF_DAY') {
      halfDays += 1;
    }
  });

  const safeWorkingDays = Math.max(1, standardWorkingDays);
  const attendedDaysCount = fullDays + halfDays;
  const leavesTaken = Math.max(0, safeWorkingDays - attendedDaysCount);

  // Minor-unit paise arithmetic for daily base pay
  const monthlyPayPaise = Math.round(monthlyPay * 100);
  const dailyRatePaise = Math.round(monthlyPayPaise / safeWorkingDays);
  const dailyRate = paiseToRupees(dailyRatePaise);
  const payableDays = Math.min(safeWorkingDays, fullDays + halfDays * 0.5);
  const baseEarnedPaise = Math.max(
    0,
    Math.min(monthlyPayPaise, Math.round(payableDays * dailyRatePaise))
  );
  const baseEarnedInr = Math.round(paiseToRupees(baseEarnedPaise));
  const leaveDeductions = Math.max(0, monthlyPay - baseEarnedInr);

  // Authoritative Overtime Reconciliation
  const policies = overtimeContext?.policies?.length
    ? overtimeContext.policies
    : [DEFAULT_BASELINE_POLICY];
  const holidays = overtimeContext?.holidays || [];
  const empRequests = (overtimeContext?.overtimeRequests || []).filter(
    (r) => r.employee_id === employee.employee_id
  );

  const datesCovered = new Set<string>();
  const dailyBreakdowns = [];

  for (const [dateStr, dayObj] of Array.from(daysMap.entries())) {
    datesCovered.add(dateStr);
    const reqForDate = empRequests.find((r) => r.work_date === dateStr && r.status !== 'REJECTED')
      || empRequests.find((r) => r.work_date === dateStr);
    dailyBreakdowns.push(
      evaluateAttendanceOvertime({
        record: dayObj.record,
        overtimeRequest: reqForDate,
        employee,
        location: siteLocation,
        policies,
        holidays,
        employeeMonthlyPay: monthlyPay,
        standardWorkingDays: safeWorkingDays,
      })
    );
  }

  // Include standalone OT requests on dates without punch records
  for (const req of empRequests) {
    if (!datesCovered.has(req.work_date)) {
      dailyBreakdowns.push(
        evaluateAttendanceOvertime({
          overtimeRequest: req,
          employee,
          location: siteLocation,
          policies,
          holidays,
          employeeMonthlyPay: monthlyPay,
          standardWorkingDays: safeWorkingDays,
        })
      );
    }
  }

  const reconciledItems = reconcileDailyAndWeeklyOvertime(
    dailyBreakdowns,
    policies[0]?.weekly_threshold_minutes
  );
  const otSummary = groupPayableOvertimeRates(reconciledItems);
  const otAmountRounded = Math.round(otSummary.totalPayableAmountInr);
  const netSalary = baseEarnedInr + otAmountRounded;

  return {
    employeeId: employee.employee_id,
    name: employee.name,
    designation: employee.designation,
    locationName: employee.location_name || 'Main Site',
    dateOfJoining: employee.created_at,
    monthlyPay,
    hoursWorked: parseFloat(totalHours.toFixed(1)),
    fullDays,
    halfDays,
    leavesTaken,
    standardWorkingDays: safeWorkingDays,
    dailyRate,
    payableDays,
    leaveDeductions,
    otPayableMinutes: otSummary.totalPayableMinutes,
    otAmountInr: otAmountRounded,
    otRateLines: otSummary.rateLines,
    otPendingCount: otSummary.pendingCount,
    otDisputedCount: otSummary.disputedCount,
    netSalary,
    recordsCount: records.length,
  };
}

export function numberToIndianWords(num: number): string {
  const n = Math.max(0, Math.round(num));
  if (n === 0) return 'Zero';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number): string => {
    if (x === 0) return '';
    if (x < 20) return ones[x];
    const t = Math.floor(x / 10);
    const u = x % 10;
    return u > 0 ? `${tens[t]} ${ones[u]}` : tens[t];
  };

  const parts: string[] = [];
  let rem = n;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const hundred = Math.floor(rem / 100);
  rem %= 100;

  if (crore > 0) parts.push(`${numberToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ones[hundred]} Hundred`);
  if (rem > 0) parts.push(twoDigits(rem));

  return parts.join(' ').trim();
}
