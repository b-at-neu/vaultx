import { beforeEach, expect, it, vi } from 'vitest';

import {
  acceptLinkRequest,
  createPerson,
  declineLinkRequest,
  deletePerson,
  unlinkPerson,
  updatePerson,
} from '@/prisma/services/person';

const { person, $transaction } = vi.hoisted(() => ({
  person: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn() },
  $transaction: vi.fn((operations: unknown[]) => Promise.all(operations)),
}));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: { id: 'u1', email: 'Me@Example.com' }, db: { person, $transaction } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

const id = '019c0000-0000-7000-8000-000000000001';
const linked = { email: 'sam@example.com', linkedUserId: 'u2', unlinkedAt: null };

it('returns clash and own-email errors without writing', async () => {
  person.findFirst.mockResolvedValueOnce({ id: 'p1' });
  expect(await createPerson({ name: 'Sam', email: null })).toEqual({
    error: 'You already have a person with that name.',
  });
  person.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'p1' });
  expect(await createPerson({ name: 'Sam', email: 'sam@example.com' })).toEqual({
    error: 'You already have a person with that email.',
  });
  expect(await createPerson({ name: 'Sam', email: 'me@example.com' })).toEqual({
    error: 'That is your own email address.',
  });
  expect(person.create).not.toHaveBeenCalled();
});

it('create stamps the owner, ignores linkedUserId and returns the person', async () => {
  person.create.mockResolvedValue({ id });
  const input = { name: 'Sam', email: null, linkedUserId: 'u2' };
  expect(await createPerson(input)).toEqual({ id });
  expect(person.create.mock.calls[0][0].data).toEqual({
    userId: 'u1',
    name: 'Sam',
    email: null,
    createdById: 'u1',
    updatedById: 'u1',
  });
});

it('refuses to edit or delete the self-person', async () => {
  person.findFirst.mockResolvedValue({ email: null, linkedUserId: 'u1', unlinkedAt: null });
  expect(await updatePerson(id, { name: 'Me', email: null })).toEqual({
    error: 'Change your own name in your profile.',
  });
  expect(await deletePerson(id)).toEqual({ error: "You can't delete yourself." });
  expect(person.update).not.toHaveBeenCalled();
  expect(person.delete).not.toHaveBeenCalled();
});

it('while linked, refuses an email change but allows a rename', async () => {
  person.findFirst.mockResolvedValueOnce(linked);
  expect(await updatePerson(id, { name: 'Sam', email: 'new@example.com' })).toEqual({
    error: 'Unlink this person before changing their email.',
  });
  person.findFirst.mockResolvedValueOnce(linked);
  person.update.mockResolvedValue({ id });
  expect(await updatePerson(id, { name: 'Samuel', email: linked.email })).toEqual({ id });
});

it('after unlinking, allows an email change', async () => {
  person.findFirst.mockResolvedValueOnce({ ...linked, unlinkedAt: new Date() });
  person.update.mockResolvedValue({ id });
  expect(await updatePerson(id, { name: 'Sam', email: 'new@example.com' })).toEqual({ id });
  expect(person.update).toHaveBeenCalledWith({
    where: { id, userId: 'u1' },
    data: { name: 'Sam', email: 'new@example.com', updatedById: 'u1' },
  });
});

it('deletes a linked person, scoped to the owner', async () => {
  person.findFirst.mockResolvedValue(linked);
  person.delete.mockResolvedValue({ id });
  expect(await deletePerson(id)).toEqual({ id });
  expect(person.delete).toHaveBeenCalledWith({ where: { id, userId: 'u1' } });
});

const mineId = '019c0000-0000-7000-8000-000000000002';
const request = { userId: 'u2', user: { name: 'Sam', email: 'Sam@Example.com' } };
const pending = {
  id,
  email: 'me@example.com',
  userId: { not: 'u1' },
  OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
};
const link = { linkedUserId: 'u2', unlinkedAt: null, email: 'sam@example.com', updatedById: 'u1' };

