import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';
import { TransactionsRegisterView } from '@/components/transactions/transactions-register-view';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';
import { getTransactionsRegisterData } from '@/lib/transactions/queries';

export const metadata: Metadata = {
  title: 'Transactions — Dukaan Awaaz',
};

type TransactionsSearchParams = {
  action?: string;
  from?: string;
  to?: string;
  type?: string;
  method?: string;
};

type TransactionsPageProps = {
  searchParams: Promise<TransactionsSearchParams>;
};

const ACTION_LABELS: Record<string, string> = {
  sale: 'Add Sale',
  expense: 'Add Expense',
};

function TransactionsSkeleton() {
  return (
    <div className="min-h-screen bg-[#060B16] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="h-28 rounded-3xl bg-[#0B1324]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-28 rounded-2xl bg-[#0B1324]" />
          <div className="h-28 rounded-2xl bg-[#0B1324]" />
          <div className="h-28 rounded-2xl bg-[#0B1324]" />
          <div className="h-28 rounded-2xl bg-[#0B1324]" />
        </div>
        <div className="h-32 rounded-3xl bg-[#0B1324]" />
        <div className="h-72 rounded-3xl bg-[#0B1324]" />
      </div>
    </div>
  );
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: Promise<TransactionsSearchParams>;
}) {
  await connection();
  const [context, params] = await Promise.all([
    requireShopkeeperContext(),
    searchParams,
  ]);

  const register = await getTransactionsRegisterData(context.user.id, {
    from: params.from,
    to: params.to,
    type: params.type,
    method: params.method,
  });

  const requestedActionLabel = params.action
    ? ACTION_LABELS[params.action]
    : undefined;

  const filterKey = [
    register.appliedFilters.from,
    register.appliedFilters.to,
    register.appliedFilters.type,
    register.appliedFilters.method,
  ].join('|');

  return (
    <ProtectedPageShell>
      <TransactionsRegisterView
        key={filterKey}
        register={register}
        requestedActionLabel={requestedActionLabel}
      />
    </ProtectedPageShell>
  );
}

export default function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
  return (
    <Suspense fallback={<TransactionsSkeleton />}>
      <TransactionsContent searchParams={searchParams} />
    </Suspense>
  );
}
