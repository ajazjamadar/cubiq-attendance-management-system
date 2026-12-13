import React from 'react';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AccountClient from './AccountClient';

export const revalidate = 0;

export default async function AccountPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Account Settings
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          Manage your profile information, role access, and account lifecycle.
        </p>
      </div>

      <AccountClient session={session} />
    </div>
  );
}
