import { afterEach, describe, expect, it, vi } from 'vitest';

import { isBypassLoginEnabled } from '@/lib/bypass-login';

vi.mock('server-only', () => ({}));

describe('isBypassLoginEnabled', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    [undefined, true],
    ['preview', true],
    ['production', false],
  ])('when VERCEL_ENV is %s returns %s', (value, expected) => {
    vi.stubEnv('VERCEL_ENV', value);
    expect(isBypassLoginEnabled()).toBe(expected);
  });
});
