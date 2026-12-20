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
  return (await requireSession()).user;
}

/**
 * Returns the current session and user, or redirects to /sign-in when there is
 * none. Takes no parameters; the session is read from the request headers.
 *
 * @returns The current session and its user. Never returns null, since it
 * redirects instead.
 */
export async function requireSession() {
  const current = await getCurrentSession();
  if (!current) redirect('/sign-in');
  return current;
}

/**
 * Lists the signed-in user's unexpired sessions (their devices), current
 * session first, then most recently active. Never selects the session token.
 * Redirects to /sign-in when there is no session.
 *
 * @returns One entry per session, with `isCurrent` marking this request's own
 * and `updatedAt` as its last activity.
 */
export async function listMySessions() {
  const current = await requireSession();

  const sessions = await db.session.findMany({
    where: { userId: current.user.id, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return sessions
    .map((session) => ({
      ...session,
      isCurrent: session.id === current.session.id,
    }))
    .sort(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) ||
        b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
}
