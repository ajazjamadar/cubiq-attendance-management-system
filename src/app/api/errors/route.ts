import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getErrorLogs } from '@/lib/db';
import { checkRateLimit, getRequestClientIp } from '@/lib/rate-limit';
import { captureError } from '@/lib/telemetry';
import { isAdminOrHigher } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getRequestClientIp(request);
  const rl = checkRateLimit(`errors:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': rl.retryAfterSeconds.toString() } }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const session = await getSession();

    await captureError({
      source: body.source === 'API' || body.source === 'SERVER' ? body.source : 'CLIENT',
      message: typeof body.message === 'string' ? body.message : 'Client runtime error',
      stack: typeof body.stack === 'string' ? body.stack : undefined,
      path: typeof body.path === 'string' ? body.path : undefined,
      userId: session?.user_id,
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminOrHigher(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const logs = await getErrorLogs();
  return NextResponse.json({ logs }, { status: 200 });
}
