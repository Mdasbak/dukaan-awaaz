import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { CustomersDirectoryView } from '@/components/customers/customers-directory-view';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';
import { getCustomersDirectoryData } from '@/lib/customers/queries';
import { getCustomerUICopy } from '@/lib/i18n/customers';

export const metadata: Metadata = {
  title: 'Customers & Udhaar — Dukaan Awaaz',
};

type CustomersPageProps = {
  searchParams: Promise<{ action?: string }>;
};

async function CustomersContent({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  await connection();
  const [context, params] = await Promise.all([
    requireShopkeeperContext(),
    searchParams,
  ]);
  const [directory] = await Promise.all([
    getCustomersDirectoryData(context.user.id),
  ]);
  const copy = getCustomerUICopy(context.preferredLanguage);

  return (
    <ProtectedPageShell>
      <CustomersDirectoryView
        directory={directory}
        copy={copy}
        initialAction={params.action}
      />
    </ProtectedPageShell>
  );
}

export default function CustomersPage({ searchParams }: CustomersPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060B16] p-8">
          <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
            <div className="h-24 rounded-3xl bg-[#0B1324]" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-28 rounded-2xl bg-[#0B1324]" />
              <div className="h-28 rounded-2xl bg-[#0B1324]" />
            </div>
            <div className="h-72 rounded-3xl bg-[#0B1324]" />
          </div>
        </div>
      }
    >
      <CustomersContent searchParams={searchParams} />
    </Suspense>
  );
}
