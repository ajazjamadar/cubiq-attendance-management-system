import React from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft, Lock, MapPin, Database, FileText } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export const metadata = {
  title: 'Privacy Policy',
};

export default function PrivacyPolicyPage() {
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
            <Link href="/terms" className="text-xs font-semibold text-storm-500 hover:text-safety-500 px-2">
              Terms of Service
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
              <ShieldCheck className="w-4 h-4" />
              Legal & Compliance
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-storm-900 dark:text-white">
              Privacy Policy
            </h1>
            <p className="text-xs text-storm-500 dark:text-storm-400">
              Effective Date: December 2026 • CUBIQ Interior & Modular Attendance Platform
            </p>
          </div>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-safety-500" />
              1. Information We Collect
            </h2>
            <p>
              CUBIQ Attendance Management System collects only the operational data required to verify site presence, manage project staffing, and compute accurate payroll:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
              <li>
                <strong>Identity & Contact Data:</strong> Employee names, designations, phone numbers, and supervisor usernames.
              </li>
              <li>
                <strong>Attendance Timestamps:</strong> Daily check-in and check-out times used for shift classification and salary calculation.
              </li>
              <li>
                <strong>GPS Coordinates:</strong> Device latitude and longitude captured exclusively at the moment a supervisor or user triggers a check-in or check-out action.
              </li>
              <li>
                <strong>Operational Telemetry:</strong> Privacy-preserving page-view counts and diagnostic error logs used to maintain uptime and troubleshoot client issues.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-safety-500" />
              2. Geolocation Usage
            </h2>
            <p>
              We do <strong>not</strong> run continuous background location tracking. Device GPS coordinates are requested on-demand solely to verify Haversine distance against assigned job-site geofence boundaries during attendance logging.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-safety-500" />
              3. Security, Row-Level Access & Encryption
            </h2>
            <p>
              Passwords are stored using salted <strong>bcrypt</strong> hashes, sessions are protected via <strong>HttpOnly</strong> signed JWT cookies, and backend REST endpoints require authenticated Admin sessions or SHA-256 hashed backend API keys. Row-level authorization restricts field supervisors exclusively to their assigned site records.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-safety-500" />
              4. Data Retention, Backups & Account Deletion
            </h2>
            <p>
              Authorized administrators may export, back up, or delete workforce and attendance logs directly from the Admin Console. Any authenticated user can delete their own account from the <Link href="/account" className="text-safety-600 dark:text-safety-400 font-semibold underline">Account Settings</Link> page.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
