import 'server-only';

import { computeBalances } from '@/lib/balances';
import { db } from '@/lib/db';

/**
 * Computes a user's account balances, credit card balances owed, and net worth per currency.
 *
 * @param userId - The id of the owning user.
 * @returns Accounts and credit cards ordered by name with their totals, and net worth per currency, in minor units.
 */
export async function getBalances(userId: string) {
  const select = { id: true, name: true, currency: true };
  const [transactions, accounts, creditCards] = await Promise.all([
    db.transaction.findMany({
      // Paybacks others recorded count towards the account you chose for them.
      where: { OR: [{ userId }, { toAccount: { userId } }] },
      select: { type: true, amount: true, toAmount: true, accountId: true, toAccountId: true, cardId: true },
    }),
    db.account.findMany({ where: { userId }, select, orderBy: { name: 'asc' } }),
    db.card.findMany({ where: { userId, type: 'CREDIT' }, select, orderBy: { name: 'asc' } }),
  ]);
  return computeBalances(transactions, accounts, creditCards);
}
