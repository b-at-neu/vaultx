import type { TransactionType } from '@/prisma/generated/client';

export interface BalanceTransaction {
  type: TransactionType;
  amount: number;
  toAmount: number | null;
  currency: string;
  accountId: string | null;
  toAccountId: string | null;
  cardId: string | null;
}

/**
 * Applies the sign rules of every transaction type to derive balances, in minor units.
 *
 * @param transactions - Non-deleted transactions.
 * @param accounts - Accounts to report; ids outside this list are ignored.
 * @param creditCards - `CREDIT` cards to report; other card ids, such as debit cards, are ignored.
 * @returns Account balances, credit card balances owed, and net worth per currency.
 */
export function computeBalances(
  transactions: BalanceTransaction[],
  accounts: { id: string; name: string; currency: string }[],
  creditCards: { id: string; name: string; currency: string }[],
) {
  const balances = new Map(accounts.map(({ id }) => [id, 0]));
  const owed = new Map(creditCards.map(({ id }) => [id, 0]));
  const add = (totals: Map<string, number>, id: string | null, delta: number) => {
    const total = id ? totals.get(id) : undefined;
    if (id && total !== undefined) totals.set(id, total + delta);
  };

  for (const { type, amount, toAmount, accountId, toAccountId, cardId } of transactions) {
    const received = toAmount ?? amount;
    switch (type) {
      case 'INCOME':
      case 'REFUND':
      case 'ADJUSTMENT':
        add(balances, accountId, amount);
        add(owed, cardId, -amount);
        break;
      case 'EXPENSE':
        add(balances, accountId, -amount);
        add(owed, cardId, amount);
        break;
      case 'TRANSFER':
        add(balances, accountId, -amount);
        if (toAccountId) add(balances, toAccountId, received);
        else add(owed, cardId, -received);
        break;
      case 'SETTLEMENT':
        add(balances, accountId, -amount);
        add(balances, toAccountId, received);
        break;
    }
  }

  const accountBalances = accounts.map((account) => ({ ...account, balance: balances.get(account.id)! }));
  const cardBalances = creditCards.map((card) => ({ ...card, owed: owed.get(card.id)! }));
  const netWorth = [...new Set([...accounts, ...creditCards].map(({ currency }) => currency))]
    .sort()
    .map((code) => ({
      currency: code,
      amount:
        accountBalances.reduce((sum, { currency, balance }) => (currency === code ? sum + balance : sum), 0) -
        cardBalances.reduce((sum, card) => (card.currency === code ? sum + card.owed : sum), 0),
    }));

  return { accounts: accountBalances, cards: cardBalances, netWorth };
}
