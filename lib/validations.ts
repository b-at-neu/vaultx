import { z } from 'zod';

import currencies from '@/lib/currencies.json';

const cardName = z.string().trim().min(1, 'Enter a card name.').max(100, 'Name must be 100 characters or fewer.');
const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .refine((c) => currencies.some(({ code }) => code === c), 'Choose a valid currency.');

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const cardSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('CREDIT'), name: cardName, currency: currencyCode }),
  z.object({ type: z.literal('DEBIT'), name: cardName, accountId: z.uuid('Choose an account.') }),
]);
export type CardInput = z.infer<typeof cardSchema>;

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .transform((s) => s.replace(/\s+/g, ' ')),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address.').max(254, 'Enter a valid email address.')),
});

export const signUpSchema = z.object({
  name: profileSchema.shape.name,
  email: profileSchema.shape.email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const loginSchema = z.object({
  email: profileSchema.shape.email,
  password: z.string().min(1, 'Enter your password.'),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const accountName = z
  .string()
  .trim()
  .min(1, 'Enter an account name.')
  .max(100, 'Name must be 100 characters or fewer.')
  .transform((s) => s.replace(/\s+/g, ' '));

export const accountSchema = z.object({ name: accountName, currency: currencyCode });

export const accountIdSchema = z.string().min(1);

export type AccountInput = z.infer<typeof accountSchema>;

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a category name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .transform((s) => s.replace(/\s+/g, ' ')),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be 500 characters or fewer.')
    .nullish()
    .transform((s) => s?.replace(/\s+/g, ' ') || null),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export const vendorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a vendor name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .transform((s) => s.replace(/\s+/g, ' ')),
  matchPatterns: z
    .array(z.string().trim().max(100, 'Each pattern must be 100 characters or fewer.'))
    .max(20, 'Add 20 patterns or fewer.')
    .default([])
    .transform((patterns) => {
      const seen = new Set<string>();
      return patterns.filter((p) => {
        if (!p) return false;
        const lower = p.toLowerCase();
        if (seen.has(lower)) return false;
        seen.add(lower);
        return true;
      });
    }),
});

export type VendorInput = z.infer<typeof vendorSchema>;

export const personSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .transform((s) => s.replace(/\s+/g, ' ')),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address.').max(254, 'Enter a valid email address.'))
    .nullable(),
});

export type PersonInput = z.infer<typeof personSchema>;

export const budgetSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a budget name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .transform((s) => s.replace(/\s+/g, ' ')),
  categoryId: z.uuid('Choose a category.').nullable(),
  period: z.enum(['WEEK', 'MONTH', 'YEAR'], 'Choose a period.'),
  currency: currencyCode,
  amount: z
    .int('Enter a limit greater than zero.')
    .positive('Enter a limit greater than zero.')
    .max(2_147_483_647, 'That limit is too large.'),
  date: z.iso.date('Choose a valid date.'),
});

export type BudgetInput = z.infer<typeof budgetSchema>;

export const recurringPaymentSchema = z.object({
  interval: z
    .int('Enter a whole number from 1 to 365.')
    .min(1, 'Enter a whole number from 1 to 365.')
    .max(365, 'Enter a whole number from 1 to 365.'),
  unit: z.enum(['DAY', 'WEEK', 'MONTH', 'YEAR'], 'Choose how often it repeats.'),
  endDate: z.iso.date('Choose a valid date.').nullable(),
});

export type RecurringPaymentInput = z.infer<typeof recurringPaymentSchema>;

export const paybackSchema = z.object({
  youPaid: z.boolean(),
  // A form holds `NaN` for text that is not an amount.
  amount: z
    .int('Enter a valid amount.')
    .positive('Enter an amount above zero.')
    .max(2_147_483_647, 'Amount is too large.'),
  currency: currencyCode,
  transactionDate: z.iso.date('Choose a date.'),
  accountId: z.uuid('Choose an account.').nullable(),
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description.')
    .max(200, 'Description must be 200 characters or fewer.'),
});

export type PaybackInput = z.infer<typeof paybackSchema>;

