import Link from 'next/link';
import { isActiveSite } from '@/lib/sites';
import { getAllUsers, getAllLocations, getAllEmployees } from '@/lib/db';
import { canManageCredentials, isAdminOrHigher } from '@/lib/roles';
import CredentialsClient from '@/app/admin/accounts/CredentialsClient';
import { requireWorkspacePage } from '@/lib/rls';
import AccountClient from './AccountClient';

export const revalidate = 0;

export default async function AccountPage({ searchParams }: { searchParams: { tab?: string } }) {
  const session = await requireWorkspacePage('account');

  const admin = isAdminOrHigher(session.role);
  let siteName: string | undefined;
  if (!admin) {
    const [sites, employees] = await Promise.all([
      getAllLocations(), session.role === 'EMPLOYEE' ? getAllEmployees() : [],
    ]);
    const employee = employees.find(e => e.employee_id === session.employee_id);
    siteName = sites.filter(site => isActiveSite(site) && (employee
      ? site.location_id === employee.location_id : site.supervisor_id === session.user_id))
      .map(site => site.location_name).join(', ');
  }
  const credentials = admin && searchParams.tab === 'credentials';
  const accounts = credentials ? (await getAllUsers())
    .filter(user => canManageCredentials(session.role, user.role))
    .map(({ user_id, name, username, role, status }) => ({ user_id, name, username, role, status })) : [];

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-storm-200 dark:border-white/[0.08]">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-storm-900 dark:text-white">
          Account Settings
        </h1>
        <p className="text-sm text-storm-600 dark:text-storm-400 mt-1">
          {credentials ? 'Manage login IDs and issue new passwords for your team.' : 'Manage your profile, password and email alerts.'}
        </p>
      </div>

      {admin && (
        <nav className="flex flex-wrap gap-2" aria-label="Account settings">
          <Link href="/account" aria-current={!credentials ? 'page' : undefined}
            className={!credentials ? 'btn-primary' : 'btn-secondary'}>My account</Link>
          <Link href="/account?tab=credentials" aria-current={credentials ? 'page' : undefined}
            className={credentials ? 'btn-primary' : 'btn-secondary'}>Account credentials</Link>
        </nav>
      )}
      {credentials ? <CredentialsClient accounts={accounts} /> : <AccountClient session={{ ...session, assigned_location_name: siteName }} />}
    </div>
  );
}
