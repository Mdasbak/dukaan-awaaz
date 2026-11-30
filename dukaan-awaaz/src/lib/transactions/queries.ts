import { createClient } from '@/lib/supabase/server';
import { calculateAccountingSummary } from '@/lib/dashboard/accounting';
import {
  getKolkataDateOffsetString,
  getKolkataDateString,
  getKolkataDayRange,
} from '@/lib/date';
import type { TransactionType } from '@/types/database';

export type TransactionTypeFilter = 'all' | TransactionType;

export type TransactionRegisterItem = {
  id: string;
  transactionType: TransactionType;
  amount: number;
  description: string | null;
  paymentMethod: string | null;
  customerId: string | null;
  customerName: string | null;
  occurredAt: string;
  kolkataDate: string;
  source: string | null;
};

export type DailyRegisterTotal = {
  date: string;
  salesTotal: number;
  expensesTotal: number;
  netTotal: number;
  transactionCount: number;
};

export type TransactionsRegisterFilters = {
  from: string;
  to: string;
  type: TransactionTypeFilter;
  method: string;
};

export type TransactionsRegisterSummary = {
  salesTotal: number;
  cashSalesTotal: number;
  creditSalesTotal: number;
  expensesTotal: number;
  netTotal: number;
  transactionCount: number;
};

export type TransactionsRegisterResult = {
  transactions: TransactionRegisterItem[];
  dailyTotals: DailyRegisterTotal[];
  summary: TransactionsRegisterSummary | null;
  appliedFilters: TransactionsRegisterFilters;
  paymentMethodOptions: string[];
  todayYmd: string;
  totalBeforeFilters: number | null;
  dateValidationError: string | null;
  customerWarning: string | null;
  error: string | null;
};

type GenericRecord = Record<string, unknown>;

const STANDARD_PAYMENT_METHODS = ['cash', 'upi', 'bank', 'other'] as const;

function toStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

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

function normalizeTransactionType(rawType: unknown): TransactionType | null {
  if (typeof rawType !== 'string') return null;
  const normalized = rawType.trim().toLowerCase();
  if (normalized === 'sale') return 'sale';
  if (normalized === 'credit_sale') return 'credit_sale';
  if (normalized === 'expense') return 'expense';
  return null;
}

