import React from 'react';
import {
  getAllLocations,
  getAllUsers,
  getAllEmployees,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
} from '@/lib/db';
import AdminOverviewClient from './AdminOverviewClient';

export const revalidate = 0;

export default async function AdminDashboardPage() {
  const today = new Date().toISOString().split('T')[0];

  const [locations, users, employees, attendanceRecords, supervisorAttendance] =
    await Promise.all([
      getAllLocations(),
      getAllUsers(),
      getAllEmployees(),
      getAttendanceRecords(),
      getSupervisorAttendanceRecords(),
    ]);

  const supervisorsCount = users.filter((u) => u.role === 'SUPERVISOR').length;

  return (
    <AdminOverviewClient
      todayDate={today}
      locations={locations}
      employees={employees}
      supervisorsCount={supervisorsCount}
      attendanceRecords={attendanceRecords}
      supervisorAttendance={supervisorAttendance}
    />
  );
}
