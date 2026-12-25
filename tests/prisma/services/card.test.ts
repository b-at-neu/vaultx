import { beforeEach, expect, it, vi } from 'vitest';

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

it('creates a CREDIT card and returns its id', async () => {
  m.card.create.mockResolvedValue({ id: 'c1' });
  expect(await createCard({ type: 'CREDIT', name: 'Visa', currency: 'EUR' })).toEqual({ id: 'c1' });
});

it('derives DEBIT currency from the linked account', async () => {
  m.account.findFirst.mockResolvedValue(acct);
  m.card.create.mockResolvedValue({ id: 'c1' });
  await createCard({ type: 'DEBIT', name: 'Debit', accountId: acct.id });
  expect(m.card.create).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ currency: 'USD', accountId: acct.id }) }),
  );
});

it('updateCard and deleteCard return not-found when the record is missing', async () => {
  m.card.findFirst.mockResolvedValue(null);
  expect(
    await updateCard('01970000-0000-7000-8000-000000000001', { type: 'CREDIT', name: 'X', currency: 'USD' }),
  ).toEqual({ error: 'That card could not be found.' });
  m.card.deleteMany.mockResolvedValue({ count: 0 });
  expect(await deleteCard('01970000-0000-7000-8000-000000000002')).toEqual({ error: 'That card could not be found.' });
});
