import 'server-only';

import { db } from '@/lib/db';
import { totalByCurrency } from '@/lib/money';

/**
 * Lists a user's people with their link status, what each owes them per currency and the transactions behind it.
 *
 * @param userId - The id of the viewing user.
 * @param userEmail - The viewing user's own email, which open link requests are sent to.
 * @returns The people ordered by name, with status, balances and history (newest first) in minor units, positive when they owe the user.
 */
export async function listPeople(userId: string, userEmail: string) {
  const me = { linkedUserId: userId, unlinkedAt: null };
  const [people, transactions, requests] = await Promise.all([
    db.person.findMany({
      // A plain `not` would also drop the people who were never linked.
      where: { userId, OR: [{ linkedUserId: null }, { linkedUserId: { not: userId } }] },
      orderBy: { name: 'asc' },
    }),
    db.transaction.findMany({
      where: {
        type: { in: ['EXPENSE', 'SETTLEMENT', 'REFUND', 'INCOME'] },
        OR: [{ paidBy: me }, { splits: { some: { person: me } } }],
      },
      include: { paidBy: true, recurringPayment: true, splits: { include: { person: true } } },
      orderBy: [{ transactionDate: 'asc' }, { id: 'asc' }],
    }),
    listLinkRequests({ id: userId, email: userEmail }),
  ]);

  const debts = transactions.flatMap((transaction) => {
    const sign = transaction.type === 'REFUND' || transaction.type === 'INCOME' ? -1 : 1;
    return transaction.splits.flatMap((split) => {
      // A party is the linked user while the link is active, otherwise the Person itself.
      const [payer, debtor] = [transaction.paidBy, split.person].map(({ id, linkedUserId, unlinkedAt }) =>
        linkedUserId && !unlinkedAt ? linkedUserId : id,
      );
      if (payer === debtor || (payer !== userId && debtor !== userId)) return [];
      const paidByYou = payer === userId;
      const effect = (paidByYou ? sign : -sign) * split.amount;
      return { transaction, paidByYou, party: paidByYou ? debtor : payer, effect };
    });
  });

  return people.map(({ id, name, email, linkedUserId, unlinkedAt }) => {
    const isLinked = !!linkedUserId && !unlinkedAt;
    const party = isLinked ? linkedUserId : id;

    const debtsByTransaction = new Map<string, (typeof debts)[number]>();
    for (const debt of debts)
      if (debt.party === party)
        debtsByTransaction.set(debt.transaction.id, {
          ...debt,
          effect: debt.effect + (debtsByTransaction.get(debt.transaction.id)?.effect ?? 0),
        });

    const running = new Map<string, number>();
    const history = [...debtsByTransaction.values()].map(({ transaction, paidByYou, effect }) => {
      const balance = (running.get(transaction.currency) ?? 0) + effect;
      running.set(transaction.currency, balance);
      const isOwner = transaction.userId === userId;
      // Built field by field so nothing private on someone else's record can leak.
      return {
        id: transaction.id,
        transactionDate: transaction.transactionDate,
        type: transaction.type,
        description: transaction.description,
        currency: transaction.currency,
        amount: transaction.amount,
        paidByYou,
        effect,
        balance,
        notes: isOwner ? transaction.notes : null,
        isRecurring: isOwner && !!transaction.recurringPayment && !transaction.recurringPayment.deletedAt,
      };
    });

    return {
      id,
      name,
      email,
      status: isLinked
        ? ('linked' as const)
        : requests.some((request) => request.email.toLowerCase() === email)
          ? ('wants-to-link' as const)
          : email
            ? ('invited' as const)
            : ('not-linked' as const),
      balances: totalByCurrency(history.map(({ currency, effect }) => ({ currency, amount: effect }))).filter(
        ({ amount }) => amount !== 0,
      ),
      history: history.reverse(),
    };
  });
}

/**
 * Gets the Person that stands for a user themself.
 *
 * @param userId - The id of the user.
 * @returns The user's own Person; throws if there is none.
 */
export async function getSelfPerson(userId: string) {
  return db.person.findFirstOrThrow({ where: { userId, linkedUserId: userId } });
}

/**
 * Lists the pending requests from other users to link with a user.
 *
 * @param user - The signed-in user's `id` and `email`.
 * @returns Each request's Person id with the requester's name and email, oldest first.
 */
export async function listLinkRequests(user: { id: string; email: string }) {
  return (
    await db.person.findMany({
      where: {
        email: user.email.toLowerCase(),
        userId: { not: user.id },
        OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
      },
      select: { id: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    })
  ).map(({ id, user: { name, email } }) => ({ id, name, email }));
}
