'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  CreditCard,
  HandCoins,
  IndianRupee,
  Pencil,
  Phone,
  Wallet,
  X,
} from 'lucide-react';
import { CustomerForm } from '@/components/customers/customer-form';
import { DeleteCustomerPanel } from '@/components/customers/delete-customer-panel';
import { RepaymentForm } from '@/components/customers/repayment-form';
import type {
  CustomerBalanceSummary,
  CustomerCreditSaleEntry,
  CustomerHistoryEntry,
  CustomerRepaymentEntry,
} from '@/lib/customers/queries';
import { formatKolkataDateTime } from '@/lib/date';
import { formatINR } from '@/lib/format';
import type { CustomerUICopy } from '@/lib/i18n/customers';
import type { TableRow } from '@/types/database';

type CustomerDetailViewProps = {
  customer: TableRow<'customers'>;
  balance: CustomerBalanceSummary;
  creditSales: CustomerCreditSaleEntry[];
  repayments: CustomerRepaymentEntry[];
  chronologicalHistory: CustomerHistoryEntry[];
  hasFinancialRecords: boolean;
  copy: CustomerUICopy;
};

export function CustomerDetailView({
  customer,
  balance,
  creditSales,
  repayments,
  chronologicalHistory,
  hasFinancialRecords,
  copy,
}: CustomerDetailViewProps) {
  const [editing, setEditing] = useState(false);
  const [recordingRepayment, setRecordingRepayment] = useState(false);
  const [historyTab, setHistoryTab] = useState<'all' | 'credit' | 'repayments'>(
    'all',
  );

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Header */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Customers</span>
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {customer.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-slate-500" />
                <span>{customer.phone ?? 'No phone number'}</span>
              </span>
              {customer.notes ? (
                <span className="text-slate-300">Note: {customer.notes}</span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRecordingRepayment((prev) => !prev)}
              disabled={balance.outstanding <= 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <HandCoins className="h-4 w-4" />
              <span>{copy.recordRepayment}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{copy.editCustomer}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Inconsistent Balance Warning */}
      {balance.isInconsistent ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold text-rose-100">
              {copy.inconsistentWarningTitle}
            </p>
            <p className="mt-0.5">
              Total repayments ({formatINR(balance.totalRepaid)}) exceed total
              credit sales ({formatINR(balance.totalCredit)}) by{' '}
              {formatINR(Math.abs(balance.outstanding))}. The raw signed
              balance is shown without clamping so you can verify missing credit
              entries.
            </p>
          </div>
        </div>
      ) : null}

      {/* Balance KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {copy.outstandingBalance}
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/25">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold ${
              balance.isInconsistent
                ? 'text-rose-400'
                : balance.outstanding > 0
                  ? 'text-sky-300'
                  : 'text-emerald-400'
            }`}
          >
            {formatINR(balance.outstanding)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {copy.totalCreditGiven}
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white">
            {formatINR(balance.totalCredit)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {creditSales.length} credit sale(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {copy.totalRepayments}
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-emerald-300">
            {formatINR(balance.totalRepaid)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {repayments.length} repayment(s)
          </p>
        </div>
      </section>

      {/* Edit Customer Panel */}
      {editing ? (
        <section className="rounded-3xl border border-emerald-500/30 bg-[#0B1324] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {copy.editCustomer}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Close edit form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <CustomerForm
            mode="edit"
            copy={copy}
            customerId={customer.id}
            initialValues={{
              name: customer.name,
              phone: customer.phone ?? '',
              notes: customer.notes ?? '',
            }}
            onSuccess={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        </section>
      ) : null}

      {/* Record Repayment Panel */}
      {recordingRepayment ? (
        <section className="rounded-3xl border border-amber-500/30 bg-[#0B1324] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                {copy.recordRepayment}
              </h2>
              <p className="text-xs text-slate-400">
                Payments are checked atomically against {customer.name}&apos;s
                live balance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecordingRepayment(false)}
              aria-label="Close repayment form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <RepaymentForm
            copy={copy}
            customers={[
              {
                id: customer.id,
                name: customer.name,
                outstanding: balance.outstanding,
                isInconsistent: balance.isInconsistent,
              },
            ]}
            lockedCustomerId={customer.id}
            onSuccess={() => setRecordingRepayment(false)}
            onCancel={() => setRecordingRepayment(false)}
          />
        </section>
      ) : null}

      {/* Customer Credit History */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {copy.chronologicalHistoryTitle}
            </h2>
            <p className="text-xs text-slate-400">
              All credit sales and repayments recorded in Asia/Kolkata (IST)
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-[#060B16] p-1">
            {[
              { id: 'all', label: `All (${chronologicalHistory.length})` },
              { id: 'credit', label: `${copy.creditSalesTitle} (${creditSales.length})` },
              { id: 'repayments', label: `${copy.repaymentsTitle} (${repayments.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setHistoryTab(tab.id as 'all' | 'credit' | 'repayments')
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  historyTab === tab.id
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {historyTab === 'all' ? (
          chronologicalHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-10 text-center text-xs text-slate-400">
              No credit sales or repayments recorded for {customer.name} yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {chronologicalHistory.map((entry) => {
                const isCredit = entry.kind === 'credit_sale';
                return (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#060B16]/70 px-4 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isCredit
                            ? 'bg-sky-500/15 text-sky-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : (
                          <ArrowDownLeft className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">
                          {entry.description}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatKolkataDateTime(entry.timestamp)}
                          </span>
                          {entry.paymentMethod ? (
                            <span className="capitalize">
                              Method: {entry.paymentMethod}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <p
                        className={`font-mono text-sm font-semibold ${
                          isCredit ? 'text-sky-300' : 'text-emerald-400'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatINR(entry.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isCredit ? 'Credit added' : 'Repaid'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : historyTab === 'credit' ? (
          creditSales.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-10 text-center text-xs text-slate-400">
              No credit sales recorded for {customer.name}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {creditSales.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#060B16]/70 px-4 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {entry.description || 'Credit sale (Udhaar)'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatKolkataDateTime(entry.occurredAt)}
                    </p>
                  </div>
                  <p className="font-mono text-sm font-semibold text-sky-300">
                    +{formatINR(entry.amount)}
                  </p>
                </div>
              ))}
            </div>
          )
        ) : repayments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-10 text-center text-xs text-slate-400">
            No repayments recorded for {customer.name}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {repayments.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#060B16]/70 px-4 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    Udhaar repayment
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatKolkataDateTime(entry.paidAt)}
                    {entry.paymentMethod ? ` • ${entry.paymentMethod}` : ''}
                  </p>
                </div>
                <p className="font-mono text-sm font-semibold text-emerald-400">
                  -{formatINR(entry.amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Safe Deletion Section */}
      <DeleteCustomerPanel
        customerId={customer.id}
        customerName={customer.name}
        hasFinancialRecords={hasFinancialRecords}
        copy={copy}
      />
    </div>
  );
}

