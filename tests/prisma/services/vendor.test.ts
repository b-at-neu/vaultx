import { beforeEach, expect, it, vi } from 'vitest';

import { createVendor, deleteVendor, updateVendor } from '@/prisma/services/vendor';

const id = '01970000-0000-7000-8000-000000000001';
const input = { name: 'Amazon', matchPatterns: [] };
const vendor = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: { id: 'u1' }, db: { vendor } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
it('createVendor returns clash error without writing', async () => {
  vendor.findFirst.mockResolvedValue({ id: 'v-existing' });
  expect(await createVendor(input)).toEqual({ error: 'A vendor with that name already exists.' });
  expect(vendor.create).not.toHaveBeenCalled();
});
it('create, update and delete are scoped to the user and return the record', async () => {
  vendor.findFirst.mockResolvedValue(null);
  vendor.create.mockResolvedValue({ id });
  expect(await createVendor(input)).toEqual({ id });
  expect(vendor.create.mock.calls[0][0].data).toMatchObject({ userId: 'u1', createdById: 'u1', updatedById: 'u1' });
  for (const target of ['not-a-uuid', id]) {
    expect(await updateVendor(target, input)).toEqual({ error: 'That vendor could not be found.' });
    expect(await deleteVendor(target)).toEqual({ error: 'That vendor could not be found.' });
  }
  expect(vendor.update).not.toHaveBeenCalled();
  expect(vendor.delete).not.toHaveBeenCalled();

  vendor.findFirst.mockResolvedValueOnce({ id });
  vendor.update.mockResolvedValue({ id });
  expect(await updateVendor(id, input)).toEqual({ id });
  expect(vendor.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId: 'u1' } }));
  vendor.findFirst.mockResolvedValueOnce({ id });
  vendor.delete.mockResolvedValue({ id });
  expect(await deleteVendor(id)).toEqual({ id });
});
