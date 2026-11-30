import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CreditCard,
  IndianRupee,
  ReceiptText,
} from 'lucide-react';
import type { ActivityKind, RecentActivityItem } from '@/lib/dashboard/queries';
import { formatKolkataDateTime } from '@/lib/date';
import { formatINR } from '@/lib/format';

type RecentActivityListProps = {
  items: RecentActivityItem[];
  unavailable?: boolean;
};

const KIND_STYLES: Record<
  ActivityKind,
  {
    label: string;
    badgeClass: string;
    amountClass: string;
    sign: string;
    icon: typeof ArrowUpRight;
  }
> = {
  sale: {
    label: 'Sale',
    badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    amountClass: 'text-emerald-400',
    sign: '+',
    icon: ArrowUpRight,
  },
  credit_sale: {
    label: 'Credit Sale',
    badgeClass: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
    amountClass: 'text-sky-300',
    sign: '+',
    icon: CreditCard,
  },
  expense: {
    label: 'Expense',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
    amountClass: 'text-rose-400',
    sign: '-',
    icon: ArrowDownLeft,
  },
  repayment: {
    label: 'Repayment',
    badgeClass: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    amountClass: 'text-amber-300',
    sign: '',
    icon: IndianRupee,
  },
};

export function RecentActivityList({
  items,
  unavailable = false,
}: RecentActivityListProps) {
  if (unavailable && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/5 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <ReceiptText className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-white">
          Unable to load recent activity
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
          A database error occurred while fetching your recent entries. Please
          refresh to try again.
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
          <ReceiptText className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-white">
          No recent activity yet
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
          Your latest sales, credit sales, expenses, and customer repayments will
          appear here as soon as entries are recorded.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {items.map((item) => {
          const style = KIND_STYLES[item.kind];
          const Icon = style.icon;

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-800/90 bg-[#060B16]/70 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${style.badgeClass}`}
                  >
                    <Icon className="h-3 w-3" />
                    {style.label}
                  </span>
                  <p className="truncate text-sm font-medium text-white">
                    {item.description}
                  </p>
                </div>
                <p
                  className={`shrink-0 font-mono text-sm font-semibold ${style.amountClass}`}
                >
                  {style.sign}
                  {formatINR(item.amount)}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatKolkataDateTime(item.occurredAt)}
                </span>
                <span>{item.paymentMethod ?? 'Not specified'}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs font-medium uppercase tracking-wider text-slate-400">
              <th className="pb-3 pr-4">Type</th>
              <th className="pb-3 pr-4">Description</th>
              <th className="pb-3 pr-4">Payment Method</th>
              <th className="pb-3 pr-4">Date &amp; Time (IST)</th>
              <th className="pb-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((item) => {
              const style = KIND_STYLES[item.kind];
              const Icon = style.icon;

              return (
                <tr
                  key={item.id}
                  className="transition hover:bg-slate-800/25"
                >
                  <td className="py-3.5 pr-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${style.badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {style.label}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 font-medium text-slate-100">
                    {item.description}
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-slate-300 whitespace-nowrap">
                    {item.paymentMethod ?? 'Not specified'}
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-slate-400 whitespace-nowrap">
                    {formatKolkataDateTime(item.occurredAt)}
                  </td>
                  <td
                    className={`py-3.5 text-right font-mono text-sm font-semibold whitespace-nowrap ${style.amountClass}`}
                  >
                    {style.sign}
                    {formatINR(item.amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

