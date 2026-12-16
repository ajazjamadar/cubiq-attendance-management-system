import Link from 'next/link';
import { ArrowRight, Fingerprint, ShieldCheck, UsersRound } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { getSession } from '@/lib/auth';
import { getPortalLogin, getRoleHome } from '@/lib/roles';

export const metadata = {
  title: 'Choose your workspace',
  description: 'Sign in to CUBIQ OPS as an employee, supervisor, admin or master administrator.',
};

const workspaces = [
  {
    portal: 'team',
    icon: UsersRound,
    name: 'Employee or Supervisor',
    text: 'Employees can view their attendance. Supervisors can record shifts and submit site reports.',
  },
  {
    portal: 'admin',
    icon: ShieldCheck,
    name: 'Admin',
    text: 'Manage employees and work sites, review attendance and prepare payroll.',
  },
  {
    portal: 'administrator',
    icon: Fingerprint,
    name: 'Master Administrator',
    text: 'Manage accounts, control access and oversee system settings and backups.',
  },
] as const;

export default async function WorkspacePage() {
  const session = await getSession();

  return (
    <div className="cubiq-site auth-site">
      <PublicHeader current="/workspace" workspaceHref={session ? getRoleHome(session.role) : undefined} />
      <main id="main-content" className="site-width site-section workspace-picker">
        <div className="site-intro">
          <p className="site-kicker">Sign in</p>
          <h1>Choose your workspace</h1>
          <p>Select your role to continue.</p>
        </div>
        <div className="site-card-grid">
          {workspaces.map(({ portal, icon: Icon, name, text }) => (
            <Link key={portal} href={getPortalLogin(portal)} className="site-card site-workspace-card"
              aria-label={`Sign in as ${name}`}>
              <span className="site-icon"><Icon size={25} aria-hidden /></span>
              <div>
                <h2>{name}</h2>
                <p>{text}</p>
              </div>
              <span className="workspace-arrow">Sign in <ArrowRight size={18} aria-hidden /></span>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
