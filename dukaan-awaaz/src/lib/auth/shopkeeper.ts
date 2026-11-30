import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import type { LanguagePreference } from '@/lib/validators/auth';

export type ShopkeeperContext = {
  user: User;
  ownerName: string;
  shopName: string;
  metadataShopName: string;
  preferredLanguage: LanguagePreference;
  needsOnboarding: boolean;
};

export function normalizeLanguagePreference(
  value: string | null | undefined,
): LanguagePreference {
  if (value === 'ta' || value === 'both' || value === 'en') {
    return value;
  }
  return 'en';
}

export function formatLanguageLabel(language: LanguagePreference): string {
  switch (language) {
    case 'ta':
      return 'தமிழ் (Tamil)';
    case 'both':
      return 'தமிழ் + English';
    default:
      return 'English';
  }
}

/**
 * Loads the verified authenticated user and their `profiles` record.
 * Redirects to `/login` when unauthenticated.
 *
 * Next.js `cacheComponents` note: Must be invoked inside a `<Suspense>` boundary
 * in Server Components because it reads request cookies.
 */
export const requireShopkeeperContext = cache(
  async (): Promise<ShopkeeperContext> => {
    const user = await getAuthenticatedUser();
    if (!user) {
      redirect('/login');
    }

    const supabase = await createClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    const metadataFullName =
      typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name.trim()
        : '';
    const metadataShopName =
      typeof user.user_metadata?.shop_name === 'string'
        ? user.user_metadata.shop_name.trim()
        : '';

    const rawProfile = profile as Record<string, unknown> | null;
    const profileFullName =
      typeof rawProfile?.full_name === 'string'
        ? rawProfile.full_name.trim()
        : '';
    const profileOwnerName =
      typeof rawProfile?.owner_name === 'string'
        ? rawProfile.owner_name.trim()
        : '';

    const shopName =
      typeof rawProfile?.shop_name === 'string'
        ? rawProfile.shop_name.trim()
        : '';

    const ownerName =
      profileOwnerName ||
      profileFullName ||
      metadataFullName ||
      user.email?.split('@')[0] ||
      'Shopkeeper';

    const preferredLanguage = normalizeLanguagePreference(
      typeof rawProfile?.preferred_language === 'string'
        ? rawProfile.preferred_language
        : null,
    );

    return {
      user,
      ownerName,
      shopName,
      metadataShopName,
      preferredLanguage,
      needsOnboarding: shopName.length === 0,
    };
  },
);

