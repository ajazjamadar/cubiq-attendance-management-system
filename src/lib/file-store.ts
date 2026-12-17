import { isActiveSite, closedSiteMessage, openShiftMessage, type SiteState } from './sites';
import { isOpenShift, validateCheckout, validateShift } from './shifts';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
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
  OvertimePolicy,
  HolidayRecord,
  OvertimeRequest,
  FinalizedPayrollRun,
  FieldReport,
  EmailLogRecord,
} from '@/types';
import { getSeedData } from './seed';
import { DEFAULT_BASELINE_POLICY } from './overtime-engine';
import { identityMatches, planCredentialBootstrap } from './credential-bootstrap';
import { canManageCredentials } from './roles';

export interface DatabaseSchema {
  users: User[];
  locations: SiteLocation[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  supervisorAttendance: SupervisorAttendanceRecord[];
  apiKeys?: ApiKeyRecord[];
  analyticsEvents?: AnalyticsEvent[];
  errorLogs?: ErrorLogRecord[];
  overtimePolicies?: OvertimePolicy[];
  holidays?: HolidayRecord[];
  overtimeRequests?: OvertimeRequest[];
  payrollRuns?: FinalizedPayrollRun[];
  fieldReports?: FieldReport[];
  emailLogs?: EmailLogRecord[];
  migrations?: string[];
}

const DATA_DIR = process.env.CUBIQ_DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'cubic_database.json');

const fileInitializations = (globalThis as typeof globalThis & {
  cubiqFileInitializations?: Map<string, Promise<void>>;
}).cubiqFileInitializations ??= new Map();

function readData(): DatabaseSchema {
  const data: DatabaseSchema = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (!Array.isArray(data.users) || !Array.isArray(data.employees) ||
      !Array.isArray(data.locations) || !Array.isArray(data.attendance) ||
      !Array.isArray(data.supervisorAttendance)) {
    throw new Error('The local database has an invalid schema.');
  }
  data.overtimePolicies = data.overtimePolicies?.length ? data.overtimePolicies : [DEFAULT_BASELINE_POLICY];
  return data;
}

async function initializeFile() {
  const exists = fs.existsSync(DB_FILE);
  const data: DatabaseSchema = exists ? readData() : await getSeedData();
  const changes = await planCredentialBootstrap(data.users, data.migrations || []);
  for (const { user, migration } of changes) {
    const index = data.users.findIndex((item) => item.user_id === user.user_id);
    if (index < 0) data.users.push(user);
    else data.users[index] = user;
    (data.migrations ??= []).push(migration);
  }
  if (!exists || changes.length) saveData(data);
}

async function ensureFileInitialized() {
  let pending = fileInitializations.get(DB_FILE);
  if (!pending) {
    pending = initializeFile().catch((error) => {
      fileInitializations.delete(DB_FILE);
      throw error;
    });
    fileInitializations.set(DB_FILE, pending);
  }
  await pending;
}

