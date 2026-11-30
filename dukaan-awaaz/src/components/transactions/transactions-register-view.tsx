'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Clock,
  CreditCard,
  Filter,
  IndianRupee,
  Loader2,
  Receipt,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  formatKolkataDate,
  formatKolkataDateTime,
  getKolkataDateOffsetString,
} from '@/lib/date';
import { formatIndianNumber, formatINR } from '@/lib/format';
import type {
  TransactionsRegisterFilters,
  TransactionsRegisterResult,
  TransactionTypeFilter,
} from '@/lib/transactions/queries';
import type { TransactionType } from '@/types/database';

type TransactionsRegisterViewProps = {
  register: TransactionsRegisterResult;
  requestedActionLabel?: string;
};

const TYPE_STYLES: Record<
  TransactionType,
  {
    label: string;
    badgeClass: string;
    amountClass: string;
    sign: string;
    icon: typeof ArrowUpRight;
    fallbackDescription: string;
  }
> = {
  sale: {
    label: 'Sale',
    badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    amountClass: 'text-emerald-400',
    sign: '+',
    icon: ArrowUpRight,
    fallbackDescription: 'Cash / UPI sale',
  },
  credit_sale: {
    label: 'Credit Sale',
    badgeClass: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
    amountClass: 'text-sky-300',
    sign: '+',
    icon: CreditCard,
    fallbackDescription: 'Credit sale (Udhaar)',
  },
  expense: {
    label: 'Expense',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
    amountClass: 'text-rose-400',
    sign: '-',
    icon: ArrowDownLeft,
    fallbackDescription: 'Shop expense',
  },
};

function formatPaymentMethodLabel(method: string | null): string {
  if (!method) return 'Not specified';
  switch (method.toLowerCase()) {
    case 'cash':
      return 'Cash';
    case 'upi':
      return 'UPI';
    case 'bank':
      return 'Bank';
    case 'card':
      return 'Card';
    case 'credit':
      return 'Credit';
    case 'other':
      return 'Other';
    default:
      return method.charAt(0).toUpperCase() + method.slice(1);
  }
}

function shiftKolkataYmd(ymd: string, deltaDays: number): string {
  const parsed = new Date(`${ymd}T12:00:00.000+05:30`);
  if (Number.isNaN(parsed.getTime())) return ymd;
  return getKolkataDateOffsetString(deltaDays, parsed);
}

function formatDayChip(ymd: string): string {
  return formatKolkataDate(`${ymd}T12:00:00.000+05:30`);
}

function buildFilterUrl(filters: TransactionsRegisterFilters): string {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.type !== 'all') params.set('type', filters.type);
  if (filters.method !== 'all') params.set('method', filters.method);
  const query = params.toString();
  return query ? `/transactions?${query}` : '/transactions';
}

