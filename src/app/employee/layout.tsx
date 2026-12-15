import AppShell from '@/components/AppShell';
import { requireWorkspacePage } from '@/lib/rls';

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const session = await requireWorkspacePage('employee');
  return <AppShell session={session}>{children}</AppShell>;
}
