import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AttendanceRecord, Employee, SiteLocation } from '../src/types';
import { latestShift, validateCheckout, validateShift } from '../src/lib/shifts';
import { calculateEmployeePayroll } from '../src/lib/payroll';
import { DEFAULT_BASELINE_POLICY, evaluateAttendanceOvertime } from '../src/lib/overtime-engine';

const employee: Employee = {
  employee_id: 'E1', name: 'Test', phone: '', designation: 'Engineer', location_id: 'S1', status: 'ACTIVE',
};
const location: SiteLocation = {
  location_id: 'S1', location_name: 'Office', address: '', latitude: 0, longitude: 0, radius: 50,
};
const morning: AttendanceRecord = {
  attendance_id: 'A1', employee_id: employee.employee_id, name: employee.name, date: '2026-12-16',
  check_in: '09:00:00', check_out: '12:00:00', status: 'PRESENT', latitude: 0, longitude: 0,
};
const afternoon = { ...morning, attendance_id: 'A2', check_in: '13:00', check_out: '18:00' };
const open = { ...afternoon, check_out: '-' };

test('open shifts can be closed once and cannot end at or before arrival', () => {
  assert.equal(latestShift([open, morning]), open);
  validateCheckout(open, '17:00', [morning, open]);
  assert.throws(() => validateCheckout(open, '13:00:00', [open]), /later/);
  assert.throws(() => validateCheckout(open, '12:00', [open]), /later/);
  assert.throws(() => validateCheckout(afternoon, '19:00', [afternoon]), /no longer open/);
});

test('adjacent shifts are allowed, conflicting records for the same person and day are rejected', () => {
  validateShift({ ...open, check_in: '12:00' }, [morning]);
  validateShift({ ...morning, employee_id: 'E2' }, [open]);
  assert.throws(() => validateShift({ ...open, check_in: '11:59' }, [morning]), /overlaps/);
  assert.throws(() => validateShift({ ...open, attendance_id: 'A3' }, [open]), /open shift/);
  assert.throws(() => validateShift({ ...open, status: 'ABSENT' }, [morning]), /absence/);
});

test('payroll counts only worked intervals and applies the configured daily break once', () => {
  const records = [afternoon, morning, { ...morning, attendance_id: 'legacy', check_in: '10:00' }];
  const pay = calculateEmployeePayroll(employee, records);
  assert.equal(pay.hoursWorked, 8);
  assert.equal(pay.fullDays, 1);
  assert.equal(pay.halfDays, 0);
  assert.equal(calculateEmployeePayroll(employee, records, undefined, 26, {
    ...location, unpaid_break_minutes: 30,
  }).hoursWorked, 7.5);
});

test('overtime excludes the gap and evaluates the daily threshold once', () => {
  const ot = evaluateAttendanceOvertime({
    record: morning, shifts: [morning, { ...afternoon, check_out: '19:00' }],
    employee, location, holidays: [], employeeMonthlyPay: 26000,
    policies: [{ ...DEFAULT_BASELINE_POLICY, unpaid_break_minutes: 0 }],
  });
  assert.equal(ot.netWorkedMinutes, 540);
  assert.equal(ot.suggestedRawMinutes, 60);
});
