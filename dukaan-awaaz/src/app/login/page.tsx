import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = {
  title: 'Sign In — Dukaan Awaaz',
  description: 'Sign in to your Dukaan Awaaz kirana accounting account.',
};

function LoginFormFallback() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-emerald-500/20" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your shop accounts and udhaar ledger."
    >
      <Suspense fallback={<LoginFormFallback />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

