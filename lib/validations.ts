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
