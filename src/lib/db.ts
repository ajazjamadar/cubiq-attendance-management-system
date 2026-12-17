import { effectiveRadius } from './geo';
import { openShiftMessage, type SiteState } from './sites';
import { summarizeViews, viewPeriod } from './page-views';
import { getDateInTimeZone } from './date-utils';
import { isOpenShift, validateCheckout, validateShift } from './shifts';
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
  EmailLogRecord,
} from '@/types';
import {
  isSqlConfigured,
  sqlFindUserByUsername,
  sqlGetUserById,
  sqlRotateUserCredentials,
  sqlGetAllUsers,
  sqlCreateUser,
  sqlUpdateUserStatus,
  sqlUpdateUser,
  sqlDeleteUser,
  sqlGetAllLocations,
  sqlGetLocationById,
  sqlCreateLocation,
  sqlUpdateLocation,
  sqlSetSiteState,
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
  sqlPageViewCounts,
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
  sqlRecordEmailLog,
  sqlGetEmailLogs,
} from './sql';
import {
  isGoogleSheetsConfigured,
  TABS,
  readTabRows,
  appendTabRow,
  updateTabRow,
  deleteTabRow,
  initializeSpreadsheetTabs,
  writeSheetRowsTogether,
} from './sheets';
import {
  fileFindUserByUsername,
  fileRotateUserCredentials,
  fileGetAllUsers,
  fileCreateUser,
  fileUpdateUserStatus,
  fileUpdateUser,
  fileDeleteUser,
  fileGetAllLocations,
  fileGetLocationById,
  fileCreateLocation,
  fileUpdateLocation,
  fileSetSiteState,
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
  fileRecordEmailLog,
  fileGetEmailLogs,
} from './file-store';
import { identityMatches, planCredentialBootstrap } from './credential-bootstrap';
import { canManageCredentials } from './roles';

export type StorageDriverType = 'postgres_sql' | 'google_sheets' | 'local_file';

export function getStorageMode(): StorageDriverType {
  if (process.env.VERCEL === '1') return 'postgres_sql';
  const driver = (process.env.STORAGE_DRIVER || '').toLowerCase();
  if (driver === 'sheets' || driver === 'google_sheets') return 'google_sheets';
  if (driver === 'sql' || driver === 'postgres') return 'postgres_sql';
  if (driver === 'file' || driver === 'local') return 'local_file';

  if (isSqlConfigured()) return 'postgres_sql';
  if (isGoogleSheetsConfigured()) return 'google_sheets';
  return 'local_file';
}

// ==========================================
// USER REPOSITORY
// ==========================================

function mapSheetUser(row: string[]): User {
  return {
    user_id: row[0] || '',
    name: row[1] || '',
    role: (row[2] as User['role']) || 'SUPERVISOR',
    username: row[3] || '',
    password_hash: row[4] || '',
    status: (row[5] as UserStatus) || 'ACTIVE',
    employee_id: row[6] || undefined,
    email: row[7] || undefined,
    email_alerts: row[8] !== 'false',
  };
}

function sheetUserValues(user: User): string[] {
  return [
    user.user_id, user.name, user.role, user.username, user.password_hash,
    user.status, user.employee_id || '', user.email || '', String(user.email_alerts !== false),
  ];
}

let sheetUserInitialization: Promise<void> | undefined;
let sheetAuthQueue: Promise<unknown> = Promise.resolve();

function withSheetAuthWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = sheetAuthQueue.then(operation);
  sheetAuthQueue = result.catch(() => {});
  return result;
}

async function initializeSheetUsers() {
  if (!(await initializeSpreadsheetTabs())) throw new Error('Could not initialize Google Sheets storage.');
  const [rows, migrations] = await Promise.all([readTabRows(TABS.USERS), readTabRows(TABS.MIGRATIONS)]);
  const changes = await planCredentialBootstrap(rows.map(mapSheetUser), migrations.map((row) => row[0]));
  if (changes.length) {
    await writeSheetRowsTogether(changes.flatMap(({ user, migration }) => {
      const index = rows.findIndex((row) => row[0] === user.user_id);
      return [
        { tab: TABS.USERS, row: sheetUserValues(user), index: index < 0 ? undefined : index },
        { tab: TABS.MIGRATIONS, row: [migration] },
      ];
    }));
  }
}

