export type UserRole = 'ADMINISTRATOR' | 'ADMIN' | 'SUPERVISOR' | 'EMPLOYEE';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'CHECKED_IN' | 'LATE' | 'HALF_DAY';

export type OvertimeCalculationMode = 'BEYOND_SCHEDULE' | 'OUTSIDE_WINDOW' | 'SEPARATE_EXTRA';
export type OvertimeRateType = 'FIXED_HOURLY' | 'MULTIPLIER';
export type OvertimeRoundingMode = 'NEAREST' | 'FLOOR' | 'CEIL';
export type OvertimeRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'PARTIAL'
  | 'NEEDS_CORRECTION'
  | 'REJECTED';

export interface User {
  user_id: string;
  name: string;
  role: UserRole;
  username: string;
  email?: string;
  email_alerts?: boolean;
  password_hash: string;
  status: UserStatus;
  employee_id?: string;
  created_at?: string;
}

export interface EmailLogRecord {
  email_id: string;
  to_email: string;
  subject: string;
  event_type:
    | 'LOGIN_OTP'
    | 'LOGIN_ALERT'
    | 'LOGOUT_ALERT'
    | 'PASSWORD_RESET'
    | 'PASSWORD_CHANGED'
    | 'WELCOME_CREDENTIALS'
    | 'SIGNUP_VERIFY'
    | 'TEST_EMAIL';
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  provider_id?: string;
  error?: string;
  created_at: string;
}

export interface SiteLocation {
  location_id: string;
  location_name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  supervisor_id?: string;
  supervisor_name?: string;
  status?: UserStatus | 'COMPLETED';
  timezone?: string; // e.g. 'Asia/Kolkata'
  // Custom attendance shift timings per site
  shift_start?: string; // HH:mm e.g. '09:00'
  shift_end?: string; // HH:mm e.g. '18:00'
  grace_minutes?: number; // e.g. 15
  full_day_hours?: number; // e.g. 7
  half_day_hours?: number; // e.g. 4
  unpaid_break_minutes?: number; // e.g. 60
}

export interface Employee {
  employee_id: string;
  name: string;
  phone: string;
  designation: string;
  location_id: string;
  location_name?: string;
  monthly_pay?: number;
  status: UserStatus;
  created_at?: string;
}

export interface AttendanceRecord {
  attendance_id: string;
  employee_id: string;
  name: string;
  date: string; // YYYY-MM-DD (work attribution date)
  check_in: string; // HH:mm:ss
  check_out: string; // HH:mm:ss or '-'
  check_out_date?: string; // YYYY-MM-DD when crossing midnight
  is_overnight?: boolean;
  unpaid_break_minutes?: number;
  latitude: number;
  longitude: number;
  status: AttendanceStatus;
  location_name?: string;
  notes?: string;
}

export interface SupervisorAttendanceRecord {
  attendance_id: string;
  supervisor_id: string;
  name: string;
  date: string; // YYYY-MM-DD
  check_in: string; // HH:mm:ss
  check_out: string; // HH:mm:ss or '-'
  latitude: number;
  longitude: number;
  location_name?: string;
  notes?: string;
}

export interface OvertimePolicy {
  policy_id: string;
  name: string;
  location_id: string; // 'GLOBAL' or specific location_id
  effective_from: string; // YYYY-MM-DD
  mode: OvertimeCalculationMode;
  daily_threshold_minutes?: number; // e.g. 480 (8h)
  weekly_threshold_minutes?: number; // e.g. 2880 (48h regular weekly threshold)
  unpaid_break_minutes: number; // subtracted once from elapsed shift minutes
  rate_type: OvertimeRateType;
  fixed_hourly_rate?: number; // INR/hr when rate_type === 'FIXED_HOURLY'
  multiplier?: number; // e.g. 1.5 when rate_type === 'MULTIPLIER'
  rest_day_weekday: number; // 0 = Sunday .. 6 = Saturday
  rest_day_multiplier: number; // e.g. 1.5
  holiday_multiplier: number; // e.g. 2.0 (takes precedence over rest day)
  rounding_minutes: 1 | 5 | 15 | 30;
  rounding_mode: OvertimeRoundingMode;
  requires_approval: boolean;
  created_at: string;
  updated_at: string;
}

export interface HolidayRecord {
  holiday_id: string;
  date: string; // YYYY-MM-DD
  name: string;
  location_id: string; // 'ALL' or specific location_id
}

export interface OvertimeAuditEntry {
  audit_id: string;
  timestamp: string;
  actor_id: string;
  actor_name: string;
  actor_role: UserRole;
  action: 'SUBMIT' | 'APPROVE' | 'PARTIAL_APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';
  before_status?: OvertimeRequestStatus;
  after_status: OvertimeRequestStatus;
  before_minutes?: number;
  after_minutes: number;
  reason: string;
}

