'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Languages,
  Loader2,
  Save,
  Store,
} from 'lucide-react';
import {
  saveProfilePreferencesAction,
  type ProfileActionState,
} from '@/app/actions/auth';
import type { LanguagePreference } from '@/lib/validators/auth';

type OnboardingFormProps = {
  initialShopName: string;
  initialLanguage: LanguagePreference;
  isOnboarding: boolean;
};

const LANGUAGE_CHOICES: {
  value: LanguagePreference;
  label: string;
  nativeLabel: string;
  description: string;
}[] = [
  {
    value: 'ta',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    description: 'Tamil voice commands and labels',
  },
  {
    value: 'en',
    label: 'English',
    nativeLabel: 'English',
    description: 'English voice commands and labels',
  },
  {
    value: 'both',
    label: 'Both',
    nativeLabel: 'தமிழ் + English',
    description: 'Mix Tamil, English, or Tanglish freely',
  },
];

const INITIAL_STATE: ProfileActionState = { status: 'idle' };

export function OnboardingForm({
  initialShopName,
  initialLanguage,
  isOnboarding,
}: OnboardingFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    saveProfilePreferencesAction,
    INITIAL_STATE,
  );
  const [shopName, setShopName] = useState(initialShopName);
  const [selectedLanguage, setSelectedLanguage] =
    useState<LanguagePreference>(initialLanguage);

  useEffect(() => {
    if (state.status === 'saved') {
      router.refresh();
    }
  }, [state.status, router]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.status === 'error' && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {state.status === 'saved' && state.message ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="onboarding-shop-name"
          className="block text-sm font-medium text-slate-200"
        >
          Shop name
        </label>
        <div className="relative">
          <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="onboarding-shop-name"
            name="shopName"
            type="text"
            value={shopName}
            onChange={(event) => setShopName(event.target.value)}
            required
            placeholder="e.g., Annai Kirana & General Store"
            aria-invalid={Boolean(state.fieldErrors?.shopName)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.shopName ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.shopName}</p>
        ) : (
          <p className="text-xs text-slate-400">
            This appears on your shop ledger and daily business summaries.
          </p>
        )}
      </div>

      <fieldset className="space-y-2.5">
        <legend className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Languages className="h-4 w-4 text-emerald-400" />
          <span>Preferred accounting language</span>
        </legend>

        <div className="grid gap-3 sm:grid-cols-3">
          {LANGUAGE_CHOICES.map((option) => {
            const isSelected = selectedLanguage === option.value;
            return (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                    : 'border-slate-800 bg-[#060B16]/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {option.nativeLabel}
                  </span>
                  <input
                    type="radio"
                    name="preferredLanguage"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => setSelectedLanguage(option.value)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {option.description}
                </p>
              </label>
            );
          })}
        </div>

        {state.fieldErrors?.preferredLanguage ? (
          <p className="text-xs text-rose-400">
            {state.fieldErrors.preferredLanguage}
          </p>
        ) : null}
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Saving shop setup...</span>
          </>
        ) : (
          <>
            <Save className="h-4 w-4" />
            <span>
              {isOnboarding ? 'Complete shop setup' : 'Save preferences'}
            </span>
          </>
        )}
      </button>
    </form>
  );
}

