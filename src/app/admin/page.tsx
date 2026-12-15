import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import {
  getAllLocations,
  getAllUsers,
  getAllEmployees,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
  getFieldReports,
} from '@/lib/db';
import AdminOverviewClient from './AdminOverviewClient';
import FieldReportCard from '@/components/FieldReportCard';
import { getDateInTimeZone } from '@/lib/date-utils';

export const revalidate = 0;

export default async function AdminDashboardPage() {
  await requireWorkspacePage('admin');
  const today = new Date().toISOString().split('T')[0];

  const [locations, users, employees, attendanceRecords, supervisorAttendance, fieldReports] =
    await Promise.all([
      getAllLocations(),
      getAllUsers(),
      getAllEmployees(),
      getAttendanceRecords(),
      getSupervisorAttendanceRecords(),
      getFieldReports(),
    ]);

  const supervisorsCount = users.filter((u) => u.role === 'SUPERVISOR').length;

  return (
    <div className="space-y-6">
      <AdminOverviewClient
        todayDate={today}
        locations={locations}
        employees={employees}
        supervisorsCount={supervisorsCount}
        attendanceRecords={attendanceRecords}
        supervisorAttendance={supervisorAttendance}
      />
      <FieldReportCard
        mode="read"
        reports={fieldReports}
        todayDate={getDateInTimeZone()}
      />
    </div>
  );
}
