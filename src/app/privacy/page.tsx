import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, MapPin, Database, FileText } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';

export const metadata = {
  title: 'Privacy Policy',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="cubiq-site">
      <PublicHeader />
      <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="site-card p-6 sm:p-10 space-y-8">
          <div className="space-y-2 border-b border-storm-200 dark:border-white/[0.08] pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              <ShieldCheck className="w-4 h-4" />
              Legal & Compliance
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-storm-900 dark:text-white">
              Privacy Policy
            </h1>
            <p className="text-xs text-storm-500 dark:text-storm-400">
              Effective December 2026 • CUBIQ Interior & Modular Attendance Platform
            </p>
          </div>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-500" />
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
              <MapPin className="w-4 h-4 text-brand-500" />
              2. Geolocation Usage
            </h2>
            <p>
              We do <strong>not</strong> run continuous background location tracking. Device GPS coordinates are requested on-demand solely to verify Haversine distance against assigned job-site geofence boundaries during attendance logging.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-brand-500" />
              3. Security, Row-Level Access & Encryption
            </h2>
            <p>
              Passwords are stored using salted <strong>bcrypt</strong> hashes, sessions are protected via <strong>HttpOnly</strong> signed JWT cookies, and backend REST endpoints require authenticated Admin sessions or SHA-256 hashed backend API keys. Row-level authorization restricts field supervisors exclusively to their assigned site records.
            </p>
          </section>

          <section className="space-y-3 text-sm text-storm-700 dark:text-storm-300 leading-relaxed">
            <h2 className="text-base font-bold text-storm-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-500" />
              4. Data Retention, Backups & Account Deletion
            </h2>
            <p>
              Authorized administrators may export, back up, or delete workforce and attendance logs directly from the Admin Console. Any authenticated user can delete their own account from the <Link href="/account" className="text-brand-600 dark:text-brand-400 font-semibold underline">Account Settings</Link> page.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
