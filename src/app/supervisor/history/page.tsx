import React from 'react';
import { getSession } from '@/lib/auth';
import { getAllLocations, getAttendanceRecords, getEmployeesByLocation } from '@/lib/db';
import SupervisorHistoryClient from './SupervisorHistoryClient';

export const revalidate = 0;

export default async function SupervisorHistoryPage() {
  const session = await getSession();
  const allLocations = await getAllLocations();

  let assignedLocation = allLocations.find((l) => l.supervisor_id === session?.user_id);
  if (!assignedLocation && allLocations.length > 0) {
    assignedLocation = allLocations[0];
  }

  const [allAttendance, siteEmployees] = await Promise.all([
    getAttendanceRecords(),
    assignedLocation ? getEmployeesByLocation(assignedLocation.location_id) : [],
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
