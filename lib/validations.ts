import { z } from 'zod';

import currencies from '@/lib/currencies.json';

const currencyCodes = new Set(currencies.map(({ code }) => code));

const cardName = z.string().trim().min(1, 'Enter a card name.').max(100, 'Name must be 100 characters or fewer.');
const currencyCode = z.string().refine((c) => currencyCodes.has(c), 'Choose a valid currency.');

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

export const createAccountSchema = z.object({
  name: accountName,
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((c) => currencyCodes.has(c), 'Select a valid currency.'),
});

export const accountIdSchema = z.string().min(1);

export const updateAccountSchema = z.object({ id: accountIdSchema, name: accountName });

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
