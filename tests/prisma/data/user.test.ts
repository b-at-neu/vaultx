import { afterEach, describe, expect, it, vi } from 'vitest';

import { listBypassLoginUsers } from '@/prisma/data/user';

const m = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: { user: { findMany: m.findMany } } }));

describe('listBypassLoginUsers', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('returns null without reading the database on production', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(await listBypassLoginUsers()).toBeNull();
    expect(m.findMany).not.toHaveBeenCalled();
  });
});
