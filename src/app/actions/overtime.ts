'use server';

import { isActiveSite, closedSiteMessage } from '@/lib/sites';

import {
  getAllEmployees,
  getAllLocations,
  getAttendanceRecords,
  getHolidays,
  getOvertimePolicies,
  getOvertimeRequests,
  getPayrollRuns,
  upsertOvertimePolicy,
  createHoliday,
  deleteHoliday,
  createOvertimeRequest,
  updateOvertimeRequestWithVersion,
  savePayrollRun,
  updatePayrollRunWithVersion,
} from '@/lib/db';
import {
  requireAdminOrSupervisorSession,
  requireAdminSession,
  assertCanAccessLocation,
  assertCanAccessEmployee,
} from '@/lib/rls';
import {
  detectOvertimeOverlap,
  evaluateAttendanceOvertime,
  evaluateIntervalMinutes,
} from '@/lib/overtime-engine';
import { calculateEmployeePayroll, getDefaultMonthlyPay } from '@/lib/payroll';
import { isAdminOrHigher } from '@/lib/roles';
import {
  FinalizedPayrollRun,
  HolidayRecord,
  OvertimeAuditEntry,
  OvertimePolicy,
  OvertimeRequest,
  OvertimeRequestStatus,
} from '@/types';
import { isValidDateString, isValidTimeString, normalizeTimeToSeconds } from '@/lib/validation';
import { revalidatePath } from 'next/cache';

/**
 * Supervisor or Admin: Submit manual overtime request or correction with duplicate/overlap protection
 */
