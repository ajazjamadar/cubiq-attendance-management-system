'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthSession } from '@/types';
import { deleteMyAccountAction } from '@/app/actions/auth';
import {
  User,
  ShieldCheck,
  MapPin,
  Trash2,
  AlertTriangle,
  Loader2,
  Lock,
  FileText,
} from 'lucide-react';

interface Props {
  session: AuthSession;
}

export default function AccountClient({ session }: Props) {
  const router = useRouter();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData();
    formData.append('password', password);
    formData.append('confirm', confirmText);

    const res = await deleteMyAccountAction(formData);
    if (!res.success) {
      setError(res.error || 'Could not delete account.');
      setLoading(false);
    } else {
      router.push('/login');
      router.refresh();
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Profile Details */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-storm-200 dark:border-white/[0.08]">
          <div className="w-12 h-12 rounded-2xl bg-safety-500/15 border border-safety-500/30 flex items-center justify-center text-safety-500">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-storm-900 dark:text-white">{session.name}</h2>
            <p className="text-xs font-mono text-storm-500 dark:text-storm-400">
              @{session.username} • ID: {session.user_id}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-storm-100/70 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
            <span className="text-storm-500 dark:text-storm-400 uppercase font-semibold block mb-1">
              Role & Access Level
            </span>
            <div className="flex items-center gap-1.5 font-bold text-safety-600 dark:text-safety-400">
              <ShieldCheck className="w-4 h-4" />
              {session.role}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-storm-100/70 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
            <span className="text-storm-500 dark:text-storm-400 uppercase font-semibold block mb-1">
              Assigned Site Scope
            </span>
            <div className="flex items-center gap-1.5 font-semibold text-storm-900 dark:text-white">
              <MapPin className="w-4 h-4 text-safety-500" />
              {session.role === 'ADMIN'
                ? 'All Sites (Global Access)'
                : session.assigned_location_name || 'Unassigned'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 pt-2 text-xs text-storm-500 dark:text-storm-400">
          <Link href="/privacy" className="inline-flex items-center gap-1 hover:text-safety-500 transition">
            <FileText className="w-3.5 h-3.5" />
            Privacy Policy
          </Link>
          <Link href="/terms" className="inline-flex items-center gap-1 hover:text-safety-500 transition">
            <FileText className="w-3.5 h-3.5" />
            Terms of Service
          </Link>
        </div>
      </div>

      {/* Danger Zone: Delete Account */}
      <div className="glass-panel rounded-2xl p-6 border-red-500/30 dark:border-red-500/30 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-red-500 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-storm-900 dark:text-white">Danger Zone</h3>
            <p className="text-xs text-storm-600 dark:text-storm-400 mt-1 leading-relaxed">
              Permanently delete your CUBIQ user account and unassign any linked job sites. Historical attendance logs remain preserved for company payroll compliance.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPassword('');
              setConfirmText('');
              setShowDeleteModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete My Account
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-base text-storm-900 dark:text-white">
                Confirm Account Deletion
              </h3>
            </div>

            <p className="text-xs text-storm-600 dark:text-storm-300 leading-relaxed">
              This action cannot be undone. Enter your current password and type <strong>DELETE</strong> to permanently remove <strong>@{session.username}</strong>.
            </p>

            <form onSubmit={handleDeleteAccount} className="space-y-3">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-storm-600 dark:text-storm-300 mb-1">
                  Current Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-2.5 text-storm-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-storm-600 dark:text-storm-300 mb-1">
                  Type DELETE to confirm *
                </label>
                <input
                  type="text"
                  required
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-storm-200 dark:border-white/10 text-storm-700 dark:text-storm-300 hover:bg-storm-100 dark:hover:bg-matte-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Permanently Delete Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
