import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

function getSupabasePublicConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing Supabase public environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.',
    );
  }

  return { supabaseUrl, supabasePublishableKey };
}

/**
 * Creates a Supabase client for use in Client Components (`'use client'`).
 * Never uses or references secret/service-role keys.
 */
export function createClient() {
  const { supabaseUrl, supabasePublishableKey } = getSupabasePublicConfig();

  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}

