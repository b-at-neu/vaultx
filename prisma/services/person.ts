'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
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
