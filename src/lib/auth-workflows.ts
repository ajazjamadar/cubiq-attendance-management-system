import type { User } from '@/types';
import { getAllEmployees, recordEmailLog } from '@/lib/db';
import { getPortalLogin, getRolePortal, formatRoleLabel } from '@/lib/roles';
import { buildLoginAlertEmail, isEmailConfigured, resolveAppBaseUrl, resolveUserEmail, sendTransactionalEmail } from '@/lib/email';

export async function canSignIn(user: User): Promise<boolean> {
  if (user.status !== 'ACTIVE') return false;
  return user.role !== 'EMPLOYEE' || (await getAllEmployees())
    .some((employee) => employee.employee_id === user.employee_id && employee.status === 'ACTIVE');
}

export async function sendLoginNotificationIfEnabled(
  user: User,
  ip: string
) {
  if (!isEmailConfigured()) return;
  const to = resolveUserEmail(user);
  if (!to || user.email_alerts === false) return;
  const baseUrl = resolveAppBaseUrl();
  const payload = buildLoginAlertEmail({
    name: user.name,
    username: user.username,
    roleLabel: formatRoleLabel(user.role),
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    ip,
    signInUrl: baseUrl + getPortalLogin(getRolePortal(user.role)),
  });
  await sendTransactionalEmail({
    to,
    ...payload,
    eventType: 'LOGIN_ALERT',
    logCallback: recordEmailLog,
  });
}

export function getAccountLoginUrl(user: User): string {
  return resolveAppBaseUrl() + getPortalLogin(getRolePortal(user.role));
}
