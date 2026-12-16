import type { AttendanceRecord, SupervisorAttendanceRecord } from '@/types';
import { normalizeTimeToSeconds, validateAttendanceTimingInput } from './validation';

export type Shift = AttendanceRecord | SupervisorAttendanceRecord;

// Older manual entries can overlap. Count their union without changing the recorded punches.
export function workedPeriods(day: AttendanceRecord[]): AttendanceRecord[] {
  if (day.length < 2) return day;
  const periods: AttendanceRecord[] = [];
  for (const shift of [...day].sort((a, b) => a.check_in.localeCompare(b.check_in))) {
    const prev = periods[periods.length - 1];
    if (prev && !isOpenShift(prev) && !isOpenShift(shift)
      && !prev.is_overnight && !shift.is_overnight && prev.check_in < prev.check_out
      && shift.check_in < shift.check_out && shift.check_in < prev.check_out) {
      if (shift.check_out > prev.check_out) periods[periods.length - 1] = { ...prev, check_out: shift.check_out };
    } else {
      periods.push(shift);
    }
  }
  return periods;
}

export function isOpenShift(record: Pick<Shift, 'check_out'> & { status?: string }) {
  return record.status !== 'ABSENT' && (!record.check_out || record.check_out === '-');
}

export function latestShift<T extends Shift>(records: T[]): T | undefined {
  return records.reduce<T | undefined>((latest, rec) => {
    if ('status' in rec && rec.status === 'ABSENT') return latest;
    if (!latest || (isOpenShift(rec) && !isOpenShift(latest))) return rec;
    return isOpenShift(rec) === isOpenShift(latest) && rec.check_in > latest.check_in ? rec : latest;
  }, undefined);
}

export function samePerson(a: Shift, b: Shift) {
  return 'employee_id' in a
    ? 'employee_id' in b && a.employee_id === b.employee_id
    : 'supervisor_id' in b && a.supervisor_id === b.supervisor_id;
}

// A person can have multiple disjoint shifts, including adjacent intervals, on one site-local date.
export function validateShift(next: Shift, records: Shift[]) {
  const absent = 'status' in next && next.status === 'ABSENT';
  const start = normalizeTimeToSeconds(next.check_in);
  const end = isOpenShift(next) ? '24:00:00' : normalizeTimeToSeconds(next.check_out || '-');
  if (!absent) {
    const timing = validateAttendanceTimingInput({ date: next.date, checkIn: start, checkOut: next.check_out });
    if (!timing.valid) throw new Error(timing.error);
    if (end <= start) throw new Error('Check-out must be later than check-in on the same date.');
  }
  for (const other of records) {
    if (other.attendance_id === next.attendance_id || other.date !== next.date || !samePerson(next, other)) continue;
    if (absent || ('status' in other && other.status === 'ABSENT')) {
      throw new Error('An absence cannot share a day with another attendance record. Edit the existing record first.');
    }
    const otherEnd = isOpenShift(other) ? '24:00:00' : normalizeTimeToSeconds(other.check_out);
    if (start < otherEnd && normalizeTimeToSeconds(other.check_in) < end) {
      throw new Error(isOpenShift(other)
        ? 'Check out the open shift starting at ' + other.check_in + ' first.'
        : 'This time overlaps the shift from ' + other.check_in + ' to ' + other.check_out + '.');
    }
  }
}

export function validateCheckout(record: Shift | undefined, time: string, records: Shift[]) {
  if (!record || !isOpenShift(record)) throw new Error('This shift is no longer open. Refresh attendance.');
  if (!time || time === '-') throw new Error('Enter a valid check-out time.');
  validateShift({ ...record, check_out: time }, records);
}
