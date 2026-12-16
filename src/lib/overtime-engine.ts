import {
  AttendanceRecord,
  Employee,
  HolidayRecord,
  OvertimePolicy,
  OvertimeRateLine,
  OvertimeRequest,
  OvertimeRoundingMode,
  SiteLocation,
} from '@/types';

import { workedPeriods } from './shifts';

export type OvertimeFlag =
  | 'MISSING_PUNCH'
  | 'REVERSED_TIMESTAMPS'
  | 'MISSING_SHIFT'
  | 'UNCONFIGURED_POLICY'
  | 'OVERLAPPING_OT'
  | 'PENDING_APPROVAL'
  | 'NEEDS_CORRECTION'
  | 'CONFLICTING_OVERLAP';

export interface AttendanceOvertimeBreakdown {
  attendanceId?: string;
  employeeId: string;
  workDate: string;
  attributionRule: string;
  checkIn: string;
  checkOut: string;
  checkOutDate?: string;
  isOvernight: boolean;
  shiftWindowLabel: string;
  dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
  dayTypePrecedenceNote?: string;
  grossWorkedMinutes: number;
  unpaidBreakMinutes: number;
  netWorkedMinutes: number;
  regularScheduledMinutes: number;
  suggestedRawMinutes: number;
  suggestedRoundedMinutes: number;
  weeklyExtraMinutes: number;
  requestedMinutes: number;
  approvedMinutes: number;
  payableMinutes: number;
  appliedHourlyRateInr: number | null;
  payableAmountPaise: number;
  payableAmountInr: number;
  modeActive: OvertimePolicy['mode'] | 'NONE';
  policyId?: string;
  policyName?: string;
  requestId?: string;
  reviewStatus:
    | 'AUTO_APPROVED'
    | 'PENDING'
    | 'APPROVED'
    | 'PARTIAL'
    | 'NEEDS_CORRECTION'
    | 'REJECTED'
    | 'NONE';
  flags: OvertimeFlag[];
  ruleApplied: string;
}

