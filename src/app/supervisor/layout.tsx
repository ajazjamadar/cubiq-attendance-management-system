import React from 'react';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';

export default async function SupervisorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session || (session.role !== 'SUPERVISOR' && session.role !== 'ADMIN')) {
    redirect('/login');
  }

  return <AppShell session={session}>{children}</AppShell>;
}