export async function submitOvertimeRequestAction(params: {
  employeeId: string;
  locationId: string;
  workDate: string;
  intervalStart?: string;
  intervalEnd?: string;
  isOvernight?: boolean;
  requestedMinutes?: number;
  reason: string;
  attendanceId?: string;
  source?: 'SUPERVISOR_MANUAL' | 'AUTO_ATTENDANCE' | 'ADMIN_SHEET';
}) {
  try {
    const session = await requireAdminOrSupervisorSession();
    await assertCanAccessLocation(session, params.locationId);
    await assertCanAccessEmployee(session, params.employeeId);

    if (!isValidDateString(params.workDate)) {
      return { success: false, error: 'Invalid work date (YYYY-MM-DD expected).' };
    }
    if (!params.reason || params.reason.trim().length < 4) {
      return {
        success: false,
        error: 'Please enter a clear reason (minimum 4 characters) for the overtime request.',
      };
    }

    const [employees, locations, existingRecords, existingRequests, policies, holidays] =
      await Promise.all([
        getAllEmployees(),
        getAllLocations(),
        getAttendanceRecords(),
        getOvertimeRequests(),
        getOvertimePolicies(),
        getHolidays(),
      ]);

    const emp = employees.find((e) => e.employee_id === params.employeeId);
    if (!emp) return { success: false, error: 'Selected employee was not found.' };

    const loc = locations.find((l) => l.location_id === params.locationId);
    if (!loc) return { success: false, error: 'Selected site location was not found.' };
    if (!isActiveSite(loc)) return { success: false, error: closedSiteMessage };
    if (emp.location_id !== loc.location_id) {
      return { success: false, error: 'Employee is not assigned to the selected site.' };
    }

    let startNorm: string | undefined;
    let endNorm: string | undefined;
    let requestedMinutes = params.requestedMinutes ?? 0;

    if (params.intervalStart && params.intervalEnd) {
      if (!isValidTimeString(params.intervalStart) || !isValidTimeString(params.intervalEnd)) {
        return { success: false, error: 'Invalid overtime start or end time format.' };
      }
      startNorm = normalizeTimeToSeconds(params.intervalStart);
      endNorm = normalizeTimeToSeconds(params.intervalEnd);

      const interval = evaluateIntervalMinutes({
        workDate: params.workDate,
        checkIn: startNorm,
        checkOut: endNorm,
        isOvernight: params.isOvernight,
      });
      if (interval.flags.includes('REVERSED_TIMESTAMPS')) {
        return {
          success: false,
          error:
            'Overtime end time is earlier than start time without overnight checked. Correct the interval or enable overnight.',
        };
      }
      if (!params.requestedMinutes || params.requestedMinutes <= 0) {
        requestedMinutes = interval.grossMinutes;
      }
    }

    if (requestedMinutes <= 0) {
      return {
        success: false,
        error: 'Requested overtime duration must be greater than 0 minutes.',
      };
    }

    const overlap = detectOvertimeOverlap({
      employeeId: emp.employee_id,
      workDate: params.workDate,
      intervalStart: startNorm,
      intervalEnd: endNorm,
      requestedMinutes,
      existingRecords,
      existingRequests,
    });
    if (overlap.conflict) {
      return { success: false, error: overlap.reason };
    }

    const shifts = existingRecords.filter(r => r.employee_id === emp.employee_id && r.date === params.workDate && r.status !== 'ABSENT')
      .sort((a,b) => a.check_in.localeCompare(b.check_in));
    const dayRecord = shifts[0];
    const evalResult = evaluateAttendanceOvertime({
      record: dayRecord, shifts,
      employee: emp,
      location: loc,
      policies,
      holidays,
      employeeMonthlyPay: emp.monthly_pay ?? getDefaultMonthlyPay(emp.designation),
    });

    const nowIso = new Date().toISOString();
    const requestId = `OT-REQ-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

    const auditEntry: OvertimeAuditEntry = {
      audit_id: `AUD-${Date.now().toString().slice(-6)}`,
      timestamp: nowIso,
      actor_id: session.user_id,
      actor_name: session.name,
      actor_role: session.role,
      action: 'SUBMIT',
      after_status: 'PENDING',
      after_minutes: requestedMinutes,
      reason: params.reason.trim(),
    };

    const request: OvertimeRequest = {
      request_id: requestId,
      attendance_id: dayRecord?.attendance_id || params.attendanceId,
      employee_id: emp.employee_id,
      employee_name: emp.name,
      location_id: loc.location_id,
      location_name: loc.location_name,
      work_date: params.workDate,
      source: params.source || (isAdminOrHigher(session.role) ? 'ADMIN_SHEET' : 'SUPERVISOR_MANUAL'),
      interval_start: startNorm,
      interval_end: endNorm,
      is_overnight: params.isOvernight,
      suggested_minutes: evalResult.suggestedRoundedMinutes,
      requested_minutes: requestedMinutes,
      payable_minutes: 0, // Pending until authorized review
      applied_rate_inr: evalResult.appliedHourlyRateInr ?? undefined,
      policy_id: evalResult.policyId,
      day_type: evalResult.dayType,
      status: 'PENDING',
      reason: params.reason.trim(),
      submitted_by: session.user_id,
      submitted_by_name: session.name,
      submitted_at: nowIso,
      version: 1,
      audit_log: [auditEntry],
    };

    await createOvertimeRequest(request);
    revalidatePath('/supervisor');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/payroll');
    return { success: true, request };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to submit overtime request.',
    };
  }
}

/**
 * Admin: Approve, Partial Approve, Return for Correction, or Reject an OT request (or create+review a suggested item)
 */
export async function reviewOvertimeRequestAction(params: {
  requestId?: string;
  // Fallback creation fields if reviewing an auto-suggested OT entry that did not yet have a saved request
  attendanceId?: string;
  employeeId?: string;
  locationId?: string;
  workDate?: string;
  suggestedMinutes?: number;
  expectedVersion?: number;
  decision: 'APPROVE' | 'PARTIAL_APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';
  approvedMinutes?: number;
  appliedRateInr?: number;
  reason: string;
}) {
  try {
    const session = await requireAdminSession();

    const reasonText = (params.reason || '').trim();
    if (
      (params.decision === 'PARTIAL_APPROVE' ||
        params.decision === 'RETURN_FOR_CORRECTION' ||
        params.decision === 'REJECT') &&
      reasonText.length < 3
    ) {
      return {
        success: false,
        error: 'A review reason is required when partially approving, returning, or rejecting overtime.',
      };
    }

    const nowIso = new Date().toISOString();
    const existingRequests = await getOvertimeRequests();
    let existing = params.requestId
      ? existingRequests.find((r) => r.request_id === params.requestId)
      : existingRequests.find(
          (r) =>
            r.employee_id === params.employeeId &&
            r.work_date === params.workDate &&
            r.status !== 'REJECTED'
        );

    const statusMap: Record<typeof params.decision, OvertimeRequestStatus> = {
      APPROVE: 'APPROVED',
      PARTIAL_APPROVE: 'PARTIAL',
      RETURN_FOR_CORRECTION: 'NEEDS_CORRECTION',
      REJECT: 'REJECTED',
    };
    const nextStatus = statusMap[params.decision];

    if (!existing) {
      if (!params.employeeId || !params.locationId || !params.workDate) {
        return { success: false, error: 'Overtime request record could not be located.' };
      }
      const [employees, locations, records, policies, holidays] = await Promise.all([
        getAllEmployees(),
        getAllLocations(),
        getAttendanceRecords(),
        getOvertimePolicies(),
        getHolidays(),
      ]);
      const emp = employees.find((e) => e.employee_id === params.employeeId);
      const loc = locations.find((l) => l.location_id === params.locationId);
      if (!emp || !loc) return { success: false, error: 'Employee or location not found.' };

      const shifts = records.filter(r => r.employee_id === emp.employee_id && r.date === params.workDate && r.status !== 'ABSENT')
        .sort((a,b) => a.check_in.localeCompare(b.check_in));
      const dayRecord = shifts[0];
      const breakdown = evaluateAttendanceOvertime({
        record: dayRecord, shifts,
        employee: emp,
        location: loc,
        policies,
        holidays,
        employeeMonthlyPay: emp.monthly_pay ?? getDefaultMonthlyPay(emp.designation),
      });

      const baseMinutes = params.suggestedMinutes ?? breakdown.suggestedRoundedMinutes;
      const finalApproved =
        nextStatus === 'APPROVED'
          ? baseMinutes
          : nextStatus === 'PARTIAL'
          ? Math.max(0, Math.min(baseMinutes, params.approvedMinutes ?? baseMinutes))
          : 0;

      const audit: OvertimeAuditEntry = {
        audit_id: `AUD-${Date.now().toString().slice(-6)}`,
        timestamp: nowIso,
        actor_id: session.user_id,
        actor_name: session.name,
        actor_role: session.role,
        action: params.decision,
        after_status: nextStatus,
        after_minutes: finalApproved,
        reason: reasonText || `Reviewed by ${session.name}`,
      };

      const created: OvertimeRequest = {
        request_id: `OT-REQ-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
        attendance_id: dayRecord?.attendance_id || params.attendanceId,
        employee_id: emp.employee_id,
        employee_name: emp.name,
        location_id: loc.location_id,
        location_name: loc.location_name,
        work_date: params.workDate,
        source: 'AUTO_ATTENDANCE',
        interval_start: dayRecord?.check_in,
        interval_end: dayRecord?.check_out,
        is_overnight: dayRecord?.is_overnight,
        suggested_minutes: breakdown.suggestedRoundedMinutes,
        requested_minutes: baseMinutes,
        approved_minutes: finalApproved,
        payable_minutes:
          nextStatus === 'APPROVED' || nextStatus === 'PARTIAL' ? finalApproved : 0,
        applied_rate_inr:
          params.appliedRateInr && params.appliedRateInr > 0
            ? params.appliedRateInr
            : breakdown.appliedHourlyRateInr ?? undefined,
        policy_id: breakdown.policyId,
        day_type: breakdown.dayType,
        status: nextStatus,
        reason: reasonText || 'Admin review of auto-calculated overtime',
        reviewer_notes: reasonText || undefined,
        submitted_by: session.user_id,
        submitted_by_name: session.name,
        submitted_at: nowIso,
        reviewed_by: session.user_id,
        reviewed_at: nowIso,
        version: 1,
        audit_log: [audit],
      };

      await createOvertimeRequest(created);
      revalidatePath('/admin/attendance');
      revalidatePath('/admin/payroll');
      revalidatePath('/admin');
      revalidatePath('/supervisor');
      return { success: true, request: created };
    }

    const expectedVersion = params.expectedVersion ?? existing.version;
    const baseCap = Math.max(existing.requested_minutes, existing.suggested_minutes);
    const nextApproved =
      nextStatus === 'APPROVED'
        ? existing.requested_minutes
        : nextStatus === 'PARTIAL'
        ? Math.max(0, Math.min(baseCap, params.approvedMinutes ?? 0))
        : 0;

    if (nextStatus === 'PARTIAL' && nextApproved <= 0) {
      return {
        success: false,
        error: 'Partial approval minutes must be greater than 0 (use Reject to grant 0 minutes).',
      };
    }

    const audit: OvertimeAuditEntry = {
      audit_id: `AUD-${Date.now().toString().slice(-6)}`,
      timestamp: nowIso,
      actor_id: session.user_id,
      actor_name: session.name,
      actor_role: session.role,
      action: params.decision,
      before_status: existing.status,
      after_status: nextStatus,
      before_minutes: existing.payable_minutes,
      after_minutes: nextApproved,
      reason: reasonText || `${params.decision} by ${session.name}`,
    };

    const updated: OvertimeRequest = {
      ...existing,
      approved_minutes: nextApproved,
      payable_minutes: nextStatus === 'APPROVED' || nextStatus === 'PARTIAL' ? nextApproved : 0,
      applied_rate_inr:
        params.appliedRateInr && params.appliedRateInr > 0
          ? params.appliedRateInr
          : existing.applied_rate_inr,
      status: nextStatus,
      reviewer_notes: reasonText || existing.reviewer_notes,
      reviewed_by: session.user_id,
      reviewed_at: nowIso,
      version: existing.version + 1,
      audit_log: [...(existing.audit_log || []), audit],
    };

    const committed = await updateOvertimeRequestWithVersion(updated, expectedVersion);
    if (!committed) {
      return {
        success: false,
        error: 'Concurrent update detected. Refresh the queue to review the latest version.',
      };
    }

    revalidatePath('/admin/attendance');
    revalidatePath('/admin/payroll');
    revalidatePath('/admin');
    revalidatePath('/supervisor');
    return { success: true, request: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to review overtime request.',
    };
  }
}

