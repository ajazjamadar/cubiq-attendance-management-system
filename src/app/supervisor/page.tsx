import React from 'react';
import { requireWorkspacePage } from '@/lib/rls';
import {
  getAllLocations,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
  getAllEmployees,
  getOvertimeRequests,
  getFieldReports,
} from '@/lib/db';
import SupervisorAttendanceClient from './SupervisorAttendanceClient';
import FieldReportCard from '@/components/FieldReportCard';
import { getDateInTimeZone } from '@/lib/date-utils';
import { isAdminOrHigher } from '@/lib/roles';

export const revalidate = 0;

export default async function SupervisorPage() {
  const session = await requireWorkspacePage('supervisor');
  const today = new Date().toISOString().split('T')[0];

  const allLocations = await getAllLocations();
  const isAdmin = isAdminOrHigher(session.role);
  const accessibleLocations = isAdmin
    ? allLocations
    : allLocations.filter((location) => location.supervisor_id === session.user_id);
  const assignedLocation = accessibleLocations[0] || null;

  const [allEmployees, allAttendance, allSupervisorAttendance, allOtRequests, allFieldReports] =
    await Promise.all([
      getAllEmployees(),
      getAttendanceRecords(today),
      getSupervisorAttendanceRecords(today),
      getOvertimeRequests(),
      getFieldReports(),
    ]);
  const employeeLocationIds = new Set(accessibleLocations.map((location) => location.location_id));
  const employees = isAdmin
    ? allEmployees
    : allEmployees.filter((employee) => employeeLocationIds.has(employee.location_id));
  const employeeIds = new Set(employees.map((employee) => employee.employee_id));
  const todayAttendance = isAdmin
    ? allAttendance
    : allAttendance.filter((record) => employeeIds.has(record.employee_id));
  const todaySupervisorAttendance = isAdmin
    ? allSupervisorAttendance
    : allSupervisorAttendance.filter((record) => record.supervisor_id === session.user_id);

  const scopedOtRequests = isAdmin
    ? allOtRequests
    : allOtRequests.filter((request) => employeeLocationIds.has(request.location_id));
  const fieldReports = isAdmin
    ? allFieldReports
    : allFieldReports.filter((report) => employeeLocationIds.has(report.location_id));

  return (
    <div className="space-y-6">
      <FieldReportCard
        mode={isAdmin ? 'read' : 'edit'}
        reports={fieldReports}
        locations={isAdmin ? undefined : accessibleLocations}
        todayDate={getDateInTimeZone(assignedLocation?.timezone || 'Asia/Kolkata')}
      />
      <SupervisorAttendanceClient
        session={session}
        location={assignedLocation}
        allLocations={accessibleLocations}
        initialEmployees={employees}
        todayAttendance={todayAttendance}
        todaySupervisorAttendance={todaySupervisorAttendance}
        initialOtRequests={scopedOtRequests}
      />
    </div>
  );
}
