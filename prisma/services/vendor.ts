'use server';

import { revalidatePath } from 'next/cache';

import { z } from 'zod';

import { requireUserDb } from '@/prisma/data/session';
import type { Vendor } from '@/prisma/generated/client';

import type { ErrorType } from '@/lib/action';
import { isErrorType, parseInput } from '@/lib/action';
import type { VendorInput } from '@/lib/validations';
import { vendorSchema } from '@/lib/validations';

/**
 * Creates a new vendor for the signed-in user.
 *
 * @param input - The untrusted input containing `name` and `matchPatterns`.
 * @returns An error, or the created vendor.
 */
export async function createVendor(input: VendorInput): Promise<ErrorType | Vendor> {
  const { user, db } = await requireUserDb();

  const parsed = parseInput(vendorSchema, input);
  if (isErrorType(parsed)) return parsed;

  const clash = await db.vendor.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (clash) return { error: 'A vendor with that name already exists.' };

  const vendor = await db.vendor.create({
    data: {
      userId: user.id,
      name: parsed.name,
      matchPatterns: parsed.matchPatterns,
      createdById: user.id,
      updatedById: user.id,
    },
  });

  revalidatePath('/', 'layout');
  return vendor;
}

/**
 * Updates a vendor owned by the signed-in user.
 *
 * @param id - The vendor id to update.
 * @param input - The untrusted input containing `name` and `matchPatterns`.
 * @returns An error, or the updated vendor.
 */
export async function updateVendor(id: string, input: VendorInput): Promise<ErrorType | Vendor> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That vendor could not be found.' };

  const parsed = parseInput(vendorSchema, input);
  if (isErrorType(parsed)) return parsed;

  const existing = await db.vendor.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That vendor could not be found.' };

  const clash = await db.vendor.findFirst({
    where: { userId: user.id, name: { equals: parsed.name, mode: 'insensitive' }, id: { not: id } },
    select: { id: true },
  });
  if (clash) return { error: 'A vendor with that name already exists.' };

  const vendor = await db.vendor.update({
    where: { id },
    data: { name: parsed.name, matchPatterns: parsed.matchPatterns, updatedById: user.id },
  });

  revalidatePath('/', 'layout');
  return vendor;
}

/**
 * Soft-deletes a vendor owned by the signed-in user.
 *
 * @param id - The vendor id to delete.
 * @returns An error, or the deleted vendor.
 */
export async function deleteVendor(id: string): Promise<ErrorType | Vendor> {
  const { user, db } = await requireUserDb();

  if (!z.uuid().safeParse(id).success) return { error: 'That vendor could not be found.' };

  const existing = await db.vendor.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { error: 'That vendor could not be found.' };

  const vendor = await db.vendor.delete({ where: { id } });
  revalidatePath('/', 'layout');
  return vendor;
}
