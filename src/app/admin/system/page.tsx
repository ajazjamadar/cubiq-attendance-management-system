import { requireWorkspacePage } from '@/lib/rls';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getStorageMode, getAnalyticsEvents, getErrorLogs } from '@/lib/db';
import { listSafeApiKeys } from '@/lib/api-keys';
import SystemConsoleClient from './SystemConsoleClient';

export const revalidate = 0;

export default async function AdminSystemPage() {
  const session = await requireWorkspacePage('admin');
  if (session.role !== 'ADMINISTRATOR') redirect('/admin/analytics');

  const [storageMode, apiKeys, analyticsEvents, errorLogs] = await Promise.all([
    Promise.resolve(getStorageMode()),
    listSafeApiKeys(),
    getAnalyticsEvents(),
    getErrorLogs(),
  ]);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          System &amp; security
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Manage database backups, backend API keys, Row-Level Security status, analytics, and error logs.
        </p>
      </div>

      <Link className="btn-secondary" href="/admin/analytics">View platform analytics</Link>
      <SystemConsoleClient
        storageMode={storageMode}
        initialApiKeys={apiKeys}
        analyticsEvents={analyticsEvents}
        initialErrorLogs={errorLogs}
      />
    </div>
  );
}
