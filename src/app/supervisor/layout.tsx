import AppShell from '@/components/AppShell';
import { requireWorkspacePage } from '@/lib/rls';

export default async function SupervisorLayout({ children }: { children: React.ReactNode }) {
  const session = await requireWorkspacePage('supervisor');
  return <AppShell session={session}>{children}</AppShell>;
}
