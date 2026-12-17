'use server';

import { isActiveSite, closedSiteMessage } from '@/lib/sites';

import {
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getAllEmployees,
  getAllUsers,
  getEmployeesByLocation,
  getLocationById,
  createUser,
  updateUserStatus,
  deleteUser,
} from '@/lib/db';
import { Employee, UserStatus } from '@/types';
import {
  requireAdminOrSupervisorSession,
  requireAdminSession,
  assertCanAccessLocation,
  assertCanAccessEmployee,
} from '@/lib/rls';
import { validateEmployeeInput } from '@/lib/validation';
import { captureError } from '@/lib/telemetry';
import { revalidatePath } from 'next/cache';
import { randomBytes, randomUUID } from 'crypto';
import { hashPassword } from '@/lib/auth';
import { isAdminOrHigher } from '@/lib/roles';

export async function createEmployeeAction(formData: FormData) {
  try {
    const session = await requireAdminSession();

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
    if (!location || !isActiveSite(location)) return { success: false, error: closedSiteMessage };
    const locationName = location.location_name;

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
    const session = await requireAdminOrSupervisorSession();

    const employeeId = (formData.get('employee_id') as string)?.trim() || '';
    const name = (formData.get('name') as string)?.trim() || '';
    const phone = (formData.get('phone') as string)?.trim() || '';
    const designation = (formData.get('designation') as string)?.trim() || '';
    const locationId = (formData.get('location_id') as string)?.trim() || '';
    const requestedStatus = (formData.get('status') as string)?.trim() as UserStatus | undefined;

    if (!employeeId) {
      return { success: false, error: 'Employee ID is required.' };
    }
    if (requestedStatus && requestedStatus !== 'ACTIVE' && requestedStatus !== 'INACTIVE') {
      return { success: false, error: 'Invalid employee status.' };
    }

    const validation = validateEmployeeInput({ name, phone, designation, locationId });
    if (!validation.valid) {
      return { success: false, error: validation.error, fieldErrors: validation.fieldErrors };
    }

    await assertCanAccessEmployee(session, employeeId);
    await assertCanAccessLocation(session, locationId);

    const [location, employees] = await Promise.all([getLocationById(locationId), getAllEmployees()]);
    const current = employees.find((employee) => employee.employee_id === employeeId);
    if (!current) return { success: false, error: 'Employee record not found.' };
    if (!location || (!isActiveSite(location) && (locationId !== current.location_id || !isAdminOrHigher(session.role)))) {
      return { success: false, error: closedSiteMessage };
    }
    const canChangeStatus = isAdminOrHigher(session.role);
    const status = canChangeStatus ? requestedStatus || current.status : current.status;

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
    const linkedUser = (await getAllUsers()).find(
      (user) => user.role === 'EMPLOYEE' && user.employee_id === employeeId
    );
    if (canChangeStatus && linkedUser && status !== current.status) {
      await updateUserStatus(linkedUser.user_id, status);
    }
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

    const linkedUsers = (await getAllUsers()).filter(
      (user) => user.role === 'EMPLOYEE' && user.employee_id === employeeId
    );
    for (const user of linkedUsers) {
      await deleteUser(user.user_id);
    }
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
  const session = await requireAdminOrSupervisorSession();
  if (locationId) {
    await assertCanAccessLocation(session, locationId);
    return await getEmployeesByLocation(locationId);
  }
  await requireAdminSession();
  return await getAllEmployees();
}

type CreateEmployeePortalAccountResult =
  | {
      success: true;
      username: string;
      temporaryPassword: string;
      employeeId: string;
    }
  | { success: false; error: string };

export async function createEmployeePortalAccountAction(
  employeeId: string
): Promise<CreateEmployeePortalAccountResult> {
  try {
    await requireAdminSession();
    const employee = (await getAllEmployees()).find(
      (item) => item.employee_id === employeeId && item.status === 'ACTIVE'
    );
    if (!employee) {
      return { success: false, error: 'An active employee record is required.' };
    }

    const users = await getAllUsers();
    if (users.some((user) => user.role === 'EMPLOYEE' && user.employee_id === employeeId)) {
      return { success: false, error: 'This employee already has portal access.' };
    }

    const username = employee.employee_id.toLowerCase();
    if (users.some((user) => user.username.toLowerCase() === username)) {
      return { success: false, error: 'The employee ID is already used as a login name.' };
    }

    const temporaryPassword = randomBytes(18).toString('base64url');
    await createUser({
      user_id: `USR-EMP-${randomUUID()}`,
      name: employee.name,
      role: 'EMPLOYEE',
      username,
      password_hash: await hashPassword(temporaryPassword),
      status: 'ACTIVE',
      employee_id: employee.employee_id,
      created_at: new Date().toISOString(),
    });

    revalidatePath('/admin/employees');
    revalidatePath('/admin/accounts');
    return { success: true, username, temporaryPassword, employeeId };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create employee portal access.',
    };
  }
}
