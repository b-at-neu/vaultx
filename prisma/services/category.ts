'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import { categorySchema } from '@/lib/validations';

/**
 * Creates a new category for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and optional `description`.
 * @returns An error, or the created category's `id`, `name`, and `description`.
 */
export async function createCategory(
  input: unknown,
): Promise<ErrorType | { id: string; name: string; description: string | null }> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(categorySchema, input);
  if (isErrorType(parsed)) return parsed;

  const clash = await db.category.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (clash) return { error: 'You already have a category with that name.' };

  const category = await db.category.create({
    data: {
      userId: user.id,
      name: parsed.name,
      description: parsed.description,
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true, name: true, description: true },
  });

  revalidatePath('/', 'layout');
  return category;
}

/**
 * Updates the name and description of a category owned by the signed-in user.
 *
 * @param id - The category id to update.
 * @param input - The untrusted input containing `name` and optional `description`.
 * @returns An error, or the updated category's `id`, `name`, and `description`.
 */
export async function updateCategory(
  id: string,
  input: unknown,
): Promise<ErrorType | { id: string; name: string; description: string | null }> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(categorySchema, input);
  if (isErrorType(parsed)) return parsed;

  const owned = await db.category.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!owned) return { error: 'That category could not be found.' };

  const clash = await db.category.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' }, id: { not: id } },
    select: { id: true },
  });
  if (clash) return { error: 'You already have a category with that name.' };

  const category = await db.category.update({
    where: { id },
    data: { name: parsed.name, description: parsed.description, updatedById: user.id },
    select: { id: true, name: true, description: true },
  });

  revalidatePath('/', 'layout');
  return category;
}

/**
 * Soft-deletes a category owned by the signed-in user.
 *
 * @param id - The category id to delete.
 * @returns An error, or nothing on success.
 */
export async function deleteCategory(id: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) return { error: 'That category could not be found.' };

  const { count } = await db.category.deleteMany({ where: { id: parsed.data, userId: user.id } });
  if (count === 0) return { error: 'That category could not be found.' };

  revalidatePath('/', 'layout');
}
