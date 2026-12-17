import { requireWorkspacePage } from '@/lib/rls';
import Link from 'next/link';
import { getAttendanceRecords, getSupervisorAttendanceRecords } from '@/lib/db';
import ReportsViewerClient from './ReportsViewerClient';

export const revalidate = 0;

export default async function AdminReportsPage() {
  await requireWorkspacePage('admin');
  const [employeeRecords, supervisorRecords] = await Promise.all([
    getAttendanceRecords(),
    getSupervisorAttendanceRecords(),
  ]);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <Link className="site-text-link mb-3" href="/admin/attendance">← Attendance</Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Attendance export
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Review complete attendance logs for field employees and supervisors. Export verified records directly to CSV.
        </p>
      </div>

      <ReportsViewerClient
        initialEmployeeRecords={employeeRecords}
        initialSupervisorRecords={supervisorRecords}
      />
    </div>
  );
}