export async function findUserByUsername(username: string): Promise<User | null> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') return sqlFindUserByUsername(username);
  if (mode === 'google_sheets') {
    const users = await getAllUsers();
    const normalized = username.trim().toLowerCase();
    return users.find((user) => user.username.trim().toLowerCase() === normalized) || null;
  }
  return fileFindUserByUsername(username);
}

export async function getAllUsers(): Promise<User[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') return sqlGetAllUsers();
  if (mode === 'google_sheets') {
    sheetUserInitialization ??= initializeSheetUsers().catch((error) => {
      sheetUserInitialization = undefined;
      throw error;
    });
    await sheetUserInitialization;
    return (await readTabRows(TABS.USERS)).filter((row) => row[0]).map(mapSheetUser);
  }
  return fileGetAllUsers();
}

export async function rotateUserCredentials(actorId: string, target: User, username: string, passwordHash: string): Promise<boolean> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') return sqlRotateUserCredentials(actorId, target, username, passwordHash);
  if (mode === 'local_file') return fileRotateUserCredentials(actorId, target, username, passwordHash);
  return withSheetAuthWrite(async () => {
    const users = await getAllUsers();
    const actor = users.find((user) => user.user_id === actorId);
    const account = users.find((user) => user.user_id === target.user_id);
    if (!actor || actor.status !== 'ACTIVE' || !account || !canManageCredentials(actor.role, account.role) ||
        account.role !== target.role || account.username !== target.username || account.password_hash !== target.password_hash ||
        users.some((user) => user.user_id !== target.user_id && identityMatches(user, username))) return false;
    await updateUser({ user_id: target.user_id, username, password_hash: passwordHash });
    return true;
  });
}

export async function getUserById(userId: string): Promise<User | null> {
  if (getStorageMode() === 'postgres_sql') return sqlGetUserById(userId);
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
      user.email || '',
      user.email_alerts === false ? 'false' : 'true',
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

export async function updateUser(
  updates: Partial<User> & { user_id: string }
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlUpdateUser(updates);
    return;
  }
  if (mode === 'google_sheets') {
    const rows = await readTabRows(TABS.USERS);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === updates.user_id) {
        const rowNumber = i + 2;
        const cur = rows[i];
        await updateTabRow(TABS.USERS, rowNumber, [
          updates.user_id,
          updates.name ?? cur[1] ?? '',
          updates.role ?? cur[2] ?? 'SUPERVISOR',
          updates.username ?? cur[3] ?? '',
          updates.password_hash ?? cur[4] ?? '',
          updates.status ?? cur[5] ?? 'ACTIVE',
          updates.employee_id !== undefined ? updates.employee_id : cur[6] || '',
          updates.email !== undefined ? updates.email : cur[7] || '',
          updates.email_alerts !== undefined
            ? updates.email_alerts
              ? 'true'
              : 'false'
            : cur[8] || 'true',
        ]);
        return;
      }
    }
    return;
  }
  await fileUpdateUser(updates);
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

function limitSiteRadius(site: SiteLocation): SiteLocation {
  return { ...site, radius: effectiveRadius(site.radius) };
}

export async function getAllLocations(): Promise<SiteLocation[]> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    return (await sqlGetAllLocations()).map(limitSiteRadius);
  }
  if (mode === 'google_sheets') {
    const users = await getAllUsers();
    const userMap = new Map(users.map((u) => [u.user_id, u.name]));
    await initializeSpreadsheetTabs();
    const rows = await readTabRows(TABS.LOCATIONS);
    return rows.map((r) => ({
      location_id: r[0] || '',
      location_name: r[1] || '',
      address: r[2] || '',
      latitude: Number(r[3]?.trim() || NaN),
      longitude: Number(r[4]?.trim() || NaN),
      radius: effectiveRadius(Number(r[5])),
      supervisor_id: r[6] || '',
      supervisor_name: userMap.get(r[6] || '') || 'Unassigned',
      status: r[12] === 'COMPLETED' || r[12] === 'INACTIVE' ? r[12] : 'ACTIVE',
      shift_start: r[7] || '09:00',
      shift_end: r[8] || '18:00',
      grace_minutes: r[9] ? parseInt(r[9], 10) : 15,
      full_day_hours: r[10] ? parseFloat(r[10]) : 7,
      half_day_hours: r[11] ? parseFloat(r[11]) : 4,
    }));
  }
  return (await fileGetAllLocations()).map(limitSiteRadius);
}

