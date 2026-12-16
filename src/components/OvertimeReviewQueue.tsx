'use client';

import React, { useState, useMemo } from 'react';
import {
  AttendanceRecord,
  Employee,
  HolidayRecord,
  OvertimePolicy,
  OvertimeRequest,
  SiteLocation,
} from '@/types';
import {
  evaluateAttendanceOvertime,
  formatMinutesAsHHMM,
  minutesToDecimalHours,
} from '@/lib/overtime-engine';
import { reviewOvertimeRequestAction } from '@/app/actions/overtime';
import { getDefaultMonthlyPay } from '@/lib/payroll';
import FilterBar from '@/components/ui/FilterBar';
import StatusBadge from '@/components/ui/StatusBadge';
import FeedbackBanner from '@/components/ui/FeedbackBanner';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Scissors,
  Search,
  Calendar,
  History,
  X,
  Loader2,
} from 'lucide-react';

interface Props {
  employees: Employee[];
  locations: SiteLocation[];
  attendanceRecords: AttendanceRecord[];
  policies: OvertimePolicy[];
  holidays: HolidayRecord[];
  initialRequests: OvertimeRequest[];
  onRequestsChanged?: (next: OvertimeRequest[]) => void;
}

export default function OvertimeReviewQueue({
  employees,
  locations,
  attendanceRecords,
  policies,
  holidays,
  initialRequests,
  onRequestsChanged,
}: Props) {
  const [requests, setRequests] = useState<OvertimeRequest[]>(initialRequests);
  const [siteFilter, setSiteFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Action dialog state (partial approve, return, reject)
  const [modalAction, setModalAction] = useState<{
    decision: 'PARTIAL_APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';
    item: QueueRow;
  } | null>(null);
  const [approvedMinsInput, setApprovedMinsInput] = useState<number>(60);
  const [reasonInput, setReasonInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Audit trail modal state
  const [auditItem, setAuditItem] = useState<OvertimeRequest | null>(null);

  interface QueueRow {
    key: string;
    requestId?: string;
    attendanceId?: string;
    employeeId: string;
    employeeName: string;
    locationId: string;
    locationName: string;
    workDate: string;
    source: string;
    dayType: 'REGULAR' | 'REST_DAY' | 'HOLIDAY';
    suggestedMinutes: number;
    requestedMinutes: number;
    payableMinutes: number;
    appliedRateInr: number | null;
    status: string;
    reason: string;
    ruleApplied: string;
    version?: number;
    persistedRequest?: OvertimeRequest;
  }

  const queueRows = useMemo<QueueRow[]>(() => {
    const items: QueueRow[] = [];
    const coveredEmpDate = new Set<string>();
    const shiftsByDay = new Map<string, AttendanceRecord[]>();
    for (const rec of attendanceRecords) {
      if (rec.status === 'ABSENT') continue;
      const key = rec.employee_id + ':' + rec.date;
      if (!shiftsByDay.has(key)) shiftsByDay.set(key, []);
      shiftsByDay.get(key)!.push(rec);
    }
    shiftsByDay.forEach(day => day.sort((a, b) => a.check_in.localeCompare(b.check_in)));

    // 1. All persisted OT requests
    requests.forEach((req) => {
      coveredEmpDate.add(`${req.employee_id}:${req.work_date}`);
      const emp = employees.find((e) => e.employee_id === req.employee_id);
      const loc = locations.find((l) => l.location_id === req.location_id);
      const shifts = shiftsByDay.get(req.employee_id + ':' + req.work_date) || [];
      const evalRes = emp
        ? evaluateAttendanceOvertime({
            record: shifts[0], shifts,
            overtimeRequest: req,
            employee: emp,
            location: loc,
            policies,
            holidays,
            employeeMonthlyPay: emp.monthly_pay ?? getDefaultMonthlyPay(emp.designation),
          })
        : null;

      items.push({
        key: req.request_id,
        requestId: req.request_id,
        attendanceId: req.attendance_id,
        employeeId: req.employee_id,
        employeeName: req.employee_name,
        locationId: req.location_id,
        locationName: req.location_name || loc?.location_name || 'Assigned Site',
        workDate: req.work_date,
        source: req.source,
        dayType: req.day_type,
        suggestedMinutes: evalRes ? evalRes.suggestedRoundedMinutes : req.suggested_minutes,
        requestedMinutes: req.requested_minutes,
        payableMinutes: req.payable_minutes,
        appliedRateInr: evalRes?.appliedHourlyRateInr ?? req.applied_rate_inr ?? null,
        status: req.status,
        reason: req.reason,
        ruleApplied: evalRes?.ruleApplied || 'Persisted request',
        version: req.version,
        persistedRequest: req,
      });
    });

    // 2. Auto-suggested pending OT from attendance records that have > 0 suggested OT and no saved request yet
    shiftsByDay.forEach(shifts => {
      const rec = shifts[0];
      if (coveredEmpDate.has(`${rec.employee_id}:${rec.date}`)) return;
      const emp = employees.find((e) => e.employee_id === rec.employee_id);
      if (!emp) return;
      const loc = locations.find(
        (l) => l.location_id === emp.location_id || l.location_name === rec.location_name
      );
      const evalRes = evaluateAttendanceOvertime({
        record: rec, shifts,
        employee: emp,
        location: loc,
        policies,
        holidays,
        employeeMonthlyPay: emp.monthly_pay ?? getDefaultMonthlyPay(emp.designation),
      });
      if (evalRes.suggestedRoundedMinutes <= 0) return;

      items.push({
        key: `auto-${rec.attendance_id}`,
        attendanceId: rec.attendance_id,
        employeeId: emp.employee_id,
        employeeName: emp.name,
        locationId: loc?.location_id || emp.location_id,
        locationName: loc?.location_name || rec.location_name || 'Assigned Site',
        workDate: rec.date,
        source: 'AUTO_ATTENDANCE',
        dayType: evalRes.dayType,
        suggestedMinutes: evalRes.suggestedRoundedMinutes,
        requestedMinutes: evalRes.suggestedRoundedMinutes,
        payableMinutes: evalRes.payableMinutes,
        appliedRateInr: evalRes.appliedHourlyRateInr,
        status: evalRes.reviewStatus === 'AUTO_APPROVED' ? 'APPROVED' : 'PENDING',
        reason: 'Auto-detected beyond shift (' + shifts.map(shift => shift.check_in + '–' + shift.check_out).join(', ') + ')',
        ruleApplied: evalRes.ruleApplied,
      });
    });

    return items.sort((a, b) => b.workDate.localeCompare(a.workDate));
  }, [requests, attendanceRecords, employees, locations, policies, holidays]);

  const filtered = useMemo(() => {
    return queueRows.filter((row) => {
      if (siteFilter !== 'ALL' && row.locationId !== siteFilter) return false;
      if (dateFilter && row.workDate !== dateFilter) return false;
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          row.employeeName.toLowerCase().includes(q) ||
          row.employeeId.toLowerCase().includes(q) ||
          row.locationName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [queueRows, siteFilter, dateFilter, statusFilter, search]);

  const upsertLocalRequest = (saved: OvertimeRequest) => {
    setRequests((prev) => {
      const idx = prev.findIndex((r) => r.request_id === saved.request_id);
      const next =
        idx !== -1 ? prev.map((r, i) => (i === idx ? saved : r)) : [saved, ...prev];
      onRequestsChanged?.(next);
      return next;
    });
  };

  const handleQuickApprove = async (item: QueueRow) => {
    setSubmitting(true);
    setFeedback(null);
    const res = await reviewOvertimeRequestAction({
      requestId: item.requestId,
      attendanceId: item.attendanceId,
      employeeId: item.employeeId,
      locationId: item.locationId,
      workDate: item.workDate,
      suggestedMinutes: item.suggestedMinutes,
      expectedVersion: item.version,
      decision: 'APPROVE',
      appliedRateInr: item.appliedRateInr ?? undefined,
      reason: 'Approved by Admin',
    });

    if (!res.success) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to approve overtime.' });
    } else if (res.request) {
      upsertLocalRequest(res.request);
      setFeedback({
        type: 'success',
        msg: `Approved ${formatMinutesAsHHMM(res.request.payable_minutes)} OT for ${item.employeeName} on ${item.workDate}.`,
      });
    }
    setSubmitting(false);
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalAction) return;
    setSubmitting(true);
    setFeedback(null);

    const { decision, item } = modalAction;
    const res = await reviewOvertimeRequestAction({
      requestId: item.requestId,
      attendanceId: item.attendanceId,
      employeeId: item.employeeId,
      locationId: item.locationId,
      workDate: item.workDate,
      suggestedMinutes: item.suggestedMinutes,
      expectedVersion: item.version,
      decision,
      approvedMinutes: decision === 'PARTIAL_APPROVE' ? approvedMinsInput : undefined,
      appliedRateInr: item.appliedRateInr ?? undefined,
      reason: reasonInput,
    });

    if (!res.success) {
      setFeedback({ type: 'error', msg: res.error || 'Failed to submit review decision.' });
      setSubmitting(false);
      return;
    }

    if (res.request) {
      upsertLocalRequest(res.request);
    }
    setFeedback({
      type: 'success',
      msg: `Updated overtime review for ${item.employeeName} (${item.workDate}).`,
    });
    setModalAction(null);
    setReasonInput('');
    setSubmitting(false);
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <FilterBar
        actions={
          siteFilter !== 'ALL' || dateFilter || statusFilter !== 'ALL' || search ? (
            <button
              type="button"
              onClick={() => {
                setSiteFilter('ALL');
                setDateFilter('');
                setStatusFilter('ALL');
                setSearch('');
              }}
              className="btn-ghost"
            >
              Clear filters
            </button>
          ) : undefined
        }
      >
        <div className="flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-storm-500 dark:text-[#A3AAB7]" />
          <input
            type="date"
            aria-label="Filter overtime by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="control-input text-xs w-40"
          />
        </div>

        <select
          aria-label="Filter overtime by site"
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          className="control-input text-xs min-w-[160px]"
        >
          <option value="ALL">All sites ({locations.length})</option>
          {locations.map((loc) => (
            <option key={loc.location_id} value={loc.location_id}>
              {loc.location_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter overtime by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="control-input text-xs min-w-[160px]"
        >
          <option value="ALL">All statuses ({queueRows.length})</option>
          <option value="PENDING">Pending</option>
          <option value="NEEDS_CORRECTION">Needs correction</option>
          <option value="APPROVED">Approved</option>
          <option value="PARTIAL">Partial</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-storm-400" />
          <input
            type="text"
            aria-label="Search employee in overtime queue"
            placeholder="Search employee or site..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="control-input w-full pl-10 pr-8 text-xs"
          />
        </div>
      </FilterBar>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-storm-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-storm-900 dark:text-[#F4F5F7]">
              Overtime to review
            </h2>
            <p className="text-xs text-storm-600 dark:text-[#A3AAB7]">
              Review suggested and supervisor-submitted overtime intervals. Original punches remain preserved.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-storm-100 dark:bg-[#22262C]">
            {filtered.length} item{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-storm-100/80 dark:bg-[#1C1D20] text-storm-700 dark:text-[#A3AAB7] font-bold uppercase tracking-wider border-b border-storm-200 dark:border-white/[0.08]">
              <tr>
                <th className="px-5 py-3.5">Worker &amp; Date</th>
                <th className="px-4 py-3.5">Site &amp; Day Type</th>
                <th className="px-4 py-3.5">Suggested / Requested</th>
                <th className="px-4 py-3.5">Payable OT</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Review Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-storm-200 dark:divide-white/[0.06] text-storm-800 dark:text-[#F4F5F7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-storm-600 dark:text-[#A3AAB7] text-sm">
                    No overtime records match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.key} className="hover:bg-storm-50 dark:hover:bg-white/[0.03] transition">
                    <td className="px-5 py-4">
                      <div className="font-bold text-sm text-storm-900 dark:text-[#F4F5F7]">
                        {item.employeeName}
                      </div>
                      <div className="font-mono text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                        {item.employeeId} • {item.workDate} • {item.source}
                      </div>
                      <div className="text-storm-600 dark:text-[#A3AAB7] mt-0.5 max-w-xs truncate">
                        {item.reason}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-semibold">{item.locationName}</div>
                      <div className="text-[11px] font-mono text-storm-600 dark:text-[#A3AAB7] mt-0.5">
                        {item.dayType} • {item.appliedRateInr ? `₹${item.appliedRateInr}/hr` : 'Unconfigured rate'}
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono">
                      <div>
                        Suggested: <strong>{formatMinutesAsHHMM(item.suggestedMinutes)}</strong>
                      </div>
                      <div className="text-storm-600 dark:text-[#A3AAB7]">
                        Requested: <strong>{formatMinutesAsHHMM(item.requestedMinutes)}</strong> (
                        {minutesToDecimalHours(item.requestedMinutes)}h)
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono font-bold">
                      {formatMinutesAsHHMM(item.payableMinutes)} ({minutesToDecimalHours(item.payableMinutes)}h)
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <StatusBadge
                        status={
                          item.status === 'NEEDS_CORRECTION'
                            ? 'PENDING'
                            : item.status === 'PARTIAL'
                            ? 'HALF_DAY'
                            : item.status
                        }
                        label={item.status.replace(/_/g, ' ')}
                      />
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleQuickApprove(item)}
                          className="btn-primary min-h-[34px] px-2.5 py-1 text-xs"
                          title="Approve requested overtime"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setApprovedMinsInput(Math.max(15, Math.floor(item.requestedMinutes / 2)));
                            setReasonInput('');
                            setModalAction({ decision: 'PARTIAL_APPROVE', item });
                          }}
                          className="btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                          title="Partially approve overtime minutes"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <span>Partial</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setReasonInput('');
                            setModalAction({ decision: 'RETURN_FOR_CORRECTION', item });
                          }}
                          className="btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                          title="Return to supervisor for correction"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Return</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setReasonInput('');
                            setModalAction({ decision: 'REJECT', item });
                          }}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-xl border border-red-300 dark:border-red-500/35 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                          title="Reject overtime"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                        {item.persistedRequest && (
                          <button
                            type="button"
                            onClick={() => setAuditItem(item.persistedRequest!)}
                            className="btn-ghost min-h-[34px] px-2 py-1 text-xs"
                            title="View audit log"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Decision Modal (requires reason for Partial / Return / Reject) */}
      {modalAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <h3 className="font-bold text-base text-storm-900 dark:text-[#F4F5F7]">
                {modalAction.decision === 'PARTIAL_APPROVE'
                  ? 'Partial Approve Overtime'
                  : modalAction.decision === 'RETURN_FOR_CORRECTION'
                  ? 'Return for Correction'
                  : 'Reject Overtime'}
              </h3>
              <button
                type="button"
                onClick={() => setModalAction(null)}
                className="p-1 text-storm-500 hover:text-storm-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-storm-50 dark:bg-[#1C1D20] border border-storm-200 dark:border-white/[0.08]">
                <div className="font-bold text-sm text-storm-900 dark:text-[#F4F5F7]">
                  {modalAction.item.employeeName} ({modalAction.item.workDate})
                </div>
                <div className="text-storm-600 dark:text-[#A3AAB7] mt-1 font-mono">
                  Requested: {formatMinutesAsHHMM(modalAction.item.requestedMinutes)} (
                  {modalAction.item.requestedMinutes} mins)
                </div>
              </div>

              {modalAction.decision === 'PARTIAL_APPROVE' && (
                <div>
                  <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                    Approved Minutes *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(
                      modalAction.item.requestedMinutes,
                      modalAction.item.suggestedMinutes
                    )}
                    required
                    value={approvedMinsInput}
                    onChange={(e) => setApprovedMinsInput(Math.max(1, Number(e.target.value) || 0))}
                    className="control-input w-full font-mono"
                  />
                  <p className="mt-1 text-storm-600 dark:text-[#A3AAB7] font-mono">
                    Equivalent: {formatMinutesAsHHMM(approvedMinsInput)} (
                    {minutesToDecimalHours(approvedMinsInput)}h)
                  </p>
                </div>
              )}

              <div>
                <label className="block font-bold uppercase text-storm-700 dark:text-[#A3AAB7] mb-1.5">
                  Review Reason (Saved to Audit Trail) *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Enter reason for audit log..."
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  className="control-input w-full py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-storm-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setModalAction(null)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Confirm Decision</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Immutable Audit Trail Modal */}
      {auditItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-storm-200 dark:border-white/[0.08]">
              <h3 className="font-bold text-base text-storm-900 dark:text-[#F4F5F7]">
                Overtime Audit Log • {auditItem.request_id}
              </h3>
              <button
                type="button"
                onClick={() => setAuditItem(null)}
                className="p-1 text-storm-500 hover:text-storm-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2.5 text-xs">
              {(auditItem.audit_log || []).map((entry) => (
                <div
                  key={entry.audit_id}
                  className="p-3 rounded-xl bg-storm-50 dark:bg-[#1C1D20] border border-storm-200 dark:border-white/[0.08] space-y-1"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {entry.action} by {entry.actor_name} ({entry.actor_role})
                    </span>
                    <span className="font-mono text-[11px] text-storm-500">
                      {entry.timestamp.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <div className="font-mono text-storm-600 dark:text-[#A3AAB7]">
                    Status: {entry.before_status || 'NEW'} → {entry.after_status} • Minutes:{' '}
                    {entry.before_minutes ?? 0}m → {entry.after_minutes}m
                  </div>
                  <div className="text-storm-800 dark:text-[#F4F5F7]">Reason: {entry.reason}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
