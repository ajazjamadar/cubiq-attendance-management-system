import {
  User,
  SiteLocation,
  Employee,
  AttendanceRecord,
  SupervisorAttendanceRecord,
  UserStatus,
  ApiKeyRecord,
  AnalyticsEvent,
  ErrorLogRecord,
  DatabaseBackup,
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
  FinalizedPayrollRun,
  FieldReport,
} from '@/types';
import {
  isSqlConfigured,
  sqlFindUserByUsername,
  sqlGetAllUsers,
  sqlCreateUser,
  sqlUpdateUserStatus,
  sqlDeleteUser,
  sqlGetAllLocations,
  sqlGetLocationById,
  sqlCreateLocation,
  sqlUpdateLocation,
  sqlDeleteLocation,
  sqlAssignSupervisorToLocation,
  sqlGetAllEmployees,
  sqlGetEmployeesByLocation,
  sqlCreateEmployee,
  sqlUpdateEmployee,
  sqlDeleteEmployee,
  sqlGetAttendanceRecords,
  sqlRecordEmployeeCheckIn,
  sqlRecordEmployeeCheckOut,
  sqlUpdateAttendanceRecord,
  sqlDeleteAttendanceRecord,
  sqlGetSupervisorAttendanceRecords,
  sqlRecordSupervisorCheckIn,
  sqlRecordSupervisorCheckOut,
  sqlUpdateSupervisorAttendanceRecord,
  sqlDeleteSupervisorAttendanceRecord,
  sqlGetApiKeys,
  sqlCreateApiKey,
  sqlRevokeApiKey,
  sqlTouchApiKeyUsage,
  sqlGetAnalyticsEvents,
  sqlRecordAnalyticsEvent,
  sqlGetErrorLogs,
  sqlRecordErrorLog,
  sqlClearErrorLogs,
  sqlRestoreBackup,
  sqlGetOvertimePolicies,
  sqlUpsertOvertimePolicy,
  sqlGetHolidays,
  sqlCreateHoliday,
  sqlDeleteHoliday,
  sqlGetOvertimeRequests,
  sqlCreateOvertimeRequest,
  sqlUpdateOvertimeRequestWithVersion,
  sqlGetPayrollRuns,
  sqlSavePayrollRun,
  sqlUpdatePayrollRunWithVersion,
  sqlGetFieldReports,
  sqlUpsertFieldReport,
} from './sql';
import {
  isGoogleSheetsConfigured,
  TABS,
  readTabRows,
  appendTabRow,
  updateTabRow,
  deleteTabRow,
  initializeSpreadsheetTabs,
} from './sheets';
import {
  fileFindUserByUsername,
  fileGetAllUsers,
  fileCreateUser,
  fileUpdateUserStatus,
  fileDeleteUser,
  fileGetAllLocations,
  fileGetLocationById,
  fileCreateLocation,
  fileUpdateLocation,
  fileDeleteLocation,
  fileAssignSupervisorToLocation,
  fileGetAllEmployees,
  fileGetEmployeesByLocation,
  fileCreateEmployee,
  fileUpdateEmployee,
  fileDeleteEmployee,
  fileGetAttendanceRecords,
  fileRecordEmployeeCheckIn,
  fileRecordEmployeeCheckOut,
  fileUpdateAttendanceRecord,
  fileDeleteAttendanceRecord,
  fileGetSupervisorAttendanceRecords,
  fileRecordSupervisorCheckIn,
  fileRecordSupervisorCheckOut,
  fileUpdateSupervisorAttendanceRecord,
  fileDeleteSupervisorAttendanceRecord,
  fileGetApiKeys,
  fileCreateApiKey,
  fileRevokeApiKey,
  fileTouchApiKeyUsage,
  fileGetAnalyticsEvents,
  fileRecordAnalyticsEvent,
  fileGetErrorLogs,
  fileRecordErrorLog,
  fileClearErrorLogs,
  fileRestoreAllData,
  fileGetOvertimePolicies,
  fileUpsertOvertimePolicy,
  fileGetHolidays,
  fileCreateHoliday,
  fileDeleteHoliday,
  fileGetOvertimeRequests,
  fileCreateOvertimeRequest,
  fileUpdateOvertimeRequestWithVersion,
  fileGetPayrollRuns,
  fileSavePayrollRun,
  fileUpdatePayrollRunWithVersion,
  fileGetFieldReports,
  fileUpsertFieldReport,
} from './file-store';
import { getSeedData } from './seed';

