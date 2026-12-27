import { beforeEach, describe, expect, it, vi } from 'vitest';

import { revokeSession, updateEmail, updateName } from '@/prisma/services/user';

const currentId = '01970000-0000-7000-8000-000000000001';
const otherId = '01970000-0000-7000-8000-000000000002';
const m = vi.hoisted(() => ({
  requireSession: vi.fn(),
  userUpdate: vi.fn(),
  personUpdateMany: vi.fn(),
  transaction: vi.fn(),
  changeEmail: vi.fn(),
  findUnique: vi.fn(),
  deleteMany: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/prisma/data/session', () => ({ requireSession: m.requireSession }));
vi.mock('@/lib/auth', () => ({ auth: { api: { changeEmail: m.changeEmail } } }));
vi.mock('@/lib/db', () => ({
  db: { user: { findUnique: m.findUnique }, session: { deleteMany: m.deleteMany } },
  dbAs: () => ({
    user: { update: m.userUpdate },
    person: { updateMany: m.personUpdateMany },
    $transaction: m.transaction,
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));

describe('profile actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.requireSession.mockResolvedValue({
      user: { id: 'u1', name: 'Ada', email: 'ada@x.com' },
      session: { id: currentId },
    });
  });

  it('rejects a blank name without writing', async () => {
    expect(await updateName('  ')).toEqual({ error: 'Enter your name.' });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it('returns the updated user', async () => {
    m.transaction.mockResolvedValue([{ id: 'u1', name: 'Grace' }, { count: 1 }]);
    expect(await updateName('Grace')).toEqual({ id: 'u1', name: 'Grace' });
  });

  it('refuses a taken email without calling changeEmail', async () => {
    m.findUnique.mockResolvedValue({ id: 'u2' });
    expect(await updateEmail('b@x.com')).toEqual({ error: 'That email is already in use.' });
    expect(m.changeEmail).not.toHaveBeenCalled();
  });

  it('refuses to revoke the current session', async () => {
    expect(await revokeSession(currentId)).toEqual({ error: 'Use Sign out to end this session.' });
    expect(m.deleteMany).not.toHaveBeenCalled();
  });

  it('scopes revoking another session to the caller', async () => {
    expect(await revokeSession(otherId)).toBeUndefined();
    expect(m.deleteMany).toHaveBeenCalledWith({ where: { id: otherId, userId: 'u1' } });
    expect(m.revalidatePath).toHaveBeenCalledWith('/profile');
  });
});
