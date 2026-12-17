'use server';

import { isActiveSite, closedSiteMessage } from '@/lib/sites';

import {
  assignSupervisorToLocation,
  createEmployee,
  createUser,
  deleteUser,
  getAllEmployees,
  getAllLocations,
  getAllUsers,
  getLocationById,
  recordEmailLog,
  updateUser,
  updateUserStatus,
} from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { getAccountLoginUrl } from '@/lib/auth-workflows';
import { isValidNewPassword } from '@/lib/credential-bootstrap';
import { requireAdministratorSession } from '@/lib/rls';
import { USER_ROLES, formatRoleLabel } from '@/lib/roles';
import { isValidEmail, isValidUsername, validateEmployeeInput } from '@/lib/validation';
import {
  buildPasswordChangedEmail,
  buildWelcomeCredentialsEmail,
  sendTransactionalEmail,
} from '@/lib/email';
import { Employee, User, UserRole, UserStatus } from '@/types';
import { revalidatePath } from 'next/cache';
import { randomBytes, randomUUID } from 'crypto';

export interface SafeAccountUser {
  user_id: string;
  name: string;
  role: UserRole;
  username: string;
  email?: string;
  email_alerts?: boolean;
  status: UserStatus;
  employee_id?: string;
  created_at?: string;
}

function toSafeUser(user: User): SafeAccountUser {
  return {
    user_id: user.user_id,
    name: user.name,
    role: user.role,
    username: user.username,
    email: user.email,
    email_alerts: user.email_alerts ?? true,
    status: user.status,
    employee_id: user.employee_id,
    created_at: user.created_at,
  };
}

function generatePasswordForRole(role: UserRole): string {
  const prefix =
    role === 'ADMINISTRATOR'
      ? 'mast-'
      : role === 'ADMIN'
      ? 'adm-'
      : role === 'SUPERVISOR'
      ? 'sup-'
      : 'emp-';
  return `${prefix}${randomBytes(18).toString('base64url')}`;
}

function revalidateAllPortals() {
  revalidatePath('/administrator');
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  revalidatePath('/admin/supervisors');
  revalidatePath('/admin/employees');
  revalidatePath('/admin/locations');
  revalidatePath('/admin/attendance');
  revalidatePath('/admin/payroll');
  revalidatePath('/admin/reports');
  revalidatePath('/admin/system');
  revalidatePath('/supervisor');
  revalidatePath('/employee');
}