function saveData(data: DatabaseSchema) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temporaryPath = `${DB_FILE}.${process.pid}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temporaryPath, DB_FILE);
  } finally {
    if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
  }
}

// ==========================================
// USERS
// ==========================================

export async function fileFindUserByUsername(username: string): Promise<User | null> {
  await ensureFileInitialized();
  const db = readData();
  const normalized = username.trim().toLowerCase();
  return (
    db.users.find(
      (user) => user.username.trim().toLowerCase() === normalized
    ) || null
  );
}

export async function fileGetAllUsers(): Promise<User[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...db.users];
}

export async function fileRotateUserCredentials(actorId: string, target: User, username: string, passwordHash: string): Promise<boolean> {
  await ensureFileInitialized();
  const db = readData();
  const actor = db.users.find((user) => user.user_id === actorId);
  const account = db.users.find((user) => user.user_id === target.user_id);
  if (!actor || actor.status !== 'ACTIVE' || !account || !canManageCredentials(actor.role, account.role) ||
      account.role !== target.role || account.username !== target.username || account.password_hash !== target.password_hash ||
      db.users.some((user) => user.user_id !== target.user_id && identityMatches(user, username))) return false;
  account.username = username;
  account.password_hash = passwordHash;
  saveData(db);
  return true;
}

export async function fileCreateUser(user: User): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.users.push(user);
  saveData(db);
}

export async function fileUpdateUserStatus(userId: string, status: UserStatus): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const user = db.users.find((u) => u.user_id === userId);
  if (user) {
    user.status = status;
    saveData(db);
  }
}

export async function fileUpdateUser(
  updates: Partial<User> & { user_id: string }
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const idx = db.users.findIndex((u) => u.user_id === updates.user_id);
  if (idx !== -1) {
    db.users[idx] = { ...db.users[idx], ...updates };
    saveData(db);
  }
}

export async function fileDeleteUser(userId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.users = db.users.filter((u) => u.user_id !== userId);
  db.locations.forEach((loc) => {
    if (loc.supervisor_id === userId) {
      loc.supervisor_id = '';
    }
  });
  saveData(db);
}

// ==========================================
// LOCATIONS
// ==========================================

export async function fileGetAllLocations(): Promise<SiteLocation[]> {
  await ensureFileInitialized();
  const db = readData();
  const userMap = new Map(db.users.map((u) => [u.user_id, u.name]));
  return db.locations.map((loc) => ({
    ...loc,
    shift_start: loc.shift_start || '09:00',
    shift_end: loc.shift_end || '18:00',
    grace_minutes: loc.grace_minutes ?? 15,
    full_day_hours: loc.full_day_hours ?? 7,
    half_day_hours: loc.half_day_hours ?? 4,
    supervisor_name: loc.supervisor_id ? userMap.get(loc.supervisor_id) || 'Unassigned' : 'Unassigned',
  }));
}

export async function fileGetLocationById(id: string): Promise<SiteLocation | null> {
  const locations = await fileGetAllLocations();
  return locations.find((l) => l.location_id === id) || null;
}

export async function fileCreateLocation(location: SiteLocation): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.locations.push(location);
  saveData(db);
}

export async function fileUpdateLocation(location: SiteLocation): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const idx = db.locations.findIndex((l) => l.location_id === location.location_id);
  if (idx !== -1) {
    if (!isActiveSite(db.locations[idx])) throw new Error(closedSiteMessage);
    db.locations[idx] = { ...db.locations[idx], ...location };
    saveData(db);
  }
}

export async function fileSetSiteState(id: string, status: SiteState): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const site = db.locations.find(l => l.location_id === id);
  if (!site) throw new Error('Site not found.');
  if (status === 'COMPLETED' && [...db.attendance, ...db.supervisorAttendance]
    .some(r => r.location_name === site.location_name && isOpenShift(r))) throw new Error(openShiftMessage);
  site.status = status;
  saveData(db);
}

export async function fileDeleteLocation(locationId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.locations = db.locations.filter((l) => l.location_id !== locationId);
  saveData(db);
}

export async function fileAssignSupervisorToLocation(
  locationId: string,
  supervisorId: string
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const loc = db.locations.find((l) => l.location_id === locationId);
  if (loc) {
    loc.supervisor_id = supervisorId;
    saveData(db);
  }
}

// ==========================================
// EMPLOYEES
// ==========================================

export async function fileGetAllEmployees(): Promise<Employee[]> {
  await ensureFileInitialized();
  const db = readData();
  const locMap = new Map(db.locations.map((l) => [l.location_id, l.location_name]));
  return db.employees.map((e) => ({
    ...e,
    location_name: locMap.get(e.location_id) || e.location_name || 'Unknown Site',
  }));
}

export async function fileGetEmployeesByLocation(locationId: string): Promise<Employee[]> {
  const all = await fileGetAllEmployees();
  return all.filter((e) => e.location_id === locationId);
}

export async function fileCreateEmployee(emp: Employee): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.employees.push(emp);
  saveData(db);
}

export async function fileUpdateEmployee(emp: Employee): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const idx = db.employees.findIndex((e) => e.employee_id === emp.employee_id);
  if (idx !== -1) {
    db.employees[idx] = { ...db.employees[idx], ...emp };
    saveData(db);
  }
}

export async function fileDeleteEmployee(employeeId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.employees = db.employees.filter((e) => e.employee_id !== employeeId);
  saveData(db);
}

export async function fileGetFieldReports(): Promise<FieldReport[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.fieldReports || [])].sort((a, b) =>
    b.report_date.localeCompare(a.report_date) || b.updated_at.localeCompare(a.updated_at)
  );
}

export async function fileUpsertFieldReport(report: FieldReport): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.fieldReports = db.fieldReports || [];
  const existingIndex = db.fieldReports.findIndex(
    (item) => item.location_id === report.location_id && item.report_date === report.report_date
  );
  if (existingIndex === -1) {
    db.fieldReports.push(report);
  } else {
    db.fieldReports[existingIndex] = report;
  }
  saveData(db);
}

// ==========================================
// ATTENDANCE (EMPLOYEES)
// ==========================================

export async function fileGetAttendanceRecords(date?: string): Promise<AttendanceRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  if (date) {
    return db.attendance.filter((r) => r.date === date);
  }
  return [...db.attendance];
}

export async function fileRecordEmployeeCheckIn(record: AttendanceRecord, siteId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  if (!db.locations.some(l => l.location_id === siteId && isActiveSite(l))) throw new Error(closedSiteMessage);
  validateShift(record, db.attendance);
  db.attendance.push(record);
  saveData(db);
}

export async function fileRecordEmployeeCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const rec = db.attendance.find((r) => r.attendance_id === attendanceId);
  validateCheckout(rec, checkOutTime, db.attendance);
  if (rec) {
    rec.check_out = checkOutTime;
    if (rec.status === 'CHECKED_IN') rec.status = 'PRESENT';
    saveData(db);
  }
}

export async function fileUpdateAttendanceRecord(record: Partial<AttendanceRecord> & { attendance_id: string }): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const idx = db.attendance.findIndex((r) => r.attendance_id === record.attendance_id);
  if (idx !== -1) {
    const next = { ...db.attendance[idx], ...record };
    validateShift(next, db.attendance);
    db.attendance[idx] = next;
    saveData(db);
  }
}

export async function fileDeleteAttendanceRecord(attendanceId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.attendance = db.attendance.filter((r) => r.attendance_id !== attendanceId);
  saveData(db);
}

// ==========================================
// SUPERVISOR ATTENDANCE
// ==========================================

export async function fileGetSupervisorAttendanceRecords(
  date?: string
): Promise<SupervisorAttendanceRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  if (date) {
    return db.supervisorAttendance.filter((r) => r.date === date);
  }
  return [...db.supervisorAttendance];
}

export async function fileRecordSupervisorCheckIn(
  record: SupervisorAttendanceRecord, siteId: string
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  if (!db.locations.some(l => l.location_id === siteId && isActiveSite(l))) throw new Error(closedSiteMessage);
  validateShift(record, db.supervisorAttendance);
  db.supervisorAttendance.push(record);
  saveData(db);
}

export async function fileRecordSupervisorCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const rec = db.supervisorAttendance.find((r) => r.attendance_id === attendanceId);
  validateCheckout(rec, checkOutTime, db.supervisorAttendance);
  if (rec) {
    rec.check_out = checkOutTime;
    saveData(db);
  }
}

export async function fileUpdateSupervisorAttendanceRecord(
  record: Partial<SupervisorAttendanceRecord> & { attendance_id: string }
): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const idx = db.supervisorAttendance.findIndex((r) => r.attendance_id === record.attendance_id);
  if (idx !== -1) {
    const next = { ...db.supervisorAttendance[idx], ...record };
    validateShift(next, db.supervisorAttendance);
    db.supervisorAttendance[idx] = next;
    saveData(db);
  }
}

export async function fileDeleteSupervisorAttendanceRecord(attendanceId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.supervisorAttendance = db.supervisorAttendance.filter((r) => r.attendance_id !== attendanceId);
  saveData(db);
}

// ==========================================
// API KEYS, ANALYTICS & ERROR LOGS
// ==========================================

export async function fileGetApiKeys(): Promise<ApiKeyRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.apiKeys || [])];
}

export async function fileCreateApiKey(record: ApiKeyRecord): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.apiKeys = db.apiKeys || [];
  db.apiKeys.unshift(record);
  saveData(db);
}

export async function fileRevokeApiKey(keyId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.apiKeys = (db.apiKeys || []).map((k) =>
    k.key_id === keyId ? { ...k, status: 'REVOKED' as const } : k
  );
  saveData(db);
}

export async function fileTouchApiKeyUsage(keyId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  const item = (db.apiKeys || []).find((k) => k.key_id === keyId);
  if (item) {
    item.last_used_at = new Date().toISOString();
    saveData(db);
  }
}

export async function fileGetAnalyticsEvents(): Promise<AnalyticsEvent[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.analyticsEvents || [])];
}

export async function fileRecordAnalyticsEvent(ev: AnalyticsEvent): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.analyticsEvents = db.analyticsEvents || [];
  db.analyticsEvents.unshift(ev);
  if (db.analyticsEvents.length > 1000) {
    db.analyticsEvents = db.analyticsEvents.slice(0, 1000);
  }
  saveData(db);
}

export async function fileGetErrorLogs(): Promise<ErrorLogRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.errorLogs || [])];
}

export async function fileRecordErrorLog(log: ErrorLogRecord): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.errorLogs = db.errorLogs || [];
  db.errorLogs.unshift(log);
  if (db.errorLogs.length > 500) {
    db.errorLogs = db.errorLogs.slice(0, 500);
  }
  saveData(db);
}

export async function fileClearErrorLogs(): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.errorLogs = [];
  saveData(db);
}

export async function fileExportAllData(): Promise<DatabaseSchema> {
  await ensureFileInitialized();
  const db = readData();
  return JSON.parse(JSON.stringify(db));
}

export async function fileRestoreAllData(snapshot: Partial<DatabaseSchema>): Promise<void> {
  await ensureFileInitialized();
  const current = readData();
  const next: DatabaseSchema = {
    users: Array.isArray(snapshot.users) && snapshot.users.length > 0 ? snapshot.users : current.users,
    locations: Array.isArray(snapshot.locations) ? snapshot.locations : current.locations,
    employees: Array.isArray(snapshot.employees) ? snapshot.employees : current.employees,
    attendance: Array.isArray(snapshot.attendance) ? snapshot.attendance : current.attendance,
    supervisorAttendance: Array.isArray(snapshot.supervisorAttendance)
      ? snapshot.supervisorAttendance
      : current.supervisorAttendance,
    apiKeys: current.apiKeys || [],
    analyticsEvents: current.analyticsEvents || [],
    errorLogs: current.errorLogs || [],
    overtimePolicies:
      Array.isArray(snapshot.overtimePolicies) && snapshot.overtimePolicies.length > 0
        ? snapshot.overtimePolicies
        : current.overtimePolicies || [DEFAULT_BASELINE_POLICY],
    holidays: Array.isArray(snapshot.holidays) ? snapshot.holidays : current.holidays || [],
    overtimeRequests: Array.isArray(snapshot.overtimeRequests)
      ? snapshot.overtimeRequests
      : current.overtimeRequests || [],
    payrollRuns: Array.isArray(snapshot.payrollRuns)
      ? snapshot.payrollRuns
      : current.payrollRuns || [],
    fieldReports: Array.isArray(snapshot.fieldReports)
      ? snapshot.fieldReports
      : current.fieldReports || [],
    migrations: current.migrations,
    emailLogs: current.emailLogs,
  };
  saveData(next);
}

// ==========================================
// OVERTIME POLICIES, HOLIDAYS, REQUESTS & PAYROLL RUNS
// ==========================================

export async function fileGetOvertimePolicies(): Promise<OvertimePolicy[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.overtimePolicies || [DEFAULT_BASELINE_POLICY])];
}

export async function fileUpsertOvertimePolicy(policy: OvertimePolicy): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.overtimePolicies = db.overtimePolicies || [DEFAULT_BASELINE_POLICY];
  const idx = db.overtimePolicies.findIndex((p) => p.policy_id === policy.policy_id);
  if (idx !== -1) {
    db.overtimePolicies[idx] = policy;
  } else {
    db.overtimePolicies.unshift(policy);
  }
  saveData(db);
}

export async function fileGetHolidays(): Promise<HolidayRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.holidays || [])];
}

export async function fileCreateHoliday(holiday: HolidayRecord): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.holidays = db.holidays || [];
  db.holidays.push(holiday);
  saveData(db);
}

export async function fileDeleteHoliday(holidayId: string): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.holidays = (db.holidays || []).filter((h) => h.holiday_id !== holidayId);
  saveData(db);
}

export async function fileGetOvertimeRequests(): Promise<OvertimeRequest[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.overtimeRequests || [])];
}

export async function fileCreateOvertimeRequest(req: OvertimeRequest): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.overtimeRequests = db.overtimeRequests || [];
  db.overtimeRequests.unshift(req);
  saveData(db);
}

export async function fileUpdateOvertimeRequestWithVersion(
  updated: OvertimeRequest,
  expectedVersion: number
): Promise<boolean> {
  await ensureFileInitialized();
  const db = readData();
  db.overtimeRequests = db.overtimeRequests || [];
  const idx = db.overtimeRequests.findIndex((r) => r.request_id === updated.request_id);
  if (idx === -1) return false;
  if (db.overtimeRequests[idx].version !== expectedVersion) {
    return false;
  }
  db.overtimeRequests[idx] = updated;
  saveData(db);
  return true;
}

export async function fileGetPayrollRuns(): Promise<FinalizedPayrollRun[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.payrollRuns || [])];
}

export async function fileSavePayrollRun(run: FinalizedPayrollRun): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.payrollRuns = db.payrollRuns || [];
  const idx = db.payrollRuns.findIndex((r) => r.run_id === run.run_id);
  if (idx !== -1) {
    db.payrollRuns[idx] = run;
  } else {
    db.payrollRuns.unshift(run);
  }
  saveData(db);
}

export async function fileUpdatePayrollRunWithVersion(
  updated: FinalizedPayrollRun,
  expectedVersion: number
): Promise<boolean> {
  await ensureFileInitialized();
  const db = readData();
  db.payrollRuns = db.payrollRuns || [];
  const idx = db.payrollRuns.findIndex((r) => r.run_id === updated.run_id);
  if (idx === -1) return false;
  if (db.payrollRuns[idx].version !== expectedVersion) {
    return false;
  }
  db.payrollRuns[idx] = updated;
  saveData(db);
  return true;
}

// ==========================================
// EMAIL LOGS
// ==========================================

export async function fileRecordEmailLog(entry: EmailLogRecord): Promise<void> {
  await ensureFileInitialized();
  const db = readData();
  db.emailLogs = db.emailLogs || [];
  db.emailLogs.unshift(entry);
  if (db.emailLogs.length > 250) {
    db.emailLogs = db.emailLogs.slice(0, 250);
  }
  saveData(db);
}

export async function fileGetEmailLogs(): Promise<EmailLogRecord[]> {
  await ensureFileInitialized();
  const db = readData();
  return [...(db.emailLogs || [])];
}
