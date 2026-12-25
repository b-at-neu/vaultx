import 'server-only';

import { requireUser } from '@/prisma/data/session';

import { db } from '@/lib/db';

/**
 * Lists all non-deleted vendors owned by the signed-in user, ordered by name.
 *
 * @returns An array of vendors with `id`, `name`, and `matchPatterns`.
 */
export async function listVendors() {
  const user = await requireUser();
  return db.vendor.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, matchPatterns: true },
    orderBy: { name: 'asc' },
  });
}