export async function createAccountByAdministratorAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  user?: SafeAccountUser;
  plainPassword?: string;
  employee?: Employee;
  locationName?: string;
  emailSent?: boolean;
  emailError?: string;
}> {
  try {
    await requireAdministratorSession();

    const roleRaw = (formData.get('role') as string)?.trim().toUpperCase() as UserRole;
    if (!USER_ROLES.includes(roleRaw)) {
      return { success: false, error: 'Please select a valid account role.' };
    }

    const name = (formData.get('name') as string)?.trim() || '';
    let username = (formData.get('username') as string)?.trim().toLowerCase() || '';
    const emailRaw = (formData.get('email') as string)?.trim().toLowerCase() || '';
    const sendWelcomeEmail = formData.get('send_welcome_email') === 'true';
    let password = (formData.get('password') as string)?.trim() || '';
    const statusRaw = ((formData.get('status') as string)?.trim().toUpperCase() || 'ACTIVE') as UserStatus;
    const status: UserStatus = statusRaw === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

    if (name.length < 2) {
      return { success: false, error: 'Full name must be at least 2 characters.' };
    }

    if (emailRaw && !isValidEmail(emailRaw)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }

    const existingUsers = await getAllUsers();
    let linkedEmployeeId: string | undefined;
    let createdEmployee: Employee | undefined;
    let assignedLocationName: string | undefined;

    if (roleRaw === 'EMPLOYEE') {
      const employeeMode = ((formData.get('employee_mode') as string) || 'NEW').toUpperCase();
      const allEmployees = await getAllEmployees();

      if (employeeMode === 'LINK') {
        const existingEmpId = (formData.get('existing_employee_id') as string)?.trim() || '';
        const targetEmp = allEmployees.find((e) => e.employee_id === existingEmpId);
        if (!targetEmp) {
          return { success: false, error: 'Selected employee record was not found.' };
        }
        if (
          existingUsers.some(
            (u) => u.role === 'EMPLOYEE' && u.employee_id === targetEmp.employee_id
          )
        ) {
          return {
            success: false,
            error: `Employee ${targetEmp.employee_id} already has a portal account.`,
          };
        }
        linkedEmployeeId = targetEmp.employee_id;
        assignedLocationName = targetEmp.location_name;
        if (!username) {
          username = targetEmp.employee_id.toLowerCase();
        }
      } else {
        const phone = (formData.get('phone') as string)?.trim() || '';
        const designation = (formData.get('designation') as string)?.trim() || '';
        const locationId = (formData.get('location_id') as string)?.trim() || '';
        const empValidation = validateEmployeeInput({ name, phone, designation, locationId });
        if (!empValidation.valid) {
          return { success: false, error: empValidation.error || 'Invalid employee details.' };
        }

        const location = await getLocationById(locationId);
        if (!location) {
          return { success: false, error: 'Selected work site location does not exist.' };
        }
        if (!isActiveSite(location)) return { success: false, error: closedSiteMessage };
        assignedLocationName = location.location_name;

        let maxSeq = 0;
        for (const emp of allEmployees) {
          const m = /^CI25-(\d+)$/i.exec(emp.employee_id.trim());
          if (m) {
            const n = parseInt(m[1], 10);
            if (n > maxSeq) maxSeq = n;
          }
        }
        const nextNum = Math.max(maxSeq + 1, allEmployees.length + 1);
        const requestedEmpId = (formData.get('employee_id') as string)?.trim().toUpperCase();
        let employeeId = requestedEmpId || `CI25-${String(nextNum).padStart(3, '0')}`;
        if (allEmployees.some((e) => e.employee_id.toUpperCase() === employeeId)) {
          return {
            success: false,
            error: `Employee ID "${employeeId}" already exists. Choose another or leave blank.`,
          };
        }

        createdEmployee = {
          employee_id: employeeId,
          name,
          phone,
          designation,
          location_id: location.location_id,
          location_name: location.location_name,
          status,
          created_at: new Date().toISOString(),
        };
        linkedEmployeeId = employeeId;
        if (!username) {
          username = employeeId.toLowerCase();
        }
      }
    }

    if (!username) {
      const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user';
      username = `${clean.slice(0, 18)}${Math.floor(100 + Math.random() * 900)}`;
    }

    if (!isValidUsername(username)) {
      return {
        success: false,
        error: 'Username must be 3-64 characters using letters, numbers, ., _, @, or -.',
      };
    }

    if (existingUsers.some((u) => u.username.trim().toLowerCase() === username)) {
      return { success: false, error: `Username "${username}" is already in use.` };
    }

    if (
      emailRaw &&
      existingUsers.some(
        (u) =>
          (u.email && u.email.trim().toLowerCase() === emailRaw) ||
          u.username.trim().toLowerCase() === emailRaw
      )
    ) {
      return { success: false, error: `Email "${emailRaw}" is already assigned to another account.` };
    }

    if (!password) {
      password = generatePasswordForRole(roleRaw);
    } else if (!isValidNewPassword(password)) {
      return { success: false, error: 'Use at least 12 characters and no more than 72 UTF-8 bytes.' };
    }

    const userIdPrefix =
      roleRaw === 'ADMINISTRATOR'
        ? 'USR-MASTER'
        : roleRaw === 'ADMIN'
        ? 'USR-ADMIN'
        : roleRaw === 'SUPERVISOR'
        ? 'USR-SUP'
        : 'USR-EMP';
    const userId = `${userIdPrefix}-${randomUUID().slice(0, 8)}`;
    const passwordHash = await hashPassword(password);

    if (createdEmployee) {
      await createEmployee(createdEmployee);
    }

    const newUser: User = {
      user_id: userId,
      name,
      role: roleRaw,
      username,
      email: emailRaw || (isValidEmail(username) ? username : undefined),
      email_alerts: true,
      password_hash: passwordHash,
      status,
      employee_id: linkedEmployeeId,
      created_at: new Date().toISOString(),
    };

    const supLocationId = (formData.get('location_id') as string)?.trim() || '';
    if (roleRaw === 'SUPERVISOR' && supLocationId) {
      const loc = await getLocationById(supLocationId);
      if (!loc || !isActiveSite(loc)) return { success: false, error: closedSiteMessage };
      assignedLocationName = loc.location_name;
    }

    await createUser(newUser);
    if (roleRaw === 'SUPERVISOR' && supLocationId) {
      await assignSupervisorToLocation(supLocationId, userId);
    }

    let emailSent = false;
    let emailError: string | undefined;
    if (newUser.email && sendWelcomeEmail) {
      const mail = buildWelcomeCredentialsEmail({
        name: newUser.name,
        roleLabel: formatRoleLabel(newUser.role),
        username: newUser.username,
        password,
        loginUrl: getAccountLoginUrl(),
        extra: assignedLocationName
          ? `Site: ${assignedLocationName}${linkedEmployeeId ? ` • Employee ID: ${linkedEmployeeId}` : ''}`
          : linkedEmployeeId
          ? `Employee ID: ${linkedEmployeeId}`
          : undefined,
      });
      const sent = await sendTransactionalEmail({
        to: newUser.email,
        ...mail,
        eventType: 'WELCOME_CREDENTIALS',
        logCallback: recordEmailLog,
      });
      emailSent = sent.success;
      if (!sent.success) emailError = sent.error;
    }

    revalidateAllPortals();
    return {
      success: true,
      user: toSafeUser(newUser),
      plainPassword: password,
      employee: createdEmployee,
      locationName: assignedLocationName,
      emailSent,
      emailError,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create account.',
    };
  }
}

