import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createTransaction,
  deleteTransaction,
  setSettlementAccount,
  setSplitCategories,
  updateTransaction,
} from '@/prisma/services/transaction';

import type { TransactionInput } from '@/lib/validations';

const id = (n: number) => `01970000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const [ME, FRIEND, LINKED, ACCOUNT, DEBIT, CREDIT, TX, SPLIT_A, SPLIT_B] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(id);

const m = vi.hoisted(() => {
  const db = {
    person: { findFirst: vi.fn(), findMany: vi.fn() },
    category: { findMany: vi.fn() },
    vendor: { findFirst: vi.fn() },
    card: { findFirst: vi.fn() },
    account: { findFirst: vi.fn() },
    transaction: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    transactionSplit: { findFirst: vi.fn(), update: vi.fn() },
  };
  return { db, requireUserDb: vi.fn(), getTransaction: vi.fn() };
});
vi.mock('@/lib/db', () => ({ db: m.db }));
vi.mock('@/prisma/data/transaction', () => ({ getTransaction: m.getTransaction }));
vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const person = (personId: string, linkedUserId: string | null = null) => ({
  id: personId,
  linkedUserId,
  unlinkedAt: null,
  deletedAt: null,
});
const split = (personId: string, amount = 100) => ({ personId, amount, description: null, categoryIds: [] });
const base = {
  description: 'Lunch',
  amount: 100,
  currency: 'USD',
  transactionDate: '2026-03-01',
  notes: null,
  paidById: null,
  vendorId: null,
  cardId: null,
  accountId: null,
  toAccountId: null,
  toAmount: null,
  merchantAmount: null,
  merchantCurrency: null,
  splits: [],
};
const expense = { ...base, type: 'EXPENSE' as const, paidById: ME, splits: [split(FRIEND)] };
const transfer = { ...base, type: 'TRANSFER' as const, accountId: ACCOUNT, cardId: CREDIT };
const stored = { ...expense, id: TX, splits: [] };

beforeEach(() => {
  vi.clearAllMocks();
  m.requireUserDb.mockResolvedValue({ user: { id: 'u1' }, db: m.db });
  m.db.person.findFirst.mockResolvedValue({ id: ME });
  m.db.person.findMany.mockResolvedValue([person(ME, 'u1'), person(FRIEND), person(LINKED, 'u2')]);
  m.db.category.findMany.mockResolvedValue([]);
  m.db.account.findFirst.mockResolvedValue({ currency: 'USD' });
  m.db.card.findFirst.mockImplementation(({ where }) =>
    where.id === CREDIT
      ? { type: 'CREDIT', currency: 'USD', accountId: null }
      : { type: 'DEBIT', currency: 'USD', accountId: ACCOUNT },
  );
  m.db.transaction.create.mockResolvedValue({ id: TX });
});

describe('createTransaction checks', () => {
  it.each<[string, TransactionInput, string]>([
    ['linked payer', { ...expense, paidById: LINKED }, 'Only they can record what they paid, because you are linked.'],
    [
      'card with another payer',
      { ...expense, paidById: FRIEND, cardId: CREDIT },
      'Only choose a card or account when you paid.',
    ],
    ['debit card without account', { ...expense, cardId: DEBIT }, 'That card is not linked to that account.'],
    [
      'credit card with account',
      { ...expense, cardId: CREDIT, accountId: ACCOUNT },
      'That card is not linked to that account.',
    ],
    [
      'currency mismatch',
      { ...expense, currency: 'EUR', cardId: CREDIT },
      'The currency must match the card or account.',
    ],
    ['debit card pay-off', { ...transfer, cardId: DEBIT, toAmount: null }, 'Choose a credit card.'],
    ['needless toAmount', { ...transfer, toAmount: 90 }, 'Leave the amount received empty when the currencies match.'],
    ["another user's person", { ...expense, splits: [split(id(99))] }, 'That person could not be found.'],
    [
      "another user's category",
      { ...expense, splits: [{ ...split(FRIEND), categoryIds: [id(99)] }] },
      'That category could not be found.',
    ],
  ])('refuses a %s', async (_name, input, error) => {
    expect(await createTransaction(input)).toEqual({ error });
    expect(m.db.transaction.create).not.toHaveBeenCalled();
  });

  it('requires toAmount when the destination uses another currency', async () => {
    m.db.card.findFirst.mockResolvedValue({ type: 'CREDIT', currency: 'EUR', accountId: null });
    expect(await createTransaction({ ...transfer, toAmount: null })).toEqual({ error: 'Enter the amount received.' });
    expect(await createTransaction({ ...transfer, toAmount: 90 })).toEqual({ id: TX });
  });

  it('stores card and account for a debit purchase', async () => {
    expect(await createTransaction({ ...expense, cardId: DEBIT, accountId: ACCOUNT })).toEqual({ id: TX });
    expect(m.db.transaction.create.mock.calls[0][0].data).toMatchObject({ cardId: DEBIT, accountId: ACCOUNT });
  });
});

describe('updateTransaction', () => {
  it('updates kept splits, creates new ones and soft-deletes the rest', async () => {
    m.db.category.findMany.mockResolvedValue([{ id: id(20), deletedAt: null }]);
    m.db.transaction.findFirst.mockResolvedValue({
      ...stored,
      splits: [
        { id: SPLIT_A, personId: FRIEND, categories: [{ id: id(21) }] },
        { id: SPLIT_B, personId: ME, categories: [] },
      ],
    });
    await updateTransaction(TX, {
      ...expense,
      splits: [{ ...split(FRIEND, 60), id: SPLIT_A, categoryIds: [id(20)] }, split(LINKED, 40)],
    });

    const { splits } = m.db.transaction.update.mock.calls[0][0].data;
    expect(splits.update).toHaveLength(1);
    // Only the owner's own links are loaded, so a linked person's categories are never disconnected.
    expect(splits.update[0].data.categories).toEqual({ connect: [{ id: id(20) }], disconnect: [{ id: id(21) }] });
    expect(splits.create).toMatchObject([{ personId: LINKED }]);
    expect(splits.updateMany.where).toEqual({ id: { in: [SPLIT_B] } });
  });

  it('keeps the account a linked receiver chose', async () => {
    const settlement = { ...base, type: 'SETTLEMENT' as const, paidById: ME };
    m.db.transaction.findFirst.mockResolvedValue({
      ...stored,
      type: 'SETTLEMENT',
      toAccountId: id(30),
      splits: [{ id: SPLIT_A, personId: LINKED, categories: [] }],
    });
    await updateTransaction(TX, { ...settlement, splits: [{ ...split(LINKED), id: SPLIT_A }] });
    expect(m.db.transaction.update.mock.calls[0][0].data.toAccountId).toBe(id(30));
    expect(m.db.transaction.update.mock.calls[0][0].omit).toEqual({ toAccountId: true });
  });

  it('accepts a deleted card only where it is already used', async () => {
    m.db.card.findFirst.mockImplementation(({ where }) =>
      'deletedAt' in where ? { type: 'CREDIT', currency: 'USD', accountId: null } : null,
    );
    m.db.transaction.findFirst.mockResolvedValue({ ...stored, cardId: CREDIT });
    m.db.transaction.update.mockResolvedValue({ id: TX });
    expect(await updateTransaction(TX, { ...expense, cardId: CREDIT })).toEqual({ id: TX });
    expect(await updateTransaction(TX, { ...expense, cardId: DEBIT })).toEqual({
      error: 'That card could not be found.',
    });
  });

  it("treats another user's transaction as missing, for update and delete", async () => {
    m.db.transaction.findFirst.mockResolvedValue(null);
    const error = 'That transaction could not be found.';
    expect(await updateTransaction(TX, expense)).toEqual({ error });
    expect(await deleteTransaction(TX)).toEqual({ error });
    expect(m.db.transaction.delete).not.toHaveBeenCalled();
  });
});

describe('deleteTransaction', () => {
  it('returns the deleted transaction', async () => {
    m.db.transaction.findFirst.mockResolvedValue(stored);
    m.db.transaction.delete.mockResolvedValue({ id: TX });
    expect(await deleteTransaction(TX)).toEqual({ id: TX });
    expect(m.db.transaction.delete).toHaveBeenCalledWith({ where: { id: TX }, omit: { toAccountId: true } });
  });
});

describe('linked person actions', () => {
  it('return the split, and the transaction as the receiver may see it', async () => {
    m.db.transactionSplit.findFirst.mockResolvedValue({ categories: [] });
    m.db.transactionSplit.update.mockResolvedValue({ id: SPLIT_A });
    m.db.transaction.findFirst.mockResolvedValue({ currency: 'USD', toAccountId: null });
    m.getTransaction.mockResolvedValue({ id: TX, notes: null });
    expect(await setSplitCategories(SPLIT_A, [])).toEqual({ id: SPLIT_A });
    expect(await setSettlementAccount(TX, ACCOUNT)).toEqual({ id: TX, notes: null });
    expect(m.getTransaction).toHaveBeenCalledWith('u1', TX);
  });

  it('refuse anyone who is not the linked person', async () => {
    m.db.transactionSplit.findFirst.mockResolvedValue(null);
    m.db.transaction.findFirst.mockResolvedValue(null);
    expect(await setSplitCategories(SPLIT_A, [])).toEqual({ error: 'That split could not be found.' });
    expect(await setSettlementAccount(TX, ACCOUNT)).toEqual({ error: 'That transaction could not be found.' });
    expect(m.db.transactionSplit.findFirst.mock.calls[0][0].where.person).toEqual({
      linkedUserId: 'u1',
      unlinkedAt: null,
    });
    expect(m.db.transactionSplit.update).not.toHaveBeenCalled();
    expect(m.db.transaction.update).not.toHaveBeenCalled();
  });
});
