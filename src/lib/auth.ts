import { isActiveSite } from '@/lib/sites';
import { SignJWT, jwtVerify } from 'jose';
import { createHmac } from 'crypto';
import { cache } from 'react';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import type { AuthSession, User, UserRole } from '@/types';
import { getAllEmployees, getAllLocations, getUserById } from '@/lib/db';
import { USER_ROLES } from '@/lib/roles';

export const COOKIE_NAME = 'cubic_auth_token';

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Hash password with bcrypt
 */
export async function hashPassword(plainText: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainText, salt);
}

/**
 * Compare password
 */
export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plainText, hash);
  } catch {
    return false;
  }
}

function credentialFingerprint(passwordHash: string): string {
  return createHmac('sha256', getSecretKey()).update(passwordHash).digest('base64url');
}

export async function buildSessionForUser(user: User): Promise<AuthSession> {
  const site = user.role === 'SUPERVISOR'
    ? (await getAllLocations()).find((location) => location.supervisor_id === user.user_id && isActiveSite(location))
    : undefined;
  return {
    user_id: user.user_id,
    name: user.name,
    username: user.username,
    email: user.email,
    email_alerts: user.email_alerts ?? true,
    role: user.role,
    employee_id: user.employee_id,
    assigned_location_id: site?.location_id,
    assigned_location_name: site?.location_name,
  };
}

export async function signSessionToken(session: AuthSession, passwordHash: string): Promise<string> {
  return new SignJWT({ ...session, credential: credentialFingerprint(passwordHash) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

/**
 * Verify JWT token
 */
async function verifySessionToken(token: string): Promise<{ session: AuthSession; credential: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ['HS256'] });
    if (
      typeof payload.user_id !== 'string' ||
      typeof payload.name !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.credential !== 'string' ||
      typeof payload.role !== 'string' ||
      !USER_ROLES.includes(payload.role as UserRole)
    ) {
      return null;
    }

    return {
      credential: payload.credential,
      session: {
        user_id: payload.user_id,
        name: payload.name,
        username: payload.username,
        email: typeof payload.email === 'string' ? payload.email : undefined,
        email_alerts: typeof payload.email_alerts === 'boolean' ? payload.email_alerts : undefined,
        role: payload.role as UserRole,
        employee_id: typeof payload.employee_id === 'string' ? payload.employee_id : undefined,
        assigned_location_id: typeof payload.assigned_location_id === 'string' ? payload.assigned_location_id : undefined,
        assigned_location_name: typeof payload.assigned_location_name === 'string' ? payload.assigned_location_name : undefined,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Read current session from cookies
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const verified = await verifySessionToken(token);
    if (!verified) return null;
    const tokenSession = verified.session;

    const user = await getUserById(tokenSession.user_id);
    if (!user || user.status !== 'ACTIVE' || user.role !== tokenSession.role || user.username !== tokenSession.username ||
        verified.credential !== credentialFingerprint(user.password_hash)) return null;
    let name = user.name;
    if (user.role === 'EMPLOYEE') {
      if (!user.employee_id || user.employee_id !== tokenSession.employee_id) return null;
      const employee = (await getAllEmployees()).find(
        (candidate) => candidate.employee_id === user.employee_id
      );
      if (!employee || employee.status !== 'ACTIVE') return null;
      name = employee.name;
    }

    return {
      ...tokenSession,
      name,
      username: user.username,
      email: user.email,
      email_alerts: user.email_alerts,
      employee_id: user.employee_id,
    };
  } catch {
    return null;
  }
});

/**
 * Set session cookie
 */
export async function setSessionCookie(session: AuthSession, passwordHash: string) {
  const token = await signSessionToken(session, passwordHash);
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

/**
 * Remove session cookie
 */
export async function clearSessionCookie() {
  const cookieStore = cookies();
  cookieStore.delete(COOKIE_NAME);
}
