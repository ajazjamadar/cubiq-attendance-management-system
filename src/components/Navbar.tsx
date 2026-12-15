'use client';

import React from 'react';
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
} from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import { AuthSession } from '@/types';
import { getRoleHome, isAdministrator as checkAdministrator, isAdminOrHigher } from '@/lib/roles';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';
import BrandMark from '@/components/BrandMark';

interface NavbarProps {
  session: AuthSession;
}

export default function Navbar({ session }: NavbarProps) {
  const pathname = usePathname();
  const isMasterAdmin = checkAdministrator(session.role);
  const isAdmin = isAdminOrHigher(session.role);
  const isEmployee = session.role === 'EMPLOYEE';
  const homeHref = getRoleHome(session.role);

  const adminLinks = [
    ...(isMasterAdmin
      ? [{ href: '/administrator', label: 'Master Control', icon: ShieldCheck }]
      : []),
    { href: '/admin', label: 'Dashboard', icon: Boxes },
    { href: '/admin/locations', label: 'Locations', icon: MapPin },
    { href: '/admin/supervisors', label: 'Supervisors', icon: ShieldCheck },
    { href: '/admin/employees', label: 'Employees', icon: Users },
    { href: '/admin/reports', label: 'Reports & Export', icon: FileSpreadsheet },
    { href: '/admin/payroll', label: 'Payroll & Salary', icon: Banknote },
  ];

  const supervisorLinks = [
    { href: '/supervisor', label: 'Today Attendance', icon: CalendarCheck },
    { href: '/supervisor/employees', label: 'Site Employees', icon: Users },
    { href: '/supervisor/history', label: 'History', icon: FileSpreadsheet },
  ];

  const employeeLinks = [{ href: '/employee', label: 'My Attendance', icon: Users }];
  const navLinks = isAdmin ? adminLinks : isEmployee ? employeeLinks : supervisorLinks;

  return (
    <header className="glass-bar border-b sticky top-0 z-40 shadow-xs transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link href={homeHref} className="flex items-center gap-3 group">
              <BrandMark
                variant="auto"
                size={40}
                className="h-10 w-10 group-hover:scale-105 transition"
              />
              <div className="flex flex-col">
                <span className="font-bold text-base tracking-tight text-storm-900 dark:text-white flex items-center gap-1.5">
                  CUBIQ
                  <span className="text-[10px] font-bold text-safety-600 dark:text-safety-400 bg-safety-500/12 border border-safety-500/25 px-1.5 py-0.5 rounded">
                    OPS
                  </span>
                </span>
                <span className="text-[10px] uppercase font-semibold text-storm-500 dark:text-storm-400 tracking-wider">
                  Interior & Modular
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                      isActive
                        ? 'bg-safety-500/12 text-safety-600 dark:text-safety-400 border border-safety-500/25 font-semibold'
                        : 'text-storm-600 dark:text-storm-300 hover:text-storm-900 dark:hover:text-white hover:bg-storm-100 dark:hover:bg-matte-800'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-safety-500' : 'text-storm-400'}`} />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <InstallAppButton />
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-storm-700 dark:text-storm-200 hover:text-safety-600 dark:hover:text-safety-400 bg-white/80 dark:bg-matte-800/80 rounded-xl transition border border-storm-200 dark:border-white/10"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>
  );
}
