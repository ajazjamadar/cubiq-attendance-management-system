import { isActiveSite, closedSiteMessage } from '@/lib/sites';
import { validateAttendancePosition } from '@/lib/geo';
import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { verifyIncomingApiKey } from '@/lib/api-keys';
import {
  getAttendanceRecords,
  getAllEmployees,
  getLocationById,
  recordEmployeeCheckIn,
} from '@/lib/db';
import { checkRateLimit, getRequestClientIp } from '@/lib/rate-limit';
import { normalizeTimeToSeconds, validateAttendanceTimingInput } from '@/lib/validation';
import { evaluatePunctuality } from '@/lib/attendance-utils';
import { AttendanceRecord } from '@/types';
import { isAdminOrHigher } from '@/lib/roles';

export const dynamic = 'force-dynamic';

async function isAuthorized(request: Request): Promise<boolean> {
  const hasApiKey = await verifyIncomingApiKey(request);
  if (hasApiKey) return true;
  const session = await getSession();
  return Boolean(session && isAdminOrHigher(session.role));
}

export async function GET(request: Request) {
  const ip = getRequestClientIp(request);
  const rl = checkRateLimit(`api_v1_att:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': rl.retryAfterSeconds.toString() } }
    );
  }

  if (!(await isAuthorized(request))) {
    return NextResponse.json(
      { error: 'Unauthorized: Provide x-api-key header or Admin session.' },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || undefined;
  const records = await getAttendanceRecords(date);

  return NextResponse.json(
    { count: records.length, records },
    { status: 200, headers: { 'X-RateLimit-Remaining': rl.remaining.toString() } }
  );
}

export async function POST(request: Request) {
  const ip = getRequestClientIp(request);
  const rl = checkRateLimit(`api_v1_att_post:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': rl.retryAfterSeconds.toString() } }
    );
  }

  if (!(await isAuthorized(request))) {
    return NextResponse.json(
      { error: 'Unauthorized: Provide x-api-key header or Admin session.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { employee_id, location_id, date, check_in, check_out } = body;

    if (!employee_id || !location_id || !date || !check_in) {
      return NextResponse.json(
        { error: 'Missing required fields: employee_id, location_id, date, check_in.' },
        { status: 400 }
      );
    }

    const checkInNorm = normalizeTimeToSeconds(check_in);
    const checkOutNorm = check_out && check_out !== '-' ? normalizeTimeToSeconds(check_out) : '-';
    const timing = validateAttendanceTimingInput({ date, checkIn: checkInNorm, checkOut: checkOutNorm });
    if (!timing.valid) {
      return NextResponse.json({ error: timing.error }, { status: 400 });
    }

    const employees = await getAllEmployees();
    const emp = employees.find((e) => e.employee_id === employee_id);
    if (!emp) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const location = await getLocationById(location_id);
    if (!location) {
      return NextResponse.json({ error: 'Location not found.' }, { status: 404 });
    }
    if (!isActiveSite(location)) return NextResponse.json({ error: closedSiteMessage }, { status: 409 });

    if (emp.status !== 'ACTIVE' || emp.location_id !== location.location_id) {
      return NextResponse.json({ error: 'Employee is not active at this site.' }, { status: 403 });
    }
    const checkInPosition = validateAttendancePosition(body, location);
    if (!checkInPosition.isValid) return NextResponse.json({ error: checkInPosition.message }, { status: 400 });
    if (checkOutNorm !== '-') {
      const checkOutPosition = validateAttendancePosition(body.checkout_position, location);
      if (!checkOutPosition.isValid) return NextResponse.json({ error: checkOutPosition.message }, { status: 400 });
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
      date,
      check_in: checkInNorm,
      check_out: checkOutNorm,
      latitude: body.latitude,
      longitude: body.longitude,
      status: punctuality === 'LATE' ? 'LATE' : 'PRESENT',
      location_name: location.location_name,
      notes: 'Recorded via Backend API',
    };

    await recordEmployeeCheckIn(record, location.location_id);
    return NextResponse.json({ success: true, record }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid JSON payload.' },
      { status: 400 }
    );
  }
}
