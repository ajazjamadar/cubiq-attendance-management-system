import { isActiveSite } from '@/lib/sites';
import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import { getAllUsers, getAllLocations } from '@/lib/db';
import SupervisorsManagerClient from './SupervisorsManagerClient';

export const revalidate = 0;

export default async function AdminSupervisorsPage() {
  await requireWorkspacePage('admin');
  const [users, locations] = await Promise.all([getAllUsers(), getAllLocations()]);

  const supervisors = users.filter((user) => user.role === 'SUPERVISOR')
    .map(({ user_id, name, username, role, status }) => ({ user_id, name, username, role, status }));

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Site Supervisors Management
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Register new site supervisors, auto-generate login credentials, assign site locations, and manage active status.
        </p>
      </div>

      <SupervisorsManagerClient initialSupervisors={supervisors} locations={locations.filter(isActiveSite)} />
    </div>
  );
}
