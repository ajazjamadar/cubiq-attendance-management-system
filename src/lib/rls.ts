import { getSession } from './auth';
import { getAllLocations, getAllEmployees } from './db';
import { AuthSession } from '@/types';
import { redirect } from 'next/navigation';
import { canAccessWorkspace, getRoleHome, isAdminOrHigher } from './roles';

export async function requireWorkspacePage(workspace: 'admin' | 'administrator' | 'supervisor' | 'employee'): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    redirect(workspace === 'admin' ? '/admin-login' : workspace === 'administrator' ? '/administrator-login' : '/login');
  }
  if (!canAccessWorkspace(session.role, workspace)) redirect(getRoleHome(session.role));
  return session;
}

/**
 * Row-Level Security (RLS) Authorization Guards.
 * Enforces role and site-level access boundaries on server actions and queries.
 */

export async function requireAuthSession(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized: Please sign in to perform this action.');
  }
  return session;
}

export async function requireAdministratorSession(): Promise<AuthSession> {
  const session = await requireAuthSession();
  if (session.role !== 'ADMINISTRATOR') {
    throw new Error('Forbidden: Master Administrator privileges are required.');
  }
  return session;
}

export async function requireAdminSession(): Promise<AuthSession> {
  const session = await requireAuthSession();
  if (!isAdminOrHigher(session.role)) {
    throw new Error('Forbidden: Administrator privileges are required.');
  }
  return session;
}

export async function requireAdminOrSupervisorSession(): Promise<AuthSession> {
  const session = await requireAuthSession();
  if (!isAdminOrHigher(session.role) && session.role !== 'SUPERVISOR') {
    throw new Error('Forbidden: Administrator or supervisor access is required.');
  }
  return session;
}

export async function requireEmployeeSession(): Promise<AuthSession> {
  const session = await requireAuthSession();
  if (session.role !== 'EMPLOYEE' || !session.employee_id) {
    throw new Error('Forbidden: Employee portal access is required.');
  }
  return session;
}

/**
 * Resolves the authoritative assigned location ID for a supervisor from the database
 * (preventing stale/tampered client location IDs from bypassing row-level ownership).
 */
export async function getAuthorizedLocationIds(session: AuthSession): Promise<string[] | 'ALL'> {
  if (isAdminOrHigher(session.role)) return 'ALL';
  if (session.role === 'EMPLOYEE') {
    if (!session.employee_id) return [];
    const employee = (await getAllEmployees()).find(
      (candidate) => candidate.employee_id === session.employee_id
    );
    return employee?.status === 'ACTIVE' ? [employee.location_id] : [];
  }
  const locations = await getAllLocations();
  const owned = locations
    .filter((l) => l.supervisor_id === session.user_id)
    .map((l) => l.location_id);
  return owned;
}

export async function assertCanAccessLocation(session: AuthSession, locationId: string): Promise<void> {
  if (isAdminOrHigher(session.role)) return;
  const allowed = await getAuthorizedLocationIds(session);
  if (allowed !== 'ALL' && !allowed.includes(locationId)) {
    throw new Error('Row-Level Security: You do not have access to this site location.');
  }
}

export async function assertCanAccessEmployee(session: AuthSession, employeeId: string): Promise<void> {
  if (isAdminOrHigher(session.role)) return;
  if (session.role === 'EMPLOYEE' && session.employee_id !== employeeId) {
    throw new Error('Forbidden: You can only access your own employee record.');
  }
  const employees = await getAllEmployees();
  const emp = employees.find((e) => e.employee_id === employeeId);
  if (!emp) {
    throw new Error('Employee record not found.');
  }
  await assertCanAccessLocation(session, emp.location_id);
}
