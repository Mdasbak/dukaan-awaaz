'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  HandCoins,
  Phone,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CustomerForm } from '@/components/customers/customer-form';
import {
  RepaymentForm,
  type RepaymentCustomerOption,
} from '@/components/customers/repayment-form';
import type { CustomersDirectoryResult } from '@/lib/customers/queries';
import { formatKolkataDate } from '@/lib/date';
import { formatIndianNumber, formatINR } from '@/lib/format';
import type { CustomerUICopy } from '@/lib/i18n/customers';

type CustomersDirectoryViewProps = {
  directory: CustomersDirectoryResult;
  copy: CustomerUICopy;
  initialAction?: string;
};

export function CustomersDirectoryView({
  directory,
  copy,
  initialAction,
}: CustomersDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activePanel, setActivePanel] = useState<'none' | 'add' | 'repay'>(
    initialAction === 'new'
      ? 'add'
      : initialAction === 'repayment'
        ? 'repay'
        : 'none',
  );
  const [repayCustomerId, setRepayCustomerId] = useState<string | undefined>(
    undefined,
  );

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return directory.customers;
    return directory.customers.filter((customer) => {
      const nameMatch = customer.name.toLowerCase().includes(query);
      const phoneMatch = (customer.phone ?? '').toLowerCase().includes(query);
      return nameMatch || phoneMatch;
    });
  }, [directory.customers, searchQuery]);

  const repaymentOptions: RepaymentCustomerOption[] = useMemo(
    () =>
      directory.customers.map((c) => ({
        id: c.id,
        name: c.name,
        outstanding: c.outstanding,
        isInconsistent: c.isInconsistent,
      })),
    [directory.customers],
  );

  const openRepayFor = (customerId?: string) => {
    setRepayCustomerId(customerId);
    setActivePanel('repay');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              {copy.pageTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-400">{copy.pageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setActivePanel((prev) => (prev === 'add' ? 'none' : 'add'))
              }
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <UserPlus className="h-4 w-4" />
              <span>{copy.addCustomer}</span>
            </button>
            <button
              type="button"
              onClick={() => openRepayFor(undefined)}
              disabled={directory.customers.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <HandCoins className="h-4 w-4 text-amber-400" />
              <span>{copy.recordRepayment}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Error State */}
      {directory.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{directory.error}</span>
        </div>
      ) : null}

      {/* Inconsistent Balance Warning */}
      {directory.summary && directory.summary.inconsistentCount > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            {copy.inconsistentWarningTitle}:{' '}
            {directory.summary.inconsistentCount} customer(s) have repayments
            exceeding recorded credit sales. Inspect those customer ledgers to
            review missing credit entries.
          </span>
        </div>
      ) : null}

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {copy.totalCustomers}
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white">
            {directory.summary
              ? formatIndianNumber(directory.summary.totalCustomers, 0)
              : 'Unavailable'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {copy.totalOutstanding}
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/25">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-sky-300">
            {directory.summary
              ? formatINR(directory.summary.totalOutstandingCredit)
              : 'Unavailable'}
          </p>
        </div>
      </section>

      {/* Collapsible Add Customer Panel */}
      {activePanel === 'add' ? (
        <section className="rounded-3xl border border-emerald-500/30 bg-[#0B1324] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                {copy.addCustomer}
              </h2>
              <p className="text-xs text-slate-400">
                Save a new customer to track their udhaar ledger.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close add customer form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <CustomerForm
            mode="create"
            copy={copy}
            onSuccess={() => setActivePanel('none')}
            onCancel={() => setActivePanel('none')}
          />
        </section>
      ) : null}

      {/* Collapsible Record Repayment Panel */}
      {activePanel === 'repay' ? (
        <section className="rounded-3xl border border-amber-500/30 bg-[#0B1324] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                {copy.recordRepayment}
              </h2>
              <p className="text-xs text-slate-400">
                Repayments reduce outstanding udhaar without counting as new
                sales.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close repayment form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <RepaymentForm
            key={repayCustomerId ?? 'selector'}
            copy={copy}
            customers={repaymentOptions}
            lockedCustomerId={repayCustomerId}
            onSuccess={() => setActivePanel('none')}
            onCancel={() => setActivePanel('none')}
          />
        </section>
      ) : null}

      {/* Search & Directory List */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>
          <p className="text-xs text-slate-400">
            Showing {filteredCustomers.length} of {directory.customers.length}{' '}
            customer(s)
          </p>
        </div>

        {directory.error ? null : directory.customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800 text-emerald-400">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">
              {copy.emptyCustomersTitle}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-400">
              {copy.emptyCustomersBody}
            </p>
            <button
              type="button"
              onClick={() => setActivePanel('add')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <UserPlus className="h-4 w-4" />
              <span>{copy.addCustomer}</span>
            </button>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-10 text-center text-xs text-slate-400">
            {copy.noSearchMatches}
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filteredCustomers.map((customer) => (
                <div
                  key={customer.id}
                  className="rounded-2xl border border-slate-800/90 bg-[#060B16]/75 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="block truncate text-sm font-semibold text-white hover:text-emerald-300"
                      >
                        {customer.name}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                        <Phone className="h-3 w-3" />
                        <span>{customer.phone ?? 'No phone'}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-mono text-sm font-semibold ${
                          customer.isInconsistent
                            ? 'text-rose-400'
                            : customer.outstanding > 0
                              ? 'text-sky-300'
                              : 'text-emerald-400'
                        }`}
                      >
                        {formatINR(customer.outstanding)}
                      </p>
                      {customer.isInconsistent ? (
                        <span className="mt-0.5 inline-block rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                          Inconsistent
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400"
                    >
                      <span>View ledger</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {customer.outstanding > 0 ? (
                      <button
                        type="button"
                        onClick={() => openRepayFor(customer.id)}
                        className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                      >
                        Repay
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Customer</th>
                    <th className="pb-3 pr-4">Phone</th>
                    <th className="pb-3 pr-4 text-right">Credit Given</th>
                    <th className="pb-3 pr-4 text-right">Repaid</th>
                    <th className="pb-3 pr-4 text-right">Outstanding</th>
                    <th className="pb-3 pr-4">Last Activity</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="transition hover:bg-slate-800/25"
                    >
                      <td className="py-3.5 pr-4">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="font-semibold text-white hover:text-emerald-300"
                        >
                          {customer.name}
                        </Link>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-300">
                        {customer.phone ?? '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono text-xs text-slate-300">
                        {formatINR(customer.totalCredit)}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono text-xs text-slate-300">
                        {formatINR(customer.totalRepaid)}
                      </td>
                      <td className="py-3.5 pr-4 text-right">
                        <span
                          className={`font-mono text-sm font-semibold ${
                            customer.isInconsistent
                              ? 'text-rose-400'
                              : customer.outstanding > 0
                                ? 'text-sky-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {formatINR(customer.outstanding)}
                        </span>
                        {customer.isInconsistent ? (
                          <span className="ml-2 inline-block rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                            Discrepancy
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-400">
                        {customer.lastActivityAt
                          ? formatKolkataDate(customer.lastActivityAt)
                          : 'No activity'}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {customer.outstanding > 0 ? (
                            <button
                              type="button"
                              onClick={() => openRepayFor(customer.id)}
                              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
                            >
                              Repay
                            </button>
                          ) : null}
                          <Link
                            href={`/customers/${customer.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060B16] px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
                          >
                            <span>Ledger</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

