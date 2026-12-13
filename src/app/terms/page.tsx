import React from 'react';
import Link from 'next/link';
import { FileCheck2, ArrowLeft, ShieldAlert, Scale, Clock } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export const metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50 flex flex-col">
      <header className="glass-bar border-b sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-storm-700 dark:text-storm-200 hover:text-safety-500 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Portal
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/privacy" className="text-xs font-semibold text-storm-500 hover:text-safety-500 px-2">
              Privacy Policy
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="glass-panel rounded-3xl p-6 sm:p-10 space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-safety-500" />

          <div className="space-y-2 border-b border-storm-200 dark:border-white/[0.08] pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-safety-600 dark:text-safety-400">
              <Scale className="w-4 h-4" />
              Platform Terms
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-storm-900 dark:text-white">
              Terms of Service
            </h1>
            <p className="text-xs text-storm-500 dark:text-storm-400">
              Last Updated: December 2026 • CUBIQ Interior & Modular
            </p>
          </div>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-safety-500" />
              1. Authorized Use
            </h2>
            <p>
              Access to the CUBIQ Attendance Management System is restricted to authorized administrators, site supervisors, and personnel of CUBIQ Interior & Modular. Users must safeguard their login credentials and backend API keys.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-safety-500" />
              2. Attendance & Payroll Accuracy
            </h2>
            <p>
              Site supervisors are responsible for accurately marking worker check-ins and check-outs within authorized job-site geofence perimeters. Custom shift timings and manual attendance adjustments performed by Administrators are logged for auditability.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-safety-500" />
              3. Acceptable Conduct & Rate Limits
            </h2>
            <p>
              Automated scraping, credential stuffing, GPS spoofing, or bypassing rate limits and row-level security controls is strictly prohibited and may result in immediate account deactivation.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
