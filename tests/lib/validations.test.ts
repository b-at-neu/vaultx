import { describe, expect, it } from 'vitest';

import { createAccountSchema, loginSchema, signUpSchema, updateAccountSchema } from '@/lib/validations';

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

describe('createAccountSchema', () => {
  it('accepts a valid payload', () => {
    const result = createAccountSchema.safeParse({ name: 'Checking', currency: 'USD' });
    expect(result.success).toBe(true);
  });

  it('rejects a blank name', () => {
    const result = createAccountSchema.safeParse({ name: '', currency: 'USD' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Enter an account name.');
  });

  it('rejects an unknown currency', () => {
    const result = createAccountSchema.safeParse({ name: 'Checking', currency: 'XYZ' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe('Select a valid currency.');
  });

  it('uppercases the currency', () => {
    const result = createAccountSchema.safeParse({ name: 'Checking', currency: 'usd' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.currency).toBe('USD');
  });

  it('collapses internal whitespace in the name', () => {
    const result = createAccountSchema.safeParse({ name: 'My  Savings  Account', currency: 'USD' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe('My Savings Account');
  });
});

describe('updateAccountSchema', () => {
  it('accepts a valid payload', () => {
    const result = updateAccountSchema.safeParse({ id: 'acc-1', name: 'Savings' });
    expect(result.success).toBe(true);
  });

  it('rejects an empty id', () => {
    const result = updateAccountSchema.safeParse({ id: '', name: 'Savings' });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].message).toBe('Too small: expected string to have >=1 characters');
  });
});
