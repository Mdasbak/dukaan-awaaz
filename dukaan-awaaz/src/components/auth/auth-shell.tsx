import type { ReactNode } from 'react';
import { BookOpenCheck, Languages, Mic, ShieldCheck, Store } from 'lucide-react';

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

const HIGHLIGHTS = [
  {
    icon: Mic,
    title: 'Voice-First Khata',
    description: 'Record cash sales, udhaar credit, and expenses in natural Tamil or English.',
  },
  {
    icon: Languages,
    title: 'தமிழ் & English Ready',
    description: 'Built for everyday kirana shopkeepers with bilingual support.',
  },
  {
    icon: BookOpenCheck,
    title: 'Accurate Udhaar Ledger',
    description: 'Clear customer balances and repayments with zero manual math.',
  },
];

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060B16] text-slate-100">
      {/* Subtle fintech radial gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-24 h-[380px] w-[380px] rounded-full bg-sky-500/10 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8">
        {/* Brand & Value Panel */}
        <section className="mb-8 lg:col-span-5 lg:mb-0">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
            <Store className="h-3.5 w-3.5" />
            <span>Dukaan Awaaz • Kirana Accounting</span>
          </div>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Your shop&apos;s voice-powered{' '}
            <span className="text-emerald-400">hisab-kitab</span>.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            Simple, trustworthy accounting for Indian kirana stores — track sales,
            expenses, and customer udhaar in Tamil and English.
          </p>

          <div className="mt-8 hidden space-y-4 lg:block">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-800/80 bg-[#0B1324]/80 p-4 shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 hidden items-center gap-2 text-xs text-slate-400 lg:flex">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Private to your shop • Protected by row-level security</span>
          </div>
        </section>

        {/* Auth Card */}
        <section className="lg:col-span-7">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-800/90 bg-[#0B1324]/95 p-6 shadow-2xl shadow-black/50 backdrop-blur sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
            </div>
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}