export interface OvertimeRequest {
  request_id: string;
  attendance_id?: string;
  employee_id: string;
  employee_name: string;
  location_id: string;
  location_name?: string;
  work_date: string; // YYYY-MM-DD
  source: 'AUTO_ATTENDANCE' | 'SUPERVISOR_MANUAL' | 'ADMIN_SHEET';
  interval_start?: string; // HH:mm:ss
  interval_end?: string; // HH:mm:ss
  is_overnight?: boolean;
  suggested_minutes: number;
  requested_minutes: number;
  approved_minutes?: number;
  payable_minutes: number;
  applied_rate_inr?: number;
  policy_id?: string;
  day_type: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
  status: OvertimeRequestStatus;
  reason: string;
  reviewer_notes?: string;
  submitted_by: string;
  submitted_by_name: string;
  submitted_at: string;
  reviewed_by?: string;
  reviewed_at?: string;
  version: number;
  audit_log: OvertimeAuditEntry[];
}

export interface OvertimeRateLine {
  label: string; // e.g. 'Regular OT @ ₹200/hr'
  dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
  hourlyRateInr: number;
  payableMinutes: number;
  payableHours: number; // decimal rounded for display only; amount uses exact minutes
  amountInr: number;
}

export interface PayrollAdjustmentEntry {
  adjustment_id: string;
  employee_id: string;
  employee_name: string;
  amount_delta_inr: number;
  reason: string;
  actor_id: string;
  actor_name: string;
  created_at: string;
}

export interface FinalizedPayrollRun {
  run_id: string;
  month: string; // YYYY-MM
  location_scope: string; // 'ALL' or location_id
  standard_working_days: number;
  status: 'FINALIZED' | 'REOPENED';
  policy_snapshot: OvertimePolicy[];
  total_net_inr: number;
  total_ot_inr: number;
  pending_ot_count: number;
  finalized_by: string;
  finalized_by_name: string;
  finalized_at: string;
  reopened_by?: string;
  reopened_at?: string;
  reopen_reason?: string;
  version: number;
  rows: Array<{
    employeeId: string;
    name: string;
    designation: string;
    locationName: string;
    monthlyPay: number;
    hoursWorked: number;
    fullDays: number;
    halfDays: number;
    leavesTaken: number;
    leaveDeductions: number;
    otPayableMinutes: number;
    otAmountInr: number;
    otRateLines: OvertimeRateLine[];
    netSalary: number;
  }>;
  adjustments: PayrollAdjustmentEntry[];
}

export interface AuthSession {
  user_id: string;
  name: string;
  username: string;
  email?: string;
  email_alerts?: boolean;
  role: UserRole;
  employee_id?: string;
  assigned_location_id?: string;
  assigned_location_name?: string;
}

export interface FieldReport {
  report_id: string;
  location_id: string;
  location_name: string;
  report_date: string;
  supervisor_id: string;
  supervisor_name: string;
  work_done: string;
  pending_work: string;
  updated_at: string;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface CheckInValidationResult {
  isValid: boolean;
  distanceMeters: number;
  allowedRadiusMeters: number;
  message: string;
}

export interface ApiKeyRecord {
  key_id: string;
  label: string;
  prefix: string;
  key_hash: string;
  created_by: string;
  created_at: string;
  last_used_at?: string;
  status: 'ACTIVE' | 'REVOKED';
}

export interface AnalyticsEvent {
  event_id: string;
  event_type: string;
  path: string;
  role?: string;
  device_type?: string;
  metadata?: string;
  created_at: string;
}

export interface ErrorLogRecord {
  error_id: string;
  source: 'CLIENT' | 'SERVER' | 'API';
  message: string;
  stack?: string;
  path?: string;
  user_id?: string;
  created_at: string;
}

export interface DatabaseBackup {
  version: string;
  exported_at: string;
  exported_by: string;
  storage_driver: string;
  counts: {
    users: number;
    locations: number;
    employees: number;
    attendance: number;
    supervisorAttendance: number;
    fieldReports?: number;
  };
  data: {
    users: User[];
    locations: SiteLocation[];
    employees: Employee[];
    attendance: AttendanceRecord[];
    supervisorAttendance: SupervisorAttendanceRecord[];
    overtimePolicies?: OvertimePolicy[];
    holidays?: HolidayRecord[];
    overtimeRequests?: OvertimeRequest[];
    payrollRuns?: FinalizedPayrollRun[];
    fieldReports?: FieldReport[];
  };
}
