import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { verifyIncomingApiKey } from '@/lib/api-keys';
import { exportDatabaseBackup } from '@/lib/db';
import { checkRateLimit, getRequestClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ip = getRequestClientIp(request);
  const rl = checkRateLimit(`backup:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many backup requests. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': rl.retryAfterSeconds.toString() } }
    );
  }

  const session = await getSession();
  if (session?.role !== 'ADMINISTRATOR' && !(await verifyIncomingApiKey(request, true))) {
    return NextResponse.json({ error: 'Master Administrator access is required.' }, { status: session ? 403 : 401 });
  }

  const backup = await exportDatabaseBackup(session ? session.username : 'api-key');
  const filename = `cubiq-backup-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-RateLimit-Remaining': rl.remaining.toString(),
    },
  });
}
