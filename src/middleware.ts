import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import type { UserRole } from '@/types';

const COOKIE_NAME = 'cubic_auth_token';
const USER_ROLES: UserRole[] = ['ADMIN', 'SUPERVISOR', 'EMPLOYEE'];

function getRoleHome(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  return role === 'EMPLOYEE' ? '/employee' : '/supervisor';
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Static, public legal pages, and API routes (APIs enforce their own auth/API-key/rate-limit)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname === '/privacy' ||
    pathname === '/terms' ||
    pathname.includes('.') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  let session: { role: UserRole } | null = null;

  if (token) {
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret || secret.length < 32) throw new Error('JWT_SECRET is not configured.');
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
      if (typeof payload.role === 'string' && USER_ROLES.includes(payload.role as UserRole)) {
        session = { role: payload.role as UserRole };
      }
    } catch {
      session = null;
    }
  }

  // Public landing page & legal routes
  if (pathname === '/') {
    return NextResponse.next();
  }

  // Handle Login Page
  if (pathname === '/login') {
    return NextResponse.next();
  }

  // Admin Routes Protection
  if (pathname.startsWith('/admin')) {
    if (!session) {
      const url = new URL('/login', request.url);
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
    if (session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRoleHome(session.role), request.url));
    }
    return NextResponse.next();
  }

  // Supervisor Routes Protection
  if (pathname.startsWith('/supervisor')) {
    if (!session) {
      const url = new URL('/login', request.url);
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
    // Both SUPERVISOR and ADMIN can access supervisor tools if needed
    if (session.role !== 'SUPERVISOR' && session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRoleHome(session.role), request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/employee')) {
    if (!session) {
      const url = new URL('/login', request.url);
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
    if (session.role !== 'EMPLOYEE') {
      return NextResponse.redirect(new URL(getRoleHome(session.role), request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
