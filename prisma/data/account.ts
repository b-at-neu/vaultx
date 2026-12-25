import 'server-only';

import { db } from '@/lib/db';

/**
 * Lists all non-deleted accounts owned by a user, ordered by name.
 *
 * @param userId - The id of the owning user.
 * @returns An array of accounts with `id`, `name`, and `currency`.
 */
export function listAccounts(userId: string) {
  return db.account.findMany({
    where: { userId },
    select: { id: true, name: true, currency: true },
    orderBy: { name: 'asc' },
  });
}
