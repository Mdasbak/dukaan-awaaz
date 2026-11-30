'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Languages,
  LayoutDashboard,
  Menu,
  Mic,
  Settings,
  Store,
  Users,
  X,
} from 'lucide-react';
import { SignOutButton } from '@/components/auth/sign-out-button';
import type { LanguagePreference } from '@/lib/validators/auth';

type AppShellProps = {
  shopName: string;
  ownerName: string;
  userEmail: string;
  preferredLanguage: LanguagePreference;
  children: ReactNode;
};

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
};

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/voice', label: 'Voice Assistant', icon: Mic, badge: 'Voice' },
  { href: '/insights', label: 'Business Insights', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function getLanguageDisplay(language: LanguagePreference): string {
  switch (language) {
    case 'ta':
      return 'தமிழ் (Tamil)';
    case 'both':
      return 'தமிழ் + English';
    default:
      return 'English';
  }
}

export function AppShell({
  shopName,
  ownerName,
  userEmail,
  preferredLanguage,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActiveRoute = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const languageLabel = getLanguageDisplay(preferredLanguage);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B1324] px-4 py-5">
      <div className="space-y-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 px-1.5"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">
              Dukaan Awaaz
            </p>
            <p className="text-[11px] text-slate-400">Kirana Accounting</p>
          </div>
        </Link>

        {/* Shop & Profile Summary */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#060B16]/80 p-3.5">
          <p className="truncate text-sm font-semibold text-white">{shopName}</p>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {ownerName}
          </p>
          <p className="truncate text-[11px] text-slate-500">{userEmail}</p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <Languages className="h-3.5 w-3.5" />
            <span>{languageLabel}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Logout */}
      <div className="border-t border-slate-800/80 pt-4">
        <SignOutButton />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060B16] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-800/80">
        {sidebarContent}
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B1324]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#060B16] text-slate-200 transition hover:border-emerald-500/40"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {shopName}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {ownerName} • {languageLabel}
              </p>
            </div>
          </div>

          <Link
            href="/voice"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Mic className="h-4 w-4" />
            <span>Voice</span>
          </Link>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-slate-800 bg-[#0B1324] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="pb-20 lg:pb-10 lg:pl-64">
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Quick mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-800/90 bg-[#0B1324]/95 px-2 py-1.5 backdrop-blur lg:hidden"
      >
        {[
          { href: '/', label: 'Overview', icon: LayoutDashboard },
          { href: '/transactions', label: 'Entries', icon: ArrowLeftRight },
          { href: '/voice', label: 'Voice', icon: Mic },
          { href: '/customers', label: 'Udhaar', icon: Users },
          { href: '/settings', label: 'Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActiveRoute(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                active
                  ? 'text-emerald-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

