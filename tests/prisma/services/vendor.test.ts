import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createVendor, deleteVendor, updateVendor } from '@/prisma/services/vendor';

const m = vi.hoisted(() => ({
  user: { id: 'u1' },
  vendor: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  revalidatePath: vi.fn(),
}));

vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: m.user, db: { vendor: m.vendor } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }));

describe('createVendor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a schema error for a blank name without writing', async () => {
    const result = await createVendor({ name: '', matchPatterns: [] });
    expect(result).toEqual({ error: 'Enter a vendor name.' });
    expect(m.vendor.findFirst).not.toHaveBeenCalled();
    expect(m.vendor.create).not.toHaveBeenCalled();
  });

  it('returns a clash error when a duplicate name exists without creating', async () => {
    m.vendor.findFirst.mockResolvedValue({ id: 'v-existing' });
    const result = await createVendor({ name: 'Amazon' });
    expect(result).toEqual({ error: 'A vendor with that name already exists.' });
    expect(m.vendor.create).not.toHaveBeenCalled();
  });

  it('creates vendor with userId, createdById, updatedById all set to the acting user', async () => {
    m.vendor.findFirst.mockResolvedValue(null);
    m.vendor.create.mockResolvedValue({});
    const result = await createVendor({ name: 'Amazon', matchPatterns: ['AMZN MKTP'] });
    expect(result).toBeUndefined();
    expect(m.vendor.create).toHaveBeenCalledWith({
      data: { userId: 'u1', name: 'Amazon', matchPatterns: ['AMZN MKTP'], createdById: 'u1', updatedById: 'u1' },
    });
  });

  it('calls revalidatePath on success', async () => {
    m.vendor.findFirst.mockResolvedValue(null);
    m.vendor.create.mockResolvedValue({});
    await createVendor({ name: 'Amazon' });
    expect(m.revalidatePath).toHaveBeenCalledWith('/vendors');
  });
});

describe('updateVendor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a clash error when a duplicate name exists for another vendor', async () => {
    m.vendor.findFirst.mockResolvedValue({ id: 'v-other' });
    const result = await updateVendor('v-1', { name: 'Amazon' });
    expect(result).toEqual({ error: 'A vendor with that name already exists.' });
    expect(m.vendor.updateMany).not.toHaveBeenCalled();
  });

  it('scopes updateMany where to { id, userId } and returns undefined on success', async () => {
    m.vendor.findFirst.mockResolvedValue(null);
    m.vendor.updateMany.mockResolvedValue({ count: 1 });
    const result = await updateVendor('v-1', { name: 'Amazon', matchPatterns: ['AMZN'] });
    expect(result).toBeUndefined();
    expect(m.vendor.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'v-1', userId: 'u1' } }));
  });

  it('returns not-found when updateMany count is 0', async () => {
    m.vendor.findFirst.mockResolvedValue(null);
    m.vendor.updateMany.mockResolvedValue({ count: 0 });
    const result = await updateVendor('v-1', { name: 'Amazon' });
    expect(result).toEqual({ error: 'That vendor could not be found.' });
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('deleteVendor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns not-found when deleteMany count is 0', async () => {
    m.vendor.deleteMany.mockResolvedValue({ count: 0 });
    const result = await deleteVendor('v-1');
    expect(result).toEqual({ error: 'That vendor could not be found.' });
    expect(m.vendor.deleteMany).toHaveBeenCalledWith({ where: { id: 'v-1', userId: 'u1' } });
  });

  it('calls deleteMany with { id, userId } and revalidates on success', async () => {
    m.vendor.deleteMany.mockResolvedValue({ count: 1 });
    const result = await deleteVendor('v-1');
    expect(result).toBeUndefined();
    expect(m.vendor.deleteMany).toHaveBeenCalledWith({ where: { id: 'v-1', userId: 'u1' } });
    expect(m.revalidatePath).toHaveBeenCalledWith('/vendors');
  });
});
