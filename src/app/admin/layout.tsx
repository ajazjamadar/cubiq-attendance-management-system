import AppShell from '@/components/AppShell';
import { requireWorkspacePage } from '@/lib/rls';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireWorkspacePage('admin');
  return <AppShell session={session}>{children}</AppShell>;
}
