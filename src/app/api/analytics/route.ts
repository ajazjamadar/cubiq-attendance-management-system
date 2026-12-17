import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAnalyticsEvents } from '@/lib/db';
import { checkRateLimit, getRequestClientIp } from '@/lib/rate-limit';
import { trackEvent } from '@/lib/telemetry';
import { isAdministrator } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getRequestClientIp(request);
  const rl = checkRateLimit(`analytics:${ip}`, 100, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': rl.retryAfterSeconds.toString() } }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const session = await getSession();

    await trackEvent({
      eventType: typeof body.eventType === 'string' ? body.eventType : 'page_view',
      path: typeof body.path === 'string' ? body.path : '/',
      role: session?.role || 'GUEST',
      deviceType: typeof body.deviceType === 'string' ? body.deviceType : 'desktop',
      metadata: typeof body.metadata === 'string' ? body.metadata : undefined,
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

export async function GET() {
  const session = await getSession();
  if (!session || !isAdministrator(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const events = await getAnalyticsEvents();
  return NextResponse.json({ events }, { status: 200 });
}
