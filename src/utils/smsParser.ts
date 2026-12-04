import type { PaymentMethod, TransactionType } from '../types/ledger';

export interface ParsedSmsTransaction {
  amount: number;
  type: TransactionType;
  merchant: string;
  paymentMethod: PaymentMethod;
}

/**
 * Parses Indian bank & UPI SMS alerts (HDFC, SBI, ICICI, Axis, GPay, PhonePe, Paytm).
 */
export const parseIndianBankSms = (rawSms: string): ParsedSmsTransaction | null => {
  const text = (rawSms || '').trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  const amtMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const amount = amtMatch ? parseFloat(amtMatch[1].replace(/,/g, '')) : 0;
  if (!amount || isNaN(amount) || amount <= 0) {
    return null;
  }

  const isIncome =
    /\b(credited|received|deposited|refund|cashback)\b/i.test(lower) &&
    !/\b(debited|paid|sent|spent|withdrawn)\b/i.test(lower);

  const merchantMatch = text.match(
    /(?:to|at|from|towards|vpa)\s+([A-Za-z0-9 &._-]{2,40}?)(?=\s+(?:via|on|using|ref|upi|avl|bal|$|\.)|$)/i
  );
  const merchant = merchantMatch?.[1]?.trim().replace(/[.:-]+$/, '') || 'UPI Transfer';

  const paymentMethod: PaymentMethod = /\bcash\b/i.test(lower)
    ? 'Cash'
    : 'UPI';

  return {
    amount,
    type: isIncome ? 'income' : 'expense',
    merchant,
    paymentMethod,
  };
};
