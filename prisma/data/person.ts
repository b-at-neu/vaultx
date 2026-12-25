import 'server-only';

import { withDeleted } from '@/prisma/extensions/soft-delete-audit';
import type { Prisma } from '@/prisma/generated/client';

import { db } from '@/lib/db';

/**
 * Resolves who a Person stands for on a given date.
 *
 * @param person - The Person's id, linked user and unlink date.
 * @param date - The date of the transaction the Person appears on.
 * @returns The linked user's id while the link applies, otherwise the Person's id.
 */
export function resolvePerson(
  person: { id: string; linkedUserId: string | null; unlinkedAt: Date | null },
  date: Date,
) {
  if (person.linkedUserId && (!person.unlinkedAt || date < person.unlinkedAt)) return person.linkedUserId;
  return person.id;
}

/**
 * Builds the filter matching every split that resolves to a user, on anyone's transaction.
 *
 * @param userId - The id of the user.
 * @returns A split filter covering the Persons linked to the user, limited by their unlink dates.
 */
export async function getSplitFilterForUser(userId: string): Promise<Prisma.TransactionSplitWhereInput> {
  const persons = await db.person.findMany({
    where: { linkedUserId: userId, ...withDeleted },
    select: { id: true, unlinkedAt: true },
  });
  return {
    OR: [
      { personId: { in: persons.filter((person) => !person.unlinkedAt).map((person) => person.id) } },
      ...persons.flatMap(({ id, unlinkedAt }) =>
        unlinkedAt ? [{ personId: id, transaction: { transactionDate: { lt: unlinkedAt } } }] : [],
      ),
    ],
  };
}
