import { beforeEach, expect, it, vi } from 'vitest';

import { createPerson, deletePerson, updatePerson } from '@/prisma/services/person';

const person = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }));
vi.mock('@/prisma/data/session', () => ({
  requireUserDb: vi.fn(async () => ({ user: { id: 'u1', email: 'Me@Example.com' }, db: { person } })),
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