export async function updateAccountByAdministratorAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  user?: SafeAccountUser;
  resetPassword?: string;
}> {
  try {
    const session = await requireAdministratorSession();

    const userId = (formData.get('user_id') as string)?.trim() || '';
    const name = (formData.get('name') as string)?.trim() || '';
    const username = (formData.get('username') as string)?.trim().toLowerCase() || '';
    const emailRaw = (formData.get('email') as string)?.trim().toLowerCase() || '';
    const emailAlerts = formData.get('email_alerts') !== 'false';
    const role = (formData.get('role') as string)?.trim().toUpperCase() as UserRole;
    const status = ((formData.get('status') as string)?.trim().toUpperCase() || 'ACTIVE') as UserStatus;
    const newPassword = (formData.get('new_password') as string)?.trim() || '';
    const locationId = (formData.get('location_id') as string)?.trim() || '';

    if (!userId) return { success: false, error: 'Missing account user ID.' };
    if (name.length < 2) return { success: false, error: 'Name must be at least 2 characters.' };
    if (!isValidUsername(username)) {
      return {
        success: false,
        error: 'Username must be 3-64 characters using letters, numbers, ., _, @, or -.',
      };
    }
    if (emailRaw && !isValidEmail(emailRaw)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
    if (!USER_ROLES.includes(role)) return { success: false, error: 'Invalid role selected.' };
    if (status !== 'ACTIVE' && status !== 'INACTIVE') {
      return { success: false, error: 'Invalid account status.' };
    }
    if (newPassword && !isValidNewPassword(newPassword)) {
      return { success: false, error: 'Use at least 12 characters and no more than 72 UTF-8 bytes.' };
    }

    const users = await getAllUsers();
    const target = users.find((u) => u.user_id === userId);
    if (!target) return { success: false, error: 'Account record not found.' };

    if (
      users.some(
        (u) => u.user_id !== userId && u.username.trim().toLowerCase() === username
      )
    ) {
      return { success: false, error: `Username "${username}" is already assigned to another user.` };
    }

    if (
      emailRaw &&
      users.some(
        (u) =>
          u.user_id !== userId &&
          ((u.email && u.email.trim().toLowerCase() === emailRaw) ||
            u.username.trim().toLowerCase() === emailRaw)
      )
    ) {
      return { success: false, error: `Email "${emailRaw}" is already assigned to another user.` };
    }

    const activeMasters = users.filter(
      (u) => u.role === 'ADMINISTRATOR' && u.status === 'ACTIVE'
    );
    if (
      target.role === 'ADMINISTRATOR' &&
      (role !== 'ADMINISTRATOR' || status !== 'ACTIVE') &&
      activeMasters.length <= 1
    ) {
      return {
        success: false,
        error: 'Cannot demote or deactivate the sole active Master Administrator account.',
      };
    }

    if (userId === session.user_id && (role !== 'ADMINISTRATOR' || status !== 'ACTIVE')) {
      return {
        success: false,
        error: 'You cannot demote or deactivate your own active Master Administrator session.',
      };
    }

    if (role === 'SUPERVISOR' && locationId) {
      const site = await getLocationById(locationId);
      if (!site || !isActiveSite(site)) return { success: false, error: closedSiteMessage };
    }
    let employeeId = target.employee_id;
    if (role === 'EMPLOYEE' && !employeeId) {
      const requestedEmpId = (formData.get('employee_id') as string)?.trim() || '';
      if (!requestedEmpId) {
        return {
          success: false,
          error: 'An employee profile link is required for EMPLOYEE role accounts.',
        };
      }
      employeeId = requestedEmpId;
    } else if (role !== 'EMPLOYEE') {
      employeeId = undefined;
    }

    const passwordHash = newPassword ? await hashPassword(newPassword) : target.password_hash;

    const nextEmail = emailRaw || (isValidEmail(username) ? username : undefined);

    await updateUser({
      user_id: userId,
      name,
      role,
      username,
      email: nextEmail,
      email_alerts: emailAlerts,
      password_hash: passwordHash,
      status,
      employee_id: employeeId,
    });

    if (newPassword && nextEmail) {
      const mail = buildPasswordChangedEmail({
        name,
        username,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        loginUrl: getAccountLoginUrl(),
      });
      await sendTransactionalEmail({
        to: nextEmail,
        ...mail,
        eventType: 'PASSWORD_CHANGED',
        logCallback: recordEmailLog,
      });
    }

    if (role === 'SUPERVISOR') {
      const locations = await getAllLocations();
      const previousLocations = locations.filter((l) => isActiveSite(l) && l.supervisor_id === userId);
      for (const prev of previousLocations) {
        if (prev.location_id !== locationId) {
          await assignSupervisorToLocation(prev.location_id, '');
        }
      }
      if (locationId) {
        await assignSupervisorToLocation(locationId, userId);
      }
    }

    revalidateAllPortals();
    return {
      success: true,
      user: {
        user_id: userId,
        name,
        role,
        username,
        email: nextEmail,
        email_alerts: emailAlerts,
        status,
        employee_id: employeeId,
        created_at: target.created_at,
      },
      resetPassword: newPassword || undefined,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update account.',
    };
  }
}

export async function toggleAccountStatusByAdministratorAction(
  userId: string,
  currentStatus: UserStatus
): Promise<{ success: boolean; error?: string; status?: UserStatus }> {
  try {
    const session = await requireAdministratorSession();
    const users = await getAllUsers();
    const target = users.find((u) => u.user_id === userId);
    if (!target) return { success: false, error: 'Account not found.' };

    const nextStatus: UserStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (nextStatus === 'INACTIVE') {
      if (userId === session.user_id) {
        return { success: false, error: 'You cannot deactivate your own active account.' };
      }
      if (target.role === 'ADMINISTRATOR') {
        const activeMasters = users.filter(
          (u) => u.role === 'ADMINISTRATOR' && u.status === 'ACTIVE'
        );
        if (activeMasters.length <= 1) {
          return {
            success: false,
            error: 'Cannot deactivate the sole active Master Administrator.',
          };
        }
      }
    }

    await updateUserStatus(userId, nextStatus);
    revalidateAllPortals();
    return { success: true, status: nextStatus };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update account status.',
    };
  }
}

