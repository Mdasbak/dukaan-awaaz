'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  Store,
  User,
} from 'lucide-react';
import {
  resendConfirmationAction,
  signupAction,
  type ResendActionState,
  type SignupActionState,
} from '@/app/actions/auth';

const INITIAL_SIGNUP_STATE: SignupActionState = { status: 'idle' };
const INITIAL_RESEND_STATE: ResendActionState = { status: 'idle' };

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(
    signupAction,
    INITIAL_SIGNUP_STATE,
  );
  const [resendState, resendAction, isResending] = useActionState(
    resendConfirmationAction,
    INITIAL_RESEND_STATE,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  if (state.status === 'confirmation_required' && state.email) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <MailCheck className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-white">
                Confirm your email to activate your shop
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                We sent a confirmation link to{' '}
                <span className="font-semibold text-emerald-300">
                  {state.email}
                </span>
                . Open the link in that email to sign in and complete setup.
              </p>
              {state.alreadyRegisteredHint ? (
                <p className="text-xs text-amber-300">
                  If this email is already registered, try signing in directly or
                  check your inbox for an earlier link.
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {resendState.status === 'sent' ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{resendState.message}</span>
          </div>
        ) : null}

        {resendState.status === 'error' ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{resendState.message}</span>
          </div>
        ) : null}

        <form action={resendAction}>
          <input type="hidden" name="email" value={state.email} />
          <button
            type="submit"
            disabled={isResending}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-sm font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isResending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending verification email...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Resend confirmation email</span>
              </>
            )}
          </button>
        </form>

        <Link
          href="/login"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <span>Go to Sign in</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="signup-full-name"
          className="block text-sm font-medium text-slate-200"
        >
          Full name
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="signup-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            placeholder="e.g., Muruganathan S"
            aria-invalid={Boolean(state.fieldErrors?.fullName)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.fullName ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.fullName}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="signup-shop-name"
          className="block text-sm font-medium text-slate-200"
        >
          Shop name
        </label>
        <div className="relative">
          <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="signup-shop-name"
            name="shopName"
            type="text"
            autoComplete="organization"
            required
            placeholder="e.g., Sri Lakshmi Kirana Stores"
            aria-invalid={Boolean(state.fieldErrors?.shopName)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.shopName ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.shopName}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="signup-email"
          className="block text-sm font-medium text-slate-200"
        >
          Email address
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="shop@example.com"
            aria-invalid={Boolean(state.fieldErrors?.email)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
        </div>
        {state.fieldErrors?.email ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.email}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="signup-password"
          className="block text-sm font-medium text-slate-200"
        >
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="signup-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder="At least 8 characters"
            aria-invalid={Boolean(state.fieldErrors?.password)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-11 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {state.fieldErrors?.password ? (
          <p className="text-xs text-rose-400">{state.fieldErrors.password}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="signup-confirm-password"
          className="block text-sm font-medium text-slate-200"
        >
          Confirm password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="signup-confirm-password"
            name="confirmPassword"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder="Re-enter your password"
            aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
            className="h-11 w-full rounded-xl border border-slate-700/80 bg-[#060B16] pl-10 pr-11 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
          >
            {showConfirmPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {state.fieldErrors?.confirmPassword ? (
          <p className="text-xs text-rose-400">
            {state.fieldErrors.confirmPassword}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create shop account</span>
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-slate-400">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

