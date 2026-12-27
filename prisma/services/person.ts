'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import { withDeleted } from '@/prisma/extensions/soft-delete-audit';
import type { Person } from '@/prisma/generated/client';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import type { PersonInput } from '@/lib/validations';
import { personSchema } from '@/lib/validations';

/**
 * Creates a new person for the signed-in user.
 *
 * @param input - The person's `name` and `email` (`null` for none).
 * @returns An error, or the created person.
 */
export async function createPerson(input: PersonInput): Promise<ErrorType | Person> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(personSchema, input);
  if (isErrorType(parsed)) return parsed;
  if (parsed.email === user.email.toLowerCase()) return { error: 'That is your own email address.' };

  const nameClash = await db.person.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (nameClash) return { error: 'You already have a person with that name.' };

  if (parsed.email) {
    const emailClash = await db.person.findFirst({
      where: { userId: user.id, email: parsed.email },
      select: { id: true },
    });
    if (emailClash) return { error: 'You already have a person with that email.' };
  }

  const person = await db.person.create({
    data: { userId: user.id, name: parsed.name, email: parsed.email, createdById: user.id, updatedById: user.id },
  });

  revalidatePath('/', 'layout');
  return person;
}

/**
 * Updates a person owned by the signed-in user, replacing both name and email.
 *
 * @param id - The person id to update.
 * @param input - The person's `name` and `email` (`null` for none).
 * @returns An error, or the updated person.
 */
export async function updatePerson(id: string, input: PersonInput): Promise<ErrorType | Person> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That person could not be found.' };

  const parsed = parseInput(personSchema, input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.person.findFirst({
    where: { id, userId: user.id },
    select: { email: true, linkedUserId: true, unlinkedAt: true },
  });
  if (!existing) return { error: 'That person could not be found.' };
  if (existing.linkedUserId === user.id) return { error: 'Change your own name in your profile.' };
  if (existing.linkedUserId && !existing.unlinkedAt && parsed.email !== existing.email)
    return { error: 'Unlink this person before changing their email.' };
  if (parsed.email === user.email.toLowerCase()) return { error: 'That is your own email address.' };

  const nameClash = await db.person.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' }, id: { not: id } },
    select: { id: true },
  });
  if (nameClash) return { error: 'You already have a person with that name.' };

  if (parsed.email) {
    const emailClash = await db.person.findFirst({
      where: { userId: user.id, email: parsed.email, id: { not: id } },
      select: { id: true },
    });
    if (emailClash) return { error: 'You already have a person with that email.' };
  }

  const person = await db.person.update({
    where: { id, userId: user.id },
    data: { name: parsed.name, email: parsed.email, updatedById: user.id },
  });

  revalidatePath('/', 'layout');
  return person;
}

/**
 * Soft-deletes a person owned by the signed-in user.
 *
 * @param id - The person id to delete.
 * @returns An error, or the deleted person.
 */
export async function deletePerson(id: string): Promise<ErrorType | Person> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That person could not be found.' };

  const existing = await db.person.findFirst({ where: { id, userId: user.id }, select: { linkedUserId: true } });
  if (!existing) return { error: 'That person could not be found.' };
  if (existing.linkedUserId === user.id) return { error: "You can't delete yourself." };

  const person = await db.person.delete({ where: { id, userId: user.id } });

  revalidatePath('/', 'layout');
  return person;
}

/**
 * Accepts a link request sent to the signed-in user, linking both Persons.
 *
 * @param requestId - The requester's Person id.
 * @param personId - The caller's own Person for the requester, or `null` to create one.
 * @returns An error, or the caller's linked Person.
 */
