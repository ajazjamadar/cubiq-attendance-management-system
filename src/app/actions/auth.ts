'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { User } from '@/types';
import {
  deleteUser, findUserByUsername, getAllUsers, recordEmailLog, updateUser,
} from '@/lib/db';
import { buildSessionForUser, clearSessionCookie, getSession, hashPassword, setSessionCookie, verifyPassword } from '@/lib/auth';
import { canSignIn, getAccountLoginUrl, sendLoginNotificationIfEnabled } from '@/lib/auth-workflows';
import { isRetiredMasterPassword, isValidNewPassword } from '@/lib/credential-bootstrap';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { captureError, trackEvent } from '@/lib/telemetry';
import { getPortalLogin, getPostLoginPath, getRolePortal, parsePortal } from '@/lib/roles';
import { isValidEmail } from '@/lib/validation';
import {
  buildLogoutAlertEmail, buildPasswordChangedEmail, isEmailConfigured, resolveUserEmail, sendTransactionalEmail,
} from '@/lib/email';

const invalidLogin = 'The credentials don’t match an account for this workspace.';
const passwordError = 'Use a password with at least 12 characters and no more than 72 UTF-8 bytes.';

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

function allowed(ip: string, action: string, limit: number, identity = '') {
  const windowMs = 5 * 60 * 1000;
  return checkRateLimit(`${action}:ip:${ip}`, limit, windowMs).allowed &&
    (!identity || checkRateLimit(`${action}:account:${identity.toLowerCase()}`, limit, windowMs).allowed);
}

async function reportAuthError(error: unknown, path: string) {
  await captureError({ source: 'SERVER', message: error instanceof Error ? error.message : 'Authentication request failed.', path });
}

async function finishSignIn(user: User, ip: string, target: FormDataEntryValue | null) {
  await setSessionCookie(await buildSessionForUser(user), user.password_hash);
  const login = getPortalLogin(getRolePortal(user.role));
  await Promise.allSettled([
    trackEvent({ eventType: 'login', path: login, role: user.role, metadata: user.username }),
    sendLoginNotificationIfEnabled(user, ip),
  ]);
  return { success: true as const, role: user.role, redirectUrl: getPostLoginPath(user.role, target) };
}

export async function loginAction(form: FormData) {
  const ip = getClientIdentifier();
  const username = field(form, 'username').trim();
  const password = field(form, 'password');
  const portal = parsePortal(field(form, 'portal'));
  if (!username || username.length > 160 || !password || password.length > 1024) {
    return { success: false as const, error: 'Enter your login ID and password.' };
  }
  if (!allowed(ip, 'login', 15, username)) return { success: false as const, error: 'Too many sign-in attempts. Try again in a few minutes.' };

  try {
    const user = await findUserByUsername(username);
    if (!user || getRolePortal(user.role) !== portal ||
        (portal === 'administrator' && isRetiredMasterPassword(password)) ||
        !(await verifyPassword(password, user.password_hash)) || !(await canSignIn(user))) {
      return { success: false as const, error: invalidLogin };
    }
    return await finishSignIn(user, ip, form.get('redirect'));
  } catch (error) {
    await reportAuthError(error, getPortalLogin(portal));
    return { success: false as const, error: 'Unable to sign in right now. Try again shortly.' };
  }
}

