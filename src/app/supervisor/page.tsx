import { isActiveSite } from '@/lib/sites';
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


  const allLocations = (await getAllLocations()).filter(isActiveSite);
  const isAdmin = isAdminOrHigher(session.role);
  const accessibleLocations = isAdmin
    ? allLocations
    : allLocations.filter((location) => location.supervisor_id === session.user_id);
  const assignedLocation = accessibleLocations[0] || null;
  const dates = [...new Set(accessibleLocations.map(site => getDateInTimeZone(site.timezone)))];

  const [allEmployees, allAttendance, allSupervisorAttendance, allOtRequests, allFieldReports] =
    await Promise.all([
      getAllEmployees(),
      Promise.all(dates.map(date => getAttendanceRecords(date))).then(groups => groups.flat()),
      Promise.all(dates.map(date => getSupervisorAttendanceRecords(date))).then(groups => groups.flat()),
      getOvertimeRequests(),
      getFieldReports(),
    ]);
  const employeeLocationIds = new Set(accessibleLocations.map((location) => location.location_id));
  const employees = allEmployees.filter(employee => employeeLocationIds.has(employee.location_id));
  const employeeIds = new Set(employees.map(employee => employee.employee_id));
  const siteNames = new Set(accessibleLocations.map(site => site.location_name));
  const todayAttendance = allAttendance.filter(record =>
    employeeIds.has(record.employee_id) && (!record.location_name || siteNames.has(record.location_name)));
  const todaySupervisorAttendance = allSupervisorAttendance.filter(record =>
    (isAdmin || record.supervisor_id === session.user_id) && (!record.location_name || siteNames.has(record.location_name)));
  const scopedOtRequests = allOtRequests.filter(request => employeeLocationIds.has(request.location_id));
  const fieldReports = allFieldReports.filter(report => employeeLocationIds.has(report.location_id));

  return (
    <div className="space-y-6">
      <SupervisorAttendanceClient
        session={session}
        location={assignedLocation}
        allLocations={accessibleLocations}
        initialEmployees={employees}
        todayAttendance={todayAttendance}
        todaySupervisorAttendance={todaySupervisorAttendance}
        initialOtRequests={scopedOtRequests}
      />
      <FieldReportCard
        mode={isAdmin ? 'read' : 'edit'}
        reports={fieldReports}
        locations={isAdmin ? undefined : accessibleLocations}
        todayDate={getDateInTimeZone(assignedLocation?.timezone || 'Asia/Kolkata')}
      />
    </div>
  );
}
