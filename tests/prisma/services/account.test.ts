import { beforeEach, expect, it, vi } from 'vitest';

import { createAccount, deleteAccount, updateAccount } from '@/prisma/services/account';

const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  account: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  revalidatePath: vi.fn(),
}));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: m.user, db: { account: m.account } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

beforeEach(() => vi.clearAllMocks());

it('createAccount rejects invalid input without writing', async () => {
  expect(await createAccount({ name: '', currency: 'USD' })).toEqual({ error: 'Enter an account name.' });
  expect(m.account.create).not.toHaveBeenCalled();
});

it('updateAccount returns not found when no account belongs to the user', async () => {
  m.account.findFirst.mockResolvedValue(null);
  expect(await updateAccount('acc-1', { name: 'Savings', currency: 'USD' })).toEqual({ error: 'Account not found.' });
});

it('deleteAccount returns not found when no account belongs to the user', async () => {
  m.account.deleteMany.mockResolvedValue({ count: 0 });
  expect(await deleteAccount('acc-1')).toEqual({ error: 'Account not found.' });
});
