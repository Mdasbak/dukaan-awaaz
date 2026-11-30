import type { TransactionType } from '@/types/database';

export type AccountingTransactionInput = {
  transaction_type: TransactionType;
  amount: number;
};

export type AccountingRepaymentInput = {
  amount: number;
};

export type AccountingSummary = {
  cashSales: number;
  creditSales: number;
  totalSales: number;
  expenses: number;
  repayments: number;
  cashReceived: number;
  outstandingUdhaar: number;
  transactionCount: number;
};

/**
 * Pure accounting calculation engine for Dukaan Awaaz:
 * - Total sales = sale + credit_sale (repayments are never counted as sales).
 * - Expenses = expense.
 * - Cash received = sale + repayments (credit_sale is non-cash until repaid).
 * - Outstanding udhaar = max(0, credit_sale - repayments).
 */
export function calculateAccountingSummary(
  transactions: readonly AccountingTransactionInput[],
  repayments: readonly AccountingRepaymentInput[],
): AccountingSummary {
  let cashSales = 0;
  let creditSales = 0;
  let expenses = 0;
  let transactionCount = 0;

  for (const tx of transactions) {
    const amount = Number.isFinite(tx.amount) ? tx.amount : 0;
    if (tx.transaction_type === 'sale') {
      cashSales += amount;
      transactionCount += 1;
    } else if (tx.transaction_type === 'credit_sale') {
      creditSales += amount;
      transactionCount += 1;
    } else if (tx.transaction_type === 'expense') {
      expenses += amount;
      transactionCount += 1;
    }
  }

  let totalRepayments = 0;
  for (const repayment of repayments) {
    const amount = Number.isFinite(repayment.amount) ? repayment.amount : 0;
    totalRepayments += amount;
  }

  const totalSales = cashSales + creditSales;
  const cashReceived = cashSales + totalRepayments;
  const outstandingUdhaar = Math.max(0, creditSales - totalRepayments);

  return {
    cashSales,
    creditSales,
    totalSales,
    expenses,
    repayments: totalRepayments,
    cashReceived,
    outstandingUdhaar,
    transactionCount,
  };
}

