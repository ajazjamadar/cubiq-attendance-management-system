import type { User } from '@/types';
import { getAllEmployees, recordEmailLog } from '@/lib/db';
import { SIGN_IN_PATH, USER_ROLES, formatRoleLabel } from '@/lib/roles';
import { buildLoginAlertEmail, isEmailConfigured, resolveAppBaseUrl, resolveUserEmail, sendTransactionalEmail } from '@/lib/email';

export async function canSignIn(user: User): Promise<boolean> {
  if (user.status !== 'ACTIVE' || !USER_ROLES.includes(user.role)) return false;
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
  const payload = buildLoginAlertEmail({
    name: user.name,
    username: user.username,
    roleLabel: formatRoleLabel(user.role),
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    ip,
    signInUrl: getAccountLoginUrl(),
  });
  await sendTransactionalEmail({
    to,
    ...payload,
    eventType: 'LOGIN_ALERT',
    logCallback: recordEmailLog,
  });
}

export function getAccountLoginUrl(): string {
  return resolveAppBaseUrl() + SIGN_IN_PATH;
}
