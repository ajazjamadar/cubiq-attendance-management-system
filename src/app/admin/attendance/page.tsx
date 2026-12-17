import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import {
  getAllEmployees,
  getAllUsers,
  getAllLocations,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
  getOvertimePolicies,
  getHolidays,
  getOvertimeRequests,
} from '@/lib/db';
import AdminAttendanceClient from './AdminAttendanceClient';

export const revalidate = 0;

interface PageProps {
  searchParams?: {
    date?: string;
    location?: string;
    status?: string;
    tab?: string;
    view?: string;
  };
}

export default async function AdminAttendancePage({ searchParams }: PageProps) {
  await requireWorkspacePage('admin');
  const [
    employees,
    users,
    locations,
    employeeAttendance,
    supervisorAttendance,
    overtimePolicies,
    holidays,
    overtimeRequests,
  ] = await Promise.all([
    getAllEmployees(),
    getAllUsers(),
    getAllLocations(),
    getAttendanceRecords(),
    getSupervisorAttendanceRecords(),
    getOvertimePolicies(),
    getHolidays(),
    getOvertimeRequests(),
  ]);

  const supervisors = users.filter(u => u.role === 'SUPERVISOR')
    .map(({ user_id, name, username }) => ({ user_id, name, username }));

  return (
    <AdminAttendanceClient
      employees={employees}
      supervisors={supervisors}
      locations={locations}
      initialEmployeeAttendance={employeeAttendance}
      initialSupervisorAttendance={supervisorAttendance}
      initialPolicies={overtimePolicies}
      initialHolidays={holidays}
      initialOvertimeRequests={overtimeRequests}
      initialDate={searchParams?.date || ''}
      initialLocation={searchParams?.location || 'ALL'}
      initialStatus={searchParams?.status || 'ALL'}
      initialTab={searchParams?.tab === 'SUPERVISOR' ? 'SUPERVISOR' : 'EMPLOYEE'}
      initialView={
        searchParams?.view === 'ot'
          ? 'OT_REVIEW'
          : searchParams?.view === 'sheet'
          ? 'MONTHLY_SHEET'
          : 'LOGS'
      }
    />
  );
}
