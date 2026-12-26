import { describe, expect, it } from 'vitest';

import {
  categorySchema,
  loginSchema,
  personSchema,
  signUpSchema,
  transactionSchema,
  vendorSchema,
} from '@/lib/validations';

describe('transactionSchema', () => {
  const id = (n: number) => `01970000-0000-7000-8000-00000000000${n}`;
  const base = { description: 'Lunch', amount: 100, currency: 'USD', transactionDate: '2026-03-01', notes: '' };
  const splits = [{ personId: id(1), amount: 100, description: null, categoryIds: [] }];
  const paid = { paidById: id(2), cardId: null, accountId: null, splits };
  const purchase = { ...paid, vendorId: null, merchantAmount: null, merchantCurrency: null };
  const expense = { ...base, ...purchase, type: 'EXPENSE' };
  const transfer = { ...base, type: 'TRANSFER', accountId: id(3), toAccountId: id(4), cardId: null, toAmount: null };
  const adjustment = { ...base, type: 'ADJUSTMENT', notes: 'Fix', accountId: id(3), cardId: null };

  it.each([
    expense,
    { ...expense, type: 'REFUND' },
    { ...base, ...paid, type: 'INCOME' },
    transfer,
    { ...adjustment, amount: -100 },
    { ...base, type: 'SETTLEMENT', paidById: id(2), accountId: null, toAccountId: null, splits },
  ])('accepts a valid $type', (input) => {
    expect(transactionSchema.safeParse(input).error).toBeUndefined();
  });

  it('strips fields the type does not allow and blanks empty notes', () => {
    const parsed = transactionSchema.parse({ ...transfer, vendorId: id(5), splits });
    expect(parsed).not.toHaveProperty('vendorId');
    expect(parsed).not.toHaveProperty('splits');
    expect(parsed.notes).toBeNull();
  });

  it.each([
    [{ ...expense, amount: 101 }, 'The splits must add up to the full amount.'],
    [{ ...expense, amount: -100 }, 'Enter an amount above zero.'],
    [{ ...adjustment, amount: 2_147_483_648 }, 'Amount is too large.'],
    [{ ...adjustment, amount: 0 }, 'Enter an amount other than zero.'],
    [{ ...adjustment, notes: null }, 'Add a note.'],
    [{ ...expense, merchantAmount: 90 }, 'Enter both the merchant amount and currency.'],
    [{ ...transfer, cardId: id(5) }, 'Choose one destination.'],
    [{ ...transfer, toAccountId: id(3) }, 'Choose two different accounts.'],
  ])('rejects invalid input (%#)', (input, message) => {
    expect(transactionSchema.safeParse(input).error?.issues[0]?.message).toBe(message);
  });
});

describe('personSchema', () => {
  it('rejects a blank name and an invalid email', () => {
    expect(personSchema.safeParse({ name: '  ', email: null }).error?.issues[0]?.message).toBe('Enter a name.');
    expect(personSchema.safeParse({ name: 'Sam', email: 'nope' }).error?.issues[0]?.message).toBe(
      'Enter a valid email address.',
    );
  });

  it('requires an email or an explicit null', () => {
    expect(personSchema.parse({ name: 'Sam', email: null }).email).toBeNull();
    expect(personSchema.safeParse({ name: 'Sam', email: '' }).success).toBe(false);
    expect(personSchema.safeParse({ name: 'Sam' }).success).toBe(false);
  });

  it('trims and lowercases the email', () => {
    expect(personSchema.parse({ name: 'Sam', email: ' Sam@Example.com ' }).email).toBe('sam@example.com');
  });
});

describe('signUpSchema', () => {
  it('accepts a valid payload', () => {
    const result = signUpSchema.safeParse({ name: 'Alice', email: 'alice@example.com', password: 'secret123' });
    expect(result.success).toBe(true);
  });

  it('rejects a password shorter than 8 characters', () => {
    const result = signUpSchema.safeParse({ name: 'Alice', email: 'alice@example.com', password: 'short' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Password must be at least 8 characters.');
  });

  it('rejects an invalid email', () => {
    const result = signUpSchema.safeParse({ name: 'Alice', email: 'not-an-email', password: 'secret123' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Enter a valid email address.');
  });

  it('lowercases and trims the email', () => {
    const result = signUpSchema.safeParse({ name: 'Alice', email: '  ALICE@EXAMPLE.COM  ', password: 'secret123' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('alice@example.com');
  });
});

describe('loginSchema', () => {
  it('accepts a valid payload', () => {
    const result = loginSchema.safeParse({ email: 'alice@example.com', password: 'anypassword' });
    expect(result.success).toBe(true);
  });

  it('rejects an empty password', () => {
    const result = loginSchema.safeParse({ email: 'alice@example.com', password: '' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Enter your password.');
  });

  it('lowercases and trims the email', () => {
    const result = loginSchema.safeParse({ email: '  ALICE@EXAMPLE.COM  ', password: 'anypassword' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('alice@example.com');
  });
});

describe('categorySchema', () => {
  it('accepts a valid payload', () => {
    const result = categorySchema.safeParse({ name: 'Groceries', description: 'Weekly grocery shopping' });
    expect(result.success).toBe(true);
  });

  it('rejects a blank name', () => {
    const result = categorySchema.safeParse({ name: '', description: 'Some description' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Enter a category name.');
  });

  it('collapses internal whitespace in name', () => {
    const result = categorySchema.safeParse({ name: 'My  Category  Name' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe('My Category Name');
  });

  it('maps absent description to null', () => {
    const result = categorySchema.safeParse({ name: 'Groceries' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.description).toBeNull();
  });

  it('maps blank description to null', () => {
    const result = categorySchema.safeParse({ name: 'Groceries', description: '   ' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.description).toBeNull();
  });

  it('rejects a description over 500 characters', () => {
    const result = categorySchema.safeParse({ name: 'Groceries', description: 'a'.repeat(501) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Description must be 500 characters or fewer.');
  });
});

describe('vendorSchema', () => {
  it('accepts a valid vendor with name and patterns', () => {
    const result = vendorSchema.safeParse({ name: 'Amazon', matchPatterns: ['AMZN MKTP'] });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Amazon');
      expect(result.data.matchPatterns).toEqual(['AMZN MKTP']);
    }
  });

  it('rejects a blank name with the vendor-specific message', () => {
    const result = vendorSchema.safeParse({ name: '   ' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Enter a vendor name.');
  });

  it('defaults matchPatterns to an empty array when omitted', () => {
    const result = vendorSchema.safeParse({ name: 'Amazon' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.matchPatterns).toEqual([]);
  });

  it('drops blank patterns after trimming', () => {
    const result = vendorSchema.safeParse({ name: 'Amazon', matchPatterns: ['AMZN', '  ', ''] });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.matchPatterns).toEqual(['AMZN']);
  });

  it('de-duplicates patterns case-insensitively, preserving first-seen casing', () => {
    const result = vendorSchema.safeParse({ name: 'Amazon', matchPatterns: ['AMZN', 'amzn', 'Amzn'] });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.matchPatterns).toEqual(['AMZN']);
  });

  it('rejects more than 20 patterns', () => {
    const result = vendorSchema.safeParse({
      name: 'Amazon',
      matchPatterns: Array.from({ length: 21 }, (_, i) => `pat${i}`),
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Add 20 patterns or fewer.');
  });

  it('rejects a pattern over 100 characters', () => {
    const result = vendorSchema.safeParse({ name: 'Amazon', matchPatterns: ['a'.repeat(101)] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Each pattern must be 100 characters or fewer.');
  });
});