export async function getLocationById(id: string): Promise<SiteLocation | null> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    const site = await sqlGetLocationById(id);
    return site && limitSiteRadius(site);
  }
  if (mode === 'google_sheets') {
    const locations = await getAllLocations();
    return locations.find((l) => l.location_id === id) || null;
  }
  const site = await fileGetLocationById(id);
  return site && limitSiteRadius(site);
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
      location.status || 'ACTIVE',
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

export async function setSiteState(id: string, status: SiteState): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') return sqlSetSiteState(id, status);
  if (mode === 'local_file') return fileSetSiteState(id, status);
  const rows = await readTabRows(TABS.LOCATIONS);
  const index = rows.findIndex(row => row[0] === id);
  if (index === -1) throw new Error('Site not found.');
  if (status === 'COMPLETED') {
    const shifts = await Promise.all([getAttendanceRecords(), getSupervisorAttendanceRecords()]);
    if (shifts.flat().some(r => r.location_name === rows[index][1] && isOpenShift(r))) throw new Error(openShiftMessage);
  }
  const row = rows[index];
  row[12] = status;
  await updateTabRow(TABS.LOCATIONS, index + 2, row);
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

export async function recordEmployeeCheckIn(record: AttendanceRecord, siteId: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordEmployeeCheckIn(record, siteId);
    return;
  }
  if (mode === 'google_sheets') {
    validateShift(record, await getAttendanceRecords(record.date));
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
  await fileRecordEmployeeCheckIn(record, siteId);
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
    const shifts = await getAttendanceRecords();
    validateCheckout(shifts.find(r => r.attendance_id === attendanceId), checkOutTime, shifts);
    const rows = await readTabRows(TABS.ATTENDANCE);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === attendanceId) {
        const rowNumber = i + 2;
        const updated = [...rows[i]];
        updated[5] = checkOutTime;
        if (updated[8] === 'CHECKED_IN') updated[8] = 'PRESENT';
        await updateTabRow(TABS.ATTENDANCE, rowNumber, updated);
        return;
      }
    }
    throw new Error('Attendance record was not found.');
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
    const shifts = await getAttendanceRecords();
    const current = shifts.find(r => r.attendance_id === record.attendance_id);
    if (!current) throw new Error('Attendance record was not found.');
    validateShift({ ...current, ...record }, shifts);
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
  record: SupervisorAttendanceRecord, siteId: string
): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres_sql') {
    await sqlRecordSupervisorCheckIn(record, siteId);
    return;
  }
  if (mode === 'google_sheets') {
    validateShift(record, await getSupervisorAttendanceRecords(record.date));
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
  await fileRecordSupervisorCheckIn(record, siteId);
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
    const shifts = await getSupervisorAttendanceRecords();
    validateCheckout(shifts.find(r => r.attendance_id === attendanceId), checkOutTime, shifts);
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
    throw new Error('Attendance record was not found.');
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
    const shifts = await getSupervisorAttendanceRecords();
    const current = shifts.find(r => r.attendance_id === record.attendance_id);
    if (!current) throw new Error('Attendance record was not found.');
    validateShift({ ...current, ...record }, shifts);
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

export async function getPageViewReport(days: 7 | 30) {
  const { since, until, dates } = viewPeriod(days);
  const counts = getStorageMode() === 'postgres_sql'
    ? await sqlPageViewCounts(since, until)
    : (await fileGetAnalyticsEvents())
        .filter(e => e.event_type === 'page_view' && e.created_at >= since && e.created_at <= until)
        .map(e => ({
          day: getDateInTimeZone('Asia/Kolkata', new Date(e.created_at)),
          path: e.path, device: e.device_type || null, views: 1,
        }));
  return summarizeViews(dates, counts);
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

// ==========================================
// EMAIL LOGS
// ==========================================

export async function recordEmailLog(entry: EmailLogRecord): Promise<void> {
  if (getStorageMode() === 'postgres_sql') {
    await sqlRecordEmailLog(entry);
    return;
  }
  await fileRecordEmailLog(entry);
}

export async function getEmailLogs(): Promise<EmailLogRecord[]> {
  if (getStorageMode() === 'postgres_sql') {
    return await sqlGetEmailLogs();
  }
  return await fileGetEmailLogs();
}