export type StorageDriverType = 'postgres_sql' | 'google_sheets' | 'local_file';

export function getStorageMode(): StorageDriverType {
  const driver = (process.env.STORAGE_DRIVER || '').toLowerCase();
  if (driver === 'sheets' || driver === 'google_sheets') return 'google_sheets';
  if (driver === 'sql' || driver === 'postgres') return 'postgres_sql';
  if (driver === 'file' || driver === 'local') return 'local_file';

  if (isGoogleSheetsConfigured()) return 'google_sheets';
  if (isSqlConfigured()) return 'postgres_sql';
  return 'local_file';
}

// ==========================================
// USER REPOSITORY
// ==========================================

export async function findUserByUsername(username: string): Promise<User | null> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlFindUserByUsername(username);
  }
  if (mode === 'google_sheets') {
    const normalized = username.trim().toLowerCase();
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.USERS);
    for (const r of rows) {
      const uName = (r[3] || '').trim().toLowerCase();
      const fullName = (r[1] || '').trim().toLowerCase();
      const role = r[2] || '';
      const isMatch =
        uName === normalized ||
        fullName === normalized ||
        (role === 'ADMIN' &&
          ['admin', 'md afnan', 'mdafnan', 'afnan@cubiq.com', 'afnan'].includes(normalized));

      if (isMatch) {
        return {
          user_id: r[0] || '',
          name: r[1] || '',
          role: (r[2] as User['role']) || 'SUPERVISOR',
          username: r[3] || '',
          password_hash: r[4] || '',
          status: (r[5] as UserStatus) || 'ACTIVE',
          employee_id: r[6] || undefined,
        };
      }
    }
    if (rows.length === 0) {
      const seed = await getSeedData();
      for (const u of seed.users) {
        await createUser(u);
      }
      return findUserByUsername(username);
    }
    return null;
  }
  return await fileFindUserByUsername(username);
}

export async function getAllUsers(): Promise<User[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetAllUsers();
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.USERS);
    if (rows.length === 0) {
      const seed = await getSeedData();
      for (const u of seed.users) {
        await createUser(u);
      }
      return seed.users;
    }
    return rows.map((r) => ({
      user_id: r[0] || '',
      name: r[1] || '',
      role: (r[2] as User['role']) || 'SUPERVISOR',
      username: r[3] || '',
      password_hash: r[4] || '',
      status: (r[5] as UserStatus) || 'ACTIVE',
      employee_id: r[6] || undefined,
    }));
  }
  return await fileGetAllUsers();
}

export async function getUserById(userId: string): Promise<User | null> {
  const users = await getAllUsers();
  return users.find((user) => user.user_id === userId) || null;
}

export async function createUser(user: User): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlCreateUser(user);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    await appendTabRow(TABS.USERS, [
      user.user_id,
      user.name,
      user.role,
      user.username,
      user.password_hash,
      user.status,
      user.employee_id || '',
    ]);
    return;
  }
  await fileCreateUser(user);
}

export async function updateUserStatus(userId: string, status: UserStatus): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateUserStatus(userId, status);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.USERS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === userId) {
        const rowNumber = i + 2;
        const updated = [...rows[i]];
        updated[5] = status;
        await updateTabRow(TABS.USERS, rowNumber, updated);
        return;
      }
    }
    return;
  }
  await fileUpdateUserStatus(userId, status);
}

export async function deleteUser(userId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlDeleteUser(userId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.USERS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === userId) {
        await deleteTabRow(TABS.USERS, i + 2);
        break;
      }
    }
    const locRows = await readTabRows(TABS.LOCATIONS);
    for (let i = 0; i < locRows.length; i++) {
      if (locRows[i][6] === userId) {
        const updated = [...locRows[i]];
        updated[6] = '';
        await updateTabRow(TABS.LOCATIONS, i + 2, updated);
      }
    }
    return;
  }
  await fileDeleteUser(userId);
}

// ==========================================
// LOCATION REPOSITORY
// ==========================================

