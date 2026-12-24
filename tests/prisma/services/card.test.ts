import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createCard, deleteCard, updateCard } from '@/prisma/services/card';

const mockUser = { id: 'user-00000000-0000-7000-8000-000000000001' };
const mockCard = { id: 'card-00000000-0000-7000-8000-000000000001' };
const mockAccount = { id: 'acct-00000000-0000-7000-8000-000000000001', currency: 'USD' };

const m = vi.hoisted(() => ({
  requireUserDb: vi.fn(),
  revalidatePath: vi.fn(),
  card: {
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  account: {
    findFirst: vi.fn(),
  },
}));

vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

function makeDb() {
  return { card: m.card, account: m.account };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.requireUserDb.mockResolvedValue({ user: mockUser, db: makeDb() });
});

// ─── createCard ───────────────────────────────────────────────────────────────

describe('createCard', () => {
  it('returns a schema error for empty name without calling card.create', async () => {
    const result = await createCard({ type: 'CREDIT', name: '', currency: 'USD' });
    expect(result).toEqual({ error: 'Enter a card name.' });
    expect(m.card.create).not.toHaveBeenCalled();
  });

  it('returns a schema error for unknown currency without calling card.create', async () => {
    const result = await createCard({ type: 'CREDIT', name: 'My Card', currency: 'FAKE' });
    expect(result).toEqual({ error: 'Choose a valid currency.' });
    expect(m.card.create).not.toHaveBeenCalled();
  });

  it('creates a CREDIT card with accountId null and the submitted currency', async () => {
    m.card.create.mockResolvedValue(mockCard);
    const result = await createCard({ type: 'CREDIT', name: 'My Visa', currency: 'EUR' });
    expect(result).toEqual({ id: mockCard.id });
    expect(m.card.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: mockUser.id,
          type: 'CREDIT',
          name: 'My Visa',
          currency: 'EUR',
          accountId: null,
          createdById: mockUser.id,
          updatedById: mockUser.id,
        }),
      }),
    );
    expect(m.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('creates a DEBIT card copying currency from the account and setting accountId', async () => {
    m.account.findFirst.mockResolvedValue(mockAccount);
    m.card.create.mockResolvedValue(mockCard);
    const result = await createCard({ type: 'DEBIT', name: 'My Debit', accountId: mockAccount.id });
    expect(result).toEqual({ id: mockCard.id });
    expect(m.account.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: mockAccount.id, userId: mockUser.id }) }),
    );
    expect(m.card.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currency: 'USD',
          accountId: mockAccount.id,
        }),
      }),
    );
  });

  it('ignores a submitted currency on a DEBIT payload (not in schema)', async () => {
    m.account.findFirst.mockResolvedValue(mockAccount);
    m.card.create.mockResolvedValue(mockCard);
    // currency is not in the DEBIT branch; zod strips extra keys
    await createCard({ type: 'DEBIT', name: 'My Debit', accountId: mockAccount.id, currency: 'EUR' });
    expect(m.card.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'USD' }),
      }),
    );
  });

  it('returns not-found when the DEBIT account is missing or unowned', async () => {
    m.account.findFirst.mockResolvedValue(null);
    const result = await createCard({ type: 'DEBIT', name: 'My Debit', accountId: mockAccount.id });
    expect(result).toEqual({ error: 'That account could not be found.' });
    expect(m.card.create).not.toHaveBeenCalled();
  });
});

// ─── updateCard ───────────────────────────────────────────────────────────────

describe('updateCard', () => {
  const validId = '01970000-0000-7000-8000-000000000001';

  it('returns not-found for a bad id without any DB call', async () => {
    const result = await updateCard('not-a-uuid', { type: 'CREDIT', name: 'X', currency: 'USD' });
    expect(result).toEqual({ error: 'That card could not be found.' });
    expect(m.card.findFirst).not.toHaveBeenCalled();
    expect(m.card.update).not.toHaveBeenCalled();
  });

  it('returns not-found when the card does not belong to the user', async () => {
    m.card.findFirst.mockResolvedValue(null);
    const result = await updateCard(validId, { type: 'CREDIT', name: 'X', currency: 'USD' });
    expect(result).toEqual({ error: 'That card could not be found.' });
    expect(m.card.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: validId, userId: mockUser.id }) }),
    );
    expect(m.card.update).not.toHaveBeenCalled();
  });

  it('updates a CREDIT card, sets updatedById, and revalidates', async () => {
    m.card.findFirst.mockResolvedValue({ id: validId });
    m.card.update.mockResolvedValue({});
    const result = await updateCard(validId, { type: 'CREDIT', name: 'Updated', currency: 'GBP' });
    expect(result).toBeUndefined();
    expect(m.card.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: validId },
        data: expect.objectContaining({ name: 'Updated', currency: 'GBP', accountId: null, updatedById: mockUser.id }),
      }),
    );
    expect(m.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('re-derives currency from the account when updating to DEBIT', async () => {
    m.card.findFirst.mockResolvedValue({ id: validId });
    m.account.findFirst.mockResolvedValue(mockAccount);
    m.card.update.mockResolvedValue({});
    await updateCard(validId, { type: 'DEBIT', name: 'Updated Debit', accountId: mockAccount.id });
    expect(m.card.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'USD', accountId: mockAccount.id }),
      }),
    );
  });
});

// ─── deleteCard ───────────────────────────────────────────────────────────────

describe('deleteCard', () => {
  const validId = '01970000-0000-7000-8000-000000000002';

  it('returns not-found for a bad id without any DB call', async () => {
    const result = await deleteCard('not-a-uuid');
    expect(result).toEqual({ error: 'That card could not be found.' });
    expect(m.card.deleteMany).not.toHaveBeenCalled();
  });

  it('calls deleteMany scoped to userId and returns not-found on count 0', async () => {
    m.card.deleteMany.mockResolvedValue({ count: 0 });
    const result = await deleteCard(validId);
    expect(result).toEqual({ error: 'That card could not be found.' });
    expect(m.card.deleteMany).toHaveBeenCalledWith({ where: { id: validId, userId: mockUser.id } });
  });

  it('succeeds on count 1 and revalidates', async () => {
    m.card.deleteMany.mockResolvedValue({ count: 1 });
    const result = await deleteCard(validId);
    expect(result).toBeUndefined();
    expect(m.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });
});
