import { createClient } from '@/lib/supabase/server';
import {
  calculateAccountingSummary,
  type AccountingTransactionInput,
} from '@/lib/dashboard/accounting';
import {
  getKolkataDateOffsetString,
  getKolkataDateString,
  getKolkataDayRange,
} from '@/lib/date';
import type { TransactionType } from '@/types/database';

export type ActivityKind = 'sale' | 'credit_sale' | 'expense' | 'repayment';

export type DailyChartPoint = {
  date: string;
  label: string;
  sales: number;
  expenses: number;
};

export type RecentActivityItem = {
  id: string;
  kind: ActivityKind;
  description: string;
  amount: number;
  occurredAt: string;
  paymentMethod: string | null;
};

export type DashboardData = {
  todayDateLabel: string;
  metrics: {
    todaySales: number | null;
    todayExpenses: number | null;
    todayRepayments: number | null;
    todayCashReceived: number | null;
    outstandingUdhaar: number | null;
    todayTransactionCount: number | null;
  };
  chartSeries: DailyChartPoint[];
  chartHasData: boolean;
  chartUnavailable: boolean;
  recentActivity: RecentActivityItem[];
  activityUnavailable: boolean;
  errors: string[];
};

type GenericRecord = Record<string, unknown>;

const SHORT_DATE_LABEL_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
});

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function toTimestampMs(value: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function formatChartDayLabel(ymd: string): string {
  const date = new Date(`${ymd}T12:00:00.000+05:30`);
  return Number.isNaN(date.getTime()) ? ymd : SHORT_DATE_LABEL_FORMATTER.format(date);
}

function extractKolkataYmdFromTimestamp(rawTimestamp: string | null): string | null {
  if (!rawTimestamp) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(rawTimestamp)) {
    return rawTimestamp;
  }

  const parsed = new Date(rawTimestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return getKolkataDateString(parsed);
}

function normalizeTransactionType(rawType: unknown): TransactionType | null {
  if (typeof rawType !== 'string') return null;
  const normalized = rawType.trim().toLowerCase();

  if (normalized === 'sale') return 'sale';
  if (normalized === 'credit_sale') return 'credit_sale';
  if (normalized === 'expense') return 'expense';
  return null;
}

function extractOutstandingFromBalanceRow(row: GenericRecord): number | null {
  const directKeys = [
    'outstanding_balance',
    'outstanding',
    'balance',
    'due_amount',
    'net_balance',
  ];

  for (const key of directKeys) {
    if (key in row && row[key] !== null && row[key] !== undefined) {
      return toFiniteNumber(row[key]);
    }
  }

  const creditKey = ['total_credit', 'credit_total', 'total_udhaar'].find(
    (k) => k in row,
  );
  const repaidKey = ['total_repaid', 'repaid_total', 'total_repayments'].find(
    (k) => k in row,
  );

  if (creditKey && repaidKey) {
    const credit = toFiniteNumber(row[creditKey]);
    const repaid = toFiniteNumber(row[repaidKey]);
    if (credit !== null && repaid !== null) {
      return Math.max(0, credit - repaid);
    }
  }

  return null;
}

function extractDailySummaryMetrics(
  row: GenericRecord,
): { date: string; sales: number; expenses: number } | null {
  const dateKey = ['business_date', 'summary_date', 'date', 'day'].find(
    (k) => k in row && row[k] != null,
  );
  if (!dateKey) return null;

  const ymd = extractKolkataYmdFromTimestamp(toStringOrNull(row[dateKey]));
  if (!ymd) return null;

  let sales: number | null = null;
  if ('total_sales' in row) {
    sales = toFiniteNumber(row.total_sales);
  } else if ('sales' in row) {
    sales = toFiniteNumber(row.sales);
  } else if ('cash_sales' in row || 'sale_amount' in row || 'credit_sales' in row) {
    const cash = toFiniteNumber(row.cash_sales ?? row.sale_amount) ?? 0;
    const credit = toFiniteNumber(row.credit_sales) ?? 0;
    sales = cash + credit;
  }

  let expenses: number | null = null;
  if ('expenses' in row) {
    expenses = toFiniteNumber(row.expenses);
  } else if ('total_expenses' in row) {
    expenses = toFiniteNumber(row.total_expenses);
  }

  if (sales === null || expenses === null) return null;

  return { date: ymd, sales, expenses };
}

/**
 * Fetches real, user-scoped dashboard metrics, 7-day sales/expense series,
 * and recent activity for the authenticated shopkeeper in `Asia/Kolkata`.
 *
 * Uses `transactions.transaction_type` (`sale | expense | credit_sale`) and
 * `transactions.occurred_at` / `repayments.paid_at` for business reporting.
 * Never converts database query errors into synthetic zero metrics.
 */
export async function getDashboardData(userId: string): Promise<DashboardData> {
  const supabase = await createClient();
  const now = new Date();
  const todayYmd = getKolkataDateString(now);
  const sevenDayDates = Array.from({ length: 7 }, (_, index) =>
    getKolkataDateOffsetString(index - 6, now),
  );
  const windowStartYmd = sevenDayDates[0];
  const { startIso: windowStartIso } = getKolkataDayRange(windowStartYmd);
  const { startIso: todayStartIso, endIso: todayEndIso } =
    getKolkataDayRange(todayYmd);

  // Buffer by 1 day on the SQL boundary, then filter strictly by epoch ms
  // and Asia/Kolkata calendar date in TypeScript.
  const bufferedStartIso = getKolkataDayRange(
    getKolkataDateOffsetString(-7, now),
  ).startIso;

  const windowStartMs = Date.parse(windowStartIso);
  const todayEndMs = Date.parse(todayEndIso);

  const errors: string[] = [];

  const [
    windowTransactionsResult,
    todayRepaymentsResult,
    recentTransactionsResult,
    recentRepaymentsResult,
    customerBalancesResult,
    dailySummaryResult,
    customersResult,
  ] = await Promise.all([
    supabase
      .from('transactions')
      .select(
        'id, customer_id, transaction_type, amount, description, payment_method, occurred_at, created_at',
      )
      .eq('user_id', userId)
      .gte('occurred_at', bufferedStartIso)
      .lte('occurred_at', todayEndIso)
      .order('occurred_at', { ascending: false }),
    supabase
      .from('repayments')
      .select('id, amount, paid_at, created_at')
      .eq('user_id', userId)
      .gte('paid_at', todayStartIso)
      .lte('paid_at', todayEndIso),
    supabase
      .from('transactions')
      .select(
        'id, customer_id, transaction_type, amount, description, payment_method, occurred_at, created_at',
      )
      .eq('user_id', userId)
      .order('occurred_at', { ascending: false })
      .limit(10),
    supabase
      .from('repayments')
      .select('id, customer_id, transaction_id, amount, payment_method, paid_at, created_at')
      .eq('user_id', userId)
      .order('paid_at', { ascending: false })
      .limit(10),
    supabase
      .from('customer_balances')
      .select('*')
      .eq('user_id', userId),
    supabase
      .from('daily_business_summary')
      .select('*')
      .eq('user_id', userId)
      .limit(365),
    supabase
      .from('customers')
      .select('id, name')
      .eq('user_id', userId),
  ]);

  if (windowTransactionsResult.error) {
    errors.push('Unable to load transactions for today and the 7-day summary.');
  }
  if (todayRepaymentsResult.error) {
    errors.push("Unable to load today's repayments for cash received calculation.");
  }

  const activityUnavailable = Boolean(
    recentTransactionsResult.error || recentRepaymentsResult.error,
  );
  if (activityUnavailable) {
    errors.push('Unable to load complete recent shop activity.');
  }

  const customerNameById = new Map<string, string>();
  if (!customersResult.error && Array.isArray(customersResult.data)) {
    for (const customer of customersResult.data as GenericRecord[]) {
      const id = toStringOrNull(customer.id);
      const name = toStringOrNull(customer.name);
      if (id && name) {
        customerNameById.set(id, name);
      }
    }
  }

  // Bucket 7-day transactions in Asia/Kolkata using occurred_at
  const dailyMap = new Map<
    string,
    { sales: number; expenses: number; transactions: AccountingTransactionInput[] }
  >();
  for (const date of sevenDayDates) {
    dailyMap.set(date, { sales: 0, expenses: 0, transactions: [] });
  }

  if (!windowTransactionsResult.error) {
    const windowRows = (windowTransactionsResult.data ?? []) as GenericRecord[];
    for (const row of windowRows) {
      const occurredAt = toStringOrNull(row.occurred_at);
      const occurredMs = toTimestampMs(occurredAt);
      if (occurredMs === null || occurredMs < windowStartMs || occurredMs > todayEndMs) {
        continue;
      }

      const ymd = extractKolkataYmdFromTimestamp(occurredAt);
      if (!ymd || !dailyMap.has(ymd)) continue;

      const txType = normalizeTransactionType(row.transaction_type);
      const amount = toFiniteNumber(row.amount);
      if (!txType || amount === null) continue;

      const bucket = dailyMap.get(ymd)!;
      bucket.transactions.push({ transaction_type: txType, amount });

      if (txType === 'sale' || txType === 'credit_sale') {
        bucket.sales += amount;
      } else if (txType === 'expense') {
        bucket.expenses += amount;
      }
    }
  }

  // Compute today's summary only if underlying queries succeeded (no silent zeroes on DB errors)
  let todaySales: number | null = null;
  let todayExpenses: number | null = null;
  let todayTransactionCount: number | null = null;
  let todayRepayments: number | null = null;
  let todayCashReceived: number | null = null;

  const todayTxList = dailyMap.get(todayYmd)?.transactions ?? [];
  const todayRepaymentRows = (todayRepaymentsResult.data ?? []) as GenericRecord[];
  const todayRepaymentsList = todayRepaymentRows
    .map((row) => ({ amount: toFiniteNumber(row.amount) }))
    .filter((r): r is { amount: number } => r.amount !== null);

  if (!windowTransactionsResult.error) {
    const txOnlySummary = calculateAccountingSummary(todayTxList, []);
    todaySales = txOnlySummary.totalSales;
    todayExpenses = txOnlySummary.expenses;
    todayTransactionCount = txOnlySummary.transactionCount;

    if (!todayRepaymentsResult.error) {
      const fullSummary = calculateAccountingSummary(
        todayTxList,
        todayRepaymentsList,
      );
      todayRepayments = fullSummary.repayments;
      todayCashReceived = fullSummary.cashReceived;
    }
  } else if (!todayRepaymentsResult.error) {
    const repaymentOnly = calculateAccountingSummary([], todayRepaymentsList);
    todayRepayments = repaymentOnly.repayments;
  }

  // 7-day chart: use daily_business_summary if it succeeded with compatible columns
  // and covers our dates; otherwise use transactions bucketed by occurred_at in IST.
  let chartFromSummaryView = false;
  const summaryMap = new Map<string, { sales: number; expenses: number }>();
  for (const date of sevenDayDates) {
    summaryMap.set(date, { sales: 0, expenses: 0 });
  }

  if (
    !dailySummaryResult.error &&
    Array.isArray(dailySummaryResult.data) &&
    dailySummaryResult.data.length > 0
  ) {
    let validRows = 0;
    for (const row of dailySummaryResult.data as GenericRecord[]) {
      const extracted = extractDailySummaryMetrics(row);
      if (extracted) {
        validRows += 1;
        if (summaryMap.has(extracted.date)) {
          summaryMap.set(extracted.date, {
            sales: extracted.sales,
            expenses: extracted.expenses,
          });
        }
      }
    }
    if (validRows > 0) {
      chartFromSummaryView = true;
    }
  }

  const chartUnavailable = Boolean(
    windowTransactionsResult.error && !chartFromSummaryView,
  );

  const chartSeries: DailyChartPoint[] = sevenDayDates.map((date) => {
    const source = chartFromSummaryView ? summaryMap.get(date)! : dailyMap.get(date)!;
    return {
      date,
      label: formatChartDayLabel(date),
      sales: source.sales,
      expenses: source.expenses,
    };
  });

  const chartHasData =
    !chartUnavailable &&
    chartSeries.some((point) => point.sales > 0 || point.expenses > 0);

  // Outstanding Udhaar: prefer customer_balances view if compatible;
  // otherwise compute credit_sale minus repayments scoped to userId.
  // Never default to 0 if queries fail.
  let outstandingUdhaar: number | null = null;
  let usedCustomerBalancesView = false;

  if (!customerBalancesResult.error && Array.isArray(customerBalancesResult.data)) {
    const rows = customerBalancesResult.data as GenericRecord[];
    if (rows.length === 0) {
      usedCustomerBalancesView = true;
      outstandingUdhaar = 0;
    } else {
      let runningTotal = 0;
      let parsedAll = true;
      for (const row of rows) {
        const balance = extractOutstandingFromBalanceRow(row);
        if (balance === null) {
          parsedAll = false;
          break;
        }
        runningTotal += Math.max(0, balance);
      }
      if (parsedAll) {
        usedCustomerBalancesView = true;
        outstandingUdhaar = runningTotal;
      }
    }
  }

  if (!usedCustomerBalancesView) {
    const [allCreditResult, allRepaymentsResult] = await Promise.all([
      supabase
        .from('transactions')
        .select('amount')
        .eq('user_id', userId)
        .eq('transaction_type', 'credit_sale'),
      supabase
        .from('repayments')
        .select('amount')
        .eq('user_id', userId),
    ]);

    if (allCreditResult.error || allRepaymentsResult.error) {
      errors.push('Unable to calculate outstanding udhaar.');
      outstandingUdhaar = null;
    } else {
      const creditRows = ((allCreditResult.data ?? []) as GenericRecord[]).map(
        (row) => ({
          transaction_type: 'credit_sale' as const,
          amount: toFiniteNumber(row.amount) ?? 0,
        }),
      );
      const repaymentRows = ((allRepaymentsResult.data ?? []) as GenericRecord[]).map(
        (row) => ({
          amount: toFiniteNumber(row.amount) ?? 0,
        }),
      );
      outstandingUdhaar = calculateAccountingSummary(
        creditRows,
        repaymentRows,
      ).outstandingUdhaar;
    }
  }

  // Merge recent transactions (ordered by occurred_at) and repayments (ordered by paid_at)
  const activityItems: RecentActivityItem[] = [];

  if (!recentTransactionsResult.error) {
    for (const row of (recentTransactionsResult.data ?? []) as GenericRecord[]) {
      const txType = normalizeTransactionType(row.transaction_type);
      const amount = toFiniteNumber(row.amount);
      if (!txType || amount === null) continue;

      const id = toStringOrNull(row.id) ?? `${txType}-${activityItems.length}`;
      const customerId = toStringOrNull(row.customer_id);
      const customerName = customerId ? customerNameById.get(customerId) : undefined;
      const defaultLabel =
        txType === 'credit_sale'
          ? customerName
            ? `Credit sale to ${customerName}`
            : 'Credit sale (Udhaar)'
          : txType === 'expense'
            ? 'Shop expense'
            : 'Shop sale';

      const description = toStringOrNull(row.description) ?? defaultLabel;
      const occurredAt =
        toStringOrNull(row.occurred_at) ??
        toStringOrNull(row.created_at) ??
        now.toISOString();

      activityItems.push({
        id: `tx-${id}`,
        kind: txType,
        description,
        amount,
        occurredAt,
        paymentMethod: toStringOrNull(row.payment_method),
      });
    }
  }

  if (!recentRepaymentsResult.error) {
    for (const row of (recentRepaymentsResult.data ?? []) as GenericRecord[]) {
      const amount = toFiniteNumber(row.amount);
      if (amount === null) continue;

      const id = toStringOrNull(row.id) ?? `repay-${activityItems.length}`;
      const customerId = toStringOrNull(row.customer_id);
      const customerName = customerId ? customerNameById.get(customerId) : undefined;
      const description = customerName
        ? `Repayment from ${customerName}`
        : 'Udhaar repayment';

      const occurredAt =
        toStringOrNull(row.paid_at) ??
        toStringOrNull(row.created_at) ??
        now.toISOString();

      activityItems.push({
        id: `rep-${id}`,
        kind: 'repayment',
        description,
        amount,
        occurredAt,
        paymentMethod: toStringOrNull(row.payment_method),
      });
    }
  }

  activityItems.sort((a, b) => {
    const timeA = toTimestampMs(a.occurredAt) ?? 0;
    const timeB = toTimestampMs(b.occurredAt) ?? 0;
    return timeB - timeA;
  });

  const todayDateLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return {
    todayDateLabel,
    metrics: {
      todaySales,
      todayExpenses,
      todayRepayments,
      todayCashReceived,
      outstandingUdhaar,
      todayTransactionCount,
    },
    chartSeries,
    chartHasData,
    chartUnavailable,
    recentActivity: activityItems.slice(0, 8),
    activityUnavailable,
    errors,
  };
}