export async function acceptLinkRequest(requestId: string, personId: string | null): Promise<ErrorType | Person> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(requestId).success) return { error: 'That link request is no longer available.' };
  if (personId !== null && !z.uuid().safeParse(personId).success) return { error: 'That person could not be found.' };

  const request = await db.person.findFirst({
    where: {
      id: requestId,
      email: user.email.toLowerCase(),
      userId: { not: user.id },
      OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
    },
    select: { userId: true, user: { select: { name: true, email: true } } },
  });
  if (!request) return { error: 'That link request is no longer available.' };

  const alreadyLinked = await db.person.findFirst({
    where: { userId: user.id, linkedUserId: request.userId, unlinkedAt: null },
    select: { id: true },
  });
  if (alreadyLinked && alreadyLinked.id !== personId)
    return { error: 'You already have a person linked to them. Choose that person instead.' };

  const linkedToCaller = await db.person.findFirst({
    where: { userId: request.userId, linkedUserId: user.id, unlinkedAt: null },
    select: { id: true },
  });
  if (linkedToCaller) return { error: 'They already have another person linked to you.' };

  if (personId) {
    const chosen = await db.person.findFirst({
      where: { id: personId, userId: user.id },
      select: { linkedUserId: true, unlinkedAt: true },
    });
    if (!chosen) return { error: 'That person could not be found.' };
    if (chosen.linkedUserId === user.id) return { error: 'Choose someone other than yourself.' };
    if (chosen.linkedUserId && !chosen.unlinkedAt && chosen.linkedUserId !== request.userId)
      return { error: 'That person is already linked to someone else.' };
  } else {
    const nameClash = await db.person.findFirst({
      where: { userId: user.id, name: { equals: request.user.name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (nameClash) return { error: 'You already have a person with that name. Choose them instead.' };
  }

  const email = request.user.email.toLowerCase();
  const link = { linkedUserId: request.userId, unlinkedAt: null, email, updatedById: user.id };
  const [, , person] = await db.$transaction([
    db.person.update({
      where: {
        id: requestId,
        email: user.email.toLowerCase(),
        userId: { not: user.id },
        OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
      },
      data: { linkedUserId: user.id, unlinkedAt: null, updatedById: user.id },
    }),
    db.person.updateMany({
      where: { userId: user.id, email, id: { not: personId ?? undefined } },
      data: { email: null, updatedById: user.id },
    }),
    personId
      ? db.person.update({ where: { id: personId, userId: user.id }, data: link })
      : db.person.create({ data: { ...link, userId: user.id, name: request.user.name, createdById: user.id } }),
  ]);

  revalidatePath('/', 'layout');
  return person;
}

/**
 * Declines a link request sent to the signed-in user, clearing its email. The Person belongs to the requester, so it is not returned.
 *
 * @param requestId - The requester's Person id.
 * @returns An error, or nothing on success.
 */
export async function declineLinkRequest(requestId: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(requestId).success) return { error: 'That link request is no longer available.' };

  const { count } = await db.person.updateMany({
    where: {
      id: requestId,
      email: user.email.toLowerCase(),
      userId: { not: user.id },
      OR: [{ linkedUserId: null }, { unlinkedAt: { not: null } }],
    },
    data: { email: null, updatedById: user.id },
  });
  if (count === 0) return { error: 'That link request is no longer available.' };

  revalidatePath('/', 'layout');
}

/**
 * Unlinks the signed-in user from another user, on both of their Persons.
 *
 * @param id - The caller's Person id for the other user.
 * @returns An error, or the caller's unlinked Person.
 */
export async function unlinkPerson(id: string): Promise<ErrorType | Person> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That person is not linked.' };

  const existing = await db.person.findFirst({
    where: { id, userId: user.id, unlinkedAt: null },
    select: { linkedUserId: true },
  });
  if (!existing?.linkedUserId || existing.linkedUserId === user.id) return { error: 'That person is not linked.' };

  const data = { unlinkedAt: new Date(), email: null, updatedById: user.id };
  const [person] = await db.$transaction([
    db.person.update({ where: { id, userId: user.id, unlinkedAt: null }, data }),
    db.person.updateMany({
      where: {
        ...withDeleted,
        unlinkedAt: null,
        OR: [
          { userId: user.id, linkedUserId: existing.linkedUserId },
          { userId: existing.linkedUserId, linkedUserId: user.id },
        ],
      },
      data,
    }),
  ]);

  revalidatePath('/', 'layout');
  return person;
}
