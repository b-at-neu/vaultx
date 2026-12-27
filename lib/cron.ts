import { timingSafeEqual } from 'node:crypto';

/**
 * Checks that a request carries the shared cron secret as a bearer token.
 * @param headers - The headers of the incoming request
 * @returns True only when `CRON_SECRET` is set and the header matches it
 */
export function checkCronAuthorization(headers: Headers): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('CRON_SECRET is not configured');
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(headers.get('authorization') ?? '');
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}
