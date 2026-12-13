'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FieldReport, SiteLocation } from '@/types';
import { saveDailyFieldReportAction } from '@/app/actions/field-reports';
import { CheckCircle2, ClipboardList, Loader2, Save } from 'lucide-react';

interface Props {
  reports: FieldReport[];
  todayDate: string;
  mode: 'edit' | 'read';
  locations?: SiteLocation[];
}

function formatReportDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function FieldReportCard({
  reports,
  todayDate,
  mode,
  locations = [],
}: Props) {
  const [locationId, setLocationId] = useState(locations[0]?.location_id || '');
  const [workDone, setWorkDone] = useState('');
  const [pendingWork, setPendingWork] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const router = useRouter();

  const todayReport = useMemo(
    () => reports.find((report) => report.location_id === locationId && report.report_date === todayDate),
    [reports, locationId, todayDate]
  );

  useEffect(() => {
    setWorkDone(todayReport?.work_done || '');
    setPendingWork(todayReport?.pending_work || '');
    setMessage(null);
  }, [todayReport]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!locationId) return;
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveDailyFieldReportAction({ locationId, workDone, pendingWork });
      if (result.success) {
        setWorkDone(result.report.work_done);
        setPendingWork(result.report.pending_work);
        setMessage({ type: 'success', text: 'Daily update saved.' });
        router.refresh();
      } else {
        setMessage({ type: 'error', text: result.error });
      }
    } catch (error: unknown) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to save the daily field update.',
      });
    } finally {
      setSaving(false);
    }
  };

  const recentReports = reports.slice(0, 8);

  return (
    <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4" aria-labelledby="field-report-title">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-safety-500/30 bg-safety-500/10 text-[#B83609] dark:text-[#FF773D]">
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="field-report-title" className="text-lg font-bold text-storm-900 dark:text-white">
            Daily field update
          </h2>
          <p className="text-sm text-storm-600 dark:text-storm-400">
            {mode === 'edit'
              ? 'Record what was completed today and what is still pending.'
              : 'Recent updates from the field, reported by site supervisors.'}
          </p>
        </div>
      </div>

      {mode === 'edit' ? (
        locations.length === 0 ? (
          <p className="rounded-xl border border-storm-200 dark:border-white/10 p-4 text-sm text-storm-600 dark:text-storm-400">
            No site is assigned to your supervisor account. Contact an administrator.
          </p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {locations.length > 1 && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-storm-600 dark:text-storm-400">
                  Site
                </span>
                <select
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  className="w-full rounded-xl border border-storm-300 bg-white px-3 py-2.5 text-sm text-storm-900 dark:border-white/15 dark:bg-[#121416] dark:text-white"
                >
                  {locations.map((location) => (
                    <option key={location.location_id} value={location.location_id}>
                      {location.location_name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="text-xs font-medium text-storm-500 dark:text-storm-400">
              Reporting date: {formatReportDate(todayDate)}
              {todayReport && ` · Last saved ${new Date(todayReport.updated_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`}
            </p>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-storm-800 dark:text-storm-200">
                What was done today?
              </span>
              <textarea
                required
                maxLength={5000}
                rows={4}
                value={workDone}
                onChange={(event) => setWorkDone(event.target.value)}
                placeholder="Completed work, milestones, site activities..."
                className="w-full resize-y rounded-xl border border-storm-300 bg-white px-3 py-2.5 text-sm text-storm-900 placeholder:text-storm-400 focus:border-safety-500 focus:outline-none focus:ring-2 focus:ring-safety-500/30 dark:border-white/15 dark:bg-[#121416] dark:text-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-storm-800 dark:text-storm-200">
                What is yet to be done?
              </span>
              <textarea
                required
                maxLength={5000}
                rows={4}
                value={pendingWork}
                onChange={(event) => setPendingWork(event.target.value)}
                placeholder="Pending tasks, blockers, and next steps..."
                className="w-full resize-y rounded-xl border border-storm-300 bg-white px-3 py-2.5 text-sm text-storm-900 placeholder:text-storm-400 focus:border-safety-500 focus:outline-none focus:ring-2 focus:ring-safety-500/30 dark:border-white/15 dark:bg-[#121416] dark:text-white"
              />
            </label>
            {message && (
              <p
                role={message.type === 'error' ? 'alert' : 'status'}
                className={`text-sm ${message.type === 'error' ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}
              >
                {message.type === 'success' && <CheckCircle2 className="mr-1 inline h-4 w-4" />}
                {message.text}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#A63608] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving...' : todayReport ? 'Update today’s report' : 'Save today’s report'}
            </button>
          </form>
        )
      ) : recentReports.length === 0 ? (
        <p className="rounded-xl border border-storm-200 dark:border-white/10 p-4 text-sm text-storm-600 dark:text-storm-400">
          No field updates have been submitted yet.
        </p>
      ) : (
        <div className="space-y-3">
          {recentReports.map((report) => (
            <article
              key={report.report_id}
              className="rounded-xl border border-storm-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-storm-900 dark:text-white">
                  {report.location_name}
                </h3>
                <span className="text-xs text-storm-500 dark:text-storm-400">
                  {formatReportDate(report.report_date)} · {report.supervisor_name}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Completed
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-storm-700 dark:text-storm-300">
                    {report.work_done}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    Pending / next steps
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-storm-700 dark:text-storm-300">
                    {report.pending_work}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
