'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import {
  deleteCustomerAction,
  type DeleteCustomerState,
} from '@/app/actions/customers';
import type { CustomerUICopy } from '@/lib/i18n/customers';

type DeleteCustomerPanelProps = {
  customerId: string;
  customerName: string;
  hasFinancialRecords: boolean;
  copy: CustomerUICopy;
};

const INITIAL_STATE: DeleteCustomerState = { status: 'idle' };

export function DeleteCustomerPanel({
  customerId,
  customerName,
  hasFinancialRecords,
  copy,
}: DeleteCustomerPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, isPending] = useActionState(
    deleteCustomerAction,
    INITIAL_STATE,
  );

  if (hasFinancialRecords) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#060B16]/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-xs font-semibold text-slate-200">
                Financial history protected
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {copy.deleteBlockedHint}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 text-xs font-medium text-slate-500"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{copy.deleteCustomer}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-3">
      {state.status === 'error' && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-200">
            Delete customer record
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            No transactions or repayments are linked to {customerName}.
          </p>
        </div>

        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{copy.deleteCustomer}</span>
          </button>
        ) : (
          <form action={formAction} className="flex items-center gap-2">
            <input type="hidden" name="customerId" value={customerId} />
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="h-9 rounded-xl border border-slate-700 bg-[#060B16] px-3 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Confirm Delete</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

