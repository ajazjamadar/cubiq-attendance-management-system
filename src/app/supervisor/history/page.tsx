import React from 'react';
import { getSession } from '@/lib/auth';
import { getAllLocations, getAttendanceRecords, getEmployeesByLocation } from '@/lib/db';
import SupervisorHistoryClient from './SupervisorHistoryClient';
import { redirect } from 'next/navigation';

export const revalidate = 0;

export default async function SupervisorHistoryPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  const allLocations = await getAllLocations();

  const assignedLocations = allLocations.filter(
    (location) => location.supervisor_id === session.user_id
  );
  const assignedLocation = assignedLocations[0] || null;

  const [allAttendance, siteEmployees] = await Promise.all([
    getAttendanceRecords(),
    Promise.all(assignedLocations.map((location) => getEmployeesByLocation(location.location_id))).then(
      (employeesBySite) => employeesBySite.flat()
    ),
  ]);

  const siteEmpIds = new Set(siteEmployees.map((e) => e.employee_id));
  const siteAttendance = allAttendance.filter((r) => siteEmpIds.has(r.employee_id));

  return (
    <SupervisorHistoryClient
      assignedLocation={assignedLocation || null}
      attendanceRecords={siteAttendance}
    />
  );
}
