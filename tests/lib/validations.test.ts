import { describe, expect, it } from 'vitest';

import { categorySchema, loginSchema, signUpSchema } from '@/lib/validations';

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
