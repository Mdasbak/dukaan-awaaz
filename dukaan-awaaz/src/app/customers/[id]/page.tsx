import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { CustomerDetailView } from '@/components/customers/customer-detail-view';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';
import { getCustomerDetailData } from '@/lib/customers/queries';
import { getCustomerUICopy } from '@/lib/i18n/customers';

export const metadata: Metadata = {
  title: 'Customer Ledger — Dukaan Awaaz',
};

type CustomerDetailPageProps = {
  params: Promise<{ id: string }>;
};

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [context, { id }] = await Promise.all([
    requireShopkeeperContext(),
    params,
  ]);
  const detail = await getCustomerDetailData(context.user.id, id);

  if (detail.status === 'not_found') {
    notFound();
  }

  const copy = getCustomerUICopy(context.preferredLanguage);

  if (detail.status === 'error') {
    return (
      <ProtectedPageShell>
        <div className="space-y-4">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Customers</span>
          </Link>
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-4 text-sm text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <span>{detail.message}</span>
          </div>
        </div>
      </ProtectedPageShell>
    );
  }

  return (
    <ProtectedPageShell>
      <CustomerDetailView
        customer={detail.customer}
        balance={detail.balance}
        creditSales={detail.creditSales}
        repayments={detail.repayments}
        chronologicalHistory={detail.chronologicalHistory}
        hasFinancialRecords={detail.hasFinancialRecords}
        copy={copy}
      />
    </ProtectedPageShell>
  );
}

export default function CustomerDetailPage({
  params,
}: CustomerDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060B16] p-8">
          <div className="mx-auto max-w-5xl space-y-6 animate-pulse">
            <div className="h-28 rounded-3xl bg-[#0B1324]" />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="h-28 rounded-2xl bg-[#0B1324]" />
              <div className="h-28 rounded-2xl bg-[#0B1324]" />
              <div className="h-28 rounded-2xl bg-[#0B1324]" />
            </div>
            <div className="h-72 rounded-3xl bg-[#0B1324]" />
          </div>
        </div>
      }
    >
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}

