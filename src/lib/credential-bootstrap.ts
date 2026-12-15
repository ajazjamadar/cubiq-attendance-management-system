import bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import type { User } from '@/types';
import { isValidEmail, isValidUsername } from './validation';

export const MASTER_ADMIN_USER_ID = 'USR-MASTER-1';
const ADMIN_USER_ID = 'USR-ADMIN-1';

export function isRetiredMasterPassword(password: string): boolean {
  return createHash('sha256').update(password).digest('hex') ===
    '42244909c5a936aa6e3a8b179a741654d4239d8074a193038fbb8e5327b3ece0';
}

export function isValidNewPassword(password: string): boolean {
  return password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72;
}

export function identityMatches(user: Pick<User, 'username' | 'email'>, identity: string): boolean {
  const normalized = identity.trim().toLowerCase();
  return user.username.trim().toLowerCase() === normalized || user.email?.trim().toLowerCase() === normalized;
}

export async function planCredentialBootstrap(users: User[], applied: string[]) {
  const revision = process.env.BOOTSTRAP_CREDENTIALS_REVISION?.trim() || 'v2';
  if (!/^[a-z0-9][a-z0-9_-]{0,38}$/i.test(revision)) {
    throw new Error('BOOTSTRAP_CREDENTIALS_REVISION must contain only letters, numbers, hyphens and underscores.');
  }

  const settings = [
    {
      role: 'ADMINISTRATOR' as const,
      id: MASTER_ADMIN_USER_ID,
      name: 'Master Administrator',
      prefix: 'MASTER_ADMIN',
      fallbackUsername: '',
    },
    {
      role: 'ADMIN' as const,
      id: ADMIN_USER_ID,
      name: 'Operations Admin',
      prefix: 'INITIAL_ADMIN',
      fallbackUsername: 'admin@cubiq.com',
    },
  ];

  const result: Array<{ user: User; migration: string }> = [];
  const plannedUsers = [...users];
  for (const setting of settings) {
    const migration = `credentials-${setting.role.toLowerCase()}-${revision}`;
    const password = process.env[`${setting.prefix}_PASSWORD`];
    if (!password || applied.includes(migration)) continue;

    const username = (process.env[`${setting.prefix}_USERNAME`] || setting.fallbackUsername).trim().toLowerCase();
    const email = process.env[`${setting.prefix}_EMAIL`]?.trim().toLowerCase();
    if (!isValidUsername(username) || !isValidNewPassword(password) || isRetiredMasterPassword(password) ||
        (email && !isValidEmail(email))) {
      throw new Error(`Invalid credentials for ${setting.prefix}. Check the username, email and password settings.`);
    }

    const reserved = plannedUsers.find((user) => user.user_id === setting.id);
    const matching = plannedUsers.filter((user) => user.role === setting.role);
    if (reserved && reserved.role !== setting.role) {
      throw new Error(`The reserved ${setting.role} account ID is assigned to a different role.`);
    }
    const existing = reserved || (matching.length === 1 ? matching[0] : undefined);
    if (!existing && matching.length > 1) {
      throw new Error(`Multiple ${setting.role} accounts exist and the initial account could not be identified.`);
    }
    const effectiveEmail = email || existing?.email;
    if (plannedUsers.some((user) => user.user_id !== existing?.user_id &&
      (identityMatches(user, username) || (effectiveEmail && identityMatches(user, effectiveEmail))))) {
      throw new Error(`The ${setting.prefix} username or email belongs to a different account.`);
    }

    const user: User = {
      user_id: existing?.user_id || setting.id,
      name: existing?.name || setting.name,
      role: setting.role,
      username,
      password_hash: await bcrypt.hash(password, 10),
      status: 'ACTIVE',
      email: effectiveEmail,
      email_alerts: existing?.email_alerts,
      created_at: existing?.created_at || new Date().toISOString(),
    };
    const index = plannedUsers.findIndex((item) => item.user_id === user.user_id);
    if (index < 0) plannedUsers.push(user);
    else plannedUsers[index] = user;
    result.push({ user, migration });
  }

  return result;
}
