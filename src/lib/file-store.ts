import fs from 'fs';
import path from 'path';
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
} from '@/types';
import { getSeedData } from './seed';
import { DEFAULT_BASELINE_POLICY } from './overtime-engine';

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
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'cubic_database.json');

let cachedData: DatabaseSchema | null = null;

function ensureDataDirectory() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

async function loadData(): Promise<DatabaseSchema> {
  ensureDataDirectory();

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        cachedData = {
          users: parsed.users || [],
          locations: parsed.locations || [],
          employees: parsed.employees || [],
          attendance: parsed.attendance || [],
          supervisorAttendance: parsed.supervisorAttendance || [],
          apiKeys: parsed.apiKeys || [],
          analyticsEvents: parsed.analyticsEvents || [],
          errorLogs: parsed.errorLogs || [],
          overtimePolicies:
            Array.isArray(parsed.overtimePolicies) && parsed.overtimePolicies.length > 0
              ? parsed.overtimePolicies
              : [DEFAULT_BASELINE_POLICY],
          holidays: parsed.holidays || [],
          overtimeRequests: parsed.overtimeRequests || [],
          payrollRuns: parsed.payrollRuns || [],
          fieldReports: parsed.fieldReports || [],
        };
        return cachedData;
      }
    } catch (err) {
      console.error('Error reading local database file, reinitializing:', err);
    }
  }

  const seed = await getSeedData();
  cachedData = {
    users: [...seed.users],
    locations: [...seed.locations],
    employees: [...seed.employees],
    attendance: [...seed.attendance],
    supervisorAttendance: [...seed.supervisorAttendance],
    apiKeys: [],
    analyticsEvents: [],
    errorLogs: [],
    overtimePolicies: [DEFAULT_BASELINE_POLICY],
    holidays: [],
    overtimeRequests: [],
    payrollRuns: [],
    fieldReports: [],
  };

  saveData(cachedData);
  return cachedData;
}

function saveData(data: DatabaseSchema) {
  try {
    ensureDataDirectory();
    const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
    cachedData = data;
  } catch (err) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
      cachedData = data;
    } catch (innerErr) {
      console.error('Failed to save to local database file:', innerErr);
    }
  }
}

// ==========================================
// USERS
// ==========================================

export async function fileFindUserByUsername(username: string): Promise<User | null> {
  const db = await loadData();
  const normalized = username.trim().toLowerCase();
  return (
    db.users.find((u) => {
      const uName = u.username.toLowerCase();
      const fullName = u.name.toLowerCase();
      if (uName === normalized || fullName === normalized) return true;
      if (
        u.role === 'ADMIN' &&
        ['admin', 'md afnan', 'mdafnan', 'afnan@cubiq.com', 'afnan'].includes(normalized)
      ) {
        return true;
      }
      return false;
    }) || null
  );
}

export async function fileGetAllUsers(): Promise<User[]> {
  const db = await loadData();
  return [...db.users];
}

export async function fileCreateUser(user: User): Promise<void> {
  const db = await loadData();
  db.users.push(user);
  saveData(db);
}

export async function fileUpdateUserStatus(userId: string, status: UserStatus): Promise<void> {
  const db = await loadData();
  const user = db.users.find((u) => u.user_id === userId);
  if (user) {
    user.status = status;
    saveData(db);
  }
}

export async function fileDeleteUser(userId: string): Promise<void> {
  const db = await loadData();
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
  const db = await loadData();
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
  const db = await loadData();
  db.locations.push(location);
  saveData(db);
}

export async function fileUpdateLocation(location: SiteLocation): Promise<void> {
  const db = await loadData();
  const idx = db.locations.findIndex((l) => l.location_id === location.location_id);
  if (idx !== -1) {
    db.locations[idx] = { ...db.locations[idx], ...location };
    saveData(db);
  }
}

export async function fileDeleteLocation(locationId: string): Promise<void> {
  const db = await loadData();
  db.locations = db.locations.filter((l) => l.location_id !== locationId);
  saveData(db);
}

