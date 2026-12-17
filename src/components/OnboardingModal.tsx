'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AuthSession } from '@/types';
import BrandMark from '@/components/BrandMark';
import { isAdminOrHigher } from '@/lib/roles';
import {
  Compass,
  MapPin,
  ShieldCheck,
  BarChart3,
  Users,
  CalendarCheck,
  ArrowRight,
  CheckCircle2,
  X,
  BookOpen,
} from 'lucide-react';

interface Props {
  session: AuthSession;
  openRequest?: number;
}

export default function OnboardingModal({ session, openRequest = 0 }: Props) {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const storageKey = `cubiq_onboarding_seen_${session.user_id}`;

  useEffect(() => {
    setMounted(true);
    try {
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        setIsOpen(true);
      }
    } catch {
      // Ignore storage failures
    }
  }, [storageKey]);

  useEffect(() => {
    if (openRequest > 0) setIsOpen(true);
  }, [openRequest]);

  const handleComplete = () => {
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // Ignore
    }
    setIsOpen(false);
  };

  if (!mounted) return null;

  const isAdmin = isAdminOrHigher(session.role);

  const adminSteps = [
    {
      title: '1. Configure Job Sites & Custom Shift Timings',
      desc: 'Define site GPS geofence coordinates, radius (m), and shift start/end rules.',
      href: '/admin/locations',
      icon: MapPin,
    },
    {
      title: '2. Provision Site Supervisors',
      desc: 'Create supervisor logins and assign each supervisor to a work site.',
      href: '/admin/supervisors',
      icon: ShieldCheck,
    },
    {
      title: '3. Manage Employees & Attendance Control',
      desc: 'Add workers and mark, edit, or delete employee and supervisor attendance with custom timings.',
      href: '/admin/attendance',
      icon: CalendarCheck,
    },
    session.role === 'ADMINISTRATOR' ? {
      title: '4. System & security',
      desc: 'Manage backups, API keys and error logs.',
      href: '/admin/system',
      icon: ShieldCheck,
    } : {
      title: '4. Platform analytics',
      desc: 'See daily page views and which pages people visit most.',
      href: '/admin/analytics',
      icon: BarChart3,
    },
  ];

  const supervisorSteps = [
    {
      title: '1. Verify GPS Perimeter',
      desc: 'Ensure device location permission is enabled to validate you are inside the site boundary.',
      href: '/supervisor',
      icon: Compass,
    },
    {
      title: '2. Mark Supervisor Shift Check-In',
      desc: 'Record your daily on-site check-in and check-out timestamps.',
      href: '/supervisor',
      icon: ShieldCheck,
    },
    {
      title: '3. Manage Site Workers & Attendance',
      desc: 'Register new site workers and mark 1-tap attendance check-ins and check-outs.',
      href: '/supervisor/employees',
      icon: Users,
    },
  ];

  const steps = isAdmin ? adminSteps : supervisorSteps;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-storm-600 dark:text-storm-300 hover:text-storm-900 dark:hover:text-white bg-storm-100/70 dark:bg-matte-850/90 border border-storm-200 dark:border-white/[0.08] transition"
      >
        <span className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-brand-500" />
          Setup & Onboarding
        </span>
        <ArrowRight className="w-3 h-3 text-storm-400" />
      </button>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
            onClick={handleComplete}
          >
            <div
              className="w-full max-w-lg glass-modal rounded-3xl overflow-hidden text-storm-900 dark:text-storm-50"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-storm-200 dark:border-white/[0.08] flex items-start justify-between gap-4 bg-storm-100/60 dark:bg-matte-850/80">
                <div className="flex items-center gap-3">
                  <BrandMark variant="auto" size={40} className="h-10 w-10" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                      Workspace Onboarding
                    </span>
                    <h3 className="text-lg font-extrabold text-storm-900 dark:text-white">
                      Welcome, {session.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleComplete}
                  className="p-1.5 rounded-lg text-storm-400 hover:text-storm-900 dark:hover:text-white"
                  aria-label="Close onboarding"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-3">
                <p className="text-xs text-storm-600 dark:text-storm-400">
                  Follow these quick steps to get started with your {isAdmin ? 'Admin Console' : 'Field Operations Portal'}:
                </p>

                <div className="space-y-2.5">
                  {steps.map((step) => {
                    const Icon = step.icon;
                    return (
                      <Link
                        key={step.title}
                        href={step.href}
                        onClick={handleComplete}
                        className="flex items-start gap-3 p-3.5 rounded-2xl bg-storm-100/70 dark:bg-matte-850/90 hover:border-brand-500/40 border border-storm-200 dark:border-white/[0.08] transition group"
                      >
                        <div className="p-2 rounded-xl bg-brand-500/12 border border-brand-500/25 text-brand-500 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-storm-900 dark:text-white group-hover:text-brand-500 transition">
                            {step.title}
                          </h4>
                          <p className="text-[11px] text-storm-500 dark:text-storm-400 mt-0.5 leading-relaxed">
                            {step.desc}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-storm-400 group-hover:text-brand-500 shrink-0 mt-1" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 border-t border-storm-200 dark:border-white/[0.08] flex items-center justify-between bg-storm-100/40 dark:bg-matte-900/60">
                <span className="text-[11px] text-storm-500 dark:text-storm-400">
                  Re-open anytime from Setup & Onboarding
                </span>
                <button
                  type="button"
                  onClick={handleComplete}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Got It, Start Working
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