export async function getAllLocations(): Promise<SiteLocation[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetAllLocations();
  }
  if (mode === 'google_sheets') {
    const users = await getAllUsers();
    const userMap = new Map(users.map((u) => [u.user_id, u.name]));
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.LOCATIONS);
    if (rows.length === 0) {
      const seed = await getSeedData();
      for (const loc of seed.locations) {
        await createLocation(loc);
      }
      return seed.locations;
    }
    return rows.map((r) => ({
      location_id: r[0] || '',
      location_name: r[1] || '',
      address: r[2] || '',
      latitude: parseFloat(r[3]) || 0,
      longitude: parseFloat(r[4]) || 0,
      radius: parseFloat(r[5]) || 100,
      supervisor_id: r[6] || '',
      supervisor_name: userMap.get(r[6] || '') || 'Unassigned',
      status: 'ACTIVE',
      shift_start: r[7] || '09:00',
      shift_end: r[8] || '18:00',
      grace_minutes: r[9] ? parseInt(r[9], 10) : 15,
      full_day_hours: r[10] ? parseFloat(r[10]) : 7,
      half_day_hours: r[11] ? parseFloat(r[11]) : 4,
    }));
  }
  return await fileGetAllLocations();
}

export async function getLocationById(id: string): Promise<SiteLocation | null> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetLocationById(id);
  }
  if (mode === 'google_sheets') {
    const locations = await getAllLocations();
    return locations.find((l) => l.location_id === id) || null;
  }
  return await fileGetLocationById(id);
}

export async function createLocation(location: SiteLocation): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlCreateLocation(location);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    await appendTabRow(TABS.LOCATIONS, [
      location.location_id,
      location.location_name,
      location.address,
      location.latitude,
      location.longitude,
      location.radius,
      location.supervisor_id || '',
      location.shift_start || '09:00',
      location.shift_end || '18:00',
      location.grace_minutes ?? 15,
      location.full_day_hours ?? 7,
      location.half_day_hours ?? 4,
    ]);
    return;
  }
  await fileCreateLocation(location);
}

export async function updateLocation(location: SiteLocation): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateLocation(location);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.LOCATIONS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === location.location_id) {
        await updateTabRow(TABS.LOCATIONS, i + 2, [
          location.location_id,
          location.location_name,
          location.address,
          location.latitude,
          location.longitude,
          location.radius,
          location.supervisor_id || '',
          location.shift_start || '09:00',
          location.shift_end || '18:00',
          location.grace_minutes ?? 15,
          location.full_day_hours ?? 7,
          location.half_day_hours ?? 4,
        ]);
        return;
      }
    }
    return;
  }
  await fileUpdateLocation(location);
}

export async function deleteLocation(locationId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlDeleteLocation(locationId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.LOCATIONS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === locationId) {
        await deleteTabRow(TABS.LOCATIONS, i + 2);
        return;
      }
    }
    return;
  }
  await fileDeleteLocation(locationId);
}

export async function assignSupervisorToLocation(
  locationId: string,
  supervisorId: string
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlAssignSupervisorToLocation(locationId, supervisorId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.LOCATIONS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === locationId) {
        const rowNumber = i + 2;
        const updated = [...rows[i]];
        updated[6] = supervisorId;
        await updateTabRow(TABS.LOCATIONS, rowNumber, updated);
        return;
      }
    }
    return;
  }
  await fileAssignSupervisorToLocation(locationId, supervisorId);
}

// ==========================================
// EMPLOYEE REPOSITORY
// ==========================================

export async function getAllEmployees(): Promise<Employee[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetAllEmployees();
  }
  if (mode === 'google_sheets') {
    const locations = await getAllLocations();
    const locMap = new Map(locations.map((l) => [l.location_id, l.location_name]));
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.EMPLOYEES);
    if (rows.length === 0) {
      const seed = await getSeedData();
      for (const emp of seed.employees) {
        await createEmployee(emp);
      }
      return seed.employees;
    }
    return rows.map((r) => ({
      employee_id: r[0] || '',
      name: r[1] || '',
      phone: r[2] || '',
      designation: r[3] || '',
      location_id: r[4] || '',
      location_name: locMap.get(r[4] || '') || 'Unknown Site',
      status: (r[5] as UserStatus) || 'ACTIVE',
    }));
  }
  return await fileGetAllEmployees();
}

export async function getEmployeesByLocation(locationId: string): Promise<Employee[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetEmployeesByLocation(locationId);
  }
  if (mode === 'google_sheets') {
    const all = await getAllEmployees();
    return all.filter((e) => e.location_id === locationId);
  }
  return await fileGetEmployeesByLocation(locationId);
}

