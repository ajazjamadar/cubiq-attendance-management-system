import AppShell from '@/components/AppShell';
import { requireWorkspacePage } from '@/lib/rls';

export default async function AdministratorLayout({ children }: { children: React.ReactNode }) {
  const session = await requireWorkspacePage('administrator');
  return <AppShell session={session}>{children}</AppShell>;
}
