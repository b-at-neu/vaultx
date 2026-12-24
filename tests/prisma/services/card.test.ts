import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createCard, deleteCard, updateCard } from '@/prisma/services/card';

const acct = { id: '01970000-0000-7000-8000-000000000003', currency: 'USD' };
const m = vi.hoisted(() => ({
  requireUserDb: vi.fn(),
  revalidatePath: vi.fn(),
  card: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  account: { findFirst: vi.fn() },
}));
vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));
beforeEach(() => {
  vi.clearAllMocks();
  m.requireUserDb.mockResolvedValue({ user: { id: 'u1' }, db: { card: m.card, account: m.account } });
});

describe('createCard', () => {
  it('creates a CREDIT card with accountId null and returns its id', async () => {
    m.card.create.mockResolvedValue({ id: 'c1' });
    expect(await createCard({ type: 'CREDIT', name: 'Visa', currency: 'EUR' })).toEqual({ id: 'c1' });
    expect(m.card.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ accountId: null, currency: 'EUR' }) }),
    );
  });

  it('looks up DEBIT currency from the account; returns not-found when missing', async () => {
    m.account.findFirst.mockResolvedValue(null);
    expect(await createCard({ type: 'DEBIT', name: 'Debit', accountId: acct.id })).toEqual({
      error: 'That account could not be found.',
    });
    m.account.findFirst.mockResolvedValue(acct);
    m.card.create.mockResolvedValue({ id: 'c1' });
    expect(await createCard({ type: 'DEBIT', name: 'Debit', accountId: acct.id })).toEqual({ id: 'c1' });
    expect(m.card.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ currency: 'USD', accountId: acct.id }) }),
    );
  });
});

describe('updateCard', () => {
  it('returns not-found when the card does not belong to the user', async () => {
    m.card.findFirst.mockResolvedValue(null);
    expect(
      await updateCard('01970000-0000-7000-8000-000000000001', { type: 'CREDIT', name: 'X', currency: 'USD' }),
    ).toEqual({ error: 'That card could not be found.' });
  });
});

describe('deleteCard', () => {
  it('returns not-found on count 0 and undefined on count 1', async () => {
    m.card.deleteMany.mockResolvedValue({ count: 0 });
    expect(await deleteCard('01970000-0000-7000-8000-000000000002')).toEqual({
      error: 'That card could not be found.',
    });
    m.card.deleteMany.mockResolvedValue({ count: 1 });
    expect(await deleteCard('01970000-0000-7000-8000-000000000002')).toBeUndefined();
  });
});
