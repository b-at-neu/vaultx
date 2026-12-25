import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createAccount, deleteAccount, updateAccount } from '@/prisma/services/account';

const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  account: { create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  revalidatePath: vi.fn(),
}));

vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: m.user, db: { account: m.account } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

describe('createAccount', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for invalid input without writing', async () => {
    const result = await createAccount({ name: '', currency: 'USD' });
    expect(result).toEqual({ error: 'Enter an account name.' });
    expect(m.account.create).not.toHaveBeenCalled();
  });

  it('returns a schema error for an unknown currency without writing', async () => {
    const result = await createAccount({ name: 'Checking', currency: 'XYZ' });
    expect(result).toEqual({ error: 'Select a valid currency.' });
    expect(m.account.create).not.toHaveBeenCalled();
  });

  it('creates account with userId, createdById, updatedById all set to the acting user', async () => {
    m.account.create.mockResolvedValue({ id: 'acc-1' });
    const result = await createAccount({ name: 'Checking', currency: 'USD' });
    expect(result).toEqual({ id: 'acc-1' });
    expect(m.account.create).toHaveBeenCalledWith({
      data: { userId: 'u1', name: 'Checking', currency: 'USD', createdById: 'u1', updatedById: 'u1' },
      select: { id: true },
    });
  });

  it('calls revalidatePath on success', async () => {
    m.account.create.mockResolvedValue({ id: 'acc-1' });
    await createAccount({ name: 'Checking', currency: 'USD' });
    expect(m.revalidatePath).toHaveBeenCalledWith('/accounts');
  });
});

describe('updateAccount', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for invalid input without writing', async () => {
    const result = await updateAccount({ id: '', name: 'Savings' });
    expect(result).toEqual({ error: 'Too small: expected string to have >=1 characters' });
    expect(m.account.updateMany).not.toHaveBeenCalled();
  });

  it('scopes where by { id, userId } and returns not found when count is 0', async () => {
    m.account.updateMany.mockResolvedValue({ count: 0 });
    const result = await updateAccount({ id: 'acc-1', name: 'Savings' });
    expect(result).toEqual({ error: 'Account not found.' });
    expect(m.account.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'acc-1', userId: 'u1' } }),
    );
  });

  it('calls revalidatePath on success', async () => {
    m.account.updateMany.mockResolvedValue({ count: 1 });
    await updateAccount({ id: 'acc-1', name: 'Savings' });
    expect(m.revalidatePath).toHaveBeenCalledWith('/accounts');
  });
});

describe('deleteAccount', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for an empty id without writing', async () => {
    const result = await deleteAccount('');
    expect(result).toEqual({ error: 'Too small: expected string to have >=1 characters' });
    expect(m.account.deleteMany).not.toHaveBeenCalled();
  });

  it('scopes where by { id, userId } and returns not found when count is 0', async () => {
    m.account.deleteMany.mockResolvedValue({ count: 0 });
    const result = await deleteAccount('acc-1');
    expect(result).toEqual({ error: 'Account not found.' });
    expect(m.account.deleteMany).toHaveBeenCalledWith({ where: { id: 'acc-1', userId: 'u1' } });
  });

  it('calls revalidatePath on success', async () => {
    m.account.deleteMany.mockResolvedValue({ count: 1 });
    await deleteAccount('acc-1');
    expect(m.revalidatePath).toHaveBeenCalledWith('/accounts');
  });
});
