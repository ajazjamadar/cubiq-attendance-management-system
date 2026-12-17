'use server';

import { isActiveSite, closedSiteMessage, openShiftMessage } from '@/lib/sites';

import {
  createLocation,
  updateLocation,
  deleteLocation,
  getAllLocations,
  getAttendanceRecords,
  getSupervisorAttendanceRecords,
  getLocationById,
  setSiteState,
  assignSupervisorToLocation,
} from '@/lib/db';
import { isOpenShift } from '@/lib/shifts';
import { SiteLocation } from '@/types';
import {
  requireAdminSession,
  requireAuthSession,
  getAuthorizedLocationIds,
} from '@/lib/rls';
import { validateLocationInput } from '@/lib/validation';
import { captureError } from '@/lib/telemetry';
import { revalidatePath } from 'next/cache';
import { isAdminOrHigher } from '@/lib/roles';

export async function createLocationAction(formData: FormData) {
  try {
    await requireAdminSession();

    const locationName = (formData.get('location_name') as string)?.trim() || '';
    const address = (formData.get('address') as string)?.trim() || '';
    const latitude = Number(formData.get('latitude')?.toString().trim() || NaN);
    const longitude = Number(formData.get('longitude')?.toString().trim() || NaN);
    const radius = Number(formData.get('radius'));
    const supervisorId = (formData.get('supervisor_id') as string)?.trim() || '';
    const shiftStart = (formData.get('shift_start') as string)?.trim() || '09:00';
    const shiftEnd = (formData.get('shift_end') as string)?.trim() || '18:00';
    const graceMinutes = parseInt((formData.get('grace_minutes') as string) || '15', 10);
    const fullDayHours = parseFloat((formData.get('full_day_hours') as string) || '7');
    const halfDayHours = parseFloat((formData.get('half_day_hours') as string) || '4');

    const validation = validateLocationInput({
      locationName,
      address,
      latitude,
      longitude,
      radius,
      shiftStart,
      shiftEnd,
      graceMinutes,
      fullDayHours,
      halfDayHours,
    });

    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    if ((await getAllLocations()).some(site => site.location_name === locationName)) {
      return { success: false, error: 'Choose a unique site name so each shift identifies one site.' };
    }
    const locationId = `LOC-${Date.now().toString().slice(-5)}`;

    const newLocation: SiteLocation = {
      location_id: locationId,
      location_name: locationName,
      address: address || 'Site Address',
      latitude,
      longitude,
      radius,
      supervisor_id: supervisorId || undefined,
      status: 'ACTIVE',
      shift_start: shiftStart,
      shift_end: shiftEnd,
      grace_minutes: graceMinutes,
      full_day_hours: fullDayHours,
      half_day_hours: halfDayHours,
    };

    await createLocation(newLocation);
    revalidatePath('/admin/locations');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    return { success: true, location: newLocation };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create location.';
    await captureError({ source: 'SERVER', message: msg, path: '/admin/locations' });
    return { success: false, error: msg };
  }
}