export function isValidKolkataYmd(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T12:00:00.000+05:30`);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return getKolkataDateString(parsed) === value;
}

function extractKolkataYmdFromTimestamp(rawTimestamp: string | null): string | null {
  if (!rawTimestamp) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawTimestamp)) {
    return isValidKolkataYmd(rawTimestamp) ? rawTimestamp : null;
  }
  const parsed = new Date(rawTimestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return getKolkataDateString(parsed);
}

function shiftKolkataYmd(ymd: string, deltaDays: number): string {
  const base = new Date(`${ymd}T12:00:00.000+05:30`);
  if (Number.isNaN(base.getTime())) return ymd;
  return getKolkataDateOffsetString(deltaDays, base);
}

export function normalizeTypeFilter(rawType: string | undefined): TransactionTypeFilter {
  if (!rawType) return 'all';
  const normalized = rawType.trim().toLowerCase();
  if (normalized === 'sale' || normalized === 'credit_sale' || normalized === 'expense') {
    return normalized;
  }
  return 'all';
}

export function normalizeMethodFilter(rawMethod: string | undefined): string {
  if (!rawMethod) return 'all';
  const normalized = rawMethod.trim().toLowerCase();
  return normalized.length > 0 ? normalized : 'all';
}

/**
 * Fetches a read-only, user-scoped Sales & Expense Register from `public.transactions`
 * and `public.customers` using the authenticated Supabase session and Asia/Kolkata
 * calendar-date boundaries.
 */
export async function getTransactionsRegisterData(
  userId: string,
  rawFilters: {
    from?: string;
    to?: string;
    type?: string;
    method?: string;
  } = {},
): Promise<TransactionsRegisterResult> {
  const supabase = await createClient();
  const todayYmd = getKolkataDateString();

  const fromParam = rawFilters.from?.trim() ?? '';
  const toParam = rawFilters.to?.trim() ?? '';
  const validFrom = isValidKolkataYmd(fromParam) ? fromParam : '';
  const validTo = isValidKolkataYmd(toParam) ? toParam : '';
  const typeFilter = normalizeTypeFilter(rawFilters.type);
  const methodFilter = normalizeMethodFilter(rawFilters.method);

  let dateValidationError: string | null = null;
  if (fromParam && !validFrom) {
    dateValidationError = 'Invalid start date filter ignored. Expected YYYY-MM-DD.';
  } else if (toParam && !validTo) {
    dateValidationError = 'Invalid end date filter ignored. Expected YYYY-MM-DD.';
  } else if (validFrom && validTo && validFrom > validTo) {
    dateValidationError = 'From date cannot be later than To date in Asia/Kolkata (IST).';
  }

  const appliedFilters: TransactionsRegisterFilters = {
    from: validFrom,
    to: validTo,
    type: typeFilter,
    method: methodFilter,
  };

  if (validFrom && validTo && validFrom > validTo) {
    return {
      transactions: [],
      dailyTotals: [],
      summary: {
        salesTotal: 0,
        cashSalesTotal: 0,
        creditSalesTotal: 0,
        expensesTotal: 0,
        netTotal: 0,
        transactionCount: 0,
      },
      appliedFilters,
      paymentMethodOptions: [...STANDARD_PAYMENT_METHODS],
      todayYmd,
      totalBeforeFilters: null,
      dateValidationError,
      customerWarning: null,
      error: null,
    };
  }

  let txQuery = supabase
    .from('transactions')
    .select(
      'id, customer_id, transaction_type, amount, description, payment_method, source, occurred_at, created_at',
    )
    .eq('user_id', userId)
    .order('occurred_at', { ascending: false })
    .order('created_at', { ascending: false });

  // Buffer SQL bounds by +/- 1 IST day so timezone conversions never clip edges,
  // then apply exact Asia/Kolkata calendar-date filtering in TypeScript.
  if (validFrom) {
    const bufferedStart = getKolkataDayRange(shiftKolkataYmd(validFrom, -1)).startIso;
    txQuery = txQuery.gte('occurred_at', bufferedStart);
  }
  if (validTo) {
    const bufferedEnd = getKolkataDayRange(shiftKolkataYmd(validTo, 1)).endIso;
    txQuery = txQuery.lte('occurred_at', bufferedEnd);
  }

  const [txResult, customersResult, totalCountResult] = await Promise.all([
    txQuery,
    supabase.from('customers').select('id, name').eq('user_id', userId),
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
  ]);

  if (txResult.error) {
    return {
      transactions: [],
      dailyTotals: [],
      summary: null,
      appliedFilters,
      paymentMethodOptions: [...STANDARD_PAYMENT_METHODS],
      todayYmd,
      totalBeforeFilters: totalCountResult.error ? null : (totalCountResult.count ?? null),
      dateValidationError,
      customerWarning: null,
      error:
        'Unable to load your transaction register right now. Please refresh and try again.',
    };
  }

  const customerNameById = new Map<string, string>();
  let customerWarning: string | null = null;
  if (customersResult.error) {
    customerWarning =
      'Customer names could not be loaded right now; linked transactions are shown without names.';
  } else {
    for (const row of (customersResult.data ?? []) as GenericRecord[]) {
      const id = toStringOrNull(row.id);
      const name = toStringOrNull(row.name);
      if (id && name) {
        customerNameById.set(id, name);
      }
    }
  }

  const discoveredMethods = new Set<string>(STANDARD_PAYMENT_METHODS);
  if (methodFilter !== 'all' && methodFilter !== 'unspecified') {
    discoveredMethods.add(methodFilter);
  }
  const itemsInDateRange: TransactionRegisterItem[] = [];

  for (const row of (txResult.data ?? []) as GenericRecord[]) {
    const id = toStringOrNull(row.id);
    const txType = normalizeTransactionType(row.transaction_type);
    const amount = toFiniteNumber(row.amount);
    if (!id || !txType || amount === null) continue;

    const rawOccurredAt =
      toStringOrNull(row.occurred_at) ?? toStringOrNull(row.created_at);
    const kolkataDate = extractKolkataYmdFromTimestamp(rawOccurredAt);
    if (!rawOccurredAt || !kolkataDate) continue;

    if (validFrom && kolkataDate < validFrom) continue;
    if (validTo && kolkataDate > validTo) continue;

    const rawMethod = toStringOrNull(row.payment_method);
    const normalizedMethod = rawMethod ? rawMethod.toLowerCase() : null;
    if (normalizedMethod) {
      discoveredMethods.add(normalizedMethod);
    }

    const customerId = toStringOrNull(row.customer_id);
    const customerName = customerId ? (customerNameById.get(customerId) ?? null) : null;

    itemsInDateRange.push({
      id,
      transactionType: txType,
      amount: Math.round(amount * 100) / 100,
      description: toStringOrNull(row.description),
      paymentMethod: normalizedMethod,
      customerId,
      customerName,
      occurredAt: rawOccurredAt,
      kolkataDate,
      source: toStringOrNull(row.source),
    });
  }

  const filteredItems = itemsInDateRange.filter((item) => {
    if (typeFilter !== 'all' && item.transactionType !== typeFilter) {
      return false;
    }
    if (methodFilter !== 'all') {
      if (methodFilter === 'unspecified') {
        if (item.paymentMethod !== null) return false;
      } else if (item.paymentMethod !== methodFilter) {
        return false;
      }
    }
    return true;
  });

  const summaryCalc = calculateAccountingSummary(
    filteredItems.map((item) => ({
      transaction_type: item.transactionType,
      amount: item.amount,
    })),
    [],
  );

  const summary: TransactionsRegisterSummary = {
    salesTotal: Math.round(summaryCalc.totalSales * 100) / 100,
    cashSalesTotal: Math.round(summaryCalc.cashSales * 100) / 100,
    creditSalesTotal: Math.round(summaryCalc.creditSales * 100) / 100,
    expensesTotal: Math.round(summaryCalc.expenses * 100) / 100,
    netTotal: Math.round((summaryCalc.totalSales - summaryCalc.expenses) * 100) / 100,
    transactionCount: summaryCalc.transactionCount,
  };

  const dailyBuckets = new Map<
    string,
    { salesTotal: number; expensesTotal: number; transactionCount: number }
  >();

  for (const item of filteredItems) {
    const bucket = dailyBuckets.get(item.kolkataDate) ?? {
      salesTotal: 0,
      expensesTotal: 0,
      transactionCount: 0,
    };
    if (item.transactionType === 'sale' || item.transactionType === 'credit_sale') {
      bucket.salesTotal += item.amount;
    } else if (item.transactionType === 'expense') {
      bucket.expensesTotal += item.amount;
    }
    bucket.transactionCount += 1;
    dailyBuckets.set(item.kolkataDate, bucket);
  }

  const dailyTotals: DailyRegisterTotal[] = Array.from(dailyBuckets.entries())
    .sort(([dateA], [dateB]) => (dateA < dateB ? 1 : dateA > dateB ? -1 : 0))
    .map(([date, bucket]) => {
      const salesTotal = Math.round(bucket.salesTotal * 100) / 100;
      const expensesTotal = Math.round(bucket.expensesTotal * 100) / 100;
      return {
        date,
        salesTotal,
        expensesTotal,
        netTotal: Math.round((salesTotal - expensesTotal) * 100) / 100,
        transactionCount: bucket.transactionCount,
      };
    });

  return {
    transactions: filteredItems,
    dailyTotals,
    summary,
    appliedFilters,
    paymentMethodOptions: Array.from(discoveredMethods),
    todayYmd,
    totalBeforeFilters: totalCountResult.error ? null : (totalCountResult.count ?? null),
    dateValidationError,
    customerWarning,
    error: null,
  };
}
