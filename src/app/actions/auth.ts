'use server';

import {
  findUserByUsername,
  getAllLocations,
  getAllUsers,
  getAllEmployees,
  deleteUser,
} from '@/lib/db';
import { verifyPassword, setSessionCookie, clearSessionCookie, getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AuthSession } from '@/types';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { trackEvent, captureError } from '@/lib/telemetry';

export async function loginAction(formData: FormData) {
  const ip = getClientIdentifier();
  const rl = checkRateLimit(`login:${ip}`, 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many login attempts. Please wait ${rl.retryAfterSeconds} seconds before trying again.`,
    };
  }

  const username = (formData.get('username') as string)?.trim();
  const password = formData.get('password') as string;

  if (!username || !password) {
    return { success: false, error: 'Please enter both username/email and password.' };
  }

  if (username.length < 2) {
    return { success: false, error: 'Username must be at least 2 characters.' };
  }

  try {
    const user = await findUserByUsername(username);
    if (!user) {
      return { success: false, error: 'Invalid username or password. Please verify your credentials.' };
    }

    if (user.status === 'INACTIVE') {
      return {
        success: false,
        error: 'This account has been deactivated. Contact an administrator to reactivate access.',
      };
    }

    if (!['ADMIN', 'SUPERVISOR', 'EMPLOYEE'].includes(user.role)) {
      return { success: false, error: 'This account has an unsupported access role.' };
    }

    if (user.role === 'EMPLOYEE') {
      const employee = user.employee_id
        ? (await getAllEmployees()).find((item) => item.employee_id === user.employee_id)
        : null;
      if (!employee || employee.status !== 'ACTIVE') {
        return {
          success: false,
          error: 'This employee account is not linked to an active employee record.',
        };
      }
    }

    const isMatch = await verifyPassword(password, user.password_hash);
    if (!isMatch) {
      return { success: false, error: 'Invalid username or password. Please check your password.' };
    }

    let assignedLocationId: string | undefined;
    let assignedLocationName: string | undefined;

    if (user.role === 'SUPERVISOR') {
      const locations = await getAllLocations();
      const assignedLoc = locations.find((l) => l.supervisor_id === user.user_id);
      if (assignedLoc) {
        assignedLocationId = assignedLoc.location_id;
        assignedLocationName = assignedLoc.location_name;
      }
    }

    const session: AuthSession = {
      user_id: user.user_id,
      name: user.name,
      username: user.username,
      role: user.role,
      employee_id: user.employee_id,
      assigned_location_id: assignedLocationId,
      assigned_location_name: assignedLocationName,
    };

    await setSessionCookie(session);
    await trackEvent({
      eventType: 'login',
      path: '/login',
      role: user.role,
      metadata: user.username,
    });

    return {
      success: true,
      role: user.role,
      redirectUrl:
        user.role === 'ADMIN'
          ? '/admin'
          : user.role === 'EMPLOYEE'
          ? '/employee'
          : '/supervisor',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unexpected authentication failure.';
    await captureError({ source: 'SERVER', message: msg, path: '/login' });
    return { success: false, error: 'Unable to sign in right now. Please try again shortly.' };
  }
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect('/login');
}

export async function getCurrentSession() {
  return await getSession();
}

export async function deleteMyAccountAction(formData: FormData) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: 'You must be signed in to delete your account.' };
  }

  const password = (formData.get('password') as string) || '';
  const confirmText = (formData.get('confirm') as string)?.trim() || '';

  if (confirmText !== 'DELETE') {
    return { success: false, error: 'Please type DELETE in uppercase to confirm account deletion.' };
  }

  if (!password) {
    return { success: false, error: 'Please enter your current password to verify ownership.' };
  }

  const users = await getAllUsers();
  const currentUser = users.find((u) => u.user_id === session.user_id);
  if (!currentUser) {
    return { success: false, error: 'Account record could not be located.' };
  }

  const passwordOk = await verifyPassword(password, currentUser.password_hash);
  if (!passwordOk) {
    return { success: false, error: 'Incorrect password. Account deletion canceled.' };
  }

  if (currentUser.role === 'ADMIN') {
    const activeAdmins = users.filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE');
    if (activeAdmins.length <= 1) {
      return {
        success: false,
        error: 'Cannot delete the sole active Administrator account. Create another admin first.',
      };
    }
  }

  await deleteUser(currentUser.user_id);
  await clearSessionCookie();

  return { success: true };
}
