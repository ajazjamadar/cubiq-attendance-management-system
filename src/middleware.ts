import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import type { UserRole } from '@/types';
import { USER_ROLES, canAccessWorkspace, classifyPath, getPortalLogin, getRoleHome } from '@/lib/roles';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/adminstrator' || pathname.startsWith('/adminstrator/')) {
    const canonical = request.nextUrl.clone();
    canonical.pathname = pathname.replace('/adminstrator', '/administrator');
    return NextResponse.redirect(canonical, 308);
  }

  const workspace = classifyPath(pathname);
  if (!workspace) return NextResponse.next();

  const token = request.cookies.get('cubic_auth_token')?.value;
  let role: UserRole | undefined;
  try {
    const secret = process.env.JWT_SECRET;
    if (token && secret && secret.length >= 32) {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'] });
      if (typeof payload.credential === 'string' && USER_ROLES.includes(payload.role as UserRole)) {
        role = payload.role as UserRole;
      }
    }
  } catch {
    // A missing or invalid session goes to the workspace sign-in page.
  }

  if (!role) {
    const portal = workspace === 'administrator' || workspace === 'admin' ? workspace : 'team';
    const url = new URL(getPortalLogin(portal), request.url);
    url.searchParams.set('redirect', pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (!canAccessWorkspace(role, workspace)) {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/administrator/:path*', '/adminstrator/:path*', '/supervisor/:path*', '/employee/:path*', '/account/:path*'],
};
