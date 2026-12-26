'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import { vendorSchema } from '@/lib/validations';

/**
 * Creates a new vendor for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and `matchPatterns`.
 * @returns An error, or void on success.
 */
export async function createVendor(input: unknown): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(vendorSchema, input);
  if (isErrorType(parsed)) return parsed;

  const clash = await db.vendor.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (clash) return { error: 'A vendor with that name already exists.' };

  await db.vendor.create({
    data: {
      userId: user.id,
      name: parsed.name,
      matchPatterns: parsed.matchPatterns,
      createdById: user.id,
      updatedById: user.id,
    },
  });

  revalidatePath('/', 'layout');
}

/**
 * Updates a vendor owned by the signed-in user.
 *
 * @param id - The vendor id to update.
 * @param input - The untrusted input containing `name` and `matchPatterns`.
 * @returns An error, or void on success.
 */
export async function updateVendor(id: string, input: unknown): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const idParsed = z.string().min(1).safeParse(id);
  if (!idParsed.success) return { error: 'That vendor could not be found.' };

  const parsed = parseInput(vendorSchema, input);
  if (isErrorType(parsed)) return parsed;

  const clash = await db.vendor.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' }, id: { not: id } },
    select: { id: true },
  });
  if (clash) return { error: 'A vendor with that name already exists.' };

  const { count } = await db.vendor.updateMany({
    where: { id: idParsed.data, userId: user.id },
    data: { name: parsed.name, matchPatterns: parsed.matchPatterns, updatedById: user.id },
  });
  if (count === 0) return { error: 'That vendor could not be found.' };

  revalidatePath('/', 'layout');
}

/**
 * Soft-deletes a vendor owned by the signed-in user.
 *
 * @param id - The vendor id to delete.
 * @returns An error, or void on success.
 */
export async function deleteVendor(id: string): Promise<ErrorType | void> {
  const { user, db } = await requireUserDb();

  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) return { error: 'That vendor could not be found.' };

  const { count } = await db.vendor.deleteMany({ where: { id: parsed.data, userId: user.id } });
  if (count === 0) return { error: 'That vendor could not be found.' };

  revalidatePath('/', 'layout');
}
