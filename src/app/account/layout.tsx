import React from 'react';
import { requireWorkspacePage } from '@/lib/rls';
import AppShell from '@/components/AppShell';

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireWorkspacePage('account');

  return <AppShell session={session}>{children}</AppShell>;
}
