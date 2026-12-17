'use server';

import { isActiveSite, closedSiteMessage } from '@/lib/sites';

import {
  getLocationById,
  getAllLocations,
  recordEmployeeCheckIn,
  recordEmployeeCheckOut,
  getAttendanceRecords,
  updateAttendanceRecord,
  deleteAttendanceRecord,
  recordSupervisorCheckIn,
  recordSupervisorCheckOut,
  getSupervisorAttendanceRecords,
  updateSupervisorAttendanceRecord,
  deleteSupervisorAttendanceRecord,
  getAllEmployees,
  getAllUsers,
} from '@/lib/db';
import { randomUUID } from 'crypto';
import { getDateInTimeZone, getTimeInTimeZone } from '@/lib/date-utils';
import { validateGeofence } from '@/lib/geo';
import { AttendanceRecord, AttendanceStatus, SupervisorAttendanceRecord } from '@/types';
import { calculateHoursWorked, evaluatePunctuality } from '@/lib/attendance-utils';
import {
  requireAdminOrSupervisorSession,
  requireAdminSession,
  assertCanAccessLocation,
  assertCanAccessEmployee,
} from '@/lib/rls';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { normalizeTimeToSeconds, validateAttendanceTimingInput } from '@/lib/validation';
import { trackEvent, captureError } from '@/lib/telemetry';
import { revalidatePath } from 'next/cache';
import { isAdminOrHigher } from '@/lib/roles';

/**
 * Mark Employee Check-In with GPS geofencing & RLS enforcement
 */
