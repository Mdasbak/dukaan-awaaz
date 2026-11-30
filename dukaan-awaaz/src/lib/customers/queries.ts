import { createClient } from '@/lib/supabase/server';
import { customerIdSchema } from '@/lib/validators/customers';
import type { TableRow, TransactionType } from '@/types/database';

export type CustomerBalanceSummary = {
  totalCredit: number;
  totalRepaid: number;
  outstanding: number;
  isInconsistent: boolean;
};

export type CustomerListItem = {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  createdAt: string;
  totalCredit: number;
  totalRepaid: number;
  outstanding: number;
  isInconsistent: boolean;
  creditCount: number;
  repaymentCount: number;
  lastActivityAt: string | null;
};

export type CustomersDirectoryResult = {
  customers: CustomerListItem[];
  summary: {
    totalCustomers: number;
    totalOutstandingCredit: number;
    inconsistentCount: number;
  } | null;
  error: string | null;
};

export type CustomerCreditSaleEntry = {
  id: string;
  amount: number;
  description: string | null;
  paymentMethod: string | null;
  occurredAt: string;
  createdAt: string;
};

export type CustomerRepaymentEntry = {
  id: string;
  transactionId: string | null;
  amount: number;
  paymentMethod: string | null;
  paidAt: string;
  createdAt: string;
};

export type CustomerHistoryEntry = {
  id: string;
  kind: 'credit_sale' | 'repayment';
  amount: number;
  description: string;
  paymentMethod: string | null;
  timestamp: string;
};

export type CustomerDetailResult =
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | {
      status: 'ok';
      customer: TableRow<'customers'>;
      balance: CustomerBalanceSummary;
      creditSales: CustomerCreditSaleEntry[];
      repayments: CustomerRepaymentEntry[];
      chronologicalHistory: CustomerHistoryEntry[];
      totalTransactionCount: number;
      hasFinancialRecords: boolean;
    };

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

/**
 * Computes customer Udhaar balance without silent clamping:
 * `outstanding = totalCredit - totalRepaid`.
 * Flags `isInconsistent = true` when repayments exceed credit sales (`outstanding < 0`).
 */
export function calculateCustomerUdhaarBalance(
  totalCredit: number,
  totalRepaid: number,
): CustomerBalanceSummary {
  const credit = Number.isFinite(totalCredit) ? totalCredit : 0;
  const repaid = Number.isFinite(totalRepaid) ? totalRepaid : 0;
  const outstanding = Math.round((credit - repaid) * 100) / 100;

  return {
    totalCredit: Math.round(credit * 100) / 100,
    totalRepaid: Math.round(repaid * 100) / 100,
    outstanding,
    isInconsistent: outstanding < 0,
  };
}

function getNewerIso(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b) > Date.parse(a) ? b : a;
}

export async function getCustomersDirectoryData(
  userId: string,
): Promise<CustomersDirectoryResult> {
  const supabase = await createClient();

  const [customersRes, creditSalesRes, repaymentsRes] = await Promise.all([
    supabase
      .from('customers')
      .select('id, user_id, name, phone, notes, created_at')
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select('id, customer_id, amount, occurred_at')
      .eq('user_id', userId)
      .eq('transaction_type', 'credit_sale'),
    supabase
      .from('repayments')
      .select('id, customer_id, amount, paid_at')
      .eq('user_id', userId),
  ]);

  if (customersRes.error || creditSalesRes.error || repaymentsRes.error) {
    return {
      customers: [],
      summary: null,
      error:
        'Unable to load customer directory and udhaar balances right now. Please refresh and try again.',
    };
  }

  const creditByCustomer = new Map<
    string,
    { sum: number; count: number; lastAt: string | null }
  >();
  for (const tx of creditSalesRes.data ?? []) {
    if (!tx.customer_id) continue;
    const amount = toFiniteNumber(tx.amount);
    if (amount === null) continue;
    const prev = creditByCustomer.get(tx.customer_id) ?? {
      sum: 0,
      count: 0,
      lastAt: null,
    };
    creditByCustomer.set(tx.customer_id, {
      sum: prev.sum + amount,
      count: prev.count + 1,
      lastAt: getNewerIso(prev.lastAt, tx.occurred_at),
    });
  }

  const repaidByCustomer = new Map<
    string,
    { sum: number; count: number; lastAt: string | null }
  >();
  for (const rep of repaymentsRes.data ?? []) {
    if (!rep.customer_id) continue;
    const amount = toFiniteNumber(rep.amount);
    if (amount === null) continue;
    const prev = repaidByCustomer.get(rep.customer_id) ?? {
      sum: 0,
      count: 0,
      lastAt: null,
    };
    repaidByCustomer.set(rep.customer_id, {
      sum: prev.sum + amount,
      count: prev.count + 1,
      lastAt: getNewerIso(prev.lastAt, rep.paid_at),
    });
  }

  let totalOutstandingCredit = 0;
  let inconsistentCount = 0;

  const customers: CustomerListItem[] = (customersRes.data ?? []).map((cust) => {
    const creditInfo = creditByCustomer.get(cust.id) ?? {
      sum: 0,
      count: 0,
      lastAt: null,
    };
    const repaidInfo = repaidByCustomer.get(cust.id) ?? {
      sum: 0,
      count: 0,
      lastAt: null,
    };
    const balance = calculateCustomerUdhaarBalance(
      creditInfo.sum,
      repaidInfo.sum,
    );

    totalOutstandingCredit += balance.outstanding;
    if (balance.isInconsistent) {
      inconsistentCount += 1;
    }

    return {
      id: cust.id,
      name: cust.name,
      phone: cust.phone,
      notes: cust.notes,
      createdAt: cust.created_at,
      totalCredit: balance.totalCredit,
      totalRepaid: balance.totalRepaid,
      outstanding: balance.outstanding,
      isInconsistent: balance.isInconsistent,
      creditCount: creditInfo.count,
      repaymentCount: repaidInfo.count,
      lastActivityAt: getNewerIso(creditInfo.lastAt, repaidInfo.lastAt),
    };
  });

  return {
    customers,
    summary: {
      totalCustomers: customers.length,
      totalOutstandingCredit: Math.round(totalOutstandingCredit * 100) / 100,
      inconsistentCount,
    },
    error: null,
  };
}

