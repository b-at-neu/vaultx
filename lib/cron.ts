import { timingSafeEqual } from 'node:crypto';

/**
 * Checks that a request carries the shared cron secret as a bearer token.
 * @param request - The incoming request
 * @returns True only when `CRON_SECRET` is set and the header matches it
 */
export function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('CRON_SECRET is not configured');
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}
