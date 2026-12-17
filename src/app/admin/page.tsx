import { isActiveSite } from '@/lib/sites';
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
  const today = getDateInTimeZone();

  const [locations, users, employees, attendanceRecords, supervisorAttendance, fieldReports] =
    await Promise.all([
      getAllLocations(),
      getAllUsers(),
      getAllEmployees(),
      getAttendanceRecords(),
      getSupervisorAttendanceRecords(),
      getFieldReports(),
    ]);

  const activeSites = locations.filter(isActiveSite);
  const activeIds = new Set(activeSites.map(site => site.location_id));
  const closedNames = new Set(locations.filter(site => !isActiveSite(site)).map(site => site.location_name));
  const supervisorsCount = users.filter((u) => u.role === 'SUPERVISOR').length;

  return (
    <div className="space-y-6">
      <AdminOverviewClient
        todayDate={today}
        locations={activeSites}
        employees={employees.filter(e => activeIds.has(e.location_id))}
        supervisorsCount={supervisorsCount}
        attendanceRecords={attendanceRecords.filter(r => !closedNames.has(r.location_name || ''))}
        supervisorAttendance={supervisorAttendance.filter(r => !closedNames.has(r.location_name || ''))}
      />
      <FieldReportCard
        mode="read"
        reports={fieldReports}
        todayDate={getDateInTimeZone()}
      />
    </div>
  );
}
