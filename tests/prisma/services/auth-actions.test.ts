import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bypassLogin, createRandomUser, login, signOut, signUp } from '@/prisma/services/auth-actions';

const m = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
  signInAs: vi.fn(),
  signOut: vi.fn(),
  redirect: vi.fn(),
  findUnique: vi.fn(),
  seedDemoData: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  auth: {
    api: { signInEmail: m.signInEmail, signUpEmail: m.signUpEmail, signInAs: m.signInAs, signOut: m.signOut },
  },
}));
vi.mock('@/lib/db', () => ({ db: { user: { findUnique: m.findUnique } } }));
vi.mock('@/prisma/seed', () => ({ seedDemoData: m.seedDemoData }));
vi.mock('server-only', () => ({}));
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

describe('bypass login', () => {
  const userId = '0198a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  it('rejects both actions on production without touching anything', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const off = { error: 'Bypass login is turned off.' };

    expect(await bypassLogin(userId)).toEqual(off);
    expect(await createRandomUser()).toEqual(off);
    expect(m.findUnique).not.toHaveBeenCalled();
    expect(m.seedDemoData).not.toHaveBeenCalled();
    expect(m.signInAs).not.toHaveBeenCalled();
  });

  it('returns an error for an unknown user', async () => {
    m.findUnique.mockResolvedValue(null);
    expect(await bypassLogin(userId)).toEqual({ error: 'That user could not be found.' });
    expect(m.signInAs).not.toHaveBeenCalled();
  });

  it('signs in as the user and redirects to /', async () => {
    m.findUnique.mockResolvedValue({ id: userId });
    await bypassLogin(userId);
    expect(m.signInAs).toHaveBeenCalledWith({ body: { userId }, headers: expect.any(Headers) });
    expect(m.redirect).toHaveBeenCalledWith('/');
  });

  it('creates differently named users and signs in as the new one', async () => {
    m.findUnique.mockResolvedValue({ id: userId });
    m.seedDemoData.mockResolvedValue(userId);

    await createRandomUser();
    await createRandomUser();

    const [first, second] = m.seedDemoData.mock.calls.map(([demo]) => demo.email);
    expect(first).not.toBe(second);
    expect(m.signInAs).toHaveBeenLastCalledWith(expect.objectContaining({ body: { userId } }));
  });
});