export async function updateLocationAction(formData: FormData) {
  try {
    await requireAdminSession();

    const locationId = (formData.get('location_id') as string)?.trim() || '';
    const locationName = (formData.get('location_name') as string)?.trim() || '';
    const address = (formData.get('address') as string)?.trim() || '';
    const latitude = Number(formData.get('latitude')?.toString().trim() || NaN);
    const longitude = Number(formData.get('longitude')?.toString().trim() || NaN);
    const radius = Number(formData.get('radius'));
    const supervisorId = (formData.get('supervisor_id') as string)?.trim() || '';
    const shiftStart = (formData.get('shift_start') as string)?.trim() || '09:00';
    const shiftEnd = (formData.get('shift_end') as string)?.trim() || '18:00';
    const graceMinutes = parseInt((formData.get('grace_minutes') as string) || '15', 10);
    const fullDayHours = parseFloat((formData.get('full_day_hours') as string) || '7');
    const halfDayHours = parseFloat((formData.get('half_day_hours') as string) || '4');

    if (!locationId) {
      return { success: false, error: 'Missing location ID.' };
    }

    const validation = validateLocationInput({
      locationName,
      address,
      latitude,
      longitude,
      radius,
      shiftStart,
      shiftEnd,
      graceMinutes,
      fullDayHours,
      halfDayHours,
    });

    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    const site = await getLocationById(locationId);
    if (!site || !isActiveSite(site)) return { success: false, error: closedSiteMessage };
    if (site.location_name !== locationName) {
      const sites = await getAllLocations();
      if (sites.some(other => other.location_name === locationName)) {
        return { success: false, error: 'Choose a unique site name so each shift identifies one site.' };
      }
      const shifts = await Promise.all([getAttendanceRecords(), getSupervisorAttendanceRecords()]);
      if (shifts.flat().some(record => record.location_name === site.location_name && isOpenShift(record))) {
        return { success: false, error: 'Check out all open shifts before renaming this site.' };
      }
    }
    const updated: SiteLocation = {
      ...site,
      location_id: locationId,
      location_name: locationName,
      address: address || 'Site Address',
      latitude,
      longitude,
      radius,
      supervisor_id: supervisorId || undefined,
      status: 'ACTIVE',
      shift_start: shiftStart,
      shift_end: shiftEnd,
      grace_minutes: graceMinutes,
      full_day_hours: fullDayHours,
      half_day_hours: halfDayHours,
    };

    await updateLocation(updated);
    revalidatePath('/admin/locations');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    revalidatePath('/admin/payroll');
    revalidatePath('/supervisor');
    return { success: true, location: updated };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update location.';
    return { success: false, error: msg };
  }
}

export async function changeSiteStateAction(_previous: string, form: FormData): Promise<string> {
  try {
    await requireAdminSession();
    const id = form.get('location_id');
    const status = form.get('status');
    if (typeof id !== 'string' || !id || (status !== 'ACTIVE' && status !== 'COMPLETED')) {
      return 'Choose a site and a valid status.';
    }
    await setSiteState(id, status);
    for (const path of ['/', '/admin', '/administrator', '/admin/locations', '/admin/employees',
      '/admin/supervisors', '/admin/attendance', '/supervisor', '/supervisor/employees']) {
      revalidatePath(path);
    }
    return '';
  } catch (err) {
    return err instanceof Error && err.message === openShiftMessage
      ? openShiftMessage : 'Unable to update the site. Refresh the page and try again.';
  }
}

export async function deleteLocationAction(locationId: string) {
  try {
    await requireAdminSession();
    if (!locationId) return { success: false, error: 'Location ID is required.' };

    const site = await getLocationById(locationId);
    if (site?.status === 'COMPLETED') return { success: false, error: 'Reopen a completed site before deleting it.' };
    await deleteLocation(locationId);
    revalidatePath('/admin/locations');
    revalidatePath('/admin');
    revalidatePath('/supervisor');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete location.';
    return { success: false, error: msg };
  }
}

export async function assignSupervisorAction(locationId: string, supervisorId: string) {
  try {
    await requireAdminSession();
    const site = await getLocationById(locationId);
    if (!site || !isActiveSite(site)) return { success: false, error: closedSiteMessage };
    await assignSupervisorToLocation(locationId, supervisorId);
    revalidatePath('/admin/locations');
    revalidatePath('/admin/supervisors');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to assign supervisor.';
    return { success: false, error: msg };
  }
}

export async function getLocationsAction() {
  const session = await requireAuthSession();
  const locations = await getAllLocations();
  if (isAdminOrHigher(session.role)) return locations;
  const allowedIds = await getAuthorizedLocationIds(session);
  return locations.filter((location) => allowedIds !== 'ALL' && allowedIds.includes(location.location_id));
}
