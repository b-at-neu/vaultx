import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  revokeSession,
  updateEmail,
  updateName,
} from '@/prisma/services/profile-actions';

const m = vi.hoisted(() => ({
  requireSession: vi.fn(),
  userUpdate: vi.fn(),
  personUpdateMany: vi.fn(),
  transaction: vi.fn(),
  changeEmail: vi.fn(),
  findUnique: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('@/prisma/data/session', () => ({ requireSession: m.requireSession }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { changeEmail: m.changeEmail } },
}));
vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: m.findUnique, update: m.userUpdate },
    person: { updateMany: m.personUpdateMany },
    session: { deleteMany: m.deleteMany },
    $transaction: m.transaction,
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));

describe('profile actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.requireSession.mockResolvedValue({
      user: { id: 'u1', name: 'Ada', email: 'ada@x.com' },
      session: { id: 's1' },
    });
  });

  it('rejects a blank name without writing', async () => {
    expect(await updateName('  ')).toEqual({ error: 'Enter your name.' });
    expect(m.transaction).not.toHaveBeenCalled();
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
