import { describe, expect, it, vi } from 'vitest';

import {
  type SoftDeleteClient,
  softDelete,
  withAudit,
  withDeleted,
  withSoftDeleteFilter,
} from '@/prisma/extensions/soft-delete-audit';

const live = { deletedAt: null };

describe('withSoftDeleteFilter', () => {
  it('injects deletedAt: null on audited models only', () => {
    expect(withSoftDeleteFilter('Card', { where: { name: 'a' } })).toEqual({ where: { name: 'a', deletedAt: null } });
    expect(withSoftDeleteFilter('Session', {})).toEqual({});
  });

  it('leaves an explicit deletedAt alone, including withDeleted', () => {
    const where = { deletedAt: { not: null } };
    expect(withSoftDeleteFilter('Card', { where }).where).toEqual(where);
    expect(withSoftDeleteFilter('Card', { where: { ...withDeleted, name: 'a' } }).where).toEqual({
      deletedAt: undefined,
      name: 'a',
    });
  });

  it('filters to-many includes and _count but not to-one includes', () => {
    const args = withSoftDeleteFilter('Transaction', {
      include: {
        splits: true,
        vendor: true,
        card: { include: { transactions: true } },
        _count: { select: { splits: true } },
      },
    });
    expect(args.include).toEqual({
      splits: { where: live },
      vendor: true,
      card: { include: { transactions: { where: live } } },
      _count: { select: { splits: { where: live } } },
    });
  });

  it('keeps TransactionSplit.categories unfiltered', () => {
    expect(withSoftDeleteFilter('TransactionSplit', { include: { categories: true } }).include).toEqual({
      categories: true,
    });
  });

  it('merges into an include where and keeps its own deletedAt', () => {
    const merged = withSoftDeleteFilter('Account', { select: { cards: { where: { name: 'a' } } } });
    expect(merged.select).toEqual({ cards: { where: { name: 'a', deletedAt: null } } });
    const own = { deletedAt: { not: null } };
    expect(withSoftDeleteFilter('Account', { select: { cards: { where: own } } }).select).toEqual({
      cards: { where: own },
    });
  });

  it('rewrites some, none and every relation filters', () => {
    const { where } = withSoftDeleteFilter('Account', {
      where: {
        OR: [{ cards: { some: { name: 'a' } } }, { cards: { none: {} } }, { NOT: { cards: { every: { name: 'b' } } } }],
      },
    });
    expect(where).toEqual({
      deletedAt: null,
      OR: [
        { cards: { some: { name: 'a', deletedAt: null } } },
        { cards: { none: { deletedAt: null } } },
        { NOT: { cards: { every: { OR: [{ name: 'b' }, { deletedAt: { not: null } }] } } } },
      ],
    });
  });

  it('leaves to-one relation filters alone', () => {
    expect(withSoftDeleteFilter('Transaction', { where: { vendor: { is: { name: 'a' } } } }).where).toEqual({
      deletedAt: null,
      vendor: { is: { name: 'a' } },
    });
  });

  it('filters list relations reached from User', () => {
    expect(withSoftDeleteFilter('User', { include: { categories: true } })).toEqual({
      include: { categories: { where: live } },
    });
  });
});

