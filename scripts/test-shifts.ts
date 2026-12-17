import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AttendanceRecord, Employee, SiteLocation } from '../src/types';
import { validateAttendancePosition, validateGeofence } from '../src/lib/geo';
import { getCurrentGpsReading } from '../src/lib/gps';
import { validateLocationInput } from '../src/lib/validation';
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

test('geofence uses the full distance, includes the boundary and caps legacy settings', () => {
  const degrees = (m: number) => m / 6371000 * 180 / Math.PI;
  for (const metres of [0, 99.99, 100, 100.0001, 100.1, 100.49, 101, 200]) {
    for (const radius of [50, 100, 150]) {
      const inside = metres <= Math.min(radius, 100);
      assert.equal(validateGeofence(12 + degrees(metres), 77, 12, 77, radius).isValid, inside);
      assert.equal(validateGeofence(0, -degrees(metres), 0, 0, radius).isValid, inside);
    }
  }
  assert.equal(validateGeofence(degrees(50), 0, 0, 0, 50).isValid, true);
  assert.equal(validateGeofence(degrees(50.01), 0, 0, 0, 50).isValid, false);
  const site = { locationName: 'Site', address: 'Office', latitude: 12, longitude: 77 };
  assert.ok(validateLocationInput({ ...site, radius: 100 }).valid);
  assert.ok(!validateLocationInput({ ...site, radius: 100.01 }).valid);
});

test('attendance requires valid site settings and a fresh, precise GPS reading', () => {
  const now = Date.now();
  const reading = { latitude: 0, longitude: 0, accuracy: 3, timestamp: now };
  assert.ok(validateAttendancePosition(reading, location, now).isValid);
  assert.ok(!validateAttendancePosition(undefined, location, now).isValid);
  for (const change of [
    { accuracy: 0 }, { accuracy: 51 }, { accuracy: NaN }, { timestamp: now - 60001 },
    { timestamp: now + 60001 }, { latitude: -91 }, { longitude: 181 }, { longitude: NaN },
  ]) assert.ok(!validateAttendancePosition({ ...reading, ...change }, location, now).isValid);
  for (const change of [{ radius: Infinity }, { radius: -1 }, { latitude: NaN }, { longitude: 200 }]) {
    assert.ok(!validateAttendancePosition(reading, { ...location, ...change }, now).isValid);
  }
});

test('each attendance request asks for a fresh high-accuracy position without rounding', async t => {
  let count = 0;
  const geolocation = {
    getCurrentPosition(success: PositionCallback, _error: PositionErrorCallback, options: PositionOptions) {
      assert.equal(options.maximumAge, 0);
      assert.equal(options.enableHighAccuracy, true);
      const coords = { latitude: 12.0000001 * ++count, longitude: 77, accuracy: 5 };
      success({ coords, timestamp: Date.now() } as GeolocationPosition);
    },
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else Reflect.deleteProperty(globalThis, 'navigator');
  });
  assert.equal((await getCurrentGpsReading()).latitude, 12.0000001);
  assert.equal((await getCurrentGpsReading()).latitude, 24.0000002);
});