export async function createEmployee(emp: Employee): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlCreateEmployee(emp);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    await appendTabRow(TABS.EMPLOYEES, [
      emp.employee_id,
      emp.name,
      emp.phone,
      emp.designation,
      emp.location_id,
      emp.status,
    ]);
    return;
  }
  await fileCreateEmployee(emp);
}

export async function updateEmployee(emp: Employee): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateEmployee(emp);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.EMPLOYEES);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === emp.employee_id) {
        const rowNumber = i + 2;
        await updateTabRow(TABS.EMPLOYEES, rowNumber, [
          emp.employee_id,
          emp.name,
          emp.phone,
          emp.designation,
          emp.location_id,
          emp.status,
        ]);
        return;
      }
    }
    return;
  }
  await fileUpdateEmployee(emp);
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlDeleteEmployee(employeeId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.EMPLOYEES);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === employeeId) {
        await deleteTabRow(TABS.EMPLOYEES, i + 2);
        return;
      }
    }
    return;
  }
  await fileDeleteEmployee(employeeId);
}

// ==========================================
// ATTENDANCE REPOSITORY (EMPLOYEES)
// ==========================================

export async function getAttendanceRecords(date?: string): Promise<AttendanceRecord[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetAttendanceRecords(date);
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.ATTENDANCE);
    const records: AttendanceRecord[] = rows.map((r) => ({
      attendance_id: r[0] || '',
      employee_id: r[1] || '',
      name: r[2] || '',
      date: r[3] || '',
      check_in: r[4] || '',
      check_out: r[5] || '-',
      latitude: parseFloat(r[6]) || 0,
      longitude: parseFloat(r[7]) || 0,
      status: (r[8] as AttendanceRecord['status']) || 'PRESENT',
      location_name: r[9] || undefined,
    }));

    if (date) {
      return records.filter((r) => r.date === date);
    }
    return records;
  }
  return await fileGetAttendanceRecords(date);
}

export async function recordEmployeeCheckIn(record: AttendanceRecord): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordEmployeeCheckIn(record);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    await appendTabRow(TABS.ATTENDANCE, [
      record.attendance_id,
      record.employee_id,
      record.name,
      record.date,
      record.check_in,
      record.check_out || '-',
      record.latitude,
      record.longitude,
      record.status,
      record.location_name || '',
    ]);
    return;
  }
  await fileRecordEmployeeCheckIn(record);
}

export async function recordEmployeeCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordEmployeeCheckOut(attendanceId, checkOutTime);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === attendanceId) {
        const rowNumber = i + 2;
        const updated = [...rows[i]];
        updated[5] = checkOutTime;
        await updateTabRow(TABS.ATTENDANCE, rowNumber, updated);
        return;
      }
    }
    return;
  }
  await fileRecordEmployeeCheckOut(attendanceId, checkOutTime);
}

export async function updateAttendanceRecord(
  record: Partial<AttendanceRecord> & { attendance_id: string }
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateAttendanceRecord(record);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === record.attendance_id) {
        const updated = [...rows[i]];
        if (record.date) updated[3] = record.date;
        if (record.check_in) updated[4] = record.check_in;
        if (record.check_out) updated[5] = record.check_out;
        if (record.status) updated[8] = record.status;
        if (record.location_name) updated[9] = record.location_name;
        await updateTabRow(TABS.ATTENDANCE, i + 2, updated);
        return;
      }
    }
    return;
  }
  await fileUpdateAttendanceRecord(record);
}

export async function deleteAttendanceRecord(attendanceId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlDeleteAttendanceRecord(attendanceId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === attendanceId) {
        await deleteTabRow(TABS.ATTENDANCE, i + 2);
        return;
      }
    }
    return;
  }
  await fileDeleteAttendanceRecord(attendanceId);
}

// ==========================================
// SUPERVISOR ATTENDANCE REPOSITORY
// ==========================================

export async function getSupervisorAttendanceRecords(
  date?: string
): Promise<SupervisorAttendanceRecord[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return await sqlGetSupervisorAttendanceRecords(date);
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.SUPERVISOR_ATTENDANCE);
    const records: SupervisorAttendanceRecord[] = rows.map((r) => ({
      attendance_id: r[0] || '',
      supervisor_id: r[1] || '',
      name: r[2] || '',
      date: r[3] || '',
      check_in: r[4] || '',
      check_out: r[5] || '-',
      latitude: parseFloat(r[6]) || 0,
      longitude: parseFloat(r[7]) || 0,
      location_name: r[8] || undefined,
    }));

    if (date) {
      return records.filter((r) => r.date === date);
    }
    return records;
  }
  return await fileGetSupervisorAttendanceRecords(date);
}

