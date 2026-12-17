import { requireWorkspacePage } from '@/lib/rls';
import React from 'react';
import { getAllLocations, getAllUsers } from '@/lib/db';
import LocationsManagerClient from './LocationsManagerClient';

export const revalidate = 0;

export default async function AdminLocationsPage() {
  await requireWorkspacePage('admin');
  const [locations, users] = await Promise.all([getAllLocations(), getAllUsers()]);
  const supervisors = users.filter(u => u.role === 'SUPERVISOR')
    .map(({ user_id, name, username }) => ({ user_id, name, username }));

  return <LocationsManagerClient initialLocations={locations} supervisors={supervisors} />;
}
