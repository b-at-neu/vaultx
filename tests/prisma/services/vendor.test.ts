import { beforeEach, expect, it, vi } from 'vitest';

import { createVendor, deleteVendor, updateVendor } from '@/prisma/services/vendor';

const vendor = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() }));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: { id: 'u1' }, db: { vendor } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
it('createVendor returns clash error without writing', async () => {
  vendor.findFirst.mockResolvedValue({ id: 'v-existing' });
  expect(await createVendor({ name: 'Amazon' })).toEqual({ error: 'A vendor with that name already exists.' });
  expect(vendor.create).not.toHaveBeenCalled();
});
it('create, update, and delete all scope writes to userId', async () => {
  vendor.findFirst.mockResolvedValue(null);
  vendor.create.mockResolvedValue({});
  await createVendor({ name: 'Amazon' });
  expect(vendor.create.mock.calls[0][0].data).toMatchObject({ userId: 'u1', createdById: 'u1', updatedById: 'u1' });
  vendor.updateMany.mockResolvedValue({ count: 1 });
  await updateVendor('v-1', { name: 'Amazon' });
  expect(vendor.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'v-1', userId: 'u1' } }));
  vendor.deleteMany.mockResolvedValue({ count: 1 });
  await deleteVendor('v-1');
  expect(vendor.deleteMany).toHaveBeenCalledWith({ where: { id: 'v-1', userId: 'u1' } });
});
