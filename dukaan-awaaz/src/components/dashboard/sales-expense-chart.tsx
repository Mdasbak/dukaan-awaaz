'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Mic } from 'lucide-react';
import type { DailyChartPoint } from '@/lib/dashboard/queries';
import { formatINR, formatINRCompact } from '@/lib/format';

type SalesExpenseChartProps = {
  data: DailyChartPoint[];
  hasData: boolean;
  unavailable?: boolean;
};

type CustomTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
};

function ChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-700/80 bg-[#060B16]/95 px-3.5 py-2.5 shadow-xl">
      <p className="mb-1.5 text-xs font-semibold text-slate-200">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white">
              {formatINR(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SalesExpenseChart({
  data,
  hasData,
  unavailable = false,
}: SalesExpenseChartProps) {
  if (unavailable) {
    return (
      <div className="flex h-[280px] flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/5 px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-white">
          Unable to load 7-day chart data
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
          We could not fetch your sales and expense records right now. Please
          refresh the page to try again.
        </p>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="flex h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#060B16]/60 px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-emerald-400">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-white">
          No sales or expenses recorded in the last 7 days
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
          Once you record cash sales, credit sales (udhaar), or shop expenses,
          your 7-day cashflow trend will appear here automatically.
        </p>
        <Link
          href="/voice"
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <Mic className="h-3.5 w-3.5" />
          <span>Explore Voice Assistant</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
          barGap={6}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#1E293B"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#94A3B8', fontSize: 12 }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={64}
            tick={{ fill: '#94A3B8', fontSize: 12 }}
            tickFormatter={(value: number) => formatINRCompact(value)}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
          />
          <Legend
            wrapperStyle={{ paddingTop: 12, fontSize: 12 }}
            iconType="circle"
          />
          <Bar
            dataKey="sales"
            name="Total Sales"
            fill="#10B981"
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill="#F43F5E"
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

