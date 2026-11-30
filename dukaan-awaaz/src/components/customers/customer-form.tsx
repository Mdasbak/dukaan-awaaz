'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Phone,
  Save,
  User,
} from 'lucide-react';
import {
  createCustomerAction,
  updateCustomerAction,
  type CustomerMutationState,
} from '@/app/actions/customers';
import type { CustomerUICopy } from '@/lib/i18n/customers';

type CustomerFormProps = {
  mode: 'create' | 'edit';
  copy: CustomerUICopy;
  customerId?: string;
  initialValues?: {
    name: string;
    phone: string;
    notes: string;
  };
  onSuccess?: () => void;
  onCancel?: () => void;
};

const INITIAL_STATE: CustomerMutationState = { status: 'idle' };

export function CustomerForm({
  mode,
  copy,
  customerId,
  initialValues,
  onSuccess,
  onCancel,
}: CustomerFormProps) {
  const router = useRouter();
  const actionFn =
    mode === 'edit' ? updateCustomerAction : createCustomerAction;
  const [name, setName] = useState(initialValues?.name ?? '');
  const [phone, setPhone] = useState(initialValues?.phone ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');

  const [state, formAction, isPending] = useActionState(
    async (prevState: CustomerMutationState, formData: FormData) => {
      const result = await actionFn(prevState, formData);
      if (result.status === 'success') {
        if (mode === 'create') {
          setName('');
          setPhone('');
          setNotes('');
        }
        router.refresh();
        onSuccess?.();
      }
      return result;
    },
    INITIAL_STATE,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {mode === 'edit' && customerId ? (
        <input type="hidden" name="customerId" value={customerId} />
      ) : null}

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
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor={`customer-name-${mode}`}
          className="block text-sm font-medium text-slate-200"
        >
          {copy.customerNameLabel} <span className="text-rose-400">*</span>
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`customer-name-${mode}`}
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Ramesh Kumar"
            aria-invalid={Boolean(state.fieldErrors?.name)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.name ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`customer-phone-${mode}`}
          className="block text-sm font-medium text-slate-200"
        >
          {copy.phoneLabel}
        </label>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`customer-phone-${mode}`}
            name="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g., 9876543210"
            aria-invalid={Boolean(state.fieldErrors?.phone)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.phone ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.phone}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`customer-notes-${mode}`}
          className="block text-sm font-medium text-slate-200"
        >
          {copy.notesLabel}
        </label>
        <div className="relative">
          <FileText className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <textarea
            id={`customer-notes-${mode}`}
            name="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Street / shop landmark or credit limit note..."
            aria-invalid={Boolean(state.fieldErrors?.notes)}
            className="w-full rounded-xl border border-slate-700/80 bg-[#060B16] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.notes ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.notes}</p>
        ) : null}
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
          disabled={isPending}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>
                {mode === 'edit' ? 'Update Customer' : copy.addCustomer}
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