export async function markEmployeeCheckInAction(params: {
  employeeId: string;
  employeeName: string;
  locationId: string;
  latitude: number;
  longitude: number;
  customTime?: string;
  customDate?: string;
  bypassGeofence?: boolean;
  notes?: string;
}) {
  try {
    const session = await requireAdminOrSupervisorSession();
    const rl = checkRateLimit(`att:${session.user_id}:${getClientIdentifier()}`, 120, 60_000);
    if (!rl.allowed) {
      return {
        success: false,
        message: `Rate limit reached. Please wait ${rl.retryAfterSeconds}s before marking more check-ins.`,
      };
    }

    await assertCanAccessLocation(session, params.locationId);
    await assertCanAccessEmployee(session, params.employeeId);

    const employee = (await getAllEmployees()).find(
      (candidate) => candidate.employee_id === params.employeeId
    );
    if (!employee) {
      return { success: false, message: 'Employee record was not found.' };
    }
    if (employee.status !== 'ACTIVE') {
      return { success: false, message: 'This employee account is inactive.' };
    }
    if (employee.location_id !== params.locationId) {
      return { success: false, message: 'Employee is not assigned to the selected site.' };
    }

    const employeeId = employee.employee_id;
    const employeeName = employee.name;
    const { locationId, latitude, longitude } = params;
    const isAdminOverride = isAdminOrHigher(session.role) && params.bypassGeofence;

    const location = await getLocationById(locationId);
    if (location && !isActiveSite(location)) return { success: false, message: closedSiteMessage };
    if (!location) {
      return { success: false, message: 'Assigned site location was not found.' };
    }

    if (!isAdminOverride) {
      if (isNaN(latitude) || isNaN(longitude)) {
        return {
          success: false,
          message: 'GPS coordinates could not be acquired. Please enable location permissions.',
        };
      }

      const validation = validateGeofence(
        latitude,
        longitude,
        location.latitude,
        location.longitude,
        location.radius
      );

      if (!validation.isValid) {
        await trackEvent({
          eventType: 'geofence_block',
          path: '/supervisor',
          role: session.role,
          metadata: `${location.location_name} (${validation.distanceMeters}m)`,
        });
        return {
          success: false,
          message: 'Outside assigned work location boundary.',
          details: `Current distance is ${validation.distanceMeters}m from ${location.location_name} (allowed radius: ${validation.allowedRadiusMeters}m).`,
        };
      }
    }

    const now = new Date();
    const date = params.customDate && isAdminOrHigher(session.role) ? params.customDate : getDateInTimeZone(location.timezone, now);
    const time =
      params.customTime && (isAdminOrHigher(session.role) || session.role === 'SUPERVISOR')
        ? normalizeTimeToSeconds(params.customTime)
        : getTimeInTimeZone(location.timezone, now);

    const timingCheck = validateAttendanceTimingInput({ date, checkIn: time });
    if (!timingCheck.valid) {
      return { success: false, message: timingCheck.error || 'Invalid date or time format.' };
    }

    const existingRecords = await getAttendanceRecords(date);
    const returning = existingRecords.some(r => r.employee_id === employeeId && r.status !== 'ABSENT');
    const punctuality = evaluatePunctuality(
      time,
      location.shift_start || '09:00',
      location.grace_minutes ?? 15
    );
    const status: AttendanceStatus = !returning && punctuality === 'LATE' ? 'LATE' : 'PRESENT';

    const record: AttendanceRecord = {
      attendance_id: `ATT-${randomUUID()}`,
      employee_id: employeeId,
      name: employeeName,
      date,
      check_in: time,
      check_out: '-',
      latitude: isNaN(latitude) ? location.latitude : latitude,
      longitude: isNaN(longitude) ? location.longitude : longitude,
      status,
      location_name: location.location_name,
      notes: params.notes,
    };

    await recordEmployeeCheckIn(record, location.location_id);
    revalidatePath('/supervisor/history');
    revalidatePath('/employee');
    await trackEvent({
      eventType: 'check_in',
      path: isAdminOrHigher(session.role) ? '/admin/attendance' : '/supervisor',
      role: session.role,
      metadata: location.location_name,
    });

    revalidatePath('/supervisor');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    return {
      success: true,
      message: `Checked in ${employeeName} at ${time} (${status === 'LATE' ? 'Late Arrival' : 'On Time'}).`,
      record,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record check-in.';
    await captureError({ source: 'SERVER', message: msg, path: '/actions/attendance' });
    return { success: false, message: msg };
  }
}

function checkoutTime(date: string, timezone?: string, customTime?: string) {
  const now = new Date();
  if (customTime) return normalizeTimeToSeconds(customTime);
  if (date !== getDateInTimeZone(timezone, now)) {
    throw new Error('Choose a check-out time for the recorded shift date.');
  }
  return getTimeInTimeZone(timezone, now);
}

/**
 * Mark Employee Check-Out
 */
export async function markEmployeeCheckOutAction(params: {
  attendanceId: string;
  locationId?: string;
  latitude?: number;
  longitude?: number;
  customTime?: string;
  bypassGeofence?: boolean;
}) {
  try {
    const session = await requireAdminOrSupervisorSession();
    const { attendanceId, latitude, longitude } = params;
    const record = (await getAttendanceRecords()).find(
      (candidate) => candidate.attendance_id === attendanceId
    );
    if (!record) return { success: false, message: 'Attendance record was not found.' };
    const employee = (await getAllEmployees()).find(
      (candidate) => candidate.employee_id === record.employee_id
    );
    if (!employee) return { success: false, message: 'Employee record was not found.' };
    await assertCanAccessEmployee(session, employee.employee_id);
    await assertCanAccessLocation(session, employee.location_id);
    if (params.locationId && params.locationId !== employee.location_id) {
      return { success: false, message: 'Attendance record does not belong to the selected site.' };
    }
    const locationId = employee.location_id;

    const isAdminOverride = isAdminOrHigher(session.role) && params.bypassGeofence;
    const location = await getLocationById(locationId);
    if (!location) return { success: false, message: 'Assigned site not found.' };
    if (!isAdminOverride) {
      if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return { success: false, message: 'Enable GPS to check out at the assigned site.' };
      }
      const validation = validateGeofence(latitude, longitude, location.latitude, location.longitude, location.radius);
      if (!validation.isValid) {
        return { success: false, message: 'Outside assigned work location boundary.',
          details: `Current distance is ${validation.distanceMeters}m, allowed: ${validation.allowedRadiusMeters}m.` };
      }
    }

    const time = checkoutTime(record.date, location.timezone, params.customTime);
    await recordEmployeeCheckOut(attendanceId, time);
    revalidatePath('/supervisor/history');
    await trackEvent({
      eventType: 'check_out',
      path: isAdminOrHigher(session.role) ? '/admin/attendance' : '/supervisor',
      role: session.role,
    });

    revalidatePath('/supervisor');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    revalidatePath('/admin/payroll');
    revalidatePath('/employee');
    return { success: true, time, message: `Checked out successfully at ${time}.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record check-out.';
    await captureError({ source: 'SERVER', message: msg, path: '/actions/attendance' });
    return { success: false, message: msg };
  }
}

/**
 * Mark Supervisor Check-In with GPS geofencing
 */
export async function markSupervisorCheckInAction(params: {
  supervisorId: string;
  supervisorName: string;
  locationId: string;
  latitude: number;
  longitude: number;
  customDate?: string;
  customTime?: string;
  bypassGeofence?: boolean;
  notes?: string;
}) {
  try {
    const session = await requireAdminOrSupervisorSession();
    if (!isAdminOrHigher(session.role) && session.user_id !== params.supervisorId) {
      return { success: false, message: 'Row-Level Security: You can only check in for yourself.' };
    }
    await assertCanAccessLocation(session, params.locationId);

    const user = (await getAllUsers()).find(
      (candidate) =>
        candidate.user_id === params.supervisorId &&
        (candidate.role === 'SUPERVISOR' ||
          (isAdminOrHigher(session.role) && isAdminOrHigher(candidate.role)))
    );
    if (!user) return { success: false, message: 'Supervisor account was not found.' };
    const supervisorId = user.user_id;
    const supervisorName = user.name;
    const { locationId, latitude, longitude } = params;
    const isAdminOverride = isAdminOrHigher(session.role) && params.bypassGeofence;

    const location = await getLocationById(locationId);
    if (!location) {
      return { success: false, message: 'Assigned site location not found.' };
    }
    if (!isActiveSite(location)) return { success: false, message: closedSiteMessage };

    if (!isAdminOverride) {
      if (isNaN(latitude) || isNaN(longitude)) {
        return {
          success: false,
          message: 'GPS coordinates could not be acquired. Please enable location permissions.',
        };
      }

      const validation = validateGeofence(
        latitude,
        longitude,
        location.latitude,
        location.longitude,
        location.radius
      );

      if (!validation.isValid) {
        return {
          success: false,
          message: 'Outside assigned work location boundary.',
          details: `Current distance is ${validation.distanceMeters}m, allowed: ${validation.allowedRadiusMeters}m.`,
        };
      }
    }

    const now = new Date();
    const date = params.customDate && isAdminOrHigher(session.role) ? params.customDate : getDateInTimeZone(location.timezone, now);
    const time = params.customTime ? normalizeTimeToSeconds(params.customTime) : getTimeInTimeZone(location.timezone, now);

    const record: SupervisorAttendanceRecord = {
      attendance_id: `SUP-ATT-${randomUUID()}`,
      supervisor_id: supervisorId,
      name: supervisorName,
      date,
      check_in: time,
      check_out: '-',
      latitude: isNaN(latitude) ? location.latitude : latitude,
      longitude: isNaN(longitude) ? location.longitude : longitude,
      location_name: location.location_name,
      notes: params.notes,
    };

    await recordSupervisorCheckIn(record, location.location_id);
    revalidatePath('/supervisor');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    return {
      success: true,
      message: `Supervisor checked in successfully at ${time}.`,
      record,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record supervisor check-in.';
    await captureError({ source: 'SERVER', message: msg, path: '/actions/attendance' });
    return { success: false, message: msg };
  }
}

/**
 * Mark Supervisor Check-Out
 */
export async function markSupervisorCheckOutAction(attendanceId: string, customTime?: string) {
  try {
    const session = await requireAdminOrSupervisorSession();
    const record = (await getSupervisorAttendanceRecords()).find(
      (candidate) => candidate.attendance_id === attendanceId
    );
    if (!record) return { success: false, message: 'Supervisor attendance record was not found.' };
    if (!isAdminOrHigher(session.role) && record.supervisor_id !== session.user_id) {
      return { success: false, message: 'You can only check out your own attendance record.' };
    }
    const site = (await getAllLocations()).find(l => l.location_name === record.location_name);
    const time = checkoutTime(record.date, site?.timezone, customTime);

    await recordSupervisorCheckOut(attendanceId, time);
    revalidatePath('/supervisor');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    revalidatePath('/admin/payroll');
    revalidatePath('/employee');
    return { success: true, time, message: `Supervisor checked out successfully at ${time}.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record check-out.';
    return { success: false, message: msg };
  }
}

/**
 * ADMIN FULL CONTROL: Create attendance entry with custom timings for Employee or Supervisor
 */
export async function adminCreateAttendanceAction(params: {
  targetType: 'EMPLOYEE' | 'SUPERVISOR';
  targetId: string;
  locationId: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  status?: AttendanceStatus;
  notes?: string;
}) {
  try {
    const session = await requireAdminSession();

    const checkInNorm = normalizeTimeToSeconds(params.checkIn);
    const checkOutNorm =
      params.checkOut && params.checkOut !== '-' ? normalizeTimeToSeconds(params.checkOut) : '-';

    const timingValidation = validateAttendanceTimingInput({
      date: params.date,
      checkIn: checkInNorm,
      checkOut: checkOutNorm,
    });
    if (!timingValidation.valid) {
      return { success: false, error: timingValidation.error };
    }

    const location = await getLocationById(params.locationId);
    if (!location) {
      return { success: false, error: 'Selected site location does not exist.' };
    }
    if (!isActiveSite(location)) return { success: false, error: closedSiteMessage };

    if (params.targetType === 'EMPLOYEE') {
      const employees = await getAllEmployees();
      const emp = employees.find((e) => e.employee_id === params.targetId);
      if (!emp) return { success: false, error: 'Selected employee was not found.' };
      if (emp.location_id !== location.location_id) {
        return { success: false, error: 'Employee is not assigned to the selected site.' };
      }

      const punctuality = evaluatePunctuality(
        checkInNorm,
        location.shift_start || '09:00',
        location.grace_minutes ?? 15
      );

      const record: AttendanceRecord = {
        attendance_id: `ATT-${randomUUID()}`,
        employee_id: emp.employee_id,
        name: emp.name,
        date: params.date,
        check_in: checkInNorm,
        check_out: checkOutNorm,
        latitude: location.latitude,
        longitude: location.longitude,
        status: params.status || (punctuality === 'LATE' ? 'LATE' : 'PRESENT'),
        location_name: location.location_name,
        notes: params.notes || `Recorded by Admin (${session.name})`,
      };

      await recordEmployeeCheckIn(record, location.location_id);
      revalidatePath('/admin');
      revalidatePath('/admin/attendance');
      revalidatePath('/admin/reports');
      revalidatePath('/admin/payroll');
      revalidatePath('/supervisor');
      return { success: true, employeeRecord: record };
    } else {
      const users = await getAllUsers();
      const sup = users.find((u) => u.user_id === params.targetId);
      if (!sup) return { success: false, error: 'Selected supervisor was not found.' };

      const record: SupervisorAttendanceRecord = {
        attendance_id: `SUP-ATT-${randomUUID()}`,
        supervisor_id: sup.user_id,
        name: sup.name,
        date: params.date,
        check_in: checkInNorm,
        check_out: checkOutNorm,
        latitude: location.latitude,
        longitude: location.longitude,
        location_name: location.location_name,
        notes: params.notes || `Recorded by Admin (${session.name})`,
      };

      await recordSupervisorCheckIn(record, location.location_id);
      revalidatePath('/admin');
      revalidatePath('/admin/attendance');
      revalidatePath('/admin/reports');
      revalidatePath('/supervisor');
      return { success: true, supervisorRecord: record };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create attendance record.';
    await captureError({ source: 'SERVER', message: msg, path: '/admin/attendance' });
    return { success: false, error: msg };
  }
}

/**
 * ADMIN FULL CONTROL: Edit attendance timings/status
 */
export async function adminUpdateAttendanceAction(params: {
  targetType: 'EMPLOYEE' | 'SUPERVISOR';
  attendanceId: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status?: AttendanceStatus;
  notes?: string;
}) {
  try {
    await requireAdminSession();

    const checkInNorm = normalizeTimeToSeconds(params.checkIn);
    const checkOutNorm =
      params.checkOut && params.checkOut !== '-' ? normalizeTimeToSeconds(params.checkOut) : '-';

    const timingValidation = validateAttendanceTimingInput({
      date: params.date,
      checkIn: checkInNorm,
      checkOut: checkOutNorm,
    });
    if (!timingValidation.valid) {
      return { success: false, error: timingValidation.error };
    }

    if (params.targetType === 'EMPLOYEE') {
      await updateAttendanceRecord({
        attendance_id: params.attendanceId,
        date: params.date,
        check_in: checkInNorm,
        check_out: checkOutNorm,
        status: params.status,
        notes: params.notes,
      });
    } else {
      await updateSupervisorAttendanceRecord({
        attendance_id: params.attendanceId,
        date: params.date,
        check_in: checkInNorm,
        check_out: checkOutNorm,
        notes: params.notes,
      });
    }

    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    revalidatePath('/admin/payroll');
    revalidatePath('/supervisor');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update attendance record.';
    return { success: false, error: msg };
  }
}

/**
 * ADMIN FULL CONTROL: Delete attendance entry
 */
export async function adminDeleteAttendanceAction(
  targetType: 'EMPLOYEE' | 'SUPERVISOR',
  attendanceId: string
) {
  try {
    await requireAdminSession();

    if (targetType === 'EMPLOYEE') {
      await deleteAttendanceRecord(attendanceId);
    } else {
      await deleteSupervisorAttendanceRecord(attendanceId);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    revalidatePath('/admin/payroll');
    revalidatePath('/supervisor');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete attendance record.';
    return { success: false, error: msg };
  }
}

/**
 * Export CSV Report data
 */
export async function generateAttendanceCsv(type: 'employee' | 'supervisor', dateFilter?: string) {
  await requireAdminSession();
  if (type === 'employee') {
    const records = await getAttendanceRecords(dateFilter);
    const headers = [
      'Attendance ID',
      'Employee ID',
      'Employee Name',
      'Date',
      'Check In',
      'Check Out',
      'Hours Worked',
      'Latitude',
      'Longitude',
      'Status',
    ];
    const rows = records.map((r) => {
      const hoursInfo = calculateHoursWorked(r.check_in, r.check_out);
      return [
        r.attendance_id,
        r.employee_id,
        `"${r.name}"`,
        r.date,
        r.check_in,
        r.check_out,
        `"${hoursInfo.formatted}"`,
        r.latitude,
        r.longitude,
        r.status,
      ];
    });
    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  } else {
    const records = await getSupervisorAttendanceRecords(dateFilter);
    const headers = [
      'Attendance ID',
      'Supervisor ID',
      'Supervisor Name',
      'Date',
      'Check In',
      'Check Out',
      'Hours Worked',
      'Latitude',
      'Longitude',
    ];
    const rows = records.map((r) => {
      const hoursInfo = calculateHoursWorked(r.check_in, r.check_out);
      return [
        r.attendance_id,
        r.supervisor_id,
        `"${r.name}"`,
        r.date,
        r.check_in,
        r.check_out,
        `"${hoursInfo.formatted}"`,
        r.latitude,
        r.longitude,
      ];
    });
    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }
}

export interface MonthlySheetEntryInput {
  date: string; // YYYY-MM-DD
  action: 'UPSERT' | 'CLEAR';
  checkIn?: string;
  checkOut?: string;
  status?: AttendanceStatus;
  notes?: string;
}

/**
 * ADMIN: Bulk save or update up to 31 days of attendance for one employee in a single sheet
 */
export async function adminSaveMonthlySheetAction(params: {
  employeeId: string;
  locationId: string;
  month: string;
  entries: MonthlySheetEntryInput[];
}) {
  try {
    const session = await requireAdminSession();

    const [employees, location, existingRecords] = await Promise.all([
      getAllEmployees(),
      getLocationById(params.locationId),
      getAttendanceRecords(),
    ]);

    const emp = employees.find((e) => e.employee_id === params.employeeId);
    if (!emp) {
      return { success: false, error: 'Selected employee was not found.' };
    }
    if (!location) {
      return { success: false, error: 'Selected site location does not exist.' };
    }
    if (!isActiveSite(location)) return { success: false, error: closedSiteMessage };

    const multiple = new Set<string>();
    const existingByDate = new Map<string, AttendanceRecord>();
    existingRecords.forEach((rec) => {
      if (rec.employee_id === emp.employee_id && rec.date.startsWith(params.month)) {
        if (existingByDate.has(rec.date)) multiple.add(rec.date);
        existingByDate.set(rec.date, rec);
      }
    });

    if (params.entries.some(entry => multiple.has(entry.date))) {
      return { success: false, error: 'A day has multiple shifts. Refresh and edit those shifts in Attendance logs.' };
    }

    let createdCount = 0;
    let updatedCount = 0;
    let deletedCount = 0;

    for (const item of params.entries) {
      if (!item.date || !item.date.startsWith(params.month)) continue;

      const existing = existingByDate.get(item.date);

      if (item.action === 'CLEAR') {
        if (existing) {
          await deleteAttendanceRecord(existing.attendance_id);
          deletedCount += 1;
        }
        continue;
      }

      const rawIn = (item.checkIn || '').trim();
      const rawOut = (item.checkOut || '').trim();

      if (item.status === 'ABSENT') {
        const checkInNorm = rawIn ? normalizeTimeToSeconds(rawIn) : '00:00:00';
        const checkOutNorm = rawOut && rawOut !== '-' ? normalizeTimeToSeconds(rawOut) : '-';
        if (existing) {
          await updateAttendanceRecord({
            attendance_id: existing.attendance_id,
            date: item.date,
            check_in: checkInNorm,
            check_out: checkOutNorm,
            status: 'ABSENT',
            notes: item.notes || `Monthly sheet (${session.name})`,
          });
          updatedCount += 1;
        } else {
          await recordEmployeeCheckIn({
            attendance_id: `ATT-${randomUUID()}`,
            employee_id: emp.employee_id,
            name: emp.name,
            date: item.date,
            check_in: checkInNorm,
            check_out: checkOutNorm,
            latitude: location.latitude,
            longitude: location.longitude,
            status: 'ABSENT',
            location_name: location.location_name,
            notes: item.notes || `Monthly sheet (${session.name})`,
          }, location.location_id);
          createdCount += 1;
        }
        continue;
      }

      if (!rawIn) {
        if (existing) {
          await deleteAttendanceRecord(existing.attendance_id);
          deletedCount += 1;
        }
        continue;
      }

      const checkInNorm = normalizeTimeToSeconds(rawIn);
      const checkOutNorm = rawOut && rawOut !== '-' ? normalizeTimeToSeconds(rawOut) : '-';

      const timingValidation = validateAttendanceTimingInput({
        date: item.date,
        checkIn: checkInNorm,
        checkOut: checkOutNorm,
      });
      if (!timingValidation.valid) {
        return {
          success: false,
          error: `Day ${item.date}: ${timingValidation.error}`,
        };
      }

      const punctuality = evaluatePunctuality(
        checkInNorm,
        location.shift_start || '09:00',
        location.grace_minutes ?? 15
      );
      const finalStatus =
        item.status || (punctuality === 'LATE' ? 'LATE' : 'PRESENT');

      if (existing) {
        await updateAttendanceRecord({
          attendance_id: existing.attendance_id,
          date: item.date,
          check_in: checkInNorm,
          check_out: checkOutNorm,
          status: finalStatus,
          notes: item.notes || existing.notes || `Monthly sheet (${session.name})`,
        });
        updatedCount += 1;
      } else {
        await recordEmployeeCheckIn({
          attendance_id: `ATT-${randomUUID()}`,
          employee_id: emp.employee_id,
          name: emp.name,
          date: item.date,
          check_in: checkInNorm,
          check_out: checkOutNorm,
          latitude: location.latitude,
          longitude: location.longitude,
          status: finalStatus,
          location_name: location.location_name,
          notes: item.notes || `Monthly sheet (${session.name})`,
        }, location.location_id);
        createdCount += 1;
      }
    }

    const refreshedRecords = await getAttendanceRecords();

    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/reports');
    revalidatePath('/admin/payroll');
    revalidatePath('/supervisor');

    return {
      success: true,
      summary: { createdCount, updatedCount, deletedCount },
      records: refreshedRecords,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save monthly attendance sheet.';
    await captureError({ source: 'SERVER', message: msg, path: '/admin/attendance' });
    return { success: false, error: msg };
  }
}
