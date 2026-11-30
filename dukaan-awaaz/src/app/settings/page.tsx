import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Settings } from 'lucide-react';
import { OnboardingForm } from '@/components/auth/onboarding-form';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';

export const metadata: Metadata = {
  title: 'Settings — Dukaan Awaaz',
};

async function SettingsContent() {
  await connection();
  const context = await requireShopkeeperContext();

  return (
    <ProtectedPageShell>
      <div className="space-y-6">
        <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-6 shadow-xl shadow-black/30 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">
                Shop Profile &amp; Language Settings
              </h1>
              <p className="text-xs text-slate-400">
                Manage your kirana shop name and Tamil / English language preference.
              </p>
            </div>
          </div>

          <OnboardingForm
            initialShopName={context.shopName}
            initialLanguage={context.preferredLanguage}
            isOnboarding={false}
          />
        </section>
      </div>
    </ProtectedPageShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060B16] p-8">
          <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-3xl bg-[#0B1324]" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