export const DEFAULT_BASELINE_POLICY: OvertimePolicy = {
  policy_id: 'OT-POL-DEFAULT',
  name: 'Standard Daily Threshold (Configured Default)',
  location_id: 'GLOBAL',
  effective_from: '2020-01-01',
  mode: 'BEYOND_SCHEDULE',
  daily_threshold_minutes: 480, // 8 hours regular daily threshold
  weekly_threshold_minutes: undefined,
  unpaid_break_minutes: 60, // 1h unpaid break subtracted once when gross > 60m
  rate_type: 'MULTIPLIER',
  multiplier: 1.5,
  rest_day_weekday: 0, // Sunday
  rest_day_multiplier: 1.5,
  holiday_multiplier: 2.0, // Holiday precedes Rest Day
  rounding_minutes: 15,
  rounding_mode: 'NEAREST',
  requires_approval: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

export function parseTimeToSeconds(timeStr?: string): number | null {
  if (!timeStr || timeStr === '-' || timeStr.trim() === '') return null;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const s = match[3] ? parseInt(match[3], 10) : 0;
  if (h > 23 || m > 59 || s > 59) return null;
  return h * 3600 + m * 60 + s;
}

export function formatMinutesAsHHMM(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function minutesToDecimalHours(totalMinutes: number): number {
  return parseFloat((Math.max(0, totalMinutes) / 60).toFixed(2));
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function roundCurrencyInr(inr: number): number {
  return Math.round(inr * 100) / 100;
}

/**
 * Computes exact OT currency amount in integer paise without floating drift.
 * Fixture check: 90 payable minutes at ₹200/hr => Math.round((90 * 20000) / 60) = 30000 paise = ₹300.
 */
export function computeOvertimeAmountPaise(
  payableMinutes: number,
  hourlyRateInr: number
): number {
  if (payableMinutes <= 0 || hourlyRateInr <= 0) return 0;
  const ratePaisePerHour = Math.round(hourlyRateInr * 100);
  return Math.round((payableMinutes * ratePaisePerHour) / 60);
}

export function roundOvertimeMinutes(
  minutes: number,
  increment: 1 | 5 | 15 | 30 = 15,
  mode: OvertimeRoundingMode = 'NEAREST'
): number {
  if (minutes <= 0) return 0;
  if (increment <= 1) return Math.round(minutes);
  const ratio = minutes / increment;
  if (mode === 'FLOOR') return Math.floor(ratio) * increment;
  if (mode === 'CEIL') return Math.ceil(ratio) * increment;
  return Math.round(ratio) * increment;
}

/**
 * Parses elapsed work interval using full calendar timestamps when dates differ,
 * flagging missing punches and reversed timestamps explicitly instead of silently guessing.
 */
export function evaluateIntervalMinutes(params: {
  workDate: string;
  checkIn: string;
  checkOut?: string;
  checkOutDate?: string;
  isOvernight?: boolean;
}): {
  grossMinutes: number;
  flags: OvertimeFlag[];
  isOvernightResolved: boolean;
} {
  const flags: OvertimeFlag[] = [];
  const inSec = parseTimeToSeconds(params.checkIn);

  if (inSec === null) {
    flags.push('MISSING_PUNCH');
    return { grossMinutes: 0, flags, isOvernightResolved: false };
  }

  if (!params.checkOut || params.checkOut === '-' || params.checkOut.trim() === '') {
    flags.push('MISSING_PUNCH');
    return { grossMinutes: 0, flags, isOvernightResolved: false };
  }

  const outSec = parseTimeToSeconds(params.checkOut);
  if (outSec === null) {
    flags.push('MISSING_PUNCH');
    return { grossMinutes: 0, flags, isOvernightResolved: false };
  }

  if (params.checkOutDate && params.checkOutDate !== params.workDate) {
    const startMs = Date.parse(`${params.workDate}T00:00:00Z`) + inSec * 1000;
    const endMs = Date.parse(`${params.checkOutDate}T00:00:00Z`) + outSec * 1000;
    if (isNaN(startMs) || isNaN(endMs) || endMs < startMs) {
      flags.push('REVERSED_TIMESTAMPS');
      return { grossMinutes: 0, flags, isOvernightResolved: false };
    }
    return {
      grossMinutes: Math.round((endMs - startMs) / 60000),
      flags,
      isOvernightResolved: true,
    };
  }

  if (outSec < inSec) {
    if (params.isOvernight) {
      const diffSec = outSec + 24 * 3600 - inSec;
      return {
        grossMinutes: Math.round(diffSec / 60),
        flags,
        isOvernightResolved: true,
      };
    }
    // Reversed check-in / check-out without overnight marker
    flags.push('REVERSED_TIMESTAMPS');
    return { grossMinutes: 0, flags, isOvernightResolved: false };
  }

  return {
    grossMinutes: Math.round((outSec - inSec) / 60),
    flags,
    isOvernightResolved: Boolean(params.isOvernight),
  };
}

/**
 * Resolves the latest effective-dated OvertimePolicy for a site/date.
 */
export function resolveEffectiveOvertimePolicy(
  policies: OvertimePolicy[],
  locationId: string | undefined,
  workDate: string
): OvertimePolicy | null {
  const candidates = policies.filter(
    (p) =>
      p.effective_from <= workDate &&
      (p.location_id === locationId || p.location_id === 'GLOBAL')
  );
  if (candidates.length === 0) return null;

  const siteSpecific = candidates
    .filter((p) => p.location_id === locationId)
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  if (siteSpecific.length > 0) return siteSpecific[0];

  const globalMatches = candidates
    .filter((p) => p.location_id === 'GLOBAL')
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  return globalMatches[0] || null;
}

/**
 * Resolves Day Type with explicit precedence: HOLIDAY overrides REST_DAY overrides REGULAR.
 */
export function resolveDayType(
  workDate: string,
  locationId: string | undefined,
  holidays: HolidayRecord[],
  restDayWeekday: number = 0
): {
  dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
  precedenceNote?: string;
} {
  const isHoliday = holidays.some(
    (h) => h.date === workDate && (h.location_id === 'ALL' || h.location_id === locationId)
  );
  const parsed = new Date(`${workDate}T00:00:00Z`);
  const isRestDay = !isNaN(parsed.getTime()) && parsed.getUTCDay() === restDayWeekday;

  if (isHoliday && isRestDay) {
    return {
      dayType: 'HOLIDAY',
      precedenceNote: 'Date is both holiday and rest day; holiday rule overrides rest day without stacking.',
    };
  }
  if (isHoliday) return { dayType: 'HOLIDAY' };
  if (isRestDay) return { dayType: 'REST_DAY' };
  return { dayType: 'REGULAR' };
}

/**
 * Computes outside-scheduled-window minutes cleanly without overlapping the scheduled window.
 */
function computeOutsideWindowMinutes(params: {
  workDate: string;
  checkIn: string;
  checkOut: string;
  isOvernight: boolean;
  shiftStart: string;
  shiftEnd: string;
}): number {
  const inSec = parseTimeToSeconds(params.checkIn);
  const outSecRaw = parseTimeToSeconds(params.checkOut);
  const sStart = parseTimeToSeconds(params.shiftStart);
  const sEndRaw = parseTimeToSeconds(params.shiftEnd);
  if (inSec === null || outSecRaw === null || sStart === null || sEndRaw === null) return 0;

  const outSec = params.isOvernight || outSecRaw < inSec ? outSecRaw + 86400 : outSecRaw;
  const sEnd = sEndRaw < sStart ? sEndRaw + 86400 : sEndRaw;

  const workStart = inSec;
  const workEnd = outSec;
  if (workEnd <= workStart) return 0;

  // Overlap between [workStart, workEnd] and [sStart, sEnd]
  const overlapStart = Math.max(workStart, sStart);
  const overlapEnd = Math.min(workEnd, sEnd);
  const insideSeconds = Math.max(0, overlapEnd - overlapStart);
  const totalSeconds = workEnd - workStart;

  return Math.max(0, Math.round((totalSeconds - insideSeconds) / 60));
}

export function resolveHourlyOvertimeRate(params: {
  policy: OvertimePolicy | null;
  dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
  employeeMonthlyPay: number;
  standardWorkingDays: number;
  scheduledDailyHours: number;
}): {
  rateInr: number | null;
  unconfigured: boolean;
} {
  const { policy, dayType, employeeMonthlyPay, standardWorkingDays, scheduledDailyHours } = params;
  if (!policy) {
    return { rateInr: null, unconfigured: true };
  }

  if (policy.rate_type === 'FIXED_HOURLY') {
    if (typeof policy.fixed_hourly_rate !== 'number' || policy.fixed_hourly_rate <= 0) {
      return { rateInr: null, unconfigured: true };
    }
    // Fixed hourly rate is treated as final rate directly on regular days;
    // rest day/holiday only apply multiplier if policy defines a higher multiplier (> 1) AND rate_type is MULTIPLIER,
    // OR on fixed rate use fixed_hourly_rate directly so configured final OT rate is never unexpectedly doubled.
    return { rateInr: roundCurrencyInr(policy.fixed_hourly_rate), unconfigured: false };
  }

  // MULTIPLIER mode: compute base hourly rate from employee monthly salary & working base, apply multiplier ONCE.
  if (typeof policy.multiplier !== 'number' || policy.multiplier <= 0) {
    return { rateInr: null, unconfigured: true };
  }

  const baseHours = Math.max(1, standardWorkingDays) * Math.max(1, scheduledDailyHours);
  const baseHourlyRate = employeeMonthlyPay / baseHours;

  const multiplier =
    dayType === 'HOLIDAY'
      ? policy.holiday_multiplier || policy.multiplier
      : dayType === 'REST_DAY'
      ? policy.rest_day_multiplier || policy.multiplier
      : policy.multiplier;

  return {
    rateInr: roundCurrencyInr(baseHourlyRate * multiplier),
    unconfigured: false,
  };
}

/**
 * Single authoritative evaluation of one attendance day + optional overtime request.
 */
export function evaluateAttendanceOvertime(params: {
  record?: AttendanceRecord;
  shifts?: AttendanceRecord[];
  overtimeRequest?: OvertimeRequest;
  employee: Employee;
  location?: SiteLocation;
  policies: OvertimePolicy[];
  holidays: HolidayRecord[];
  employeeMonthlyPay: number;
  standardWorkingDays?: number;
}): AttendanceOvertimeBreakdown {
  const {
    record,
    overtimeRequest,
    employee,
    location,
    policies,
    holidays,
    employeeMonthlyPay,
    standardWorkingDays = 26,
  } = params;

  const workDate = record?.date || overtimeRequest?.work_date || new Date().toISOString().split('T')[0];
  const policy = resolveEffectiveOvertimePolicy(policies, location?.location_id || employee.location_id, workDate);
  const flags: OvertimeFlag[] = [];

  if (!location) {
    flags.push('MISSING_SHIFT');
  }

  const shiftStart = location?.shift_start || '09:00';
  const shiftEnd = location?.shift_end || '18:00';
  const shiftWindowLabel = location ? `${shiftStart}–${shiftEnd}` : 'Unassigned shift';

  const { dayType, precedenceNote } = resolveDayType(
    workDate,
    location?.location_id || employee.location_id,
    holidays,
    policy?.rest_day_weekday ?? 0
  );

  // Interval calculation from punch record (or fallback to request interval when standalone request)
  const checkIn = record?.check_in || overtimeRequest?.interval_start || '';
  const shifts = workedPeriods(params.shifts ?? []);
  const checkOut = shifts[shifts.length - 1]?.check_out ?? record?.check_out ?? overtimeRequest?.interval_end ?? '-';
  const isOvernightFlag = Boolean(record?.is_overnight || overtimeRequest?.is_overnight);

  let grossWorkedMinutes = 0;
  let isOvernight = isOvernightFlag;

  if (record && record.status === 'ABSENT') {
    grossWorkedMinutes = 0;
  } else if (shifts.length > 1) {
    for (const shift of shifts) {
      const interval = evaluateIntervalMinutes({
        workDate, checkIn: shift.check_in, checkOut: shift.check_out,
        checkOutDate: shift.check_out_date, isOvernight: shift.is_overnight,
      });
      grossWorkedMinutes += interval.grossMinutes;
      isOvernight ||= interval.isOvernightResolved;
      for (const flag of interval.flags) if (!flags.includes(flag)) flags.push(flag);
    }
  } else if (checkIn) {
    const interval = evaluateIntervalMinutes({
      workDate,
      checkIn,
      checkOut,
      checkOutDate: record?.check_out_date,
      isOvernight: isOvernightFlag,
    });
    grossWorkedMinutes = interval.grossMinutes;
    isOvernight = interval.isOvernightResolved;
    interval.flags.forEach((f) => {
      if (!flags.includes(f)) flags.push(f);
    });
  } else {
    flags.push('MISSING_PUNCH');
  }

  // Subtract unpaid break AT MOST ONCE per work day when gross work exceeds break duration
  const configuredBreak =
    record?.unpaid_break_minutes ??
    policy?.unpaid_break_minutes ??
    location?.unpaid_break_minutes ??
    0;
  const unpaidBreakMinutes =
    grossWorkedMinutes > 0 && configuredBreak > 0
      ? Math.min(grossWorkedMinutes, configuredBreak)
      : 0;
  const netWorkedMinutes = Math.max(0, grossWorkedMinutes - unpaidBreakMinutes);

  // Regular scheduled threshold in minutes
  const shiftSpanRes = location
    ? evaluateIntervalMinutes({
        workDate,
        checkIn: shiftStart,
        checkOut: shiftEnd,
        isOvernight: parseTimeToSeconds(shiftEnd)! < parseTimeToSeconds(shiftStart)!,
      })
    : { grossMinutes: 480 };
  const netShiftMinutes = Math.max(
    0,
    shiftSpanRes.grossMinutes - (policy?.unpaid_break_minutes ?? location?.unpaid_break_minutes ?? 0)
  );
  const regularScheduledMinutes =
    policy?.daily_threshold_minutes ?? (location?.full_day_hours ? Math.round(location.full_day_hours * 60) : netShiftMinutes);

  const scheduledHoursForRate = Math.max(1, regularScheduledMinutes / 60);

  const rateResolution = resolveHourlyOvertimeRate({
    policy,
    dayType,
    employeeMonthlyPay,
    standardWorkingDays,
    scheduledDailyHours: scheduledHoursForRate,
  });

  if (rateResolution.unconfigured) {
    flags.push('UNCONFIGURED_POLICY');
  }

  // Compute raw suggested OT minutes by active mode (only when interval is valid & reversible check passed)
  let suggestedRawMinutes = 0;
  const hasPunchError =
    flags.includes('MISSING_PUNCH') || flags.includes('REVERSED_TIMESTAMPS') || flags.includes('MISSING_SHIFT');

  if (!hasPunchError && policy) {
    if (dayType === 'HOLIDAY' || dayType === 'REST_DAY') {
      // Worked hours on non-working Holiday / Rest Day count cleanly as eligible OT
      suggestedRawMinutes = netWorkedMinutes;
    } else if (policy.mode === 'BEYOND_SCHEDULE') {
      suggestedRawMinutes = Math.max(0, netWorkedMinutes - regularScheduledMinutes);
    } else if (policy.mode === 'OUTSIDE_WINDOW') {
      suggestedRawMinutes = shifts.length > 1
        ? shifts.reduce((total, shift) => total + computeOutsideWindowMinutes({
            workDate, checkIn: shift.check_in, checkOut: shift.check_out,
            isOvernight: Boolean(shift.is_overnight), shiftStart, shiftEnd,
          }), 0)
        : computeOutsideWindowMinutes({ workDate, checkIn, checkOut, isOvernight, shiftStart, shiftEnd });
    } else if (policy.mode === 'SEPARATE_EXTRA') {
      suggestedRawMinutes = 0; // Only explicit separate OT requests apply
    }
  }

  const suggestedRoundedMinutes = policy
    ? roundOvertimeMinutes(suggestedRawMinutes, policy.rounding_minutes, policy.rounding_mode)
    : suggestedRawMinutes;

  // Determine requested, approved & payable minutes cleanly across review states
  const requestedMinutes = overtimeRequest ? overtimeRequest.requested_minutes : 0;
  let approvedMinutes = 0;
  let payableMinutes = 0;
  let reviewStatus: AttendanceOvertimeBreakdown['reviewStatus'] = 'NONE';

  if (overtimeRequest) {
    reviewStatus = overtimeRequest.status;
    if (overtimeRequest.status === 'APPROVED') {
      approvedMinutes = overtimeRequest.approved_minutes ?? overtimeRequest.requested_minutes;
      payableMinutes = approvedMinutes;
    } else if (overtimeRequest.status === 'PARTIAL') {
      approvedMinutes = overtimeRequest.approved_minutes ?? 0;
      payableMinutes = approvedMinutes;
    } else if (overtimeRequest.status === 'PENDING') {
      approvedMinutes = 0;
      payableMinutes = 0; // Never silently pay unresolved OT
      flags.push('PENDING_APPROVAL');
    } else if (overtimeRequest.status === 'NEEDS_CORRECTION') {
      approvedMinutes = 0;
      payableMinutes = 0;
      flags.push('NEEDS_CORRECTION');
    } else if (overtimeRequest.status === 'REJECTED') {
      approvedMinutes = 0;
      payableMinutes = 0;
    }
  } else if (suggestedRoundedMinutes > 0) {
    if (policy && !policy.requires_approval && !rateResolution.unconfigured) {
      reviewStatus = 'AUTO_APPROVED';
      approvedMinutes = suggestedRoundedMinutes;
      payableMinutes = suggestedRoundedMinutes;
    } else {
      reviewStatus = 'PENDING';
      approvedMinutes = 0;
      payableMinutes = 0;
      flags.push('PENDING_APPROVAL');
    }
  }

  // Applied hourly rate: request explicit override if approved with custom rate, else policy rate
  const appliedHourlyRateInr =
    overtimeRequest?.applied_rate_inr && overtimeRequest.applied_rate_inr > 0
      ? overtimeRequest.applied_rate_inr
      : rateResolution.rateInr;

  const payableAmountPaise =
    appliedHourlyRateInr !== null && payableMinutes > 0
      ? computeOvertimeAmountPaise(payableMinutes, appliedHourlyRateInr)
      : 0;

  const modeLabel = policy ? policy.mode : 'NONE';
  const ruleApplied = policy
    ? `${policy.name} (${modeLabel}${dayType !== 'REGULAR' ? ` • ${dayType}` : ''}${
        unpaidBreakMinutes > 0 ? ` • Break -${unpaidBreakMinutes}m` : ''
      })`
    : 'No effective overtime policy configured';

  return {
    attendanceId: record?.attendance_id,
    employeeId: employee.employee_id,
    workDate,
    attributionRule: 'Attributed to work_date (punch-in calendar date in site timezone)',
    checkIn: checkIn || '-',
    checkOut: checkOut || '-',
    checkOutDate: record?.check_out_date,
    isOvernight,
    shiftWindowLabel,
    dayType,
    dayTypePrecedenceNote: precedenceNote,
    grossWorkedMinutes,
    unpaidBreakMinutes,
    netWorkedMinutes,
    regularScheduledMinutes,
    suggestedRawMinutes,
    suggestedRoundedMinutes,
    weeklyExtraMinutes: 0,
    requestedMinutes,
    approvedMinutes,
    payableMinutes,
    appliedHourlyRateInr,
    payableAmountPaise,
    payableAmountInr: paiseToRupees(payableAmountPaise),
    modeActive: modeLabel,
    policyId: policy?.policy_id,
    policyName: policy?.name,
    requestId: overtimeRequest?.request_id,
    reviewStatus,
    flags,
    ruleApplied,
  };
}

/**
 * Reconciles daily vs weekly overtime thresholds in ISO week buckets without double counting.
 * Daily OT minutes are excluded from regular hours so the same minutes can never be counted twice.
 */
export function reconcileDailyAndWeeklyOvertime(
  dailyItems: AttendanceOvertimeBreakdown[],
  weeklyThresholdMinutes?: number
): AttendanceOvertimeBreakdown[] {
  if (!weeklyThresholdMinutes || weeklyThresholdMinutes <= 0) {
    return dailyItems;
  }

  const sorted = [...dailyItems].sort((a, b) => a.workDate.localeCompare(b.workDate));
  const weekRegularTotals = new Map<string, number>();

  return sorted.map((item) => {
    const dt = new Date(`${item.workDate}T00:00:00Z`);
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    const weekKey = `${item.employeeId}:${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

    const regularMinutesToday = Math.max(0, item.netWorkedMinutes - item.suggestedRawMinutes);
    const priorRegular = weekRegularTotals.get(weekKey) || 0;
    const nextRegular = priorRegular + regularMinutesToday;
    weekRegularTotals.set(weekKey, nextRegular);

    if (nextRegular <= weeklyThresholdMinutes) {
      return item;
    }

    const weeklyOverflowBefore = Math.max(0, priorRegular - weeklyThresholdMinutes);
    const weeklyOverflowAfter = Math.max(0, nextRegular - weeklyThresholdMinutes);
    const weeklyExtraMinutes = Math.max(0, weeklyOverflowAfter - weeklyOverflowBefore);

    if (weeklyExtraMinutes === 0) return item;

    const newSuggestedRaw = item.suggestedRawMinutes + weeklyExtraMinutes;
    const updatedPayableMinutes =
      item.reviewStatus === 'AUTO_APPROVED'
        ? item.payableMinutes + weeklyExtraMinutes
        : item.payableMinutes;
    const updatedPaise =
      item.appliedHourlyRateInr !== null
        ? computeOvertimeAmountPaise(updatedPayableMinutes, item.appliedHourlyRateInr)
        : 0;

    return {
      ...item,
      suggestedRawMinutes: newSuggestedRaw,
      suggestedRoundedMinutes: newSuggestedRaw,
      weeklyExtraMinutes,
      payableMinutes: updatedPayableMinutes,
      payableAmountPaise: updatedPaise,
      payableAmountInr: paiseToRupees(updatedPaise),
      ruleApplied: `${item.ruleApplied} + Weekly cap (${formatMinutesAsHHMM(weeklyThresholdMinutes)}) overflow`,
    };
  });
}

/**
 * Checks whether a manual OT interval overlaps existing attendance window or an existing OT request.
 */
export function detectOvertimeOverlap(params: {
  employeeId: string;
  workDate: string;
  intervalStart?: string;
  intervalEnd?: string;
  requestedMinutes: number;
  existingRecords: AttendanceRecord[];
  existingRequests: OvertimeRequest[];
  ignoreRequestId?: string;
}): { conflict: boolean; reason?: string } {
  const dupReq = params.existingRequests.find(
    (r) =>
      r.request_id !== params.ignoreRequestId &&
      r.employee_id === params.employeeId &&
      r.work_date === params.workDate &&
      r.status !== 'REJECTED' &&
      ((r.interval_start && r.interval_start === params.intervalStart && r.interval_end === params.intervalEnd) ||
        r.source === 'SUPERVISOR_MANUAL')
  );

  if (dupReq) {
    return {
      conflict: true,
      reason: `Existing active overtime request (${dupReq.request_id}, status: ${dupReq.status}) already exists for ${params.workDate}.`,
    };
  }

  if (params.intervalStart && params.intervalEnd) {
    const reqStart = parseTimeToSeconds(params.intervalStart);
    const reqEnd = parseTimeToSeconds(params.intervalEnd);
    const dayRecords = params.existingRecords.filter(
      (a) => a.employee_id === params.employeeId && a.date === params.workDate && a.status !== 'ABSENT'
    );
    for (const dayRecord of dayRecords) {
      if (reqStart === null || reqEnd === null) break;
      const punchStart = parseTimeToSeconds(dayRecord.check_in);
      const punchEnd = parseTimeToSeconds(dayRecord.check_out);
      if (punchStart !== null && punchEnd !== null) {
        const effReqEnd = reqEnd < reqStart ? reqEnd + 86400 : reqEnd;
        const effPunchEnd = punchEnd < punchStart ? punchEnd + 86400 : punchEnd;
        const overlapStart = Math.max(reqStart, punchStart);
        const overlapEnd = Math.min(effReqEnd, effPunchEnd);
        if (overlapEnd > overlapStart) {
          return {
            conflict: true,
            reason: `Submitted extra interval overlaps logged punch interval (${dayRecord.check_in}–${dayRecord.check_out}). Resolve via attendance correction instead of double-counting.`,
          };
        }
      }
    }
  }

  return { conflict: false };
}

/**
 * Groups payable OT breakdowns by applied hourly rate & day type for reconciled Payroll & Payslips.
 */
export function groupPayableOvertimeRates(
  items: AttendanceOvertimeBreakdown[]
): {
  totalPayableMinutes: number;
  totalPayableAmountInr: number;
  pendingCount: number;
  disputedCount: number;
  rateLines: OvertimeRateLine[];
} {
  const bucketMap = new Map<
    string,
    { dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY'; hourlyRateInr: number; minutes: number }
  >();

  let totalPayableMinutes = 0;
  let pendingCount = 0;
  let disputedCount = 0;

  for (const item of items) {
    if (item.reviewStatus === 'PENDING') pendingCount += 1;
    if (item.reviewStatus === 'NEEDS_CORRECTION') disputedCount += 1;

    if (item.payableMinutes > 0 && item.appliedHourlyRateInr !== null && item.appliedHourlyRateInr > 0) {
      totalPayableMinutes += item.payableMinutes;
      const key = `${item.dayType}:${item.appliedHourlyRateInr.toFixed(2)}`;
      const existing = bucketMap.get(key);
      if (existing) {
        existing.minutes += item.payableMinutes;
      } else {
        bucketMap.set(key, {
          dayType: item.dayType,
          hourlyRateInr: item.appliedHourlyRateInr,
          minutes: item.payableMinutes,
        });
      }
    }
  }

  const rateLines: OvertimeRateLine[] = [];
  let totalPaise = 0;

  bucketMap.forEach((b) => {
    const linePaise = computeOvertimeAmountPaise(b.minutes, b.hourlyRateInr);
    totalPaise += linePaise;
    const prefix =
      b.dayType === 'HOLIDAY'
        ? 'Holiday OT'
        : b.dayType === 'REST_DAY'
        ? 'Rest Day OT'
        : 'Overtime';
    rateLines.push({
      label: `${prefix} @ ₹${b.hourlyRateInr}/hr`,
      dayType: b.dayType,
      hourlyRateInr: b.hourlyRateInr,
      payableMinutes: b.minutes,
      payableHours: minutesToDecimalHours(b.minutes),
      amountInr: paiseToRupees(linePaise),
    });
  });

  return {
    totalPayableMinutes,
    totalPayableAmountInr: paiseToRupees(totalPaise),
    pendingCount,
    disputedCount,
    rateLines,
  };
}
