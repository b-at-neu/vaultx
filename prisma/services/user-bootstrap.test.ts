import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '@/prisma/generated/client';

import { bootstrapNewUser } from './user-bootstrap';

function createFakeTx(existing: { id: string } | null) {
  const findFirst = vi.fn().mockResolvedValue(existing);
  const create = vi.fn().mockResolvedValue({});
  const tx = {
    person: { findFirst, create },
  } as unknown as Prisma.TransactionClient;
  return { tx, create };
}

describe('bootstrapNewUser', () => {
  it('creates the self-Person for a fresh user', async () => {
    const { tx, create } = createFakeTx(null);

    await bootstrapNewUser(tx, { id: 'user-1', name: 'Ada' });

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        linkedUserId: 'user-1',
        createdById: 'user-1',
        updatedById: 'user-1',
        name: 'Ada',
        email: null,
      },
    });
  });

  it('does nothing when the self-Person already exists', async () => {
    const { tx, create } = createFakeTx({ id: 'person-1' });

    await bootstrapNewUser(tx, { id: 'user-1', name: 'Ada' });

    expect(create).not.toHaveBeenCalled();
  });
});
