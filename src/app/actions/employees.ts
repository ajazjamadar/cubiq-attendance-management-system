'use server';

import {
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getAllEmployees,
  getEmployeesByLocation,
  getLocationById,
} from '@/lib/db';
import { Employee, UserStatus } from '@/types';
import {
  requireAuthSession,
  requireAdminSession,
  assertCanAccessLocation,
  assertCanAccessEmployee,
} from '@/lib/rls';
import { validateEmployeeInput } from '@/lib/validation';
import { captureError } from '@/lib/telemetry';
import { revalidatePath } from 'next/cache';

export async function createEmployeeAction(formData: FormData) {
  try {
    const session = await requireAuthSession();

    const name = (formData.get('name') as string)?.trim() || '';
    const phone = (formData.get('phone') as string)?.trim() || '';
    const designation = (formData.get('designation') as string)?.trim() || '';
    const locationId = (formData.get('location_id') as string)?.trim() || '';

    const validation = validateEmployeeInput({ name, phone, designation, locationId });
    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    await assertCanAccessLocation(session, locationId);

    const existingEmployees = await getAllEmployees();
    const location = await getLocationById(locationId);
    const locationName = location ? location.location_name : 'Site';

    // Sequential CI25-001 employee ID format
    let maxSeq = 0;
    for (const emp of existingEmployees) {
      const m = /^CI25-(\d+)$/i.exec(emp.employee_id.trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    }
    const nextNum = Math.max(maxSeq + 1, existingEmployees.length + 1);
    const requestedId = (formData.get('employee_id') as string)?.trim().toUpperCase();
    let employeeId = requestedId || `CI25-${String(nextNum).padStart(3, '0')}`;
    if (existingEmployees.some((e) => e.employee_id.toUpperCase() === employeeId)) {
      employeeId = `CI25-${String(nextNum).padStart(3, '0')}`;
    }

    const newEmployee: Employee = {
      employee_id: employeeId,
      name,
      phone,
      designation,
      location_id: locationId,
      location_name: locationName,
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    };

    await createEmployee(newEmployee);
    revalidatePath('/supervisor');
    revalidatePath('/supervisor/employees');
    revalidatePath('/admin/employees');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    return { success: true, employee: newEmployee };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create employee.';
    await captureError({ source: 'SERVER', message: msg, path: '/actions/employees' });
    return { success: false, error: msg };
  }
}

export async function updateEmployeeAction(formData: FormData) {
  try {
    const session = await requireAuthSession();

    const employeeId = (formData.get('employee_id') as string)?.trim() || '';
    const name = (formData.get('name') as string)?.trim() || '';
    const phone = (formData.get('phone') as string)?.trim() || '';
    const designation = (formData.get('designation') as string)?.trim() || '';
    const locationId = (formData.get('location_id') as string)?.trim() || '';
    const status = ((formData.get('status') as string)?.trim() as UserStatus) || 'ACTIVE';

    if (!employeeId) {
      return { success: false, error: 'Employee ID is required.' };
    }

    const validation = validateEmployeeInput({ name, phone, designation, locationId });
    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    await assertCanAccessEmployee(session, employeeId);
    await assertCanAccessLocation(session, locationId);

    const location = await getLocationById(locationId);

    const updatedEmployee: Employee = {
      employee_id: employeeId,
      name,
      phone,
      designation,
      location_id: locationId,
      location_name: location ? location.location_name : undefined,
      status,
    };

    await updateEmployee(updatedEmployee);
    revalidatePath('/supervisor');
    revalidatePath('/supervisor/employees');
    revalidatePath('/admin/employees');
    revalidatePath('/admin/attendance');
    return { success: true, employee: updatedEmployee };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update employee.';
    return { success: false, error: msg };
  }
}

export async function deleteEmployeeAction(employeeId: string) {
  try {
    await requireAdminSession();
    if (!employeeId) return { success: false, error: 'Employee ID is required.' };

    await deleteEmployee(employeeId);
    revalidatePath('/supervisor');
    revalidatePath('/supervisor/employees');
    revalidatePath('/admin/employees');
    revalidatePath('/admin');
    revalidatePath('/admin/attendance');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete employee.';
    return { success: false, error: msg };
  }
}

export async function getEmployeesAction(locationId?: string) {
  const session = await requireAuthSession();
  if (locationId) {
    await assertCanAccessLocation(session, locationId);
    return await getEmployeesByLocation(locationId);
  }
  await requireAdminSession();
  return await getAllEmployees();
}
