import 'server-only';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

/**
 * Returns the session and user for the current request. Cached per request, so
 * repeated calls within one render hit the session lookup once. Takes no
 * parameters; the session is read from the request headers.
 *
 * @returns The current session and its user, or null when there is no session.
 */
export const getCurrentSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

/**
 * Returns the signed-in user for the current request. Takes no parameters; the
 * session is read from the request headers.
 *
 * @returns The signed-in user, or null when there is no session.
 */
export const getCurrentUser = cache(
  async () => (await getCurrentSession())?.user ?? null,
);

/**
 * Returns the signed-in user, or redirects to /sign-in when there is none.
 * Takes no parameters; the session is read from the request headers.
 *
 * @returns The signed-in user. Never returns null, since it redirects instead.
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  return user;
}

/**
 * Lists the signed-in user's unexpired sessions (their devices), current
 * session first, then most recently active. Never selects the session token.
 * Redirects to /sign-in when there is no session.
 *
 * @returns One entry per session, with `isCurrent` marking this request's own.
 */
export async function listMySessions() {
  const user = await requireUser();
  const current = await getCurrentSession();

  const rows = await db.session.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return rows
    .map((row) => ({
      id: row.id,
      userAgent: row.userAgent,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt,
      lastActiveAt: row.updatedAt,
      isCurrent: row.id === current?.session.id,
    }))
    .sort(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) ||
        b.lastActiveAt.getTime() - a.lastActiveAt.getTime(),
    );
}
