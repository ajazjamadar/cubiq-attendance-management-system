import React from 'react';
import {
  getAllEmployees,
  getAllUsers,
  getAllLocations,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
} from '@/lib/db';
import AdminAttendanceClient from './AdminAttendanceClient';

export const revalidate = 0;

interface PageProps {
  searchParams?: {
    date?: string;
    location?: string;
    status?: string;
    tab?: string;
  };
}

export default async function AdminAttendancePage({ searchParams }: PageProps) {
  const [employees, users, locations, employeeAttendance, supervisorAttendance] =
    await Promise.all([
      getAllEmployees(),
      getAllUsers(),
      getAllLocations(),
      getAttendanceRecords(),
      getSupervisorAttendanceRecords(),
    ]);

  const supervisors = users.filter((u) => u.role === 'SUPERVISOR');

  return (
    <AdminAttendanceClient
      employees={employees}
      supervisors={supervisors}
      locations={locations}
      initialEmployeeAttendance={employeeAttendance}
      initialSupervisorAttendance={supervisorAttendance}
      initialDate={searchParams?.date || ''}
      initialLocation={searchParams?.location || 'ALL'}
      initialStatus={searchParams?.status || 'ALL'}
      initialTab={searchParams?.tab === 'SUPERVISOR' ? 'SUPERVISOR' : 'EMPLOYEE'}
    />
  );
}
