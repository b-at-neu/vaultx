import { beforeEach, expect, it, vi } from 'vitest';

import { createAccount, deleteAccount, updateAccount } from '@/prisma/services/account';

const id = '01970000-0000-7000-8000-000000000001';
const input = { name: 'Savings', currency: 'USD' };
const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  account: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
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

it('update and delete refuse an invalid id and a record of someone else', async () => {
  m.account.findFirst.mockResolvedValue(null);
  for (const target of ['not-a-uuid', id]) {
    expect(await updateAccount(target, input)).toEqual({ error: 'That account could not be found.' });
    expect(await deleteAccount(target)).toEqual({ error: 'That account could not be found.' });
  }
  expect(m.account.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId: 'u1' } }));
  expect(m.account.update).not.toHaveBeenCalled();
  expect(m.account.delete).not.toHaveBeenCalled();
});
