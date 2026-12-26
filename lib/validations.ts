import { z } from 'zod';

import currencies from '@/lib/currencies.json';

const cardName = z.string().trim().min(1, 'Enter a card name.').max(100, 'Name must be 100 characters or fewer.');
const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .refine((c) => currencies.some(({ code }) => code === c), 'Choose a valid currency.');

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
    .optional()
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

// Amounts are whole minor units, stored in 32-bit integer columns.
const maxAmount = 2_147_483_647;
const minorUnits = z.int('Enter a valid amount.').max(maxAmount, 'Amount is too large.');
const positiveAmount = minorUnits.positive('Enter an amount above zero.');
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .nullable()
    .transform((s) => s || null);

const transactionBase = {
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description.')
    .max(200, 'Description must be 200 characters or fewer.'),
  amount: positiveAmount,
  currency: currencyCode,
  transactionDate: z.iso.date('Choose a date.'),
  notes: optionalText(1000),
};

const splits = z
  .array(
    z.object({
      id: z.uuid().optional(),
      personId: z.uuid('Choose a person.'),
      amount: positiveAmount,
      description: optionalText(200),
      categoryIds: z.array(z.uuid('Choose a category.')),
    }),
  )
  .min(1, 'Add at least one split.');

const paidFields = {
  ...transactionBase,
  paidById: z.uuid('Choose who paid.'),
  cardId: z.uuid('Choose a card.').nullable(),
  accountId: z.uuid('Choose an account.').nullable(),
  splits,
};

const purchaseFields = {
  ...paidFields,
  vendorId: z.uuid('Choose a vendor.').nullable(),
  merchantAmount: positiveAmount.nullable(),
  merchantCurrency: currencyCode.nullable(),
};

export const transactionSchema = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('EXPENSE'), ...purchaseFields }),
    z.object({ type: z.literal('REFUND'), ...purchaseFields }),
    z.object({ type: z.literal('INCOME'), ...paidFields }),
    z.object({
      type: z.literal('TRANSFER'),
      ...transactionBase,
      accountId: z.uuid('Choose an account.'),
      toAccountId: z.uuid('Choose an account.').nullable(),
      cardId: z.uuid('Choose a card.').nullable(),
      toAmount: positiveAmount.nullable(),
    }),
    z.object({
      type: z.literal('ADJUSTMENT'),
      ...transactionBase,
      amount: minorUnits
        .min(-maxAmount, 'Amount is too large.')
        .refine((amount) => amount !== 0, 'Enter an amount other than zero.'),
      notes: z.string('Add a note.').trim().min(1, 'Add a note.').max(1000, 'Use 1000 characters or fewer.'),
      accountId: z.uuid('Choose an account.').nullable(),
      cardId: z.uuid('Choose a card.').nullable(),
    }),
    z.object({
      type: z.literal('SETTLEMENT'),
      ...transactionBase,
      paidById: z.uuid('Choose who paid.'),
      accountId: z.uuid('Choose an account.').nullable(),
      toAccountId: z.uuid('Choose an account.').nullable(),
      splits,
    }),
  ])
  .superRefine((transaction, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    if ('splits' in transaction) {
      const ids = transaction.splits.flatMap(({ id }) => id ?? []);
      if (new Set(ids).size !== ids.length) fail('splits', 'Each split can only be listed once.');
      if (transaction.splits.reduce((sum, split) => sum + split.amount, 0) !== transaction.amount)
        fail('splits', 'The splits must add up to the full amount.');
    }
    if ('merchantAmount' in transaction) {
      if ((transaction.merchantAmount === null) !== (transaction.merchantCurrency === null))
        fail('merchantAmount', 'Enter both the merchant amount and currency.');
      else if (transaction.merchantCurrency === transaction.currency)
        fail('merchantCurrency', 'The merchant currency must differ from the transaction currency.');
    }
    if (transaction.type === 'TRANSFER') {
      if ((transaction.toAccountId === null) === (transaction.cardId === null))
        fail('toAccountId', 'Choose one destination.');
      else if (transaction.toAccountId === transaction.accountId) fail('toAccountId', 'Choose two different accounts.');
    }
    if (transaction.type === 'ADJUSTMENT' && (transaction.accountId === null) === (transaction.cardId === null))
      fail('accountId', 'Choose a card or an account.');
    if (
      transaction.type === 'SETTLEMENT' &&
      (transaction.splits.length !== 1 || transaction.splits[0].personId === transaction.paidById)
    )
      fail('splits', 'A payback goes to exactly one other person.');
  });

export type TransactionInput = z.infer<typeof transactionSchema>;
