import 'server-only';

import { isBypassLoginEnabled } from '@/lib/bypass-login';
import { db } from '@/lib/db';

/**
 * Lists the users the login page offers to sign in as without a password.
 *
 * @returns Every user's id, name and email, ordered by name, or `null` when bypass login is off.
 */
export async function listBypassLoginUsers() {
  if (!isBypassLoginEnabled()) return null;

  return db.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: 'asc' } });
}
