import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import { getAllEmployees, getAllLocations, getAllUsers } from '@/lib/db';
import AdminEmployeesClient from './AdminEmployeesClient';

export const revalidate = 0;

export default async function AdminEmployeesPage() {
  await requireWorkspacePage('admin');
  const [employees, locations, users] = await Promise.all([
    getAllEmployees(),
    getAllLocations(),
    getAllUsers(),
  ]);
  const portalEmployeeIds = users
    .filter((user) => user.role === 'EMPLOYEE' && user.employee_id)
    .map((user) => user.employee_id!);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Master Employee Directory
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Complete company-wide list of employees registered across all site locations.
        </p>
      </div>

      <AdminEmployeesClient
        employees={employees}
        locations={locations}
        portalEmployeeIds={portalEmployeeIds}
      />
    </div>
  );
}
