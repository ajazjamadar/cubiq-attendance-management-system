import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { AuthSession, UserRole } from '@/types';
import { getAllEmployees, getUserById } from '@/lib/db';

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

/**
 * Sign JWT token for user session
 */
export async function signSessionToken(session: AuthSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

const USER_ROLES: UserRole[] = ['ADMIN', 'SUPERVISOR', 'EMPLOYEE'];

/**
 * Verify JWT token
 */
export async function verifySessionToken(token: string): Promise<AuthSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.user_id !== 'string' ||
      typeof payload.name !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.role !== 'string' ||
      !USER_ROLES.includes(payload.role as UserRole)
    ) {
      return null;
    }

    return {
      user_id: payload.user_id,
      name: payload.name,
      username: payload.username,
      role: payload.role as UserRole,
      employee_id: typeof payload.employee_id === 'string' ? payload.employee_id : undefined,
      assigned_location_id:
        typeof payload.assigned_location_id === 'string'
          ? payload.assigned_location_id
          : undefined,
      assigned_location_name:
        typeof payload.assigned_location_name === 'string'
          ? payload.assigned_location_name
          : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Read current session from cookies
 */
export async function getSession(): Promise<AuthSession | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const tokenSession = await verifySessionToken(token);
    if (!tokenSession) return null;

    const user = await getUserById(tokenSession.user_id);
    if (!user || user.status !== 'ACTIVE' || user.role !== tokenSession.role) return null;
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
      employee_id: user.employee_id,
    };
  } catch {
    return null;
  }
}

/**
 * Set session cookie
 */
export async function setSessionCookie(session: AuthSession) {
  const token = await signSessionToken(session);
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
