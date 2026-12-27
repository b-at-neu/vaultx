import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createBudget, createBudgetCycle, deleteBudget, setBudgetLimit, updateBudget } from '@/prisma/services/budget';

const id = '01970000-0000-7000-8000-000000000001';
const categoryId = '01970000-0000-7000-8000-000000000002';
const m = vi.hoisted(() => ({
  requireUserDb: vi.fn(),
  revalidatePath: vi.fn(),
  budget: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  budgetHistory: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  category: { findFirst: vi.fn() },
  dbAs: vi.fn(),
  headers: vi.fn(),
  findBudget: vi.fn(),
  findCycle: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
  db: { budget: { findFirstOrThrow: m.findBudget }, budgetHistory: { findFirst: m.findCycle } },
  dbAs: m.dbAs,
}));
vi.mock('@/prisma/data/session', () => ({ requireUserDb: m.requireUserDb }));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));
vi.mock('next/headers', () => ({ headers: m.headers }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-03-18T12:00:00Z') });
  vi.stubEnv('CRON_SECRET', 'secret');
  m.headers.mockResolvedValue(new Headers({ authorization: 'Bearer secret' }));
  m.requireUserDb.mockResolvedValue({
    user: { id: 'u1' },
    db: { budget: m.budget, budgetHistory: m.budgetHistory, category: m.category },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const input = { name: 'Food', categoryId: null, period: 'MONTH' as const, currency: 'USD', amount: 50000 };

it('creates a budget with the limit of the current cycle', async () => {
  m.budget.create.mockResolvedValue({ id });
  expect(await createBudget(input)).toEqual({ id });
  expect(m.budget.create.mock.calls[0][0].data.history.create).toEqual(
    expect.objectContaining({ cycleStart: new Date('2026-03-01'), amount: 50000 }),
  );
});

it('rejects a category that is not the user’s without writing', async () => {
  m.category.findFirst.mockResolvedValue(null);
  expect(await createBudget({ ...input, categoryId })).toEqual({ error: 'That category could not be found.' });
  expect(m.budget.create).not.toHaveBeenCalled();
});

it('accepts an unchanged deleted category and ignores period and currency on update', async () => {
  m.budget.findFirst.mockResolvedValue({ categoryId });
  m.category.findFirst.mockResolvedValue(null);
  m.budget.update.mockResolvedValue({ id });
  expect(await updateBudget(id, { ...input, categoryId })).toEqual({ id });
  expect(m.budget.update).toHaveBeenCalledWith({
    where: { id },
    data: { name: 'Food', categoryId, amount: 50000, updatedById: 'u1' },
  });
});

it('rejects a changed category that is not the user’s on update', async () => {
  m.budget.findFirst.mockResolvedValue({ categoryId: null });
  m.category.findFirst.mockResolvedValue(null);
  expect(await updateBudget(id, { ...input, categoryId })).toEqual({ error: 'That category could not be found.' });
  expect(m.budget.update).not.toHaveBeenCalled();
});

it('creates the row at the cycle start of a mid-cycle date', async () => {
  m.budget.findFirst.mockResolvedValue({ period: 'MONTH' });
  m.budgetHistory.findFirst.mockResolvedValue(null);
  await setBudgetLimit(id, { date: '2026-04-15', amount: 100 });
  expect(m.budgetHistory.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ budgetId: id, cycleStart: new Date('2026-04-01'), amount: 100 }),
  });
});

it('updates the existing row of the current cycle without creating another', async () => {
  m.budget.findFirst.mockResolvedValue({ period: 'MONTH' });
  m.budgetHistory.findFirst.mockResolvedValue({ id: 'h1' });
  m.budgetHistory.update.mockResolvedValue({ id: 'h1', amount: 100 });
  expect(await setBudgetLimit(id, { date: '2026-03-02', amount: 100 })).toEqual({ id: 'h1', amount: 100 });
  expect(m.budgetHistory.create).not.toHaveBeenCalled();
});

it.each([
  ['2026-02-28', "Past cycles are frozen and can't be changed."],
  ['2031-04-01', 'Choose a cycle within the next 5 years.'],
])('rejects a limit for %s', async (date, error) => {
  m.budget.findFirst.mockResolvedValue({ period: 'MONTH' });
  expect(await setBudgetLimit(id, { date, amount: 100 })).toEqual({ error });
  expect(m.budgetHistory.create).not.toHaveBeenCalled();
});

it('saves a missing row for the current cycle as the owner', async () => {
  m.findBudget.mockResolvedValue({ userId: 'u2', period: 'WEEK', amount: 700 });
  m.findCycle.mockResolvedValue(null);
  m.dbAs.mockReturnValue({ budgetHistory: m.budgetHistory });
  await createBudgetCycle(id);
  expect(m.dbAs).toHaveBeenCalledWith('u2');
  expect(m.budgetHistory.create).toHaveBeenCalledWith({
    data: { budgetId: id, cycleStart: new Date('2026-03-16'), amount: 700, createdById: 'u2', updatedById: 'u2' },
  });
});

it('refuses to save a cycle without the cron secret', async () => {
  m.headers.mockResolvedValue(new Headers());
  await expect(createBudgetCycle(id)).rejects.toThrow('Unauthorized');
  expect(m.findBudget).not.toHaveBeenCalled();
});

it('leaves an existing cycle row alone', async () => {
  m.findBudget.mockResolvedValue({ userId: 'u2', period: 'MONTH', amount: 700 });
  m.findCycle.mockResolvedValue({ amount: 100 });
  expect(await createBudgetCycle(id)).toEqual({ amount: 100 });
  expect(m.budgetHistory.create).not.toHaveBeenCalled();
});

it('returns not-found for someone else’s budget', async () => {
  const error = { error: 'That budget could not be found.' };
  m.budget.findFirst.mockResolvedValue(null);
  expect(await updateBudget(id, input)).toEqual(error);
  expect(await deleteBudget(id)).toEqual(error);
  expect(await setBudgetLimit(id, { date: '2026-04-01', amount: 100 })).toEqual(error);
});
