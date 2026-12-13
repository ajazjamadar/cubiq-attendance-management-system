/**
 * Calculates hours worked between checkIn and checkOut timestamps (format HH:mm or HH:mm:ss).
 */
export function calculateHoursWorked(
  checkIn: string,
  checkOut?: string
): {
  hoursDecimal: number;
  formatted: string;
  isComplete: boolean;
} {
  if (!checkIn || !checkOut || checkOut === '-' || checkOut.trim() === '') {
    return {
      hoursDecimal: 0,
      formatted: 'In Progress',
      isComplete: false,
    };
  }

  try {
    const parseTime = (timeStr: string) => {
      const parts = timeStr.trim().split(':').map((p) => parseInt(p, 10) || 0);
      const h = parts[0] || 0;
      const m = parts[1] || 0;
      const s = parts[2] || 0;
      return h * 3600 + m * 60 + s;
    };

    const inSec = parseTime(checkIn);
    const outSec = parseTime(checkOut);

    let diffSec = outSec - inSec;
    if (diffSec < 0) {
      diffSec += 24 * 3600;
    }

    const totalHours = diffSec / 3600;
    const h = Math.floor(totalHours);
    const m = Math.round((totalHours - h) * 60);

    return {
      hoursDecimal: parseFloat(totalHours.toFixed(2)),
      formatted: `${h}h ${m}m`,
      isComplete: true,
    };
  } catch {
    return {
      hoursDecimal: 0,
      formatted: '-',
      isComplete: false,
    };
  }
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
    const [inH, inM] = checkInTime.split(':').map((v) => parseInt(v, 10) || 0);
    const [shH, shM] = shiftStart.split(':').map((v) => parseInt(v, 10) || 0);

    const checkInMinutes = inH * 60 + inM;
    const allowedMinutes = shH * 60 + shM + graceMinutes;

    return checkInMinutes > allowedMinutes ? 'LATE' : 'ON_TIME';
  } catch {
    return 'ON_TIME';
  }
}
