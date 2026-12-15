import type { UserRole } from '@/types';

export const USER_ROLES: UserRole[] = [
  'ADMINISTRATOR',
  'ADMIN',
  'SUPERVISOR',
  'EMPLOYEE',
];

export type Portal = 'team' | 'admin' | 'administrator';

export function parsePortal(value: unknown): Portal {
  return value === 'admin' || value === 'administrator' ? value : 'team';
}

export function getRolePortal(role: UserRole): Portal {
  if (role === 'ADMINISTRATOR') return 'administrator';
  if (role === 'ADMIN') return 'admin';
  return 'team';
}

export function getPortalLogin(portal: Portal): string {
  if (portal === 'administrator') return '/administrator-login';
  if (portal === 'admin') return '/admin-login';
  return '/login';
}

export function classifyPath(pathname: string): 'administrator' | 'admin' | 'supervisor' | 'employee' | 'account' | undefined {
  return (['administrator', 'admin', 'supervisor', 'employee', 'account'] as const)
    .find((route) => pathname === `/${route}` || pathname.startsWith(`/${route}/`));
}

export function canAccessWorkspace(role: UserRole, workspace: ReturnType<typeof classifyPath>): boolean {
  if (workspace === 'administrator') return role === 'ADMINISTRATOR';
  if (workspace === 'admin') return isAdminOrHigher(role);
  if (workspace === 'supervisor') return role === 'SUPERVISOR' || isAdminOrHigher(role);
  if (workspace === 'employee') return role === 'EMPLOYEE';
  return workspace === 'account';
}

export function getPostLoginPath(role: UserRole, target: FormDataEntryValue | null): string {
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') && !/[\\\s]/.test(target)) {
    try {
      const relative = new URL(target, 'https://cubiq.invalid');
      if (
        relative.origin === 'https://cubiq.invalid' &&
        canAccessWorkspace(role, classifyPath(relative.pathname))
      ) return relative.pathname + relative.search;
    } catch {
      // Fall back to the role home page.
    }
  }
  return getRoleHome(role);
}

export function isAdministrator(role?: string | null): boolean {
  return role === 'ADMINISTRATOR';
}

export function isAdminOrHigher(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'ADMINISTRATOR';
}

export function canManageCredentials(actor: UserRole, target: UserRole): boolean {
  return actor === 'ADMINISTRATOR' ||
    (actor === 'ADMIN' && (target === 'EMPLOYEE' || target === 'SUPERVISOR'));
}

export function getRoleHome(role: UserRole): string {
  if (role === 'ADMINISTRATOR') return '/administrator';
  if (role === 'ADMIN') return '/admin';
  return role === 'EMPLOYEE' ? '/employee' : '/supervisor';
}

export function formatRoleLabel(role: UserRole): string {
  if (role === 'ADMINISTRATOR') return 'Master Administrator';
  if (role === 'ADMIN') return 'Admin';
  if (role === 'SUPERVISOR') return 'Supervisor';
  return 'Employee';
}