// Amounts are whole minor units, stored in 32-bit integer columns.
export const transactionSchema = z
  .object({
    type: z.enum(['EXPENSE', 'REFUND', 'INCOME', 'TRANSFER', 'ADJUSTMENT', 'SETTLEMENT']),
    description: z
      .string()
      .trim()
      .min(1, 'Enter a description.')
      .max(200, 'Description must be 200 characters or fewer.'),
    amount: z
      .int('Enter a valid amount.')
      .min(-2_147_483_647, 'Amount is too large.')
      .max(2_147_483_647, 'Amount is too large.'),
    currency: currencyCode,
    transactionDate: z.iso.date('Choose a date.'),
    notes: z
      .string()
      .trim()
      .max(1000, 'Use 1000 characters or fewer.')
      .nullable()
      .transform((s) => s || null),
    paidById: z.uuid('Choose who paid.').nullable(),
    vendorId: z.uuid('Choose a vendor.').nullable(),
    cardId: z.uuid('Choose a card.').nullable(),
    accountId: z.uuid('Choose an account.').nullable(),
    toAccountId: z.uuid('Choose an account.').nullable(),
    toAmount: z
      .int('Enter a valid amount.')
      .positive('Enter an amount above zero.')
      .max(2_147_483_647, 'Amount is too large.')
      .nullable(),
    merchantAmount: z
      .int('Enter a valid amount.')
      .positive('Enter an amount above zero.')
      .max(2_147_483_647, 'Amount is too large.')
      .nullable(),
    merchantCurrency: currencyCode.nullable(),
    splits: z.array(
      z.object({
        id: z.uuid().optional(),
        personId: z.uuid('Choose a person.'),
        amount: z
          .int('Enter a valid amount.')
          .positive('Enter an amount above zero.')
          .max(2_147_483_647, 'Amount is too large.'),
        description: z
          .string()
          .trim()
          .max(200, 'Use 200 characters or fewer.')
          .nullable()
          .transform((s) => s || null),
        categoryIds: z.array(z.uuid('Choose a category.')),
      }),
    ),
  })
  // Blank whatever the type does not use.
  .transform((t) => ({
    ...t,
    ...((t.type === 'TRANSFER' || t.type === 'ADJUSTMENT') && { paidById: null, splits: [] }),
    ...(t.type !== 'EXPENSE' &&
      t.type !== 'REFUND' && { vendorId: null, merchantAmount: null, merchantCurrency: null }),
    ...(t.type !== 'TRANSFER' && { toAmount: null }),
    ...(t.type !== 'TRANSFER' && t.type !== 'SETTLEMENT' && { toAccountId: null }),
    ...(t.type === 'SETTLEMENT' && { cardId: null }),
  }))
  .refine((t) => t.type !== 'ADJUSTMENT' || t.amount !== 0, {
    path: ['amount'],
    message: 'Enter an amount other than zero.',
  })
  .refine((t) => t.type === 'ADJUSTMENT' || t.amount > 0, { path: ['amount'], message: 'Enter an amount above zero.' })
  .refine((t) => t.type !== 'ADJUSTMENT' || t.notes, { path: ['notes'], message: 'Add a note.' })
  .refine((t) => t.type === 'TRANSFER' || t.type === 'ADJUSTMENT' || t.paidById, {
    path: ['paidById'],
    message: 'Choose who paid.',
  })
  .refine((t) => t.type === 'TRANSFER' || t.type === 'ADJUSTMENT' || t.splits.length, {
    path: ['splits'],
    message: 'Add at least one split.',
  })
  .refine((t) => t.splits.every((s, i) => !s.id || t.splits.findIndex((other) => other.id === s.id) === i), {
    path: ['splits'],
    message: 'Each split can only be listed once.',
  })
  .refine((t) => !t.splits.length || t.splits.reduce((sum, s) => sum + s.amount, 0) === t.amount, {
    path: ['splits'],
    message: 'The splits must add up to the full amount.',
  })
  .refine((t) => (t.merchantAmount === null) === (t.merchantCurrency === null), {
    path: ['merchantAmount'],
    message: 'Enter both the merchant amount and currency.',
  })
  .refine((t) => t.merchantCurrency !== t.currency, {
    path: ['merchantCurrency'],
    message: 'The merchant currency must differ from the transaction currency.',
  })
  .refine((t) => t.type !== 'TRANSFER' || t.accountId, { path: ['accountId'], message: 'Choose an account.' })
  .refine((t) => t.type !== 'TRANSFER' || (t.toAccountId === null) !== (t.cardId === null), {
    path: ['toAccountId'],
    message: 'Choose one destination.',
  })
  .refine((t) => t.type !== 'TRANSFER' || t.toAccountId !== t.accountId, {
    path: ['toAccountId'],
    message: 'Choose two different accounts.',
  })
  .refine((t) => t.type !== 'ADJUSTMENT' || (t.accountId === null) !== (t.cardId === null), {
    path: ['accountId'],
    message: 'Choose a card or an account.',
  })
  .refine((t) => t.type !== 'SETTLEMENT' || (t.splits.length === 1 && t.splits[0].personId !== t.paidById), {
    path: ['splits'],
    message: 'A payback goes to exactly one other person.',
  });

export type TransactionInput = z.infer<typeof transactionSchema>;

export const transactionFormSchema = z
  .object({
    transaction: transactionSchema,
    // Cash has no card or account either, so this tells it apart from "not chosen".
    paidWithChosen: z.boolean().refine(Boolean, 'Choose a card, an account or cash.'),
    repeats: recurringPaymentSchema.nullable(),
  })
  .refine(({ transaction, repeats }) => !repeats?.endDate || repeats.endDate > transaction.transactionDate, {
    path: ['repeats', 'endDate'],
    message: 'The end date must be after the first payment.',
  })
  // `transactionSchema`'s own checks wait until every field is valid, so these repeat them to show on the first Save.
  .refine(({ transaction: t }) => t.type !== 'TRANSFER' || t.accountId, {
    path: ['transaction', 'accountId'],
    message: 'Choose an account.',
    when: () => true,
  })
  .refine(({ transaction: t }) => t.type !== 'TRANSFER' || t.toAccountId || t.cardId, {
    path: ['transaction', 'toAccountId'],
    message: 'Choose one destination.',
    when: () => true,
  })
  .refine(({ transaction: t }) => t.type !== 'ADJUSTMENT' || t.accountId || t.cardId, {
    path: ['transaction', 'accountId'],
    message: 'Choose a card or an account.',
    when: () => true,
  })
  .refine(({ transaction: t }) => t.type !== 'ADJUSTMENT' || t.notes?.trim(), {
    path: ['transaction', 'notes'],
    message: 'Add a note.',
    when: () => true,
  });

export type TransactionFormInput = z.infer<typeof transactionFormSchema>;
