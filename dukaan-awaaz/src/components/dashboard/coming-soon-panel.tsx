import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft, Clock3 } from 'lucide-react';

type ComingSoonPanelProps = {
  icon: LucideIcon;
  badge: string;
  title: string;
  description: string;
  plannedCapabilities: string[];
  requestedActionLabel?: string;
};

export function ComingSoonPanel({
  icon: Icon,
  badge,
  title,
  description,
  plannedCapabilities,
  requestedActionLabel,
}: ComingSoonPanelProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-6 shadow-xl shadow-black/30 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-300">
                <Clock3 className="h-3.5 w-3.5" />
                <span>{badge}</span>
              </span>
              <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
                {title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
                {description}
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Overview</span>
          </Link>
        </div>

        {requestedActionLabel ? (
          <div className="mt-6 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Selected quick action: <strong className="font-semibold">{requestedActionLabel}</strong>{' '}
            — this workflow is scheduled for the upcoming feature phase and is not active yet.
          </div>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plannedCapabilities.map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-slate-800/80 bg-[#060B16]/70 p-4 text-xs leading-relaxed text-slate-300"
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