export async function deleteAccountByAdministratorAction(
  userId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireAdministratorSession();
    if (userId === session.user_id) {
      return { success: false, error: 'You cannot delete your own active Master Administrator account.' };
    }

    const users = await getAllUsers();
    const target = users.find((u) => u.user_id === userId);
    if (!target) return { success: false, error: 'Account not found.' };

    if (target.role === 'ADMINISTRATOR') {
      const activeMasters = users.filter(
        (u) => u.role === 'ADMINISTRATOR' && u.status === 'ACTIVE'
      );
      if (activeMasters.length <= 1 && target.status === 'ACTIVE') {
        return {
          success: false,
          error: 'Cannot delete the sole active Master Administrator account.',
        };
      }
    }

    await deleteUser(userId);
    revalidateAllPortals();
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete account.',
    };
  }
}

export async function sendTestEmailByAdministratorAction(toEmail: string): Promise<{
  success: boolean;
  providerId?: string;
  error?: string;
}> {
  try {
    const session = await requireAdministratorSession();
    const cleaned = toEmail.trim().toLowerCase();
    if (!isValidEmail(cleaned)) {
      return { success: false, error: 'Enter a valid recipient email address.' };
    }
    const loginUrl = getAccountLoginUrl();
    const result = await sendTransactionalEmail({
      to: cleaned,
      subject: 'CUBIQ OPS — Email Service Test Successful',
      html: `<p>Hi,</p><p>This test email confirms your CUBIQ OPS Resend integration is active. Triggered by <strong>${session.name}</strong> (@${session.username}).</p><p><a href="${loginUrl}">Open CUBIQ OPS</a></p>`,
      text: `CUBIQ OPS Resend email integration test successful. Triggered by ${session.name} (@${session.username}). Portal: ${loginUrl}`,
      eventType: 'TEST_EMAIL',
      logCallback: recordEmailLog,
    });
    revalidatePath('/administrator');
    return { success: result.success, providerId: result.providerId, error: result.error };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to send test email.',
    };
  }
}
