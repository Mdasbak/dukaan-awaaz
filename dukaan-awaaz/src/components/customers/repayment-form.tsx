'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  recordRepaymentAction,
  type RepaymentActionState,
} from '@/app/actions/customers';
import { getKolkataDateString } from '@/lib/date';
import { formatINR } from '@/lib/format';
import type { CustomerUICopy } from '@/lib/i18n/customers';
import type { RepaymentPaymentMethod } from '@/lib/validators/customers';

export type RepaymentCustomerOption = {
  id: string;
  name: string;
  outstanding: number;
  isInconsistent: boolean;
};

type RepaymentFormProps = {
  copy: CustomerUICopy;
  customers: RepaymentCustomerOption[];
  lockedCustomerId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
};

const INITIAL_STATE: RepaymentActionState = { status: 'idle' };

const METHOD_OPTIONS: { value: RepaymentPaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank' },
  { value: 'other', label: 'Other' },
];

export function RepaymentForm({
  copy,
  customers,
  lockedCustomerId,
  onSuccess,
  onCancel,
}: RepaymentFormProps) {
  const router = useRouter();
  const defaultCustomerId =
    lockedCustomerId ??
    customers.find((c) => c.outstanding > 0)?.id ??
    customers[0]?.id ??
    '';

  const [selectedCustomerId, setSelectedCustomerId] =
    useState<string>(defaultCustomerId);
  const [amount, setAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] =
    useState<RepaymentPaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState<string>(() =>
    getKolkataDateString(),
  );

  const [state, formAction, isPending] = useActionState(
    async (prevState: RepaymentActionState, formData: FormData) => {
      const result = await recordRepaymentAction(prevState, formData);
      if (result.status === 'success') {
        setAmount('');
        router.refresh();
        onSuccess?.();
      }
      return result;
    },
    INITIAL_STATE,
  );

  const todayYmd = getKolkataDateString();
  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) ?? null;

  const numericAmount = Number(amount);
  const exceedsOutstanding =
    selectedCustomer !== null &&
    Number.isFinite(numericAmount) &&
    numericAmount > selectedCustomer.outstanding;

  if (customers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 p-6 text-center text-xs text-slate-400">
        Add a customer first before recording a repayment.
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === 'error' && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {state.status === 'success' && state.message ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            {state.message}
            {typeof state.remainingBalance === 'number'
              ? ` Remaining balance: ${formatINR(state.remainingBalance)}.`
              : ''}
          </span>
        </div>
      ) : null}

      {/* Customer */}
      <div className="space-y-1.5">
        <label
          htmlFor="repayment-customer"
          className="block text-sm font-medium text-slate-200"
        >
          Customer
        </label>
        {lockedCustomerId && selectedCustomer ? (
          <>
            <input type="hidden" name="customerId" value={lockedCustomerId} />
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#060B16] px-4 py-2.5 text-sm">
              <span className="font-semibold text-white">
                {selectedCustomer.name}
              </span>
              <span className="text-xs text-slate-400">Selected</span>
            </div>
          </>
        ) : (
          <select
            id="repayment-customer"
            name="customerId"
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] px-3.5 text-sm text-white transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          >
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({formatINR(customer.outstanding)} due)
              </option>
            ))}
          </select>
        )}
        {state.fieldErrors?.customerId ? (
          <p className="text-xs text-rose-400">
            {state.fieldErrors.customerId}
          </p>
        ) : null}
      </div>

      {/* Live Outstanding Balance Display */}
      {selectedCustomer ? (
        <div
          className={`rounded-2xl border px-4 py-3 ${
            selectedCustomer.isInconsistent
              ? 'border-rose-500/35 bg-rose-500/10'
              : selectedCustomer.outstanding > 0
                ? 'border-sky-500/25 bg-sky-500/10'
                : 'border-slate-800 bg-[#060B16]/80'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-300">
              {copy.outstandingBalance}
            </span>
            <span
              className={`font-mono text-base font-semibold ${
                selectedCustomer.isInconsistent
                  ? 'text-rose-300'
                  : selectedCustomer.outstanding > 0
                    ? 'text-sky-300'
                    : 'text-emerald-300'
              }`}
            >
              {formatINR(selectedCustomer.outstanding)}
            </span>
          </div>

          {selectedCustomer.isInconsistent ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                Inconsistent ledger: repayments already exceed credit sales.
                New repayments are blocked until resolved.
              </span>
            </p>
          ) : selectedCustomer.outstanding === 0 ? (
            <p className="mt-1 text-[11px] text-slate-400">
              No udhaar balance is currently due for this customer.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Amount */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="repayment-amount"
            className="block text-sm font-medium text-slate-200"
          >
            {copy.repaymentAmountLabel}
          </label>
          {selectedCustomer && selectedCustomer.outstanding > 0 ? (
            <button
              type="button"
              onClick={() => setAmount(String(selectedCustomer.outstanding))}
              className="text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
            >
              Pay full ({formatINR(selectedCustomer.outstanding)})
            </button>
          ) : null}
        </div>
        <div className="relative">
          <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="repayment-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={
              selectedCustomer && selectedCustomer.outstanding > 0
                ? selectedCustomer.outstanding
                : undefined
            }
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            aria-invalid={Boolean(
              state.fieldErrors?.amount || exceedsOutstanding,
            )}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 font-mono text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {exceedsOutstanding ? (
          <p className="text-xs text-rose-400">
            Repayment cannot exceed the outstanding balance of{' '}
            {formatINR(selectedCustomer!.outstanding)}.
          </p>
        ) : state.fieldErrors?.amount ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.amount}</p>
        ) : null}
      </div>

      {/* Payment Method & Date */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="repayment-method"
            className="block text-sm font-medium text-slate-200"
          >
            {copy.paymentMethodLabel}
          </label>
          <div className="relative">
            <CreditCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              id="repayment-method"
              name="paymentMethod"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as RepaymentPaymentMethod)
              }
              className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            >
              {METHOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {state.fieldErrors?.paymentMethod ? (
            <p className="text-xs text-rose-400">
              {state.fieldErrors.paymentMethod}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="repayment-date"
            className="block text-sm font-medium text-slate-200"
          >
            {copy.paymentDateLabel}
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="repayment-date"
              name="paymentDate"
              type="date"
              max={todayYmd}
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-3 text-sm text-white transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>
          {state.fieldErrors?.paymentDate ? (
            <p className="text-xs text-rose-400">
              {state.fieldErrors.paymentDate}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={
            isPending ||
            !selectedCustomer ||
            selectedCustomer.outstanding <= 0 ||
            exceedsOutstanding
          }
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Recording...</span>
            </>
          ) : (
            <span>{copy.recordRepayment}</span>
          )}
        </button>
      </div>
    </form>
  );
}

