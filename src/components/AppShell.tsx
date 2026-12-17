'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, BarChart3, Boxes, CalendarCheck, Compass, FileSpreadsheet, KeyRound, LogOut, MapPin, Menu, Settings, ShieldCheck, Sliders, UserRound, Users, X } from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import type { AuthSession } from '@/types';
import { formatRoleLabel, getRoleHome, isAdminOrHigher } from '@/lib/roles';
import ThemeToggle from '@/components/ThemeToggle';
import OnboardingModal from '@/components/OnboardingModal';
import BrandMark from '@/components/BrandMark';

const masterLink = { href: '/administrator', label: 'Master Control', short: 'Master', icon: KeyRound };
const adminLinks = [
  { href: '/admin', label: 'Overview', short: 'Overview', icon: Boxes },
  { href: '/admin/employees', label: 'Employees', short: 'Staff', icon: Users },
  { href: '/admin/supervisors', label: 'Supervisors', icon: ShieldCheck },
  { href: '/admin/locations', label: 'Work sites', short: 'Sites', icon: MapPin },
  { href: '/admin/attendance', label: 'Attendance', short: 'Attendance', icon: CalendarCheck },
  { href: '/admin/payroll', label: 'Payroll', short: 'Payroll', icon: Banknote },
  { href: '/supervisor', label: 'Field portal', icon: Compass },
];
const analyticsLink = { href: '/admin/analytics', label: 'Platform analytics', icon: BarChart3 };
const systemLink = { href: '/admin/system', label: 'System & security', icon: Sliders };

const supervisorLinks = [
  { href: '/supervisor', label: 'Today’s attendance', short: 'Today', icon: CalendarCheck },
  { href: '/supervisor/employees', label: 'Site employees', short: 'Staff', icon: Users },
  { href: '/supervisor/history', label: 'Attendance history', short: 'History', icon: FileSpreadsheet },
];

const employeeLinks = [{ href: '/employee', label: 'My attendance', short: 'Attendance', icon: UserRound }];
const accountLink = { href: '/account', label: 'Account settings', short: 'Account', icon: UserRound };

export default function AppShell({ session, children }: { session: AuthSession; children: React.ReactNode }) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const [guideRequest, setGuideRequest] = useState(0);
  const isAdmin = isAdminOrHigher(session.role);
  const isMaster = session.role === 'ADMINISTRATOR';
  const isEmployee = session.role === 'EMPLOYEE';
  const links: { href: string; label: string; short?: string; icon: typeof Boxes }[] = isAdmin
    ? (isMaster ? [...adminLinks, systemLink, masterLink] : [...adminLinks, analyticsLink])
    : isEmployee ? employeeLinks : supervisorLinks;
  const current = pathname === '/admin/reports' ? '/admin/attendance' : pathname;
  const active = [...links, accountLink, analyticsLink].find((link) => link.href === current);
  const workspace = pathname === '/administrator' ? 'Master Administrator'
    : pathname?.startsWith('/admin') ? 'Admin workspace'
      : pathname?.startsWith('/supervisor') ? 'Field workspace'
        : isEmployee ? 'Employee workspace' : 'CUBIQ OPS';
  const mobileLinks = links.filter((link) => link.short && (!isMaster || link.href !== '/admin/locations'));
  if (isEmployee) mobileLinks.push(accountLink);
  const initials = session.name.trim().split(/\s+/).slice(0, 2).map((name) => name[0]).join('').toUpperCase();

  function sidebar(mobile = false) {
    return (
      <>
        <div className="workspace-sidebar-header">
          <Link href={getRoleHome(session.role)} className="site-brand" onClick={() => drawer.current?.close()}>
            <BrandMark size={34} />
            <span>CUBIQ<span className="site-brand-muted"> OPS</span></span>
          </Link>
          {mobile && (
            <button type="button" className="theme-control" onClick={() => drawer.current?.close()} aria-label="Close menu">
              <X size={18} />
            </button>
          )}
        </div>
        <div className="workspace-sidebar-body">
          <nav aria-label={mobile ? 'Mobile workspace navigation' : 'Workspace navigation'} className="workspace-links">
            {links.map(({ icon: Icon, href, label }) => (
              <Link key={href} href={href} onClick={() => drawer.current?.close()} aria-current={current === href ? 'page' : undefined}>
                <Icon size={17} aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </nav>
          {!isEmployee && !mobile && <div className="workspace-guide"><OnboardingModal session={session} openRequest={guideRequest} /></div>}
          {!isEmployee && mobile && <button type="button" className="workspace-guide-link" onClick={() => {
            drawer.current?.close();
            setGuideRequest((request) => request + 1);
          }}>Workspace guide</button>}
        </div>
        <Link href="/account" className="workspace-profile" title="Account settings" aria-label={`Account settings for ${session.name}`} aria-current={current === accountLink.href ? 'page' : undefined} onClick={() => drawer.current?.close()}>
          <span className="workspace-avatar" aria-hidden="true">{initials}</span>
          <span><strong>{session.name}</strong><small>{formatRoleLabel(session.role)}</small></span>
          <Settings className="ml-auto shrink-0" size={17} aria-hidden />
        </Link>
      </>
    );
  }

  return (
    <div className="workspace-shell">
      <a href="#workspace-main" className="workspace-skip">Skip to content</a>
      <aside className="workspace-sidebar workspace-sidebar-desktop">
        {sidebar()}
      </aside>
      <dialog id="workspace-menu" ref={drawer} className="workspace-sidebar workspace-drawer" aria-label="Workspace menu" onClick={(event) => {
        if (event.target === event.currentTarget) drawer.current?.close();
      }}>
        <div className="workspace-drawer-inner">{sidebar(true)}</div>
      </dialog>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <div className="workspace-breadcrumb">
            <button type="button" className="theme-control workspace-menu-button" onClick={() => drawer.current?.showModal()} aria-label="Open workspace menu" aria-controls="workspace-menu">
              <Menu size={18} />
            </button>
            <div><span>{workspace}</span>{active && <strong>{active.label}</strong>}</div>
          </div>
          <div className="workspace-actions">
            <ThemeToggle />
            <form action={logoutAction}>
              <button type="submit" className="theme-control" aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
            </form>
          </div>
        </header>
        <main id="workspace-main" className="workspace-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="workspace-footer">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <span>CUBIQ Interior &amp; Modular</span>
        </footer>
      </div>
      <nav className="workspace-dock" aria-label="Quick workspace navigation">
        {mobileLinks.map(({ icon: Icon, href, short }) => (
          <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}>
            <Icon size={17} aria-hidden="true" /><span>{short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
