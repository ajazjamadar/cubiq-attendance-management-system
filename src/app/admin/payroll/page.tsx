import React from 'react';
import { getAllEmployees, getAttendanceRecords, getAllLocations } from '@/lib/db';
import PayrollManagerClient from './PayrollManagerClient';

export const revalidate = 0;

export default async function AdminPayrollPage() {
  const [employees, attendanceRecords, siteLocations] = await Promise.all([
    getAllEmployees(),
    getAttendanceRecords(),
    getAllLocations(),
  ]);

  return (
    <PayrollManagerClient
      employees={employees}
      attendanceRecords={attendanceRecords}
      siteLocations={siteLocations}
    />
  );
}