export async function fileAssignSupervisorToLocation(
  locationId: string,
  supervisorId: string
): Promise<void> {
  const db = await loadData();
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
  const db = await loadData();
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
  const db = await loadData();
  db.employees.push(emp);
  saveData(db);
}

export async function fileUpdateEmployee(emp: Employee): Promise<void> {
  const db = await loadData();
  const idx = db.employees.findIndex((e) => e.employee_id === emp.employee_id);
  if (idx !== -1) {
    db.employees[idx] = { ...db.employees[idx], ...emp };
    saveData(db);
  }
}

export async function fileDeleteEmployee(employeeId: string): Promise<void> {
  const db = await loadData();
  db.employees = db.employees.filter((e) => e.employee_id !== employeeId);
  saveData(db);
}

export async function fileGetFieldReports(): Promise<FieldReport[]> {
  const db = await loadData();
  return [...(db.fieldReports || [])].sort((a, b) =>
    b.report_date.localeCompare(a.report_date) || b.updated_at.localeCompare(a.updated_at)
  );
}

export async function fileUpsertFieldReport(report: FieldReport): Promise<void> {
  const db = await loadData();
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
  const db = await loadData();
  if (date) {
    return db.attendance.filter((r) => r.date === date);
  }
  return [...db.attendance];
}

export async function fileRecordEmployeeCheckIn(record: AttendanceRecord): Promise<void> {
  const db = await loadData();
  db.attendance.push(record);
  saveData(db);
}

export async function fileRecordEmployeeCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  const db = await loadData();
  const rec = db.attendance.find((r) => r.attendance_id === attendanceId);
  if (rec) {
    rec.check_out = checkOutTime;
    saveData(db);
  }
}

export async function fileUpdateAttendanceRecord(record: Partial<AttendanceRecord> & { attendance_id: string }): Promise<void> {
  const db = await loadData();
  const idx = db.attendance.findIndex((r) => r.attendance_id === record.attendance_id);
  if (idx !== -1) {
    db.attendance[idx] = { ...db.attendance[idx], ...record };
    saveData(db);
  }
}

export async function fileDeleteAttendanceRecord(attendanceId: string): Promise<void> {
  const db = await loadData();
  db.attendance = db.attendance.filter((r) => r.attendance_id !== attendanceId);
  saveData(db);
}

// ==========================================
// SUPERVISOR ATTENDANCE
// ==========================================

export async function fileGetSupervisorAttendanceRecords(
  date?: string
): Promise<SupervisorAttendanceRecord[]> {
  const db = await loadData();
  if (date) {
    return db.supervisorAttendance.filter((r) => r.date === date);
  }
  return [...db.supervisorAttendance];
}

export async function fileRecordSupervisorCheckIn(
  record: SupervisorAttendanceRecord
): Promise<void> {
  const db = await loadData();
  db.supervisorAttendance.push(record);
  saveData(db);
}

export async function fileRecordSupervisorCheckOut(
  attendanceId: string,
  checkOutTime: string
): Promise<void> {
  const db = await loadData();
  const rec = db.supervisorAttendance.find((r) => r.attendance_id === attendanceId);
  if (rec) {
    rec.check_out = checkOutTime;
    saveData(db);
  }
}

export async function fileUpdateSupervisorAttendanceRecord(
  record: Partial<SupervisorAttendanceRecord> & { attendance_id: string }
): Promise<void> {
  const db = await loadData();
  const idx = db.supervisorAttendance.findIndex((r) => r.attendance_id === record.attendance_id);
  if (idx !== -1) {
    db.supervisorAttendance[idx] = { ...db.supervisorAttendance[idx], ...record };
    saveData(db);
  }
}

export async function fileDeleteSupervisorAttendanceRecord(attendanceId: string): Promise<void> {
  const db = await loadData();
  db.supervisorAttendance = db.supervisorAttendance.filter((r) => r.attendance_id !== attendanceId);
  saveData(db);
}

// ==========================================
// API KEYS, ANALYTICS & ERROR LOGS
// ==========================================

export async function fileGetApiKeys(): Promise<ApiKeyRecord[]> {
  const db = await loadData();
  return [...(db.apiKeys || [])];
}

