import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import {
  getAllEmployees,
  getAttendanceRecords,
  getAllLocations,
  getOvertimePolicies,
  getHolidays,
  getOvertimeRequests,
  getPayrollRuns,
} from '@/lib/db';
import PayrollManagerClient from './PayrollManagerClient';

export const revalidate = 0;

export default async function AdminPayrollPage() {
  await requireWorkspacePage('admin');
  const [
    employees,
    attendanceRecords,
    siteLocations,
    overtimePolicies,
    holidays,
    overtimeRequests,
    payrollRuns,
  ] = await Promise.all([
    getAllEmployees(),
    getAttendanceRecords(),
    getAllLocations(),
    getOvertimePolicies(),
    getHolidays(),
    getOvertimeRequests(),
    getPayrollRuns(),
  ]);

  return (
    <PayrollManagerClient
      employees={employees}
      attendanceRecords={attendanceRecords}
      siteLocations={siteLocations}
      initialPolicies={overtimePolicies}
      initialHolidays={holidays}
      initialOvertimeRequests={overtimeRequests}
      initialPayrollRuns={payrollRuns}
    />
  );
}
