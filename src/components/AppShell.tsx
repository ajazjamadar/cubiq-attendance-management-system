'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  MapPin,
  Users,
  FileSpreadsheet,
  LogOut,
  CalendarCheck,
  ShieldCheck,
  Banknote,
  Menu,
  X,
  Compass,
  Code2,
  ChevronRight,
  Sliders,
  UserCog,
  UserRound,
} from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import { AuthSession } from '@/types';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';
import OnboardingModal from '@/components/OnboardingModal';
import BrandMark from '@/components/BrandMark';

interface AppShellProps {
  session: AuthSession;
  children: React.ReactNode;
}

export default function AppShell({ session, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = session.role === 'ADMIN';
  const isEmployee = session.role === 'EMPLOYEE';
  const homeHref = isAdmin ? '/admin' : isEmployee ? '/employee' : '/supervisor';

  const adminLinks = [
    { href: '/admin', label: 'Overview', icon: Boxes },
    { href: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
    { href: '/admin/locations', label: 'Sites', icon: MapPin },
    { href: '/admin/supervisors', label: 'Supervisors', icon: ShieldCheck },
    { href: '/admin/employees', label: 'Employees', icon: Users },
    { href: '/admin/payroll', label: 'Payroll', icon: Banknote },
    { href: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
    { href: '/admin/system', label: 'System & Security', icon: Sliders },
    { href: '/supervisor', label: 'Field Portal', icon: Compass },
  ];

  const supervisorLinks = [
    { href: '/supervisor', label: 'Today Attendance', icon: CalendarCheck },
    { href: '/supervisor/employees', label: 'Site Employees', icon: Users },
    { href: '/supervisor/history', label: 'Attendance History', icon: FileSpreadsheet },
  ];

  const employeeLinks = [{ href: '/employee', label: 'My attendance', icon: UserRound }];
  const navLinks = isAdmin
    ? adminLinks
    : session.role === 'EMPLOYEE'
    ? employeeLinks
    : supervisorLinks;
  const activeLink =
    navLinks.find((l) => l.href === pathname) ||
    (pathname === '/account'
      ? { href: '/account', label: 'Account Settings', icon: UserCog }
      : navLinks[0]);

  const mobileDockLinks = isAdmin
    ? [
        { href: '/admin', label: 'Overview', icon: Boxes },
        { href: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
        { href: '/admin/payroll', label: 'Payroll', icon: Banknote },
        { href: '/admin/locations', label: 'Sites', icon: MapPin },
        { href: '/admin/employees', label: 'Staff', icon: Users },
      ]
    : session.role === 'EMPLOYEE'
    ? [{ href: '/employee', label: 'My data', icon: UserRound }]
    : [
        { href: '/supervisor', label: 'Today', icon: CalendarCheck },
        { href: '/supervisor/employees', label: 'Staff', icon: Users },
        { href: '/supervisor/history', label: 'History', icon: FileSpreadsheet },
      ];

  const initials = session.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-storm-200 dark:border-white/[0.08] shrink-0">
        <Link
          href={homeHref}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
        >
          <BrandMark variant="auto" size={32} className="h-8 w-8" />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm tracking-tight text-storm-900 dark:text-[#F4F5F7]">
                CUBIQ
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-safety-500/15 text-[#9A2E07] dark:text-[#FFA075] border border-safety-500/30">
                OPS
              </span>
            </div>
            <span className="text-[10px] font-medium text-storm-600 dark:text-[#A3AAB7]">
              Site Operations
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-storm-600 hover:text-storm-900 dark:text-[#A3AAB7] dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-storm-500 dark:text-[#8E96A4]">
            {isAdmin ? 'Administration' : 'Field Operations'}
          </div>
          <nav aria-label="Sidebar navigation" className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium transition border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] ${
                    isActive
                      ? 'bg-[#C2410C]/10 dark:bg-[#C2410C]/20 text-[#9A2E07] dark:text-[#FFA075] border-[#C2410C]/30 font-semibold'
                      : 'text-storm-700 dark:text-[#C5CBD6] hover:text-storm-900 dark:hover:text-white hover:bg-storm-100 dark:hover:bg-white/[0.06] border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#C2410C] dark:text-[#FF773D]' : 'text-storm-500 dark:text-[#8E96A4]'
                      }`}
                    />
                    <span className="truncate">{link.label}</span>
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[#C2410C] dark:bg-[#FF773D] shrink-0"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-storm-200 dark:border-white/[0.08] space-y-2">
          {!isEmployee && <OnboardingModal session={session} />}
          <Link
            href="/account"
            onClick={() => setMobileOpen(false)}
            aria-current={pathname === '/account' ? 'page' : undefined}
            className={`flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold transition border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] ${
              pathname === '/account'
                ? 'bg-[#C2410C]/10 dark:bg-[#C2410C]/20 text-[#9A2E07] dark:text-[#FFA075] border-[#C2410C]/30'
                : 'text-storm-700 dark:text-[#C5CBD6] hover:bg-storm-100 dark:hover:bg-white/[0.06] border-transparent'
            }`}
          >
            <UserCog className="w-4 h-4 text-[#C2410C] dark:text-[#FF773D] shrink-0" />
            <span>Account &amp; Privacy</span>
          </Link>
        </div>
      </div>

      {/* Bottom Profile Panel */}
      <div className="p-3.5 border-t border-storm-200 dark:border-white/[0.08] shrink-0">
        <Link
          href="/account"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 p-2 rounded-xl hover:bg-storm-100 dark:hover:bg-white/[0.06] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] group"
          title="Open Account Settings"
        >
          <div className="h-9 w-9 rounded-xl bg-[#181B1F] dark:bg-[#22262C] text-white border border-storm-300 dark:border-white/15 flex items-center justify-center text-xs font-bold shrink-0">
            {initials || 'CU'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-storm-900 dark:text-[#F4F5F7] truncate group-hover:text-[#B83609] dark:group-hover:text-[#FF773D] transition">
              {session.name}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#B83609] dark:text-[#FF773D]">
                {session.role}
              </span>
              {session.assigned_location_name && (
                <span className="text-[11px] text-storm-600 dark:text-[#A3AAB7] truncate">
                  • {session.assigned_location_name}
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-storm-50 dark:bg-[#121416] text-storm-900 dark:text-[#F4F5F7] overflow-x-hidden transition-colors duration-200">
      {/* Desktop Fixed Sidebar (240px width) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 z-30 bg-white dark:bg-[#16191D] border-r border-storm-200 dark:border-white/[0.08]">
        {SidebarContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] h-full bg-white dark:bg-[#16191D] border-r border-storm-200 dark:border-white/10 shadow-2xl z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-60">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 h-16 glass-bar border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#1D2026] border border-storm-300 dark:border-white/15 text-storm-800 dark:text-[#F4F5F7] hover:text-[#B83609] dark:hover:text-[#FF773D] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href={homeHref}
              className="flex lg:hidden items-center gap-2 shrink-0"
            >
              <BrandMark variant="auto" size={30} className="h-7 w-7" />
              <span className="font-extrabold text-sm text-storm-900 dark:text-[#F4F5F7] whitespace-nowrap">
                CUBIQ OPS
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-storm-600 dark:text-[#A3AAB7]">
              <span>
                {isAdmin ? 'Admin Console' : session.role === 'EMPLOYEE' ? 'Employee Portal' : 'Field Portal'}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-storm-400" />
              <span className="font-semibold text-storm-900 dark:text-[#F4F5F7]">
                {activeLink.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <InstallAppButton variant="outline" label="Download app" compactOnMobile />
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-storm-800 dark:text-[#F4F5F7] hover:text-[#B83609] dark:hover:text-[#FF773D] bg-white dark:bg-[#1D2026] hover:bg-storm-100 dark:hover:bg-[#252A32] rounded-xl transition border border-storm-300 dark:border-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </header>

        {/* Page Body (24-32px desktop gutters, safe bottom clearance for mobile dock) */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-8 min-w-0">
          {children}
        </main>

        {/* Footer */}
        <footer className="hidden lg:block border-t border-storm-200 dark:border-white/[0.08] bg-white/70 dark:bg-[#121416] py-4 px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-storm-600 dark:text-[#A3AAB7]">
            <div className="flex items-center gap-4">
              <span className="font-semibold text-storm-800 dark:text-[#F4F5F7]">CUBIQ OPS</span>
              <Link href="/privacy" className="hover:text-[#B83609] dark:hover:text-[#FF773D] transition">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#B83609] dark:hover:text-[#FF773D] transition">
                Terms
              </Link>
            </div>
            <div className="inline-flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-[#B83609] dark:text-[#FF773D] shrink-0" />
              <span>
                Build and Developed by <strong className="font-semibold text-storm-900 dark:text-[#F4F5F7]">MD Ejazuddin Jamadar</strong> | Software &amp; Platform Engineer
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Quick Navigation Dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 glass-bar border-t px-2 py-1.5 flex items-center justify-around"
      >
        {mobileDockLinks.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] px-2 py-1 rounded-xl text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] ${
                isActive
                  ? 'text-[#9A2E07] dark:text-[#FFA075] bg-[#C2410C]/12 dark:bg-[#C2410C]/20'
                  : 'text-storm-600 dark:text-[#A3AAB7]'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#C2410C] dark:text-[#FF773D]' : ''}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
