import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

const PUBLIC_AUTH_ROUTES = ['/login', '/signup'];
const AUTH_CALLBACK_PREFIX = '/auth/callback';

function isAuthPage(pathname: string): boolean {
  return PUBLIC_AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function isPublicAuthRoute(pathname: string): boolean {
  return (
    isAuthPage(pathname) ||
    pathname === AUTH_CALLBACK_PREFIX ||
    pathname.startsWith(`${AUTH_CALLBACK_PREFIX}/`)
  );
}

function buildRedirectResponse(
  request: NextRequest,
  destinationPath: string,
  sourceResponse: NextResponse,
): NextResponse {
  const redirectUrl = request.nextUrl.clone();
  const [pathname, search] = destinationPath.split('?');
  redirectUrl.pathname = pathname || '/';
  redirectUrl.search = search ? `?${search}` : '';

  const redirectResponse = NextResponse.redirect(redirectUrl);

  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  const cacheControl = sourceResponse.headers.get('cache-control');
  if (cacheControl) {
    redirectResponse.headers.set('cache-control', cacheControl);
  }

  return redirectResponse;
}

/**
 * Next.js 16 Proxy (`src/proxy.ts`) for Supabase session refresh and route protection.
 *
 * - Refreshes session cookies and verifies the user via `supabase.auth.getUser()`.
 * - Redirects unauthenticated visitors on protected routes to `/login`.
 * - Redirects authenticated users away from `/login` and `/signup` to `/`.
 */
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(
    supabaseUrl,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });

          if (headers) {
            Object.entries(headers).forEach(([key, value]) => {
              supabaseResponse.headers.set(key, value);
            });
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && !isPublicAuthRoute(pathname)) {
    const requestedPath = `${pathname}${search}`;
    const loginDestination =
      pathname === '/'
        ? '/login'
        : `/login?next=${encodeURIComponent(requestedPath)}`;
    return buildRedirectResponse(request, loginDestination, supabaseResponse);
  }

  if (user && isAuthPage(pathname)) {
    return buildRedirectResponse(request, '/', supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - common static asset extensions
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
