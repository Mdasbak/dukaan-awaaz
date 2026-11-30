import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';

type ProtectedPageShellProps = {
  children: ReactNode;
};

/**
 * Verifies authentication and completed onboarding, then renders children
 * inside the responsive Dukaan Awaaz AppShell.
 *
 * Must be rendered inside a `<Suspense>` boundary for `cacheComponents: true`.
 */
export async function ProtectedPageShell({ children }: ProtectedPageShellProps) {
  const context = await requireShopkeeperContext();

  if (context.needsOnboarding) {
    redirect('/');
  }

  return (
    <AppShell
      shopName={context.shopName}
      ownerName={context.ownerName}
      userEmail={context.user.email ?? ''}
      preferredLanguage={context.preferredLanguage}
    >
      {children}
    </AppShell>
  );
}

