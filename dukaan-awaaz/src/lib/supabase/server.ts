import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

function getSupabaseServerConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.',
    );
  }

  return { supabaseUrl, supabasePublishableKey };
}

/**
 * Creates a request-scoped Supabase Server Client.
 *
 * Next.js `cacheComponents` note:
 * Because this reads `cookies()`, any Server Component calling it must render
 * inside a `<Suspense>` boundary so the static shell can prerender safely.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { supabaseUrl, supabasePublishableKey } = getSupabaseServerConfig();

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // `setAll` throws when called from a Server Component;
          // `src/proxy.ts` handles refreshing and writing auth cookies.
        }
      },
    },
  });
}

/**
 * Verifies and returns the authenticated Supabase user for the current request
 * using `supabase.auth.getUser()` (never trusting unverified cookie payloads).
 *
 * Wrapped with React `cache()` for per-request deduplication without caching
 * auth state across different users or requests. Must be called inside a
 * `<Suspense>` boundary in Server Components when `cacheComponents` is enabled,
 * or directly inside Server Actions and Route Handlers.
 */
export const getAuthenticatedUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});