export async function recordSupervisorCheckIn(
  record: SupervisorAttendanceRecord
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordSupervisorCheckIn(record);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    await appendTabRow(TABS.SUPERVISOR_ATTENDANCE, [
      record.attendance_id,
      record.supervisor_id,
      record.name,
      record.date,
      record.check_in,
      record.check_out || '-',
      record.latitude,
      record.longitude,
      record.location_name || '',
    ]);
    return;
  }
  await fileRecordSupervisorCheckIn(record);
}

export async function recordSupervisorCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordSupervisorCheckOut(attendanceId, checkOutTime);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.SUPERVISOR_ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === attendanceId) {
        const rowNumber = i + 2;
        const updated = [...rows[i]];
        updated[5] = checkOutTime;
        await updateTabRow(TABS.SUPERVISOR_ATTENDANCE, rowNumber, updated);
        return;
      }
    }
    return;
  }
  await fileRecordSupervisorCheckOut(attendanceId, checkOutTime);
}

export async function updateSupervisorAttendanceRecord(
  record: Partial<SupervisorAttendanceRecord> & { attendance_id: string }
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateSupervisorAttendanceRecord(record);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.SUPERVISOR_ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === record.attendance_id) {
        const updated = [...rows[i]];
        if (record.date) updated[3] = record.date;
        if (record.check_in) updated[4] = record.check_in;
        if (record.check_out) updated[5] = record.check_out;
        if (record.location_name) updated[8] = record.location_name;
        await updateTabRow(TABS.SUPERVISOR_ATTENDANCE, i + 2, updated);
        return;
      }
    }
    return;
  }
  await fileUpdateSupervisorAttendanceRecord(record);
}

export async function deleteSupervisorAttendanceRecord(attendanceId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlDeleteSupervisorAttendanceRecord(attendanceId);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.SUPERVISOR_ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === attendanceId) {
        await deleteTabRow(TABS.SUPERVISOR_ATTENDANCE, i + 2);
        return;
      }
    }
    return;
  }
  await fileDeleteSupervisorAttendanceRecord(attendanceId);
}

// ==========================================
// API KEYS, ANALYTICS & ERROR LOGS
// ==========================================

export async function getApiKeys(): Promise<ApiKeyRecord[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetApiKeys();
  }
  return await fileGetApiKeys();
}

export async function createApiKeyRecord(record: ApiKeyRecord): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlCreateApiKey(record);
    return;
  }
  await fileCreateApiKey(record);
}

export async function revokeApiKeyRecord(keyId: string): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlRevokeApiKey(keyId);
    return;
  }
  await fileRevokeApiKey(keyId);
}

export async function touchApiKeyUsage(keyId: string): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlTouchApiKeyUsage(keyId);
    return;
  }
  await fileTouchApiKeyUsage(keyId);
}

export async function getAnalyticsEvents(): Promise<AnalyticsEvent[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetAnalyticsEvents();
  }
  return await fileGetAnalyticsEvents();
}

export async function recordAnalyticsEvent(ev: AnalyticsEvent): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlRecordAnalyticsEvent(ev);
    return;
  }
  await fileRecordAnalyticsEvent(ev);
}

export async function getErrorLogs(): Promise<ErrorLogRecord[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetErrorLogs();
  }
  return await fileGetErrorLogs();
}

export async function recordErrorLog(log: ErrorLogRecord): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlRecordErrorLog(log);
    return;
  }
  await fileRecordErrorLog(log);
}

export async function clearErrorLogs(): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlClearErrorLogs();
    return;
  }
  await fileClearErrorLogs();
}

// ==========================================
// DATABASE BACKUP & RESTORE
// ==========================================

