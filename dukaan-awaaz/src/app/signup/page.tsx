import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignupForm } from '@/components/auth/signup-form';

export const metadata: Metadata = {
  title: 'Create Account — Dukaan Awaaz',
  description: 'Register your kirana shop on Dukaan Awaaz.',
};

function SignupFormFallback() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-slate-800/70" />
      <div className="h-11 rounded-xl bg-emerald-500/20" />
    </div>
  );
}

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your shop account"
      subtitle="Start tracking daily sales, expenses, and udhaar in Tamil or English."
    >
      <Suspense fallback={<SignupFormFallback />}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}