/**
 * Admin: Save effective-dated Overtime Policy without silently altering prior finalized periods
 */
export async function saveOvertimePolicyAction(input: {
  policyId?: string;
  name: string;
  locationId: string;
  effectiveFrom: string;
  mode: OvertimePolicy['mode'];
  dailyThresholdMinutes?: number;
  weeklyThresholdMinutes?: number;
  unpaidBreakMinutes: number;
  rateType: OvertimePolicy['rate_type'];
  fixedHourlyRate?: number;
  multiplier?: number;
  restDayWeekday: number;
  restDayMultiplier: number;
  holidayMultiplier: number;
  roundingMinutes: 1 | 5 | 15 | 30;
  roundingMode: OvertimePolicy['rounding_mode'];
  requiresApproval: boolean;
}) {
  try {
    await requireAdminSession();

    if (!input.name.trim()) {
      return { success: false, error: 'Policy name is required.' };
    }
    if (!isValidDateString(input.effectiveFrom)) {
      return { success: false, error: 'Effective-from date must be YYYY-MM-DD.' };
    }
    if (input.rateType === 'FIXED_HOURLY' && (!input.fixedHourlyRate || input.fixedHourlyRate <= 0)) {
      return { success: false, error: 'Enter a valid fixed hourly OT rate (> 0).' };
    }
    if (input.rateType === 'MULTIPLIER' && (!input.multiplier || input.multiplier <= 0)) {
      return { success: false, error: 'Enter a valid OT multiplier (> 0).' };
    }

    const now = new Date().toISOString();
    const policy: OvertimePolicy = {
      policy_id: input.policyId || `OT-POL-${Date.now().toString().slice(-6)}`,
      name: input.name.trim(),
      location_id: input.locationId || 'GLOBAL',
      effective_from: input.effectiveFrom,
      mode: input.mode,
      daily_threshold_minutes: input.dailyThresholdMinutes,
      weekly_threshold_minutes: input.weeklyThresholdMinutes,
      unpaid_break_minutes: Math.max(0, input.unpaidBreakMinutes || 0),
      rate_type: input.rateType,
      fixed_hourly_rate: input.rateType === 'FIXED_HOURLY' ? input.fixedHourlyRate : undefined,
      multiplier: input.rateType === 'MULTIPLIER' ? input.multiplier : undefined,
      rest_day_weekday: input.restDayWeekday ?? 0,
      rest_day_multiplier: Math.max(1, input.restDayMultiplier || 1.5),
      holiday_multiplier: Math.max(1, input.holidayMultiplier || 2.0),
      rounding_minutes: input.roundingMinutes || 15,
      rounding_mode: input.roundingMode || 'NEAREST',
      requires_approval: input.requiresApproval,
      created_at: now,
      updated_at: now,
    };

    await upsertOvertimePolicy(policy);
    revalidatePath('/admin/payroll');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/locations');
    return { success: true, policy };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save overtime policy.',
    };
  }
}

