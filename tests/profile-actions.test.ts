import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  revokeSession,
  updateEmail,
  updateName,
} from '@/prisma/services/profile-actions';

const m = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  updateUserName: vi.fn(),
  changeEmail: vi.fn(),
  findUnique: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('@/prisma/data/session', () => ({
  getCurrentSession: m.getCurrentSession,
}));
vi.mock('@/prisma/services/user', () => ({ updateUserName: m.updateUserName }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { changeEmail: m.changeEmail } },
}));
vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: m.findUnique },
    session: { deleteMany: m.deleteMany },
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));

describe('profile actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getCurrentSession.mockResolvedValue({
      user: { id: 'u1', name: 'Ada', email: 'ada@x.com' },
      session: { id: 's1' },
    });
  });

  it('returns the expired error without a session', async () => {
    m.getCurrentSession.mockResolvedValue(null);
    expect(await updateName('Bo')).toEqual({
      error: 'Your session has expired. Sign in again.',
    });
  });

  it('rejects a blank name without writing', async () => {
    expect(await updateName('  ')).toEqual({ error: 'Enter your name.' });
    expect(m.updateUserName).not.toHaveBeenCalled();
  });

  it('refuses a taken email without calling changeEmail', async () => {
    m.findUnique.mockResolvedValue({ id: 'u2' });
    expect(await updateEmail('b@x.com')).toEqual({
      error: 'That email is already in use.',
    });
    expect(m.changeEmail).not.toHaveBeenCalled();
  });

  it('refuses to revoke the current session', async () => {
    expect(await revokeSession('s1')).toEqual({
      error: 'Use Sign out to end this session.',
    });
    expect(m.deleteMany).not.toHaveBeenCalled();
  });

  it('scopes revoking another session to the caller', async () => {
    expect(await revokeSession('s2')).toBeUndefined();
    expect(m.deleteMany).toHaveBeenCalledWith({
      where: { id: 's2', userId: 'u1' },
    });
  });
});
