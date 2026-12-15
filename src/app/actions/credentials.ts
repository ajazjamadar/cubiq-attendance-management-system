'use server';

import { randomBytes } from 'crypto';
import { revalidatePath } from 'next/cache';
import { hashPassword } from '@/lib/auth';
import { identityMatches, isRetiredMasterPassword, isValidNewPassword } from '@/lib/credential-bootstrap';
import { getAllUsers, rotateUserCredentials } from '@/lib/db';
import { requireAdminSession } from '@/lib/rls';
import { canManageCredentials, getPortalLogin, getRolePortal } from '@/lib/roles';
import { isValidUsername } from '@/lib/validation';

export async function resetManagedCredentials(form: FormData) {
  try {
    const session = await requireAdminSession();
    const id = form.get('user_id');
    const login = form.get('username');
    const custom = form.get('password');
    if (typeof id !== 'string' || typeof login !== 'string' || typeof custom !== 'string') {
      return { success: false as const, error: 'Enter a valid login ID and password.' };
    }
    const username = login.trim().toLowerCase();
    if (!isValidUsername(username)) {
      return { success: false as const, error: 'Use 3–64 letters, numbers, periods, underscores, @ signs or hyphens for the login ID.' };
    }
    const password = custom || randomBytes(18).toString('base64url');
    if (!isValidNewPassword(password) || isRetiredMasterPassword(password)) {
      return { success: false as const, error: 'Use a new password of at least 12 characters and no more than 72 UTF-8 bytes.' };
    }

    const users = await getAllUsers();
    const target = users.find((user) => user.user_id === id);
    if (!target || !canManageCredentials(session.role, target.role)) {
      return { success: false as const, error: 'This account is outside your credential management permissions.' };
    }
    if (users.some((user) => user.user_id !== id && identityMatches(user, username))) {
      return { success: false as const, error: 'This login ID is already assigned.' };
    }
    const changed = await rotateUserCredentials(session.user_id, target, username, await hashPassword(password));
    if (!changed) {
      return { success: false as const, error: 'The account or login ID changed. Refresh and try again.' };
    }

    const self = session.user_id === id;
    if (!self) {
      revalidatePath('/admin/accounts');
      revalidatePath('/administrator');
      revalidatePath('/admin/supervisors');
    }
    return {
      success: true as const,
      username,
      password,
      signIn: getPortalLogin(getRolePortal(target.role)),
      self,
    };
  } catch {
    return { success: false as const, error: 'Unable to reset these credentials. Check your access and try again.' };
  }
}