export async function fileCreateApiKey(record: ApiKeyRecord): Promise<void> {
  const db = await loadData();
  db.apiKeys = db.apiKeys || [];
  db.apiKeys.unshift(record);
  saveData(db);
}

export async function fileRevokeApiKey(keyId: string): Promise<void> {
  const db = await loadData();
  db.apiKeys = (db.apiKeys || []).map((k) =>
    k.key_id === keyId ? { ...k, status: 'REVOKED' as const } : k
  );
  saveData(db);
}

export async function fileTouchApiKeyUsage(keyId: string): Promise<void> {
  const db = await loadData();
  const item = (db.apiKeys || []).find((k) => k.key_id === keyId);
  if (item) {
    item.last_used_at = new Date().toISOString();
    saveData(db);
  }
}

export async function fileGetAnalyticsEvents(): Promise<AnalyticsEvent[]> {
  const db = await loadData();
  return [...(db.analyticsEvents || [])];
}

export async function fileRecordAnalyticsEvent(ev: AnalyticsEvent): Promise<void> {
  const db = await loadData();
  db.analyticsEvents = db.analyticsEvents || [];
  db.analyticsEvents.unshift(ev);
  if (db.analyticsEvents.length > 1000) {
    db.analyticsEvents = db.analyticsEvents.slice(0, 1000);
  }
  saveData(db);
}

export async function fileGetErrorLogs(): Promise<ErrorLogRecord[]> {
  const db = await loadData();
  return [...(db.errorLogs || [])];
}

export async function fileRecordErrorLog(log: ErrorLogRecord): Promise<void> {
  const db = await loadData();
  db.errorLogs = db.errorLogs || [];
  db.errorLogs.unshift(log);
  if (db.errorLogs.length > 500) {
    db.errorLogs = db.errorLogs.slice(0, 500);
  }
  saveData(db);
}

export async function fileClearErrorLogs(): Promise<void> {
  const db = await loadData();
  db.errorLogs = [];
  saveData(db);
}

export async function fileExportAllData(): Promise<DatabaseSchema> {
  const db = await loadData();
  return JSON.parse(JSON.stringify(db));
}

export async function fileRestoreAllData(snapshot: Partial<DatabaseSchema>): Promise<void> {
  const current = await loadData();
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
  };
  saveData(next);
}

// ==========================================
// OVERTIME POLICIES, HOLIDAYS, REQUESTS & PAYROLL RUNS
// ==========================================

export async function fileGetOvertimePolicies(): Promise<OvertimePolicy[]> {
  const db = await loadData();
  return [...(db.overtimePolicies || [DEFAULT_BASELINE_POLICY])];
}

export async function fileUpsertOvertimePolicy(policy: OvertimePolicy): Promise<void> {
  const db = await loadData();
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
  const db = await loadData();
  return [...(db.holidays || [])];
}

export async function fileCreateHoliday(holiday: HolidayRecord): Promise<void> {
  const db = await loadData();
  db.holidays = db.holidays || [];
  db.holidays.push(holiday);
  saveData(db);
}

export async function fileDeleteHoliday(holidayId: string): Promise<void> {
  const db = await loadData();
  db.holidays = (db.holidays || []).filter((h) => h.holiday_id !== holidayId);
  saveData(db);
}

export async function fileGetOvertimeRequests(): Promise<OvertimeRequest[]> {
  const db = await loadData();
  return [...(db.overtimeRequests || [])];
}

export async function fileCreateOvertimeRequest(req: OvertimeRequest): Promise<void> {
  const db = await loadData();
  db.overtimeRequests = db.overtimeRequests || [];
  db.overtimeRequests.unshift(req);
  saveData(db);
}

export async function fileUpdateOvertimeRequestWithVersion(
  updated: OvertimeRequest,
  expectedVersion: number
): Promise<boolean> {
  const db = await loadData();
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
  const db = await loadData();
  return [...(db.payrollRuns || [])];
}

export async function fileSavePayrollRun(run: FinalizedPayrollRun): Promise<void> {
  const db = await loadData();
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
  const db = await loadData();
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
