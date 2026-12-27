import 'server-only';

/**
 * Whether signing in without a password is allowed, which is everywhere except Vercel Production.
 *
 * @returns True unless `VERCEL_ENV` is `production`.
 */
export function isBypassLoginEnabled() {
  return process.env.VERCEL_ENV !== 'production';
}
