import { RELATIONS, isAudited } from '@/prisma/extensions/relations';
import { Prisma } from '@/prisma/generated/client';

type Obj = Record<string, unknown>;

const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);
const WRITE_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
]);

// Undefined value prevents the automatic deletedAt: null injection; Prisma ignores undefined in where.
export const withDeleted = { deletedAt: undefined };

function isObj(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mapEach(value: unknown, fn: (item: unknown) => unknown): unknown {
  return Array.isArray(value) ? value.map(fn) : fn(value);
}

function notDeleted(where: Obj | undefined): Obj {
  if (where && 'deletedAt' in where) return where;
  return { ...where, deletedAt: null };
}

function filterWhere(model: string, where: Obj): Obj {
  const relations = RELATIONS[model as Prisma.ModelName] ?? {};
  const out: Obj = {};
  for (const [key, value] of Object.entries(where)) {
    const relation = relations[key];
    if (key === 'AND' || key === 'OR' || key === 'NOT')
      out[key] = mapEach(value, (item) => (isObj(item) ? filterWhere(model, item) : item));
    else if (relation && isObj(value)) out[key] = filterRelation(relation, value);
    else out[key] = value;
  }
  return out;
}

function filterRelation(
  { target, list, filtered }: { target: string; list: boolean; filtered: boolean },
  value: Obj,
): Obj {
  const inner = (item: unknown): Obj => (isObj(item) ? filterWhere(target, item) : {});

  if (!list) {
    if (!('is' in value || 'isNot' in value)) return filterWhere(target, value);
    const out = { ...value };
    if (isObj(value.is)) out.is = inner(value.is);
    if (isObj(value.isNot)) out.isNot = inner(value.isNot);
    return out;
  }

  const out = { ...value };
  for (const key of ['some', 'none'])
    if (value[key] !== undefined) out[key] = filtered ? notDeleted(inner(value[key])) : inner(value[key]);
  if (value.every !== undefined)
    out.every = filtered ? { OR: [inner(value.every), { deletedAt: { not: null } }] } : inner(value.every);
  return out;
}

function scopeWhere(model: string, where: unknown): Obj | undefined {
  const filtered = isObj(where) ? filterWhere(model, where) : undefined;
  return isAudited(model) ? notDeleted(filtered) : filtered;
}

function filterSelection(model: string, args: Obj): Obj {
  const out = { ...args };
  for (const key of ['include', 'select']) {
    const selection = args[key];
    if (!isObj(selection)) continue;
    const next: Obj = {};
    for (const [field, value] of Object.entries(selection)) {
      if (field === '_count') {
        if (!isObj(value) || !isObj(value.select)) {
          next[field] = value;
          continue;
        }
        const cs: Obj = {};
        for (const [f, item] of Object.entries(value.select)) {
          const rel = RELATIONS[model as Prisma.ModelName]?.[f];
          if (!rel?.filtered) {
            cs[f] = item;
            continue;
          }
          if (item === true) cs[f] = { where: { deletedAt: null } };
          else if (isObj(item))
            cs[f] = { ...item, where: notDeleted(isObj(item.where) ? filterWhere(rel.target, item.where) : undefined) };
          else cs[f] = item;
        }
        next[field] = { ...value, select: cs };
      } else {
        const relation = RELATIONS[model as Prisma.ModelName]?.[field];
        if (!relation) {
          next[field] = value;
          continue;
        }
        if (value === true) {
          next[field] = relation.filtered ? { where: { deletedAt: null } } : value;
          continue;
        }
        if (!isObj(value)) {
          next[field] = value;
          continue;
        }
        const nested = filterSelection(relation.target, value);
        if (!relation.list) {
          next[field] = nested;
          continue;
        }
        const where = isObj(value.where) ? filterWhere(relation.target, value.where) : undefined;
        next[field] =
          !relation.filtered && !where ? nested : { ...nested, where: relation.filtered ? notDeleted(where) : where };
      }
    }
    out[key] = next;
  }
  return out;
}

/**
 * Hides soft-deleted rows from a read: the top-level `where`, filtered list
 * relations in `include`/`select`/`_count`, and relation filters in `where`.
 *
 * @param model - The Prisma model name being read.
 * @param args - The read's arguments.
 * @returns The arguments with `deletedAt: null` merged in where needed.
 */
export function withSoftDeleteFilter(model: string, args: Obj): Obj {
  const out = filterSelection(model, args);
  const where = scopeWhere(model, args.where);
  if (where) out.where = where;
  return out;
}

function stampCreate(model: string, data: unknown, actorId: string | null): unknown {
  if (!isObj(data)) return data;
  if (isAudited(model)) {
    if (actorId === null) throw new Error('Audited write needs an actor: use dbAs(userId)');
    return stampNested(model, { ...data, createdById: actorId, updatedById: actorId }, actorId);
  }
  return stampNested(model, data, actorId);
}

function stampUpdate(model: string, data: unknown, actorId: string | null): unknown {
  if (!isObj(data)) return data;
  if (isAudited(model)) {
    if (actorId === null) throw new Error('Audited write needs an actor: use dbAs(userId)');
    return stampNested(model, { ...data, updatedById: actorId }, actorId);
  }
  return stampNested(model, data, actorId);
}

function stampNested(model: string, data: Obj, actorId: string | null): Obj {
  const relations = RELATIONS[model as Prisma.ModelName];
  if (!relations) return data;
  const out = { ...data };
  for (const [field, operations] of Object.entries(data)) {
    const relation = relations[field];
    if (relation && isObj(operations)) out[field] = stampOperations(relation.target, operations, actorId);
  }
  return out;
}

function stampOperations(target: string, operations: Obj, actorId: string | null): Obj {
  if ('delete' in operations || 'deleteMany' in operations)
    throw new Error('Nested deletes bypass soft delete; delete the row directly');

  const out = { ...operations };
  if ('create' in operations) out.create = mapEach(operations.create, (item) => stampCreate(target, item, actorId));
  if (isObj(operations.createMany))
    out.createMany = {
      ...operations.createMany,
      data: mapEach(operations.createMany.data, (item) => stampCreate(target, item, actorId)),
    };
  if ('connectOrCreate' in operations)
    out.connectOrCreate = mapEach(operations.connectOrCreate, (item) =>
      isObj(item) ? { ...item, create: stampCreate(target, item.create, actorId) } : item,
    );
  if ('update' in operations)
    out.update = mapEach(operations.update, (item) =>
      isObj(item) && 'data' in item
        ? { ...item, data: stampUpdate(target, item.data, actorId) }
        : stampUpdate(target, item, actorId),
    );
  if ('updateMany' in operations)
    out.updateMany = mapEach(operations.updateMany, (item) =>
      isObj(item)
        ? { ...item, data: stampUpdate(target, item.data, actorId), where: scopeWhere(target, item.where) }
        : item,
    );
  if ('upsert' in operations)
    out.upsert = mapEach(operations.upsert, (item) =>
      isObj(item)
        ? {
            ...item,
            create: stampCreate(target, item.create, actorId),
            update: stampUpdate(target, item.update, actorId),
          }
        : item,
    );
  return out;
}

/**
 * Stamps the audit columns onto a write: `createdById`/`updatedById` on
 * creates (overwriting caller values), `updatedById` on updates, nested writes
 * included. Updates and upserts only match live rows.
 *
 * @param model - The Prisma model name being written.
 * @param operation - The write operation, e.g. `create` or `updateMany`.
 * @param args - The write's arguments.
 * @param actorId - The acting user, or null on the read-only client.
 * @returns The arguments with the audit columns filled in.
 */
export function withAudit(model: string, operation: string, args: Obj, actorId: string | null): Obj {
  if (isAudited(model) && actorId === null) throw new Error('Audited write needs an actor: use dbAs(userId)');

  const out = { ...args };
  if (operation === 'create') out.data = stampCreate(model, args.data, actorId);
  else if (operation === 'createMany' || operation === 'createManyAndReturn')
    out.data = mapEach(args.data, (row) => stampCreate(model, row, actorId));
  else if (operation === 'upsert') {
    out.create = stampCreate(model, args.create, actorId);
    out.update = stampUpdate(model, args.update, actorId);
  } else out.data = stampUpdate(model, args.data, actorId);

  if (operation !== 'createMany' && operation !== 'createManyAndReturn' && operation !== 'create') {
    const where = scopeWhere(model, args.where);
    if (where) out.where = where;
  }
  return out;
}

interface Delegate {
  update(args: Obj): Promise<unknown>;
  updateMany(args: Obj): Promise<unknown>;
}

export interface SoftDeleteClient {
  $transaction(operations: Promise<unknown>[]): Promise<unknown[]>;
  [key: string]: unknown;
}

/**
 * Rewrites a `delete`/`deleteMany` on an audited model into an update that sets
 * `deletedAt` and `deletedById`. Deleting a Transaction soft-deletes its splits
 * too; their category links stay in place.
 *
 * @param client - The pre-extension client, so the rewrite is not re-filtered.
 * @param model - The audited Prisma model name.
 * @param operation - `delete` or `deleteMany`.
 * @param args - The delete's arguments.
 * @param actorId - The acting user, or null on the read-only client.
 * @returns The result of the rewritten update.
 */
export async function softDelete(
  client: SoftDeleteClient,
  model: string,
  operation: 'delete' | 'deleteMany',
  args: Obj,
  actorId: string | null,
): Promise<unknown> {
  if (actorId === null) throw new Error('Audited write needs an actor: use dbAs(userId)');
  const data = { deletedAt: new Date(), deletedById: actorId };
  const scoped = withSoftDeleteFilter(model, args);
  const del = (m: string) => client[m.charAt(0).toLowerCase() + m.slice(1)] as Delegate;

  if (operation === 'delete')
    return del(model).update({
      ...scoped,
      data: model === 'Transaction' ? { ...data, splits: { updateMany: { where: { deletedAt: null }, data } } } : data,
    });

  if (model !== 'Transaction') return del(model).updateMany({ ...scoped, data });

  const [, result] = await client.$transaction([
    del('TransactionSplit').updateMany({ where: { deletedAt: null, transaction: { is: scoped.where } }, data }),
    del('Transaction').updateMany({ ...scoped, data }),
  ]);
  return result;
}

/**
 * Prisma extension that hides soft-deleted rows, turns deletes into soft
 * deletes and stamps the audit columns with the acting user.
 *
 * @param actorId - The acting user, or null for a read-only client.
 * @returns The extension, to pass to `$extends`.
 */
export function softDeleteAuditExtension(actorId: string | null) {
  return Prisma.defineExtension((client) =>
    client.$extends({
      name: 'softDeleteAudit',
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const input = args as Obj;
            if ((operation === 'delete' || operation === 'deleteMany') && isAudited(model))
              return softDelete(client as unknown as SoftDeleteClient, model, operation, input, actorId);
            if (READ_OPERATIONS.has(operation)) return query(withSoftDeleteFilter(model, input));
            if (WRITE_OPERATIONS.has(operation)) return query(withAudit(model, operation, input, actorId));
            return query(args);
          },
        },
      },
    }),
  );
}
