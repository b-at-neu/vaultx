import { beforeEach, describe, expect, it, vi } from 'vitest';

import { login, signOut, signUp } from '@/prisma/services/auth-actions';

const m = vi.hoisted(() => ({ signInEmail: vi.fn(), signUpEmail: vi.fn(), signOut: vi.fn(), redirect: vi.fn() }));

vi.mock('@/lib/auth', () => ({
  auth: { api: { signInEmail: m.signInEmail, signUpEmail: m.signUpEmail, signOut: m.signOut } },
}));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock('next/navigation', () => ({ redirect: m.redirect }));

describe('login', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for invalid input without calling auth.api', async () => {
    const result = await login({ email: 'not-an-email', password: 'pass' });
    expect(result).toEqual({ error: 'Enter a valid email address.' });
    expect(m.signInEmail).not.toHaveBeenCalled();
  });

  it('returns an error for wrong credentials (APIError 401)', async () => {
    const { APIError } = await import('better-auth/api');
    m.signInEmail.mockRejectedValue(
      Object.assign(new APIError('UNAUTHORIZED', { message: 'Invalid credentials' }), { status: 401 }),
    );
    const result = await login({ email: 'alice@example.com', password: 'wrongpass' });
    expect(result).toEqual({ error: 'Incorrect email or password.' });
  });

  it('redirects to / on success', async () => {
    m.signInEmail.mockResolvedValue({});
    await login({ email: 'alice@example.com', password: 'correctpass' });
    expect(m.redirect).toHaveBeenCalledWith('/');
  });
});

it('signOut passes on unexpected errors', async () => {
  m.signOut.mockRejectedValueOnce(new Error('boom'));
  await expect(signOut()).rejects.toThrow('boom');
});

describe('signUp', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for a short password without calling auth.api', async () => {
    const result = await signUp({ name: 'Alice', email: 'alice@example.com', password: 'short' });
    expect(result).toEqual({ error: 'Password must be at least 8 characters.' });
    expect(m.signUpEmail).not.toHaveBeenCalled();
  });

  it('returns an error for a duplicate email', async () => {
    const { APIError } = await import('better-auth/api');
    m.signUpEmail.mockRejectedValue(
      Object.assign(new APIError('UNPROCESSABLE_ENTITY', { message: 'User already exists' }), {
        body: { code: 'USER_ALREADY_EXISTS' },
      }),
    );
    const result = await signUp({ name: 'Alice', email: 'alice@example.com', password: 'validpass123' });
    expect(result).toEqual({ error: 'An account with that email already exists.' });
  });

  it('redirects to / on success', async () => {
    m.signUpEmail.mockResolvedValue({});
    await signUp({ name: 'Alice', email: 'alice@example.com', password: 'validpass123' });
    expect(m.redirect).toHaveBeenCalledWith('/');
  });
});
