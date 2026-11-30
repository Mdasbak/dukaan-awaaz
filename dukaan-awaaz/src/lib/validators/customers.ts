import * as z from 'zod';
import { getKolkataDateString } from '@/lib/date';

export const REPAYMENT_PAYMENT_METHODS = [
  'cash',
  'upi',
  'bank',
  'other',
] as const;

export type RepaymentPaymentMethod = (typeof REPAYMENT_PAYMENT_METHODS)[number];

export const customerIdSchema = z.uuid({
  error: 'Invalid customer identifier.',
});

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Customer name must be at least 2 characters.' })
    .max(100, { error: 'Customer name must be 100 characters or fewer.' }),
  phone: z
    .string()
    .trim()
    .max(20, { error: 'Phone number must be 20 characters or fewer.' })
    .refine(
      (val) => val.length === 0 || /^[+\d\s()-]{7,20}$/.test(val),
      { error: 'Please enter a valid phone number.' },
    )
    .transform((val) => (val.length === 0 ? null : val)),
  notes: z
    .string()
    .trim()
    .max(500, { error: 'Notes must be 500 characters or fewer.' })
    .transform((val) => (val.length === 0 ? null : val)),
});

export const repaymentSchema = z.object({
  customerId: z.uuid({ error: 'Please select a valid customer.' }),
  amount: z.coerce
    .number({ error: 'Please enter a valid repayment amount.' })
    .refine((value) => Number.isFinite(value), {
      error: 'Please enter a valid repayment amount.',
    })
    .refine((value) => value > 0, {
      error: 'Repayment amount must be greater than ₹0.',
    })
    .refine((value) => value <= 10_000_000, {
      error: 'Repayment amount cannot exceed ₹1,00,00,000.',
    })
    .refine((value) => Math.round(value * 100) === Math.round(value * 10000) / 100, {
      error: 'Repayment amount can have at most 2 decimal places.',
    }),
  paymentMethod: z.enum(REPAYMENT_PAYMENT_METHODS, {
    error: 'Please choose Cash, UPI, Bank, or Other.',
  }),
  paymentDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      error: 'Please select a valid payment date.',
    })
    .refine((ymd) => ymd <= getKolkataDateString(), {
      error: 'Payment date cannot be in the future.',
    }),
});

export type CustomerFormInput = z.infer<typeof customerSchema>;
export type RepaymentFormInput = z.infer<typeof repaymentSchema>;

