import { MAX_GEOFENCE_METERS } from './geo';

export interface ValidationResult<T = Record<string, unknown>> {
  valid: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
}

export function isValidTimeString(time: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.test(time.trim());
}

export function normalizeTimeToSeconds(time: string): string {
  const trimmed = time.trim();
  if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return false;
  const parsed = new Date(`${date.trim()}T00:00:00Z`);
  return !isNaN(parsed.getTime());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._@-]{3,64}$/.test(username.trim());
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.trim().length <= 160;
}

export function validateLocationInput(input: {
  locationName: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number;
  shiftStart?: string;
  shiftEnd?: string;
  graceMinutes?: number;
  fullDayHours?: number;
  halfDayHours?: number;
}): ValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!input.locationName || input.locationName.trim().length < 2) {
    fieldErrors.location_name = 'Site location name must be at least 2 characters.';
  }
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    fieldErrors.latitude = 'Latitude must be between -90 and 90.';
  }
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    fieldErrors.longitude = 'Longitude must be between -180 and 180.';
  }
  if (!Number.isFinite(input.radius) || input.radius < 10 || input.radius > MAX_GEOFENCE_METERS) {
    fieldErrors.radius = `Geofence radius must be between 10 and ${MAX_GEOFENCE_METERS} meters.`;
  }
  if (input.shiftStart && !isValidTimeString(input.shiftStart)) {
    fieldErrors.shift_start = 'Shift start must be in HH:MM format (e.g. 09:00).';
  }
  if (input.shiftEnd && !isValidTimeString(input.shiftEnd)) {
    fieldErrors.shift_end = 'Shift end must be in HH:MM format (e.g. 18:00).';
  }
  if (
    input.graceMinutes !== undefined &&
    (isNaN(input.graceMinutes) || input.graceMinutes < 0 || input.graceMinutes > 180)
  ) {
    fieldErrors.grace_minutes = 'Grace period must be between 0 and 180 minutes.';
  }
  if (
    input.fullDayHours !== undefined &&
    (isNaN(input.fullDayHours) || input.fullDayHours < 2 || input.fullDayHours > 24)
  ) {
    fieldErrors.full_day_hours = 'Full day threshold must be between 2 and 24 hours.';
  }
  if (
    input.halfDayHours !== undefined &&
    (isNaN(input.halfDayHours) || input.halfDayHours < 1 || input.halfDayHours > 16)
  ) {
    fieldErrors.half_day_hours = 'Half day threshold must be between 1 and 16 hours.';
  }
  if (
    input.fullDayHours !== undefined &&
    input.halfDayHours !== undefined &&
    input.halfDayHours >= input.fullDayHours
  ) {
    fieldErrors.half_day_hours = 'Half day hours must be less than Full day hours.';
  }

  const firstError = Object.values(fieldErrors)[0];
  return {
    valid: Object.keys(fieldErrors).length === 0,
    error: firstError,
    fieldErrors,
  };
}

export function validateEmployeeInput(input: {
  name: string;
  phone: string;
  designation: string;
  locationId: string;
}): ValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!input.name || input.name.trim().length < 2) {
    fieldErrors.name = 'Full name must be at least 2 characters.';
  }
  if (!input.phone || !isValidPhone(input.phone)) {
    fieldErrors.phone = 'Enter a valid phone number (7 to 15 digits).';
  }
  if (!input.designation || input.designation.trim().length < 2) {
    fieldErrors.designation = 'Designation / role must be at least 2 characters.';
  }
  if (!input.locationId || input.locationId.trim().length === 0) {
    fieldErrors.location_id = 'Please select an assigned work site location.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    error: Object.values(fieldErrors)[0],
    fieldErrors,
  };
}

export function validateSupervisorInput(input: {
  name: string;
  username?: string;
  password?: string;
}): ValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!input.name || input.name.trim().length < 2) {
    fieldErrors.name = 'Supervisor name must be at least 2 characters.';
  }
  if (input.username && !isValidUsername(input.username)) {
    fieldErrors.username = 'Username must be 3-64 characters (letters, numbers, ., _, @, -).';
  }
  if (input.password && input.password.trim().length < 6) {
    fieldErrors.password = 'Password must be at least 6 characters long.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    error: Object.values(fieldErrors)[0],
    fieldErrors,
  };
}

export function validateAttendanceTimingInput(input: {
  date: string;
  checkIn: string;
  checkOut?: string;
}): ValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!input.date || !isValidDateString(input.date)) {
    fieldErrors.date = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (!input.checkIn || !isValidTimeString(input.checkIn)) {
    fieldErrors.check_in = 'Check-in time must be valid (HH:MM or HH:MM:SS).';
  }
  if (input.checkOut && input.checkOut !== '-' && !isValidTimeString(input.checkOut)) {
    fieldErrors.check_out = 'Check-out time must be valid (HH:MM or HH:MM:SS) or "-".';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    error: Object.values(fieldErrors)[0],
    fieldErrors,
  };
}
