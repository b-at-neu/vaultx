import { expect, it } from 'vitest';

import { type BalanceTransaction, computeBalances } from '@/lib/balances';

const accounts = [
  { id: 'a1', name: 'Checking', currency: 'USD' },
  { id: 'a2', name: 'Savings', currency: 'EUR' },
];
const cards = [{ id: 'c1', name: 'Visa', currency: 'USD' }];
const row = (transaction: Partial<BalanceTransaction>): BalanceTransaction => ({
  type: 'EXPENSE',
  amount: 100,
  toAmount: null,
  currency: 'USD',
  accountId: null,
  toAccountId: null,
  cardId: null,
  ...transaction,
});

it.each<[Partial<BalanceTransaction>, number, number, number]>([
  [{ type: 'INCOME', accountId: 'a1' }, 100, 0, 0],
  [{ type: 'INCOME', cardId: 'c1' }, 0, 0, -100],
  [{ type: 'EXPENSE', accountId: 'a1' }, -100, 0, 0],
  [{ type: 'EXPENSE', cardId: 'c1' }, 0, 0, 100],
  [{ type: 'REFUND', accountId: 'a1' }, 100, 0, 0],
  [{ type: 'REFUND', cardId: 'c1' }, 0, 0, -100],
  [{ type: 'TRANSFER', accountId: 'a1', toAccountId: 'a2', toAmount: 90 }, -100, 90, 0],
  [{ type: 'TRANSFER', accountId: 'a1', cardId: 'c1' }, -100, 0, -100],
  [{ type: 'ADJUSTMENT', accountId: 'a1', amount: -100 }, -100, 0, 0],
  [{ type: 'ADJUSTMENT', cardId: 'c1', amount: -100 }, 0, 0, 100],
  [{ type: 'SETTLEMENT', accountId: 'a1', toAccountId: 'a2' }, -100, 100, 0],
  [{ type: 'SETTLEMENT', toAccountId: 'a2' }, 0, 100, 0],
])('applies the sign rules to %o', (transaction, checking, savings, visa) => {
  const result = computeBalances([row(transaction)], accounts, cards);
  expect(result.accounts.map(({ balance }) => balance)).toEqual([checking, savings]);
  expect(result.cards[0].owed).toBe(visa);
});

it('nets cards against accounts per currency and ignores unlisted ids', () => {
  const result = computeBalances(
    [
      row({ type: 'INCOME', accountId: 'a1', amount: 500 }),
      row({ type: 'INCOME', accountId: 'a2', amount: 300 }),
      row({ cardId: 'c1' }),
      row({ accountId: 'a1', cardId: 'debit' }),
      row({ accountId: 'deleted' }),
      row({}),
    ],
    accounts,
    cards,
  );
  expect(result.netWorth).toEqual([
    { currency: 'EUR', amount: 300 },
    { currency: 'USD', amount: 300 },
  ]);
});