export async function createHolidayAction(params: {
  date: string;
  name: string;
  locationId: string;
}) {
  try {
    await requireAdminSession();
    if (!isValidDateString(params.date)) {
      return { success: false, error: 'Invalid holiday date (YYYY-MM-DD).' };
    }
    if (!params.name.trim()) {
      return { success: false, error: 'Holiday name is required.' };
    }

    const holiday: HolidayRecord = {
      holiday_id: `HOL-${Date.now().toString().slice(-6)}`,
      date: params.date,
      name: params.name.trim(),
      location_id: params.locationId || 'ALL',
    };
    await createHoliday(holiday);
    revalidatePath('/admin/payroll');
    revalidatePath('/admin/attendance');
    return { success: true, holiday };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create holiday.',
    };
  }
}

export async function deleteHolidayAction(holidayId: string) {
  try {
    await requireAdminSession();
    await deleteHoliday(holidayId);
    revalidatePath('/admin/payroll');
    revalidatePath('/admin/attendance');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete holiday.',
    };
  }
}

/**
 * Admin: Finalize Monthly Payroll Run (snapshots inputs & policy version for reproducibility)
 */
export async function finalizePayrollRunAction(params: {
  month: string;
  locationScope: string;
  standardWorkingDays: number;
  customPayMap?: Record<string, number>;
}) {
  try {
    const session = await requireAdminSession();
    const [employees, locations, attendance, policies, holidays, otRequests, existingRuns] =
      await Promise.all([
        getAllEmployees(),
        getAllLocations(),
        getAttendanceRecords(),
        getOvertimePolicies(),
        getHolidays(),
        getOvertimeRequests(),
        getPayrollRuns(),
      ]);

    const alreadyFinal = existingRuns.find(
      (r) =>
        r.month === params.month &&
        r.location_scope === params.locationScope &&
        r.status === 'FINALIZED'
    );
    if (alreadyFinal) {
      return {
        success: false,
        error: `Payroll for ${params.month} (${params.locationScope}) is already finalized (v${alreadyFinal.version}). Reopen it explicitly to make changes.`,
      };
    }

    const monthRecords = attendance.filter((r) => r.date.startsWith(params.month));
    const scopedEmployees = employees.filter((e) => {
      if (params.locationScope === 'ALL') return true;
      const loc = locations.find((l) => l.location_id === e.location_id);
      return loc?.location_id === params.locationScope || loc?.location_name === params.locationScope;
    });

    const rows = scopedEmployees.map((emp) => {
      const empRecs = monthRecords.filter((r) => r.employee_id === emp.employee_id);
      const siteLoc = locations.find((l) => l.location_id === emp.location_id);
      const calc = calculateEmployeePayroll(
        emp,
        empRecs,
        params.customPayMap?.[emp.employee_id],
        params.standardWorkingDays,
        siteLoc,
        { policies, holidays, overtimeRequests: otRequests.filter((o) => o.work_date.startsWith(params.month)) }
      );
      return {
        employeeId: calc.employeeId,
        name: calc.name,
        designation: calc.designation,
        locationName: calc.locationName,
        monthlyPay: calc.monthlyPay,
        hoursWorked: calc.hoursWorked,
        fullDays: calc.fullDays,
        halfDays: calc.halfDays,
        leavesTaken: calc.leavesTaken,
        leaveDeductions: calc.leaveDeductions,
        otPayableMinutes: calc.otPayableMinutes,
        otAmountInr: calc.otAmountInr,
        otRateLines: calc.otRateLines,
        netSalary: calc.netSalary,
        _pendingCount: calc.otPendingCount + calc.otDisputedCount,
      };
    });

    const pendingOtCount = rows.reduce((acc, r) => acc + r._pendingCount, 0);
    if (pendingOtCount > 0) {
      return {
        success: false,
        error: `Cannot finalize payroll while ${pendingOtCount} pending or disputed overtime item(s) remain unresolved in ${params.month}. Review them first in Attendance -> Overtime to review.`,
      };
    }

    const totalNet = rows.reduce((s, r) => s + r.netSalary, 0);
    const totalOt = rows.reduce((s, r) => s + r.otAmountInr, 0);
    const prevRun = existingRuns.find(
      (r) => r.month === params.month && r.location_scope === params.locationScope
    );

    const run: FinalizedPayrollRun = {
      run_id: prevRun?.run_id || `PAY-${params.month}-${params.locationScope}`,
      month: params.month,
      location_scope: params.locationScope,
      standard_working_days: params.standardWorkingDays,
      status: 'FINALIZED',
      policy_snapshot: policies,
      total_net_inr: totalNet,
      total_ot_inr: totalOt,
      pending_ot_count: 0,
      finalized_by: session.user_id,
      finalized_by_name: session.name,
      finalized_at: new Date().toISOString(),
      reopened_by: prevRun?.reopened_by,
      reopened_at: prevRun?.reopened_at,
      reopen_reason: prevRun?.reopen_reason,
      version: (prevRun?.version || 0) + 1,
      rows: rows.map(({ _pendingCount, ...rest }) => rest),
      adjustments: prevRun?.adjustments || [],
    };

    await savePayrollRun(run);
    revalidatePath('/admin/payroll');
    return { success: true, run };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to finalize payroll.',
    };
  }
}

export async function reopenPayrollRunAction(params: {
  runId: string;
  expectedVersion: number;
  reason: string;
}) {
  try {
    const session = await requireAdminSession();
    if (!params.reason || params.reason.trim().length < 4) {
      return { success: false, error: 'Please state a reason before reopening a finalized payroll run.' };
    }

    const runs = await getPayrollRuns();
    const run = runs.find((r) => r.run_id === params.runId);
    if (!run) return { success: false, error: 'Payroll run not found.' };

    const updated: FinalizedPayrollRun = {
      ...run,
      status: 'REOPENED',
      reopened_by: session.user_id,
      reopened_at: new Date().toISOString(),
      reopen_reason: params.reason.trim(),
      version: run.version + 1,
    };

    const ok = await updatePayrollRunWithVersion(updated, params.expectedVersion);
    if (!ok) {
      return { success: false, error: 'Concurrent payroll modification detected. Refresh and try again.' };
    }

    revalidatePath('/admin/payroll');
    return { success: true, run: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to reopen payroll run.',
    };
  }
}