it('accepting with a chosen person links both sides', async () => {
  person.findFirst
    .mockResolvedValueOnce(request)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ linkedUserId: 'u2', unlinkedAt: new Date() });
  person.update.mockResolvedValueOnce({ id }).mockResolvedValueOnce({ id: mineId });
  expect(await acceptLinkRequest(id, mineId)).toEqual({ id: mineId });
  expect(person.findFirst.mock.calls[0][0].where).toEqual(pending);
  expect(person.update.mock.calls).toEqual([
    [{ where: pending, data: { linkedUserId: 'u1', unlinkedAt: null, updatedById: 'u1' } }],
    [{ where: { id: mineId, userId: 'u1' }, data: link }],
  ]);
  expect(person.updateMany).toHaveBeenCalledWith({
    where: { userId: 'u1', email: 'sam@example.com', id: { not: mineId } },
    data: { email: null, updatedById: 'u1' },
  });
});

it('accepting with null creates a person, unless the name is taken', async () => {
  person.findFirst
    .mockResolvedValueOnce(request)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: mineId });
  expect(await acceptLinkRequest(id, null)).toEqual({
    error: 'You already have a person with that name. Choose them instead.',
  });
  expect($transaction).not.toHaveBeenCalled();

  person.findFirst.mockResolvedValueOnce(request);
  person.create.mockResolvedValue({ id: mineId });
  expect(await acceptLinkRequest(id, null)).toEqual({ id: mineId });
  expect(person.create).toHaveBeenCalledWith({ data: { ...link, userId: 'u1', name: 'Sam', createdById: 'u1' } });
  expect(person.updateMany).toHaveBeenCalledWith({
    where: { userId: 'u1', email: 'sam@example.com', id: { not: undefined } },
    data: { email: null, updatedById: 'u1' },
  });
});

it.each([
  ['a request that is not pending', [null], 'That link request is no longer available.'],
  [
    'the self-person',
    [request, null, null, { linkedUserId: 'u1', unlinkedAt: null }],
    'Choose someone other than yourself.',
  ],
  [
    'a requester already linked to the caller',
    [request, null, { id: 'p4' }],
    'They already have another person linked to you.',
  ],
  [
    'a person linked to someone else',
    [request, null, null, { linkedUserId: 'u3', unlinkedAt: null }],
    'That person is already linked to someone else.',
  ],
  [
    'a second person for a linked user',
    [request, { id: 'p3' }],
    'You already have a person linked to them. Choose that person instead.',
  ],
])('accept refuses %s without writing', async (_, found, error) => {
  for (const result of found) person.findFirst.mockResolvedValueOnce(result);
  expect(await acceptLinkRequest(id, mineId)).toEqual({ error });
  expect($transaction).not.toHaveBeenCalled();
});

it('decline clears the email of a pending request, or returns an error when nothing matched', async () => {
  person.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  expect(await declineLinkRequest(id)).toBeUndefined();
  expect(person.updateMany).toHaveBeenCalledWith({ where: pending, data: { email: null, updatedById: 'u1' } });
  expect(await declineLinkRequest(id)).toEqual({ error: 'That link request is no longer available.' });
});

it('unlink updates both sides, deleted persons included', async () => {
  person.findFirst.mockResolvedValue({ linkedUserId: 'u2' });
  person.update.mockResolvedValue({ id });
  expect(await unlinkPerson(id)).toEqual({ id });
  const { where, data } = person.updateMany.mock.calls[0][0];
  expect(where).toStrictEqual({
    deletedAt: undefined,
    unlinkedAt: null,
    OR: [
      { userId: 'u1', linkedUserId: 'u2' },
      { userId: 'u2', linkedUserId: 'u1' },
    ],
  });
  expect(data).toEqual({ unlinkedAt: expect.any(Date), email: null, updatedById: 'u1' });
});

it.each([
  ['the self-person', { linkedUserId: 'u1' }],
  ['an unlinked person', { linkedUserId: null }],
  ['an already unlinked person', null],
])('unlink refuses %s', async (_, found) => {
  person.findFirst.mockResolvedValue(found);
  expect(await unlinkPerson(id)).toEqual({ error: 'That person is not linked.' });
  expect(person.updateMany).not.toHaveBeenCalled();
});
