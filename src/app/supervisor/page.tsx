import React from 'react';
import { getSession } from '@/lib/auth';
import {
  getAllLocations,
  getEmployeesByLocation,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
  getAllEmployees,
  getOvertimeRequests,
} from '@/lib/db';
import SupervisorAttendanceClient from './SupervisorAttendanceClient';

export const revalidate = 0;

export default async function SupervisorPage() {
  const session = await getSession();
  const today = new Date().toISOString().split('T')[0];

  const allLocations = await getAllLocations();

  let assignedLocation = allLocations.find((l) => l.supervisor_id === session?.user_id);
  if (!assignedLocation && allLocations.length > 0) {
    assignedLocation = allLocations[0];
  }

  const isAdmin = session?.role === 'ADMIN';

  const [employees, todayAttendance, todaySupervisorAttendance, allOtRequests] =
    await Promise.all([
      isAdmin
        ? getAllEmployees()
        : assignedLocation
        ? getEmployeesByLocation(assignedLocation.location_id)
        : Promise.resolve([]),
      getAttendanceRecords(today),
      getSupervisorAttendanceRecords(today),
      getOvertimeRequests(),
    ]);

  const scopedOtRequests = isAdmin
    ? allOtRequests
    : assignedLocation
    ? allOtRequests.filter((r) => r.location_id === assignedLocation!.location_id)
    : [];

  return (
    <SupervisorAttendanceClient
      session={session!}
      location={assignedLocation || null}
      allLocations={isAdmin ? allLocations : assignedLocation ? [assignedLocation] : []}
      initialEmployees={employees}
      todayAttendance={todayAttendance}
      todaySupervisorAttendance={todaySupervisorAttendance}
      initialOtRequests={scopedOtRequests}
    />
  );
}