export async function updateAccountEmailSettingsAction(formData: FormData) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: 'Unauthorized: Please sign in first.' };
  }

  const emailRaw = (formData.get('email') as string)?.trim().toLowerCase() || '';
  const emailAlerts = formData.get('email_alerts') === 'true';

  if (emailRaw && !isValidEmail(emailRaw)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  const users = await getAllUsers();
  const currentUser = users.find((u) => u.user_id === session.user_id);
  if (!currentUser) {
    return { success: false, error: 'Account record not found.' };
  }

  if (
    emailRaw &&
    users.some(
      (u) =>
        u.user_id !== session.user_id &&
        ((u.email && u.email.trim().toLowerCase() === emailRaw) ||
          u.username.trim().toLowerCase() === emailRaw)
    )
  ) {
    return { success: false, error: `Email "${emailRaw}" is already linked to another account.` };
  }

  await updateUser({
    user_id: currentUser.user_id,
    email: emailRaw,
    email_alerts: emailAlerts,
  });

  const updatedUser: User = {
    ...currentUser,
    email: emailRaw || undefined,
    email_alerts: emailAlerts,
  };
  const refreshedSession = await buildSessionForUser(updatedUser);
  await setSessionCookie(refreshedSession, currentUser.password_hash);
  revalidatePath('/account');
  revalidatePath('/administrator');

  return {
    success: true,
    email: refreshedSession.email || '',
    emailAlerts: refreshedSession.email_alerts ?? true,
  };
}

export async function changeMyPasswordAction(formData: FormData) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: 'Unauthorized: Please sign in first.' };
  }

  const currentPassword = (formData.get('current_password') as string) || '';
  const newPassword = (formData.get('new_password') as string) || '';
  const confirmPassword = (formData.get('confirm_password') as string) || '';

  if (!currentPassword) {
    return { success: false, error: 'Enter your current password.' };
  }
  if (!isValidNewPassword(newPassword)) {
    return { success: false, error: passwordError };
  }
  if (newPassword !== confirmPassword) {
    return { success: false, error: 'New password and confirmation do not match.' };
  }

  const users = await getAllUsers();
  const currentUser = users.find((u) => u.user_id === session.user_id);
  if (!currentUser) {
    return { success: false, error: 'Account record not found.' };
  }

  const ok = await verifyPassword(currentPassword, currentUser.password_hash);
  if (!ok) {
    return { success: false, error: 'Current password is incorrect.' };
  }

  const nextHash = await hashPassword(newPassword);
  await updateUser({
    user_id: currentUser.user_id,
    password_hash: nextHash,
  });

  await setSessionCookie(await buildSessionForUser(currentUser), nextHash);
  const email = resolveUserEmail(currentUser);
  if (email && isEmailConfigured()) {
    const mail = buildPasswordChangedEmail({
      name: currentUser.name,
      username: currentUser.username,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      loginUrl: getAccountLoginUrl(currentUser),
    });
    await sendTransactionalEmail({
      to: email,
      ...mail,
      eventType: 'PASSWORD_CHANGED',
      logCallback: recordEmailLog,
    });
  }

  return { success: true };
}

export async function logoutAction() {
  const session = await getSession();
  try {
    if (session) {
      const users = await getAllUsers();
      const user = users.find((u) => u.user_id === session.user_id);
      if (user && user.email_alerts !== false && isEmailConfigured()) {
        const to = resolveUserEmail(user);
        if (to) {
          const mail = buildLogoutAlertEmail({
            name: user.name,
            username: user.username,
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
            loginUrl: getAccountLoginUrl(user),
          });
          await sendTransactionalEmail({
            to,
            ...mail,
            eventType: 'LOGOUT_ALERT',
            logCallback: recordEmailLog,
          });
        }
      }
      await trackEvent({
        eventType: 'logout',
        path: '/logout',
        role: session.role,
        metadata: session.username,
      });
    }
  } catch {
    // Always complete logout even if telemetry/email fails
  }

  await clearSessionCookie();
  redirect(`${getPortalLogin(session ? getRolePortal(session.role) : 'team')}?loggedOut=1`);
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

  if (currentUser.role === 'ADMINISTRATOR') {
    const activeMasters = users.filter(
      (u) => u.role === 'ADMINISTRATOR' && u.status === 'ACTIVE'
    );
    if (activeMasters.length <= 1) {
      return {
        success: false,
        error: 'Cannot delete the sole active Master Administrator account.',
      };
    }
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