export function TransactionsRegisterView({
  register,
  requestedActionLabel,
}: TransactionsRegisterViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [fromInput, setFromInput] = useState(register.appliedFilters.from);
  const [toInput, setToInput] = useState(register.appliedFilters.to);
  const [typeInput, setTypeInput] = useState<TransactionTypeFilter>(
    register.appliedFilters.type,
  );
  const [methodInput, setMethodInput] = useState(register.appliedFilters.method);
  const [localDateError, setLocalDateError] = useState<string | null>(null);

  const navigateWithFilters = (next: TransactionsRegisterFilters) => {
    if (next.from && next.to && next.from > next.to) {
      setLocalDateError(
        'From date cannot be later than To date in Asia/Kolkata (IST).',
      );
      return;
    }
    setLocalDateError(null);
    startTransition(() => {
      router.replace(buildFilterUrl(next), { scroll: false });
    });
  };

  const applyDatePreset = (from: string, to: string) => {
    setFromInput(from);
    setToInput(to);
    navigateWithFilters({
      from,
      to,
      type: typeInput,
      method: methodInput,
    });
  };

  const resetAllFilters = () => {
    setFromInput('');
    setToInput('');
    setTypeInput('all');
    setMethodInput('all');
    navigateWithFilters({
      from: '',
      to: '',
      type: 'all',
      method: 'all',
    });
  };

  const todayYmd = register.todayYmd;
  const sevenDaysAgoYmd = shiftKolkataYmd(todayYmd, -6);
  const thirtyDaysAgoYmd = shiftKolkataYmd(todayYmd, -29);

  const hasActiveFilters = Boolean(
    register.appliedFilters.from ||
      register.appliedFilters.to ||
      register.appliedFilters.type !== 'all' ||
      register.appliedFilters.method !== 'all',
  );

  const activeRangeHint =
    register.appliedFilters.from && register.appliedFilters.to
      ? register.appliedFilters.from === register.appliedFilters.to
        ? `${formatDayChip(register.appliedFilters.from)} (IST)`
        : `${formatDayChip(register.appliedFilters.from)} – ${formatDayChip(register.appliedFilters.to)}`
      : register.appliedFilters.from
        ? `From ${formatDayChip(register.appliedFilters.from)} (IST)`
        : register.appliedFilters.to
          ? `Up to ${formatDayChip(register.appliedFilters.to)} (IST)`
          : 'All recorded IST dates';

  const summary = register.summary;
  const displayDateError = localDateError ?? register.dateValidationError;

  const presets = [
    { label: 'Today', from: todayYmd, to: todayYmd },
    { label: 'Last 7 Days', from: sevenDaysAgoYmd, to: todayYmd },
    { label: 'Last 30 Days', from: thirtyDaysAgoYmd, to: todayYmd },
    { label: 'All Dates', from: '', to: '' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Read-Only Register</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-[#060B16] px-2.5 py-0.5 text-[11px] text-slate-300">
                <Calendar className="h-3 w-3 text-emerald-400" />
                <span>Asia/Kolkata (IST)</span>
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Sales &amp; Expense Register
            </h1>
            <p className="text-sm text-slate-400">
              Review shop sales, udhaar credit sales, and expenses filtered by
              IST business dates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => startTransition(() => router.refresh())}
              disabled={isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-emerald-400 ${isPending ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {requestedActionLabel ? (
          <div className="mt-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <strong className="font-semibold">{requestedActionLabel}</strong>{' '}
            creation is deferred to Phase 5. This register is read-only right
            now; customer repayments can be recorded from{' '}
            <Link
              href="/customers"
              className="font-semibold text-emerald-300 underline-offset-2 hover:underline"
            >
              Customers
            </Link>{' '}
            or{' '}
            <Link
              href="/voice"
              className="font-semibold text-emerald-300 underline-offset-2 hover:underline"
            >
              Voice Assistant
            </Link>
            .
          </div>
        ) : null}
      </section>

      {/* Error & Warning Notices */}
      {register.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{register.error}</span>
        </div>
      ) : null}

      {register.customerWarning ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{register.customerWarning}</span>
        </div>
      ) : null}

      {/* Summary KPI Cards */}
      <section
        aria-label="Register summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total Sales
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tracking-tight ${
              summary ? 'text-emerald-300' : 'text-lg text-rose-300'
            }`}
          >
            {summary ? formatINR(summary.salesTotal) : 'Unavailable'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {summary
              ? `Cash/UPI ${formatINR(summary.cashSalesTotal)} • Credit ${formatINR(summary.creditSalesTotal)}`
              : 'Sales data unavailable'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total Expenses
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/25">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-rose-300">
            {summary ? formatINR(summary.expensesTotal) : 'Unavailable'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Shop outflows in selected range
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Net (Sales − Expenses)
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/25">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tracking-tight ${
              !summary
                ? 'text-lg text-rose-300'
                : summary.netTotal >= 0
                  ? 'text-sky-300'
                  : 'text-rose-300'
            }`}
          >
            {summary ? formatINR(summary.netTotal) : 'Unavailable'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">{activeRangeHint}</p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Transactions
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tracking-tight ${
              summary ? 'text-white' : 'text-lg text-rose-300'
            }`}
          >
            {summary
              ? formatIndianNumber(summary.transactionCount, 0)
              : 'Unavailable'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {register.dailyTotals.length > 0
              ? `Across ${register.dailyTotals.length} IST business day(s)`
              : 'Filtered entry count'}
          </p>
        </div>
      </section>

      {/* Filter Controls */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              Filter Register (Asia/Kolkata)
            </h2>
            {isPending ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Loading...</span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((preset) => {
              const isActive =
                fromInput === preset.from && toInput === preset.to;
              return (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyDatePreset(preset.from, preset.to)}
                  className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium transition ${
                    isActive
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-800 bg-[#060B16] text-slate-300 hover:border-slate-700 hover:text-white'
                  } disabled:opacity-50`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-from-date"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
            >
              From Date (IST)
            </label>
            <input
              id="filter-from-date"
              type="date"
              max={todayYmd}
              value={fromInput}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setFromInput(nextFrom);
                navigateWithFilters({
                  from: nextFrom,
                  to: toInput,
                  type: typeInput,
                  method: methodInput,
                });
              }}
              className="h-10 w-full rounded-xl border border-slate-700/80 bg-[#060B16] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-to-date"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
            >
              To Date (IST)
            </label>
            <input
              id="filter-to-date"
              type="date"
              max={todayYmd}
              value={toInput}
              onChange={(e) => {
                const nextTo = e.target.value;
                setToInput(nextTo);
                navigateWithFilters({
                  from: fromInput,
                  to: nextTo,
                  type: typeInput,
                  method: methodInput,
                });
              }}
              className="h-10 w-full rounded-xl border border-slate-700/80 bg-[#060B16] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-tx-type"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
            >
              Transaction Type
            </label>
            <select
              id="filter-tx-type"
              value={typeInput}
              onChange={(e) => {
                const nextType = e.target.value as TransactionTypeFilter;
                setTypeInput(nextType);
                navigateWithFilters({
                  from: fromInput,
                  to: toInput,
                  type: nextType,
                  method: methodInput,
                });
              }}
              className="h-10 w-full rounded-xl border border-slate-700/80 bg-[#060B16] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="sale">Sale (Cash / UPI)</option>
              <option value="credit_sale">Credit Sale (Udhaar)</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-payment-method"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
            >
              Payment Method
            </label>
            <select
              id="filter-payment-method"
              value={methodInput}
              onChange={(e) => {
                const nextMethod = e.target.value;
                setMethodInput(nextMethod);
                navigateWithFilters({
                  from: fromInput,
                  to: toInput,
                  type: typeInput,
                  method: nextMethod,
                });
              }}
              className="h-10 w-full rounded-xl border border-slate-700/80 bg-[#060B16] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Methods</option>
              {register.paymentMethodOptions.map((method) => (
                <option key={method} value={method}>
                  {formatPaymentMethodLabel(method)}
                </option>
              ))}
              <option value="unspecified">Not Specified</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={!hasActiveFilters || isPending}
              onClick={resetAllFilters}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B16] px-3 text-xs font-semibold text-slate-300 transition hover:border-emerald-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>

        {displayDateError ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{displayDateError}</span>
          </div>
        ) : null}
      </section>

      {/* Daily Totals Breakdown (Asia/Kolkata) */}
      {!register.error && register.dailyTotals.length > 0 ? (
        <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Daily Totals (IST)
              </h2>
              <p className="text-xs text-slate-400">
                Business-day summary in Asia/Kolkata. Tap a day to filter that
                single date.
              </p>
            </div>
            <span className="text-xs text-slate-400">
              {register.dailyTotals.length} day(s)
            </span>
          </div>

          {/* Mobile Daily Cards */}
          <div
            className={`space-y-2.5 sm:hidden ${isPending ? 'opacity-60' : ''}`}
          >
            {register.dailyTotals.map((day) => (
              <button
                key={day.date}
                type="button"
                onClick={() => applyDatePreset(day.date, day.date)}
                className="w-full rounded-2xl border border-slate-800/90 bg-[#060B16]/75 p-3.5 text-left transition hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    {formatDayChip(day.date)}
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    {day.transactionCount} tx
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <p className="text-slate-400">Sales</p>
                    <p className="font-mono font-semibold text-emerald-300">
                      {formatINR(day.salesTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Expenses</p>
                    <p className="font-mono font-semibold text-rose-300">
                      {formatINR(day.expensesTotal)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Net</p>
                    <p
                      className={`font-mono font-semibold ${
                        day.netTotal >= 0 ? 'text-sky-300' : 'text-rose-300'
                      }`}
                    >
                      {formatINR(day.netTotal)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Desktop Daily Totals Table */}
          <div
            className={`hidden overflow-x-auto sm:block ${isPending ? 'opacity-60' : ''}`}
          >
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5 pr-4">Business Date (IST)</th>
                  <th className="pb-2.5 pr-4 text-right">Count</th>
                  <th className="pb-2.5 pr-4 text-right">Sales</th>
                  <th className="pb-2.5 pr-4 text-right">Expenses</th>
                  <th className="pb-2.5 pr-4 text-right">Net</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {register.dailyTotals.map((day) => {
                  const isSingleDaySelected =
                    register.appliedFilters.from === day.date &&
                    register.appliedFilters.to === day.date;
                  return (
                    <tr
                      key={day.date}
                      className="transition hover:bg-slate-800/25"
                    >
                      <td className="py-2.5 pr-4 font-medium text-white whitespace-nowrap">
                        {formatDayChip(day.date)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-slate-300">
                        {formatIndianNumber(day.transactionCount, 0)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono font-semibold text-emerald-300 whitespace-nowrap">
                        {formatINR(day.salesTotal)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono font-semibold text-rose-300 whitespace-nowrap">
                        {formatINR(day.expensesTotal)}
                      </td>
                      <td
                        className={`py-2.5 pr-4 text-right font-mono font-semibold whitespace-nowrap ${
                          day.netTotal >= 0 ? 'text-sky-300' : 'text-rose-300'
                        }`}
                      >
                        {formatINR(day.netTotal)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSingleDaySelected || isPending}
                          onClick={() => applyDatePreset(day.date, day.date)}
                          className="text-[11px] font-semibold text-emerald-400 hover:underline disabled:text-slate-500 disabled:no-underline"
                        >
                          {isSingleDaySelected ? 'Selected' : 'Filter day'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Register Entries */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Recorded Transactions
            </h2>
          </div>
          {summary ? (
            <p className="text-xs text-slate-400">
              Showing{' '}
              <span className="font-mono font-semibold text-white">
                {formatIndianNumber(register.transactions.length, 0)}
              </span>{' '}
              entry(s)
              {typeof register.totalBeforeFilters === 'number' && hasActiveFilters
                ? ` of ${formatIndianNumber(register.totalBeforeFilters, 0)} total`
                : ''}
            </p>
          ) : null}
        </div>

        {/* Error State */}
        {register.error ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/5 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <ReceiptText className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">
              Unable to load transactions
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
              A database error occurred while reading your transactions. No
              entries or totals were fabricated.
            </p>
            <button
              type="button"
              onClick={() => startTransition(() => router.refresh())}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : register.transactions.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
              <ReceiptText className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">
              {hasActiveFilters
                ? 'No transactions match your filters'
                : 'No transactions recorded yet'}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-400">
              {hasActiveFilters
                ? 'Try widening your Asia/Kolkata date range or clearing the type and payment method filters.'
                : 'When sales, udhaar credit sales, or shop expenses are recorded for your shop, they will appear in this read-only register.'}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className={isPending ? 'opacity-60 transition-opacity' : ''}>
            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {register.transactions.map((item) => {
                const style = TYPE_STYLES[item.transactionType];
                const Icon = style.icon;
                const displayDescription =
                  item.description ?? style.fallbackDescription;

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-800/90 bg-[#060B16]/75 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${style.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {style.label}
                        </span>
                        <p className="text-sm font-medium text-white break-words">
                          {displayDescription}
                        </p>
                      </div>
                      <p
                        className={`shrink-0 font-mono text-sm font-semibold ${style.amountClass}`}
                      >
                        {style.sign}
                        {formatINR(item.amount)}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatKolkataDateTime(item.occurredAt)}
                      </span>
                      <span>{formatPaymentMethodLabel(item.paymentMethod)}</span>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-300">
                      <User className="h-3 w-3 text-slate-500" />
                      {item.customerId && item.customerName ? (
                        <Link
                          href={`/customers/${item.customerId}`}
                          className="font-medium text-emerald-300 hover:underline"
                        >
                          {item.customerName}
                        </Link>
                      ) : item.customerId ? (
                        <span className="text-slate-400">Customer linked</span>
                      ) : (
                        <span className="text-slate-500">Walk-in / General</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Date &amp; Time (IST)</th>
                    <th className="pb-3 pr-4">Customer</th>
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3 pr-4">Payment Method</th>
                    <th className="pb-3 pr-4">Description</th>
                    <th className="pb-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {register.transactions.map((item) => {
                    const style = TYPE_STYLES[item.transactionType];
                    const Icon = style.icon;
                    const displayDescription =
                      item.description ?? style.fallbackDescription;

                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-800/25"
                      >
                        <td className="py-3.5 pr-4 text-xs text-slate-300 whitespace-nowrap">
                          {formatKolkataDateTime(item.occurredAt)}
                        </td>
                        <td className="py-3.5 pr-4 text-xs whitespace-nowrap">
                          {item.customerId && item.customerName ? (
                            <Link
                              href={`/customers/${item.customerId}`}
                              className="font-medium text-emerald-300 hover:underline"
                            >
                              {item.customerName}
                            </Link>
                          ) : item.customerId ? (
                            <span className="text-slate-400">
                              Customer linked
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              Walk-in / General
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${style.badgeClass}`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {style.label}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-300 whitespace-nowrap">
                          {formatPaymentMethodLabel(item.paymentMethod)}
                        </td>
                        <td className="py-3.5 pr-4 text-xs font-medium text-slate-100">
                          {displayDescription}
                        </td>
                        <td
                          className={`py-3.5 text-right font-mono text-sm font-semibold whitespace-nowrap ${style.amountClass}`}
                        >
                          {style.sign}
                          {formatINR(item.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
