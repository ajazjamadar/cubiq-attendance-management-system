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
} from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import { AuthSession } from '@/types';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';

interface AppShellProps {
  session: AuthSession;
  children: React.ReactNode;
}

export default function AppShell({ session, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = session.role === 'ADMIN';

  const adminLinks = [
    { href: '/admin', label: 'Overview', icon: Boxes },
    { href: '/admin/locations', label: 'Site Locations', icon: MapPin },
    { href: '/admin/supervisors', label: 'Supervisors', icon: ShieldCheck },
    { href: '/admin/employees', label: 'Employees', icon: Users },
    { href: '/admin/reports', label: 'Reports & Export', icon: FileSpreadsheet },
    { href: '/admin/payroll', label: 'Payroll & Salary', icon: Banknote },
  ];

  const supervisorLinks = [
    { href: '/supervisor', label: 'Today Attendance', icon: CalendarCheck },
    { href: '/supervisor/employees', label: 'Site Employees', icon: Users },
    { href: '/supervisor/history', label: 'Attendance History', icon: FileSpreadsheet },
  ];

  const navLinks = isAdmin ? adminLinks : supervisorLinks;
  const activeLink = navLinks.find((l) => l.href === pathname) || navLinks[0];

  const initials = session.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-storm-200 dark:border-white/[0.08] shrink-0">
        <Link
          href={isAdmin ? '/admin' : '/supervisor'}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 group"
        >
          <img
            src="/logo.png"
            alt="CUBIQ Logo"
            className="h-9 w-9 object-contain rounded-xl border border-storm-200 dark:border-white/10 bg-white dark:bg-matte-800 p-0.5 shadow-2xs group-hover:scale-105 transition"
          />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-base tracking-tight text-storm-900 dark:text-white">
                CUBIQ
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-safety-500/15 text-safety-600 dark:text-safety-400 border border-safety-500/25">
                OPS
              </span>
            </div>
            <span className="text-[10px] uppercase font-semibold text-storm-500 dark:text-storm-400 tracking-wider">
              Interior & Modular
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-storm-500 hover:text-storm-900 dark:text-storm-400 dark:hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-storm-400 dark:text-storm-500">
            {isAdmin ? 'Administration' : 'Field Operations'}
          </div>
          <nav className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition border ${
                    isActive
                      ? 'bg-safety-500/12 dark:bg-safety-500/15 text-safety-600 dark:text-safety-400 border-safety-500/30 font-semibold shadow-2xs'
                      : 'text-storm-600 dark:text-storm-300 hover:text-storm-900 dark:hover:text-white hover:bg-storm-100/80 dark:hover:bg-matte-800/80 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-safety-500 dark:text-safety-400' : 'text-storm-400 dark:text-storm-500'
                      }`}
                    />
                    {link.label}
                  </span>
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-safety-500" />}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Telemetry & Profile Panel */}
      <div className="p-4 border-t border-storm-200 dark:border-white/[0.08] space-y-3 shrink-0">
        <div className="p-3 rounded-xl bg-storm-100/80 dark:bg-matte-850/90 border border-storm-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-safety-500 shrink-0" />
            <div>
              <div className="text-[11px] font-bold text-storm-900 dark:text-white">
                GPS Geofence
              </div>
              <div className="text-[10px] text-storm-500 dark:text-storm-400">
                Engine Active
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-safety-500/15 text-safety-600 dark:text-safety-400 border border-safety-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-safety-500 animate-pulse" />
            LIVE
          </span>
        </div>

        <div className="flex items-center gap-3 px-1">
          <div className="h-9 w-9 rounded-xl bg-matte-900 dark:bg-matte-800 text-white border border-storm-300 dark:border-safety-500/40 flex items-center justify-center text-xs font-bold shrink-0">
            {initials || 'CU'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-storm-900 dark:text-white truncate">
              {session.name}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-safety-600 dark:text-safety-400">
                {session.role}
              </span>
              {session.assigned_location_name && (
                <span className="text-[10px] text-storm-500 dark:text-storm-400 truncate">
                  • {session.assigned_location_name}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50 transition-colors duration-200">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 z-30 bg-white/85 dark:bg-matte-900/90 backdrop-blur-md border-r border-storm-200 dark:border-white/[0.08]">
        {SidebarContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white dark:bg-matte-900 border-r border-storm-200 dark:border-white/10 shadow-2xl z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Minimal Glass Bar */}
        <header className="sticky top-0 z-20 h-16 glass-bar border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/80 dark:bg-matte-800/80 border border-storm-200 dark:border-white/10 text-storm-700 dark:text-storm-200 hover:text-safety-500 transition"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href={isAdmin ? '/admin' : '/supervisor'}
              className="flex lg:hidden items-center gap-2 min-w-0"
            >
              <img
                src="/logo.png"
                alt="CUBIQ Logo"
                className="h-8 w-8 object-contain rounded-lg border border-storm-200 dark:border-white/10 bg-white dark:bg-matte-800 p-0.5"
              />
              <span className="font-extrabold text-sm text-storm-900 dark:text-white truncate">
                CUBIQ
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-storm-500 dark:text-storm-400">
              <span>{isAdmin ? 'Admin Console' : 'Field Portal'}</span>
              <ChevronRight className="w-3.5 h-3.5 text-storm-400" />
              <span className="font-semibold text-storm-900 dark:text-white">
                {activeLink.label}
              </span>
            </div>
          </div>

          {/* Right Corner Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <InstallAppButton />
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-storm-700 dark:text-storm-200 hover:text-safety-600 dark:hover:text-safety-400 bg-white/80 dark:bg-matte-800/80 hover:bg-storm-100 dark:hover:bg-matte-700 backdrop-blur-md rounded-xl transition border border-storm-200 dark:border-white/10 shadow-2xs"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </form>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        {/* Enterprise Footer */}
        <footer className="border-t border-storm-200 dark:border-white/[0.08] bg-white/60 dark:bg-matte-950/70 backdrop-blur-sm py-4 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-storm-500 dark:text-storm-400">
            <span>CUBIQ Interior & Modular • Field Attendance Platform</span>
            <div className="inline-flex items-center gap-1.5 text-storm-600 dark:text-storm-300">
              <Code2 className="w-3.5 h-3.5 text-safety-500 shrink-0" />
              <span>
                Build and Developed by <strong className="font-semibold text-storm-900 dark:text-white">MD Ejazuddin Jamadar</strong> | Software & Platform Engineer
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
