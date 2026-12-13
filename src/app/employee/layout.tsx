import React from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import AppShell from '@/components/AppShell';

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'EMPLOYEE' || !session.employee_id) {
    redirect(session.role === 'ADMIN' ? '/admin' : '/supervisor');
  }

  return <AppShell session={session}>{children}</AppShell>;
}
