import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listAccounts } from '@/prisma/data/account';

vi.mock('server-only', () => ({}));

const m = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock('@/lib/db', () => ({ db: { account: { findMany: m.findMany } } }));

describe('listAccounts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('scopes where by userId and orders by name ascending', async () => {
    m.findMany.mockResolvedValue([]);
    await listAccounts('u1');
    expect(m.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      select: { id: true, name: true, currency: true },
      orderBy: { name: 'asc' },
    });
  });
});
