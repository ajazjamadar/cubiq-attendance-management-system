'use server';

import { isActiveSite } from '@/lib/sites';

import { getFieldReports, getLocationById, upsertFieldReport } from '@/lib/db';
import { requireAdminOrSupervisorSession } from '@/lib/rls';
import { FieldReport } from '@/types';
import { revalidatePath } from 'next/cache';
import { getDateInTimeZone } from '@/lib/date-utils';

type SaveDailyFieldReportResult =
  | { success: true; report: FieldReport }
  | { success: false; error: string };

export async function saveDailyFieldReportAction(input: {
  locationId: string;
  workDone: string;
  pendingWork: string;
}): Promise<SaveDailyFieldReportResult> {
  try {
    const session = await requireAdminOrSupervisorSession();
    if (session.role !== 'SUPERVISOR') {
      return { success: false, error: 'Only the assigned supervisor can update field reports.' };
    }

    const location = await getLocationById(input.locationId);
    if (
      !location ||
      !isActiveSite(location) ||
      location.supervisor_id !== session.user_id
    ) {
      return { success: false, error: 'You can only update reports for your assigned site.' };
    }

    const workDone = input.workDone.trim();
    const pendingWork = input.pendingWork.trim();
    if (!workDone || !pendingWork) {
      return { success: false, error: 'Complete both daily update fields before saving.' };
    }
    if (workDone.length > 5000 || pendingWork.length > 5000) {
      return { success: false, error: 'Each update must be 5,000 characters or fewer.' };
    }

    const reportDate = getDateInTimeZone(location.timezone || 'Asia/Kolkata');
    const existing = (await getFieldReports()).find(
      (report) =>
        report.location_id === location.location_id && report.report_date === reportDate
    );
    const report: FieldReport = {
      report_id: existing?.report_id || `FIELD-${location.location_id}-${reportDate}`,
      location_id: location.location_id,
      location_name: location.location_name,
      report_date: reportDate,
      supervisor_id: session.user_id,
      supervisor_name: session.name,
      work_done: workDone,
      pending_work: pendingWork,
      updated_at: new Date().toISOString(),
    };

    await upsertFieldReport(report);
    revalidatePath('/supervisor');
    revalidatePath('/admin');
    return { success: true, report };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save the daily field update.',
    };
  }
}
