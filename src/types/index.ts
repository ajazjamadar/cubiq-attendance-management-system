export type UserRole = 'ADMIN' | 'SUPERVISOR';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'CHECKED_IN' | 'LATE' | 'HALF_DAY';

export interface User {
  user_id: string;
  name: string;
  role: UserRole;
  username: string;
  password_hash: string;
  status: UserStatus;
  created_at?: string;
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
  status?: UserStatus;
  // Custom attendance shift timings per site
  shift_start?: string; // HH:mm e.g. '09:00'
  shift_end?: string; // HH:mm e.g. '18:00'
  grace_minutes?: number; // e.g. 15
  full_day_hours?: number; // e.g. 7
  half_day_hours?: number; // e.g. 4
}

export interface Employee {
  employee_id: string;
  name: string;
  phone: string;
  designation: string;
  location_id: string;
  location_name?: string;
  status: UserStatus;
  created_at?: string;
}

export interface AttendanceRecord {
  attendance_id: string;
  employee_id: string;
  name: string;
  date: string; // YYYY-MM-DD
  check_in: string; // HH:mm:ss
  check_out: string; // HH:mm:ss or '-'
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

export interface AuthSession {
  user_id: string;
  name: string;
  username: string;
  role: UserRole;
  assigned_location_id?: string;
  assigned_location_name?: string;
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
  event_type: string; // 'page_view' | 'check_in' | 'check_out' | 'geofence_block' | 'login'
  path: string;
  role?: string;
  device_type?: string; // 'mobile' | 'desktop' | 'pwa'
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
  };
  data: {
    users: User[];
    locations: SiteLocation[];
    employees: Employee[];
    attendance: AttendanceRecord[];
    supervisorAttendance: SupervisorAttendanceRecord[];
  };
}
