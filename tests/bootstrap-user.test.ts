import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bootstrapNewUser } from '@/lib/bootstrap-user';

const { findFirst, create } = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn() }));

vi.mock('@/lib/db', () => ({ dbAs: () => ({ person: { findFirst, create } }) }));

describe('bootstrapNewUser', () => {
  beforeEach(() => {
    findFirst.mockReset();
    create.mockReset().mockResolvedValue({});
  });

  it('creates the self-Person for a fresh user', async () => {
    findFirst.mockResolvedValue(null);

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(findFirst).toHaveBeenCalledWith({
      where: { userId: 'user-1', linkedUserId: 'user-1' },
      select: { id: true },
    });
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
    findFirst.mockResolvedValue({ id: 'person-1' });

    await bootstrapNewUser({ id: 'user-1', name: 'Ada' });

    expect(create).not.toHaveBeenCalled();
  });
});