export async function exportDatabaseBackup(exportedBy: string): Promise<DatabaseBackup> {
  const [users, locations, employees, attendance, supervisorAttendance, fieldReports] = await Promise.all([
    getAllUsers(),
    getAllLocations(),
    getAllEmployees(),
    getAttendanceRecords(),
    getSupervisorAttendanceRecords(),
    getFieldReports(),
  ]);

  return {
    version: '2.0',
    exported_at: new Date().toISOString(),
    exported_by: exportedBy,
    storage_driver: getStorageMode(),
    counts: {
      users: users.length,
      locations: locations.length,
      employees: employees.length,
      attendance: attendance.length,
      supervisorAttendance: supervisorAttendance.length,
      fieldReports: fieldReports.length,
    },
    data: {
      users,
      locations,
      employees,
      attendance,
      supervisorAttendance,
      fieldReports,
    },
  };
}

export async function restoreDatabaseBackup(backup: DatabaseBackup): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRestoreBackup(backup.data);
    return;
  }
  await fileRestoreAllData(backup.data);
}

// ==========================================
// OVERTIME POLICIES, HOLIDAYS, REQUESTS & PAYROLL RUNS
// ==========================================

export async function getOvertimePolicies(): Promise<OvertimePolicy[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetOvertimePolicies();
  }
  return await fileGetOvertimePolicies();
}

export async function upsertOvertimePolicy(policy: OvertimePolicy): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlUpsertOvertimePolicy(policy);
    return;
  }
  await fileUpsertOvertimePolicy(policy);
}

export async function getHolidays(): Promise<HolidayRecord[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetHolidays();
  }
  return await fileGetHolidays();
}

export async function createHoliday(holiday: HolidayRecord): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlCreateHoliday(holiday);
    return;
  }
  await fileCreateHoliday(holiday);
}

export async function deleteHoliday(holidayId: string): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlDeleteHoliday(holidayId);
    return;
  }
  await fileDeleteHoliday(holidayId);
}

export async function getOvertimeRequests(): Promise<OvertimeRequest[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetOvertimeRequests();
  }
  return await fileGetOvertimeRequests();
}

export async function createOvertimeRequest(req: OvertimeRequest): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlCreateOvertimeRequest(req);
    return;
  }
  await fileCreateOvertimeRequest(req);
}

export async function updateOvertimeRequestWithVersion(
  updated: OvertimeRequest,
  expectedVersion: number
): Promise<boolean> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlUpdateOvertimeRequestWithVersion(updated, expectedVersion);
  }
  return await fileUpdateOvertimeRequestWithVersion(updated, expectedVersion);
}

export async function getPayrollRuns(): Promise<FinalizedPayrollRun[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetPayrollRuns();
  }
  return await fileGetPayrollRuns();
}

export async function getFieldReports(): Promise<FieldReport[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') return await sqlGetFieldReports();
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.FIELD_REPORTS);
    return rows
      .filter((row) => row[0] && row[1] && row[3])
      .map((row) => ({
        report_id: row[0],
        location_id: row[1],
        location_name: row[2] || '',
        report_date: row[3],
        supervisor_id: row[4] || '',
        supervisor_name: row[5] || '',
        work_done: row[6] || '',
        pending_work: row[7] || '',
        updated_at: row[8] || '',
      }))
      .sort((a, b) =>
        b.report_date.localeCompare(a.report_date) || b.updated_at.localeCompare(a.updated_at)
      );
  }
  return await fileGetFieldReports();
}

export async function upsertFieldReport(report: FieldReport): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpsertFieldReport(report);
    return;
  }
  if (mode === 'google_sheets') {
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.FIELD_REPORTS);
    const existingIndex = rows.findIndex(
      (row) => row[1] === report.location_id && row[3] === report.report_date
    );
    const values = [
      report.report_id,
      report.location_id,
      report.location_name,
      report.report_date,
      report.supervisor_id,
      report.supervisor_name,
      report.work_done,
      report.pending_work,
      report.updated_at,
    ];
    if (existingIndex < 0) {
      await appendTabRow(TABS.FIELD_REPORTS, values);
    } else {
      await updateTabRow(TABS.FIELD_REPORTS, existingIndex + 2, values);
    }
    return;
  }
  await fileUpsertFieldReport(report);
}

export async function savePayrollRun(run: FinalizedPayrollRun): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlSavePayrollRun(run);
    return;
  }
  await fileSavePayrollRun(run);
}

export async function updatePayrollRunWithVersion(
  updated: FinalizedPayrollRun,
  expectedVersion: number
): Promise<boolean> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlUpdatePayrollRunWithVersion(updated, expectedVersion);
  }
  return await fileUpdatePayrollRunWithVersion(updated, expectedVersion);
}