export async function getCustomerDetailData(
  userId: string,
  customerId: string,
): Promise<CustomerDetailResult> {
  const parsedId = customerIdSchema.safeParse(customerId);
  if (!parsedId.success) {
    return { status: 'not_found' };
  }

  const supabase = await createClient();

  const [customerRes, transactionsRes, repaymentsRes] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('id', parsedId.data)
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('transactions')
      .select(
        'id, transaction_type, amount, description, payment_method, occurred_at, created_at',
      )
      .eq('user_id', userId)
      .eq('customer_id', parsedId.data)
      .order('occurred_at', { ascending: false }),
    supabase
      .from('repayments')
      .select('id, transaction_id, amount, payment_method, paid_at, created_at')
      .eq('user_id', userId)
      .eq('customer_id', parsedId.data)
      .order('paid_at', { ascending: false }),
  ]);

  if (customerRes.error) {
    return {
      status: 'error',
      message: 'Unable to load customer profile right now.',
    };
  }

  if (!customerRes.data) {
    return { status: 'not_found' };
  }

  if (transactionsRes.error || repaymentsRes.error) {
    return {
      status: 'error',
      message: 'Unable to load this customer’s financial ledger right now.',
    };
  }

  const allTransactions = transactionsRes.data ?? [];
  const allRepayments = repaymentsRes.data ?? [];

  const creditSales: CustomerCreditSaleEntry[] = [];
  let creditTotal = 0;

  for (const tx of allTransactions) {
    const txType = tx.transaction_type as TransactionType;
    if (txType !== 'credit_sale') continue;
    const amount = toFiniteNumber(tx.amount) ?? 0;
    creditTotal += amount;
    creditSales.push({
      id: tx.id,
      amount,
      description: tx.description,
      paymentMethod: tx.payment_method,
      occurredAt: tx.occurred_at,
      createdAt: tx.created_at,
    });
  }

  const repayments: CustomerRepaymentEntry[] = [];
  let repaidTotal = 0;

  for (const rep of allRepayments) {
    const amount = toFiniteNumber(rep.amount) ?? 0;
    repaidTotal += amount;
    repayments.push({
      id: rep.id,
      transactionId: rep.transaction_id,
      amount,
      paymentMethod: rep.payment_method,
      paidAt: rep.paid_at,
      createdAt: rep.created_at,
    });
  }

  const balance = calculateCustomerUdhaarBalance(creditTotal, repaidTotal);

  const chronologicalHistory: CustomerHistoryEntry[] = [
    ...creditSales.map((entry) => ({
      id: `credit-${entry.id}`,
      kind: 'credit_sale' as const,
      amount: entry.amount,
      description: entry.description || 'Credit sale (Udhaar)',
      paymentMethod: entry.paymentMethod,
      timestamp: entry.occurredAt || entry.createdAt,
    })),
    ...repayments.map((entry) => ({
      id: `repay-${entry.id}`,
      kind: 'repayment' as const,
      amount: entry.amount,
      description: 'Udhaar repayment',
      paymentMethod: entry.paymentMethod,
      timestamp: entry.paidAt || entry.createdAt,
    })),
  ].sort((a, b) => {
    const msA = Date.parse(a.timestamp) || 0;
    const msB = Date.parse(b.timestamp) || 0;
    return msB - msA;
  });

  return {
    status: 'ok',
    customer: customerRes.data,
    balance,
    creditSales,
    repayments,
    chronologicalHistory,
    totalTransactionCount: allTransactions.length,
    hasFinancialRecords: allTransactions.length > 0 || allRepayments.length > 0,
  };
}