describe('withAudit', () => {
  it('overwrites caller ids on create and createMany', () => {
    const row = { name: 'a', createdById: 'x', updatedById: 'x' };
    const stamped = { name: 'a', createdById: 'u1', updatedById: 'u1' };
    expect(withAudit('Card', 'create', { data: row }, 'u1').data).toEqual(stamped);
    expect(withAudit('Card', 'createMany', { data: [row, row] }, 'u1').data).toEqual([stamped, stamped]);
  });

  it('stamps updatedById and hides deleted rows on update', () => {
    expect(withAudit('Card', 'update', { where: { id: '1' }, data: { name: 'a' } }, 'u1')).toEqual({
      where: { id: '1', deletedAt: null },
      data: { name: 'a', updatedById: 'u1' },
    });
  });

  it('stamps both branches of an upsert', () => {
    expect(
      withAudit('Card', 'upsert', { where: { id: '1' }, create: { name: 'a' }, update: { name: 'b' } }, 'u1'),
    ).toEqual({
      where: { id: '1', deletedAt: null },
      create: { name: 'a', createdById: 'u1', updatedById: 'u1' },
      update: { name: 'b', updatedById: 'u1' },
    });
  });

  it('stamps nested creates and updates', () => {
    const { data } = withAudit(
      'Transaction',
      'update',
      {
        where: { id: '1' },
        data: { splits: { create: [{ amount: 1 }], update: { where: { id: 's' }, data: { amount: 2 } } } },
      },
      'u1',
    );
    expect(data).toEqual({
      updatedById: 'u1',
      splits: {
        create: [{ amount: 1, createdById: 'u1', updatedById: 'u1' }],
        update: { where: { id: 's' }, data: { amount: 2, updatedById: 'u1' } },
      },
    });
  });

  it('throws on nested deletes', () => {
    expect(() =>
      withAudit('Transaction', 'update', { where: { id: '1' }, data: { splits: { deleteMany: {} } } }, 'u1'),
    ).toThrow('Nested deletes bypass soft delete');
  });

  it('throws on an audited write without an actor', () => {
    expect(() => withAudit('Card', 'create', { data: {} }, null)).toThrow('Audited write needs an actor');
  });

  it('lets non-audited models write without an actor', () => {
    expect(withAudit('Session', 'create', { data: { token: 't' } }, null).data).toEqual({ token: 't' });
  });
});

describe('softDelete', () => {
  function fakeClient() {
    const calls: { model: string; method: string; args: unknown }[] = [];
    const delegate = (model: string) => ({
      update: (args: unknown) => {
        calls.push({ model, method: 'update', args });
        return Promise.resolve({ id: '1' });
      },
      updateMany: (args: unknown) => {
        calls.push({ model, method: 'updateMany', args });
        return Promise.resolve({ count: 1 });
      },
    });
    const client = {
      card: delegate('card'),
      transaction: delegate('transaction'),
      transactionSplit: delegate('transactionSplit'),
      $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    } as unknown as SoftDeleteClient;
    return { client, calls };
  }
  const data = { deletedAt: expect.any(Date), deletedById: 'u1' };

  it('turns delete into an update that keeps select and include', async () => {
    const { client, calls } = fakeClient();
    await softDelete(client, 'Card', 'delete', { where: { id: '1' }, include: { transactions: true } }, 'u1');
    expect(calls).toEqual([
      {
        model: 'card',
        method: 'update',
        args: { where: { id: '1', deletedAt: null }, include: { transactions: { where: live } }, data },
      },
    ]);
  });

  it('turns deleteMany into updateMany', async () => {
    const { client, calls } = fakeClient();
    await softDelete(client, 'Card', 'deleteMany', { where: { name: 'a' } }, 'u1');
    expect(calls[0]).toMatchObject({ method: 'updateMany', args: { where: { name: 'a', deletedAt: null }, data } });
  });

  it('cascades a transaction delete to its splits', async () => {
    const { client, calls } = fakeClient();
    await softDelete(client, 'Transaction', 'delete', { where: { id: '1' } }, 'u1');
    expect(calls[0].args).toMatchObject({ data: { ...data, splits: { updateMany: { where: live, data } } } });
  });

  it('cascades a transaction deleteMany, splits first', async () => {
    const { client, calls } = fakeClient();
    const result = await softDelete(client, 'Transaction', 'deleteMany', { where: { type: 'EXPENSE' } }, 'u1');
    expect(result).toEqual({ count: 1 });
    expect(calls.map((c) => c.model)).toEqual(['transactionSplit', 'transaction']);
    expect(calls[0].args).toEqual({
      where: { deletedAt: null, transaction: { is: { type: 'EXPENSE', deletedAt: null } } },
      data,
    });
  });

  it('throws without an actor', async () => {
    const { client } = fakeClient();
    await expect(softDelete(client, 'Card', 'delete', { where: { id: '1' } }, null)).rejects.toThrow(
      'Audited write needs an actor',
    );
  });
});
