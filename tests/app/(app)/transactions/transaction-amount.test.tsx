import { renderToStaticMarkup } from 'react-dom/server';

import { TransactionAmount } from '@/app/(app)/transactions/transaction-amount';
import { describe, expect, it } from 'vitest';

const you = { id: 'me', name: 'Sam', isYou: true };
const alex = { id: 'alex', name: 'Alex', isYou: false };
const part = (person: typeof you) => ({ id: `s-${person.id}`, amount: 4000, person, isYou: person.isYou });
const eur = { name: 'Euro', currency: 'EUR' };

describe('TransactionAmount', () => {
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
    const transaction = {
      type: 'EXPENSE',
      amount: 8500,
      currency: 'USD',
      merchantAmount: null,
      merchantCurrency: null,
      toAmount: null,
      paidBy: you,
      splits: [],
      card: null,
      toAccount: null,
      recurringPayment: null,
      ...overrides,
    } as unknown as Parameters<typeof TransactionAmount>[0]['transaction'];

    const paragraphs = renderToStaticMarkup(<TransactionAmount transaction={transaction} />)
      .split('</p>')
      .map((paragraph) => paragraph.replace(/<[^>]+>/g, ''));

    expect(paragraphs[0]).toBe(amount);
    expect(paragraphs[1]).toBe(caption);
  });
});
