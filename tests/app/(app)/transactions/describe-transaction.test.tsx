import { renderToStaticMarkup } from 'react-dom/server';

import { describeTransaction } from '@/app/(app)/transactions/describe-transaction';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => vi.useFakeTimers({ now: new Date('2026-12-20') }));
afterAll(() => vi.useRealTimers());

const you = { id: 'me', name: 'Sam', isYou: true };
const alex = { id: 'alex', name: 'Alex', isYou: false };
const part = (person: typeof you, amount = 4000) => ({
  id: `s-${person.id}`,
  amount,
  description: null,
  person,
  isYou: person.isYou,
  isLinked: true,
  categories: [],
});

const describeWith = (overrides: object) =>
  describeTransaction({
    id: 't1',
    isOwner: true,
    type: 'EXPENSE',
    description: 'Dinner',
    amount: 8500,
    currency: 'USD',
    merchantAmount: null,
    merchantCurrency: null,
    toAmount: null,
    transactionDate: new Date('2026-12-16'),
    paidBy: you,
    splits: [],
    vendor: null,
    card: null,
    account: null,
    toAccount: null,
    recurringPayment: null,
    notes: null,
    ...overrides,
  } as unknown as Parameters<typeof describeTransaction>[0]);

const text = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>).replace(/<[^>]+>/g, '');

describe('describeTransaction amounts', () => {
  const eur = { name: 'Euro', currency: 'EUR' };

  it.each([
    ['an expense you paid', {}, '-$85.00', ''],
    ['a charge in another currency', { merchantAmount: 5000, merchantCurrency: 'EUR' }, '-$85.00', '€50.00 charged'],
    ['a repeating expense', { recurringPayment: { interval: 1, unit: 'MONTH' } }, '-$85.00', 'repeating'],
    ['income you received', { type: 'INCOME' }, '+$85.00', ''],
    ['an expense Alex paid', { paidBy: alex, splits: [part(you)] }, '$40.00', 'you owe Alex'],
    ['a refund Alex received', { type: 'REFUND', paidBy: alex, splits: [part(you)] }, '+$40.00', 'Alex owes you'],
    ['a bill with no part of yours', { paidBy: alex, splits: [part(alex)] }, '$85.00', 'paid by Alex'],
    ['a received payback', { type: 'SETTLEMENT', paidBy: alex, splits: [part(you)] }, '+$85.00', 'from Alex'],
    ['a sent payback', { type: 'SETTLEMENT', splits: [part(alex)] }, '-$85.00', 'to Alex'],
    ['a card pay-off', { type: 'TRANSFER', card: { name: 'Sapphire' } }, '$85.00', 'card pay-off'],
    ['an exchange', { type: 'TRANSFER', toAccount: eur, toAmount: 5000 }, '$85.00', '€50.00 received'],
    ['an adjustment', { type: 'ADJUSTMENT', amount: -100 }, '-$1.00', ''],
  ])('shows %s', (_, overrides, amount, caption) => {
    const described = describeWith(overrides);

    expect(text(described.amount)).toBe(amount);
    expect(text(described.caption)).toBe(caption);
  });
});

describe('describeTransaction split summary', () => {
  it.each([
    ['nothing without splits', {}, ''],
    ['nothing for your own single part', { splits: [part(you)] }, ''],
    ['your part of a bill Alex paid', { paidBy: alex, splits: [part(you)] }, 'Your part $40.00'],
    ['one person', { splits: [part(alex)] }, 'Alex $40.00'],
    ['two people', { splits: [part(you), part(alex)] }, 'You $40.00 · Alex $40.00'],
    ['a count otherwise', { splits: [part(alex), part(alex), part(you)] }, '3 splits'],
  ])('shows %s', (_, overrides, expected) => {
    expect(text(describeWith(overrides).split)).toBe(expected);
  });
});
