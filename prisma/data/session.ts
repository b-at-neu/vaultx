import 'server-only';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { auth } from '@/lib/auth';

/**
 * Returns the signed-in user for the current request. Cached per request, so
 * repeated calls within one render hit the session lookup once. Takes no
 * parameters; the session is read from the request headers.
 *
 * @returns The signed-in user, or null when there is no session.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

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
