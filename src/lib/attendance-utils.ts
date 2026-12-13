import { evaluateIntervalMinutes, parseTimeToSeconds } from './overtime-engine';

/**
 * Calculates hours worked between checkIn and checkOut timestamps (format HH:mm or HH:mm:ss).
 * Uses strict interval validation; flags reversed timestamps unless explicit isOvernight is set.
 */
export function calculateHoursWorked(
  checkIn: string,
  checkOut?: string,
  options?: {
    workDate?: string;
    checkOutDate?: string;
    isOvernight?: boolean;
    unpaidBreakMinutes?: number;
  }
): {
  hoursDecimal: number;
  formatted: string;
  isComplete: boolean;
  isReversed?: boolean;
} {
  if (!checkIn || !checkOut || checkOut === '-' || checkOut.trim() === '') {
    return {
      hoursDecimal: 0,
      formatted: 'In Progress',
      isComplete: false,
    };
  }

  const inSec = parseTimeToSeconds(checkIn);
  const outSec = parseTimeToSeconds(checkOut);
  if (inSec === null || outSec === null) {
    return {
      hoursDecimal: 0,
      formatted: '-',
      isComplete: false,
    };
  }

  const interval = evaluateIntervalMinutes({
    workDate: options?.workDate || '2026-01-01',
    checkIn,
    checkOut,
    checkOutDate: options?.checkOutDate,
    isOvernight: options?.isOvernight,
  });

  if (interval.flags.includes('REVERSED_TIMESTAMPS')) {
    return {
      hoursDecimal: 0,
      formatted: 'Invalid',
      isComplete: false,
      isReversed: true,
    };
  }

  const breakMins = options?.unpaidBreakMinutes ?? 0;
  const netMinutes = Math.max(
    0,
    interval.grossMinutes - (breakMins > 0 && interval.grossMinutes > breakMins ? breakMins : 0)
  );
  const totalHours = netMinutes / 60;
  const h = Math.floor(netMinutes / 60);
  const m = netMinutes % 60;

  return {
    hoursDecimal: parseFloat(totalHours.toFixed(2)),
    formatted: `${h}h ${m}m`,
    isComplete: true,
  };
}

/**
 * Classifies an attendance shift with customizable thresholds:
 * - FULL_DAY: >= fullDayHours (default 7.0)
 * - HALF_DAY: >= halfDayHours (default 4.0) and < fullDayHours
 * - LEAVE: < halfDayHours
 */
export function classifyShiftType(
  hoursDecimal: number,
  isComplete: boolean,
  fullDayHours: number = 7.0,
  halfDayHours: number = 4.0
): 'FULL_DAY' | 'HALF_DAY' | 'LEAVE' {
  if (!isComplete) return 'HALF_DAY';
  if (hoursDecimal >= fullDayHours) return 'FULL_DAY';
  if (hoursDecimal >= halfDayHours) return 'HALF_DAY';
  return 'LEAVE';
}

/**
 * Evaluates punctuality against site custom shift start and grace minutes.
 */
export function evaluatePunctuality(
  checkInTime: string,
  shiftStart: string = '09:00',
  graceMinutes: number = 15
): 'ON_TIME' | 'LATE' {
  try {
    const inSec = parseTimeToSeconds(checkInTime);
    const shiftSec = parseTimeToSeconds(shiftStart);
    if (inSec === null || shiftSec === null) return 'ON_TIME';

    const allowedSec = shiftSec + graceMinutes * 60;
    return inSec > allowedSec ? 'LATE' : 'ON_TIME';
  } catch {
    return 'ON_TIME';
  }
}
