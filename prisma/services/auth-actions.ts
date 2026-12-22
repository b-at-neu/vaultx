'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { auth } from '@/lib/auth';

/**
 * Signs the current user out and redirects to /sign-in.
 * @returns `{ error }` if the auth API call fails.
 */
export async function signOut(): Promise<{ error: string }> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    return { error: 'Could not sign out. Try again.' };
  }
  redirect('/sign-in');
}
