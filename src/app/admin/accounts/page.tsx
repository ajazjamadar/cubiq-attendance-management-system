import { redirect } from 'next/navigation';
import { requireWorkspacePage } from '@/lib/rls';

export default async function AccountCredentialsPage() {
  await requireWorkspacePage('admin');
  redirect('/account?tab=credentials');
}
