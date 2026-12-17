'use client';

import React, { useState, useMemo } from 'react';
import { ApiKeyRecord, AnalyticsEvent, ErrorLogRecord } from '@/types';
import {
  createApiKeyAction,
  revokeApiKeyAction,
  clearErrorLogsAction,
  restoreBackupAction,
} from '@/app/actions/system';
import {
  Database,
  Download,
  Upload,
  KeyRound,
  Plus,
  Trash2,
  Copy,
  Check,
  ShieldCheck,
  BarChart3,
  AlertTriangle,
  Activity,
  Loader2,
  X,
} from 'lucide-react';

interface Props {
  storageMode: string;
  initialApiKeys: Omit<ApiKeyRecord, 'key_hash'>[];
  analyticsEvents: AnalyticsEvent[];
  initialErrorLogs: ErrorLogRecord[];
}

export default function SystemConsoleClient({
  storageMode,
  initialApiKeys,
  analyticsEvents,
  initialErrorLogs,
}: Props) {
  const [apiKeys, setApiKeys] = useState(initialApiKeys);
  const [errorLogs, setErrorLogs] = useState(initialErrorLogs);
  const [keyLabel, setKeyLabel] = useState('');
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [loadingKey, setLoadingKey] = useState(false);
  const [loadingRestore, setLoadingRestore] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Analytics Aggregations
  const analyticsStats = useMemo(() => {
    const pageViews = analyticsEvents.filter((e) => e.event_type === 'page_view').length;
    const checkIns = analyticsEvents.filter((e) => e.event_type === 'check_in').length;
    const geofenceBlocks = analyticsEvents.filter((e) => e.event_type === 'geofence_block').length;

    const deviceCounts = { desktop: 0, mobile: 0, pwa: 0 };
    const routeCounts = new Map<string, number>();

    analyticsEvents.forEach((ev) => {
      if (ev.device_type === 'mobile') deviceCounts.mobile += 1;
      else if (ev.device_type === 'pwa') deviceCounts.pwa += 1;
      else if (ev.device_type === 'desktop') deviceCounts.desktop += 1;

      if (ev.event_type === 'page_view') {
        routeCounts.set(ev.path, (routeCounts.get(ev.path) || 0) + 1);
      }
    });

    const topRoutes = Array.from(routeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { pageViews, checkIns, geofenceBlocks, deviceCounts, topRoutes };
  }, [analyticsEvents]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingKey(true);
    const res = await createApiKeyAction(keyLabel || 'Backend Integration');
    setLoadingKey(false);

    if (!res.success) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to generate API key.' });
      return;
    }

    setApiKeys([res.record!, ...apiKeys]);
    setNewRawKey(res.rawKey!);
    setKeyLabel('');
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!window.confirm('Revoke this backend API key? Integrations using it will immediately stop working.')) {
      return;
    }
    const res = await revokeApiKeyAction(keyId);
    if (res.success) {
      setApiKeys(apiKeys.map((k) => (k.key_id === keyId ? { ...k, status: 'REVOKED' } : k)));
    }
  };

  const handleClearErrors = async () => {
    const res = await clearErrorLogsAction();
    if (res.success) {
      setErrorLogs([]);
      setFeedback({ type: 'success', msg: 'Error tracking logs cleared.' });
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm(`Restore database from "${file.name}"? Existing records will be replaced.`)) {
      e.target.value = '';
      return;
    }

    setLoadingRestore(true);
    try {
      const text = await file.text();
      const res = await restoreBackupAction(text);
      if (!res.success) {
        setFeedback({ type: 'error', msg: res.error || 'Backup restore failed.' });
      } else {
        setFeedback({ type: 'success', msg: 'Database backup restored successfully! Reloading data...' });
      }
    } catch {
      setFeedback({ type: 'error', msg: 'Could not read the selected JSON backup file.' });
    } finally {
      setLoadingRestore(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{feedback.msg}</span>
          <button onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Security & Architecture Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel p-5 rounded-2xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500">
              Row-Level Security
            </span>
            <ShieldCheck className="w-4 h-4 text-brand-500" />
          </div>
          <div className="text-lg font-extrabold text-storm-900 dark:text-white">Enforced</div>
          <p className="text-xs text-storm-500 dark:text-storm-400">
            Supervisors scoped strictly to assigned sites; PostgreSQL RLS policies enabled.
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500">
              Rate Limiting
            </span>
            <Activity className="w-4 h-4 text-brand-500" />
          </div>
          <div className="text-lg font-extrabold text-storm-900 dark:text-white">Active Guard</div>
          <p className="text-xs text-storm-500 dark:text-storm-400">
            Sliding-window protection on Login, API v1, Backups, and Telemetry routes.
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-storm-500">
              Storage Engine
            </span>
            <Database className="w-4 h-4 text-brand-500" />
          </div>
          <div className="text-lg font-extrabold text-storm-900 dark:text-white uppercase">
            {storageMode}
          </div>
          <p className="text-xs text-storm-500 dark:text-storm-400">
            Full JSON backup & point-in-time restore supported.
          </p>
        </div>
      </div>

      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-storm-200 dark:border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-brand-500" />
            <div>
              <h2 className="text-base font-bold text-storm-900 dark:text-white">Database Backups & Restore</h2>
              <p className="text-xs text-storm-500 dark:text-storm-400">
                Export all users, sites, employees, and attendance records as a portable JSON snapshot.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/api/admin/backup"
              download
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold shadow-xs transition"
            >
              <Download className="w-3.5 h-3.5" />
              Download Backup (.JSON)
            </a>

            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-storm-100 hover:bg-storm-200 dark:bg-matte-800 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 border border-storm-200 dark:border-white/10 text-xs font-semibold cursor-pointer transition">
              {loadingRestore ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-brand-500" />
              )}
              <span>Restore Backup</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
                disabled={loadingRestore}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Backend API Keys Management */}
      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-brand-500" />
          <div>
            <h2 className="text-base font-bold text-storm-900 dark:text-white">Backend API Keys</h2>
            <p className="text-xs text-storm-500 dark:text-storm-400">
              Use the <code>x-api-key</code> header to authenticate attendance integrations. Backup access requires a key issued by a Master Administrator.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateKey} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder="Key label (e.g. ERP Payroll Sync)"
            value={keyLabel}
            onChange={(e) => setKeyLabel(e.target.value)}
            className="flex-1 px-3 py-2 text-xs bg-white dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={loadingKey}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-matte-900 hover:bg-matte-800 dark:bg-brand-500 dark:hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            {loadingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Generate API Key
          </button>
        </form>

        {newRawKey && (
          <div className="p-4 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-brand-600 dark:text-brand-400">
              <span>Copy Your New Backend API Key (Shown Only Once)</span>
              <button onClick={() => setNewRawKey(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-2 rounded-lg bg-white dark:bg-matte-900 border border-storm-200 dark:border-white/10 font-mono text-xs break-all text-storm-900 dark:text-white">
                {newRawKey}
              </code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(newRawKey);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2500);
                }}
                className="px-3 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-storm-500 dark:text-storm-400 border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="py-2.5 pr-4">Label</th>
                <th className="py-2.5 pr-4">Key Prefix</th>
                <th className="py-2.5 pr-4">Created</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06]">
              {apiKeys.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-storm-400">
                    No backend API keys issued yet.
                  </td>
                </tr>
              ) : (
                apiKeys.map((k) => (
                  <tr key={k.key_id}>
                    <td className="py-3 pr-4 font-semibold text-storm-900 dark:text-white">{k.label}</td>
                    <td className="py-3 pr-4 font-mono text-storm-500">{k.prefix}...</td>
                    <td className="py-3 pr-4 text-storm-500">{k.created_at.slice(0, 10)}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          k.status === 'ACTIVE'
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : 'bg-storm-200 dark:bg-matte-800 text-storm-500'
                        }`}
                      >
                        {k.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {k.status === 'ACTIVE' && (
                        <button
                          onClick={() => handleRevokeKey(k.key_id)}
                          className="text-red-500 hover:underline font-semibold"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Analytics & Error Tracking Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Built-in Analytics */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand-500" />
            <h2 className="text-base font-bold text-storm-900 dark:text-white">Recent activity</h2>
          </div>

          <p className="text-xs text-storm-600 dark:text-storm-300">Based on the latest {analyticsEvents.length.toLocaleString('en-IN')} events.</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
              <span className="text-[10px] uppercase font-bold text-storm-500 block">Page Views</span>
              <span className="text-xl font-extrabold text-storm-900 dark:text-white">
                {analyticsStats.pageViews}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
              <span className="text-[10px] uppercase font-bold text-storm-500 block">Check-Ins</span>
              <span className="text-xl font-extrabold text-brand-500">{analyticsStats.checkIns}</span>
            </div>
            <div className="p-3 rounded-xl bg-storm-100/70 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
              <span className="text-[10px] uppercase font-bold text-storm-500 block">Geo Blocks</span>
              <span className="text-xl font-extrabold text-red-500">{analyticsStats.geofenceBlocks}</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-semibold text-storm-600 dark:text-storm-300">
              Device Breakdown: Desktop ({analyticsStats.deviceCounts.desktop}) • Mobile ({analyticsStats.deviceCounts.mobile}) • PWA App ({analyticsStats.deviceCounts.pwa})
            </div>
            {analyticsStats.topRoutes.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-storm-200 dark:border-white/[0.08]">
                <span className="text-[11px] font-bold uppercase text-storm-400">Top Active Routes</span>
                {analyticsStats.topRoutes.map(([route, count]) => (
                  <div key={route} className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-storm-700 dark:text-storm-300 truncate">{route}</span>
                    <span className="font-bold text-brand-500">{count} hits</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Error Tracking Logs */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-brand-500" />
              <h2 className="text-base font-bold text-storm-900 dark:text-white">
                Error Tracking ({errorLogs.length})
              </h2>
            </div>
            {errorLogs.length > 0 && (
              <button
                onClick={handleClearErrors}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Logs
              </button>
            )}
          </div>

          {errorLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-storm-400">
              Zero runtime exceptions recorded. System telemetry healthy.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {errorLogs.slice(0, 20).map((err) => (
                <div
                  key={err.error_id}
                  className="p-3 rounded-xl bg-red-500/5 border border-red-500/20 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-storm-500">
                    <span className="font-bold text-red-500">{err.source} • {err.path || '/'}</span>
                    <span>{new Date(err.created_at).toLocaleString()}</span>
                  </div>
                  <div className="font-semibold text-storm-900 dark:text-white">{err.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
