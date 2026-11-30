import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  Calendar,
  HandCoins,
  IndianRupee,
  Mic,
  Plus,
  Receipt,
  Sparkles,
  Store,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { OnboardingForm } from '@/components/auth/onboarding-form';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { RecentActivityList } from '@/components/dashboard/recent-activity-list';
import { SalesExpenseChart } from '@/components/dashboard/sales-expense-chart';
import { AppShell } from '@/components/layout/app-shell';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';
import { getDashboardData } from '@/lib/dashboard/queries';
import { formatIndianNumber, formatINR } from '@/lib/format';

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-[#060B16] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="h-24 rounded-3xl bg-[#0B1324]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-32 rounded-2xl bg-[#0B1324]" />
          <div className="h-32 rounded-2xl bg-[#0B1324]" />
          <div className="h-32 rounded-2xl bg-[#0B1324]" />
          <div className="h-32 rounded-2xl bg-[#0B1324]" />
        </div>
        <div className="h-80 rounded-3xl bg-[#0B1324]" />
        <div className="h-64 rounded-3xl bg-[#0B1324]" />
      </div>
    </div>
  );
}

async function OverviewContent() {
  await connection();
  const context = await requireShopkeeperContext();

  if (context.needsOnboarding) {
    return (
      <div className="relative min-h-screen bg-[#060B16] text-slate-100">
        <header className="border-b border-slate-800/80 bg-[#0B1324]/90 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Dukaan Awaaz</p>
                <p className="text-xs text-slate-400">Shopkeeper Onboarding</p>
              </div>
            </div>
            <SignOutButton />
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <section className="rounded-3xl border border-emerald-500/30 bg-[#0B1324] p-6 shadow-2xl shadow-black/40 sm:p-8">
            <div className="mb-6 flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                  Quick Onboarding
                </span>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  Set up your shop profile
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Confirm your kirana shop name and preferred language to open
                  your dashboard.
                </p>
              </div>
            </div>

            <OnboardingForm
              initialShopName={context.metadataShopName}
              initialLanguage={context.preferredLanguage}
              isOnboarding={true}
            />
          </section>
        </main>
      </div>
    );
  }

  const dashboard = await getDashboardData(context.user.id);

  const cashReceivedHint =
    dashboard.metrics.todayCashReceived !== null
      ? `Cash received today: ${formatINR(dashboard.metrics.todayCashReceived)}${
          dashboard.metrics.todayRepayments
            ? ` (incl. ${formatINR(dashboard.metrics.todayRepayments)} repayments)`
            : ''
        }`
      : 'Cash/UPI sales + Credit sales';

  const metricCards = [
    {
      label: "Today's Total Sales",
      value:
        dashboard.metrics.todaySales !== null
          ? formatINR(dashboard.metrics.todaySales)
          : 'Unavailable',
      hint: cashReceivedHint,
      icon: TrendingUp,
      accentClass: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25',
      valueClass:
        dashboard.metrics.todaySales !== null
          ? 'text-emerald-300'
          : 'text-rose-300 text-lg',
    },
    {
      label: "Today's Expenses",
      value:
        dashboard.metrics.todayExpenses !== null
          ? formatINR(dashboard.metrics.todayExpenses)
          : 'Unavailable',
      hint: 'Shop & supplier outflows today',
      icon: ArrowDownLeft,
      accentClass: 'bg-rose-500/15 text-rose-400 ring-rose-500/25',
      valueClass:
        dashboard.metrics.todayExpenses !== null
          ? 'text-rose-300'
          : 'text-rose-300 text-lg',
    },
    {
      label: 'Outstanding Udhaar',
      value:
        dashboard.metrics.outstandingUdhaar !== null
          ? formatINR(dashboard.metrics.outstandingUdhaar)
          : 'Unavailable',
      hint:
        dashboard.metrics.todayRepayments !== null &&
        dashboard.metrics.todayRepayments > 0
          ? `Repayments today: ${formatINR(dashboard.metrics.todayRepayments)}`
          : 'Credit sales minus repayments',
      icon: Wallet,
      accentClass: 'bg-sky-500/15 text-sky-400 ring-sky-500/25',
      valueClass:
        dashboard.metrics.outstandingUdhaar !== null
          ? 'text-sky-300'
          : 'text-rose-300 text-lg',
    },
    {
      label: "Today's Transactions",
      value:
        dashboard.metrics.todayTransactionCount !== null
          ? formatIndianNumber(dashboard.metrics.todayTransactionCount, 0)
          : 'Unavailable',
      hint: 'Sales & expenses recorded today',
      icon: Receipt,
      accentClass: 'bg-amber-500/15 text-amber-400 ring-amber-500/25',
      valueClass:
        dashboard.metrics.todayTransactionCount !== null
          ? 'text-white'
          : 'text-rose-300 text-lg',
    },
  ];

  return (
    <AppShell
      shopName={context.shopName}
      ownerName={context.ownerName}
      userEmail={context.user.email ?? ''}
      preferredLanguage={context.preferredLanguage}
    >
      <div className="space-y-6">
        {/* Dashboard Header */}
        <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-[#060B16] px-3 py-1 text-xs text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                <span>{dashboard.todayDateLabel} (IST)</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Vanakkam, {context.ownerName}
              </h1>
              <p className="text-sm text-slate-400">
                {context.shopName} • Daily business overview
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/voice"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <Mic className="h-4 w-4" />
                <span>Voice Transaction</span>
              </Link>
              <Link
                href="/transactions?action=sale"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B16] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
              >
                <Plus className="h-4 w-4 text-emerald-400" />
                <span>Add Sale</span>
              </Link>
              <Link
                href="/transactions?action=expense"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B16] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-rose-500/40 hover:text-white"
              >
                <IndianRupee className="h-4 w-4 text-rose-400" />
                <span>Add Expense</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Query Error Notice (if any) */}
        {dashboard.errors.length > 0 ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-0.5">
              {dashboard.errors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          </div>
        ) : null}

        {/* Business Metric Cards */}
        <section
          aria-label="Business metrics"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {metricCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-lg shadow-black/25"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {card.label}
                  </p>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${card.accentClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p
                  className={`mt-3 font-mono text-2xl font-semibold tracking-tight ${card.valueClass}`}
                >
                  {card.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">{card.hint}</p>
              </div>
            );
          })}
        </section>

        {/* Voice-First Assistant Banner & Quick Actions */}
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-emerald-500/25 bg-[#0B1324] p-6 shadow-lg shadow-black/25 lg:col-span-7">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <Mic className="h-3 w-3" />
                  <span>Voice-First Accounting</span>
                </div>
                <h2 className="text-lg font-semibold text-white">
                  Speak your daily entries in Tamil or English
                </h2>
                <p className="max-w-lg text-xs leading-relaxed text-slate-400">
                  Try saying &ldquo;Cash sale 450 rupees rice&rdquo; or
                  &ldquo;ரமேஷ் கணக்கில் 250 ரூபாய் கடன்&rdquo; to record
                  transactions hands-free.
                </p>
              </div>

              <Link
                href="/voice"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <Mic className="h-4 w-4" />
                <span>Open Voice Assistant</span>
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-6 shadow-lg shadow-black/25 lg:col-span-5">
            <h2 className="text-sm font-semibold text-white">Quick Actions</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Jump directly to common kirana workflows
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                {
                  href: '/transactions?action=sale',
                  label: 'Add Sale',
                  icon: Plus,
                  iconColor: 'text-emerald-400',
                },
                {
                  href: '/transactions?action=expense',
                  label: 'Add Expense',
                  icon: ArrowDownLeft,
                  iconColor: 'text-rose-400',
                },
                {
                  href: '/customers?action=new',
                  label: 'Add Customer',
                  icon: UserPlus,
                  iconColor: 'text-sky-400',
                },
                {
                  href: '/customers?action=repayment',
                  label: 'Record Repayment',
                  icon: HandCoins,
                  iconColor: 'text-amber-400',
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#060B16]/80 px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 shrink-0 ${action.iconColor}`} />
                      <span>{action.label}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7-Day Sales and Expenses Chart */}
        <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                7-Day Sales &amp; Expenses
              </h2>
              <p className="text-xs text-slate-400">
                Daily sales (cash + credit) vs expenses in Asia/Kolkata (IST)
              </p>
            </div>
            <span className="rounded-lg border border-slate-800 bg-[#060B16] px-3 py-1 text-[11px] font-medium text-slate-300">
              INR (₹)
            </span>
          </div>

          <SalesExpenseChart
            data={dashboard.chartSeries}
            hasData={dashboard.chartHasData}
            unavailable={dashboard.chartUnavailable}
          />
        </section>

        {/* Recent Activity */}
        <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Recent Activity
              </h2>
              <p className="text-xs text-slate-400">
                Latest sales, credit sales, expenses, and customer repayments
              </p>
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
            >
              <span>View all entries</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <RecentActivityList
            items={dashboard.recentActivity}
            unavailable={dashboard.activityUnavailable}
          />
        </section>
      </div>
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}
