import { CalendarCheck, MapPin, UserRound } from 'lucide-react';
import { requireWorkspacePage } from '@/lib/rls';
import { getAllEmployees, getAttendanceRecords } from '@/lib/db';
import { SIGN_IN_PATH } from '@/lib/roles';
import { redirect } from 'next/navigation';

export const revalidate = 0;

export default async function EmployeePortalPage() {
  const session = await requireWorkspacePage('employee');
  const [employees, attendance] = await Promise.all([
    getAllEmployees(),
    getAttendanceRecords(),
  ]);
  const employee = employees.find((item) => item.employee_id === session.employee_id);
  if (!employee || employee.status !== 'ACTIVE') redirect(SIGN_IN_PATH);

  const records = attendance
    .filter((record) => record.employee_id === employee.employee_id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.check_in.localeCompare(a.check_in));

  return (
    <div className="space-y-6">
      <header className="border-b border-storm-200 pb-4 dark:border-white/[0.08]">
        <h1 className="text-2xl font-extrabold tracking-tight text-storm-900 dark:text-white sm:text-3xl">
          My employee portal
        </h1>
        <p className="mt-1 text-sm text-storm-600 dark:text-storm-400">
          Your profile and attendance records.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="My employee details">
        <div className="glass-panel flex items-start gap-3 rounded-2xl p-4">
          <UserRound className="mt-0.5 h-5 w-5 text-brand-700" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-storm-500 dark:text-storm-400">Employee</p>
            <p className="mt-1 font-bold text-storm-900 dark:text-white">{employee.name}</p>
            <p className="text-xs text-storm-600 dark:text-storm-400">{employee.employee_id} · {employee.designation}</p>
          </div>
        </div>
        <div className="glass-panel flex items-start gap-3 rounded-2xl p-4">
          <MapPin className="mt-0.5 h-5 w-5 text-brand-700" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-storm-500 dark:text-storm-400">Assigned site</p>
            <p className="mt-1 font-bold text-storm-900 dark:text-white">{employee.location_name || employee.location_id}</p>
          </div>
        </div>
        <div className="glass-panel flex items-start gap-3 rounded-2xl p-4">
          <CalendarCheck className="mt-0.5 h-5 w-5 text-brand-700" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-storm-500 dark:text-storm-400">Attendance entries</p>
            <p className="mt-1 font-bold text-storm-900 dark:text-white">{records.length}</p>
          </div>
        </div>
      </section>

      <section className="glass-panel overflow-hidden rounded-2xl" aria-labelledby="my-attendance-title">
        <div className="border-b border-storm-200 px-4 py-4 dark:border-white/[0.08] sm:px-6">
          <h2 id="my-attendance-title" className="font-bold text-storm-900 dark:text-white">
            My attendance history
          </h2>
        </div>
        {records.length === 0 ? (
          <p className="p-6 text-sm text-storm-600 dark:text-storm-400">No attendance records are available yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-storm-100/70 text-xs text-storm-600 dark:bg-white/[0.03] dark:text-storm-400">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-6">Date</th>
                  <th className="px-4 py-3 font-semibold sm:px-6">Check in</th>
                  <th className="px-4 py-3 font-semibold sm:px-6">Check out</th>
                  <th className="px-4 py-3 font-semibold sm:px-6">Site</th>
                  <th className="px-4 py-3 font-semibold sm:px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06]">
                {records.map((record) => (
                  <tr key={record.attendance_id}>
                    <td className="px-4 py-3 sm:px-6">{record.date}</td>
                    <td className="px-4 py-3 sm:px-6">{record.check_in}</td>
                    <td className="px-4 py-3 sm:px-6">{record.check_out || '—'}</td>
                    <td className="px-4 py-3 sm:px-6">{record.location_name || employee.location_name}</td>
                    <td className="px-4 py-3 sm:px-6">{record.status.replace(/_/g, ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
