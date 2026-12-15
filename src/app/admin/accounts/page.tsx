import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';
import { getAllUsers } from '@/lib/db';
import { requireWorkspacePage } from '@/lib/rls';
import { canManageCredentials } from '@/lib/roles';
import CredentialsClient from './CredentialsClient';

export const metadata = { title: 'Account credentials' };
export const dynamic = 'force-dynamic';

export default async function AccountCredentialsPage() {
  const session = await requireWorkspacePage('admin');
  const accounts = (await getAllUsers())
    .filter((user) => canManageCredentials(session.role, user.role))
    .map(({ user_id, name, username, role, status }) => ({ user_id, name, username, role, status }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account credentials"
        description="Issue or replace login credentials and share them directly with the account holder."
        actions={(
          <>
            <Link href="/admin/employees" className="btn-secondary">Employee directory <ArrowUpRight size={16} /></Link>
            <Link href="/admin/supervisors" className="btn-secondary">Site supervisors <ArrowUpRight size={16} /></Link>
          </>
        )}
      />
      <CredentialsClient accounts={accounts} />
    </div>
  );
}
