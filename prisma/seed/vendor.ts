import type { SeedUser } from '@/prisma/seed/user';

/**
 * Creates the demo user's vendors.
 *
 * @param demo - The seeded demo user.
 * @returns The vendor ids.
 */
export async function seedVendors(demo: SeedUser) {
  const owned = { userId: demo.id, ...demo.audit };
  const vendor = async (name: string, ...matchPatterns: string[]) =>
    (await demo.db.vendor.create({ data: { ...owned, name, matchPatterns } })).id;

  const marketId = await vendor('Green Basket Market', 'GREEN BASKET', 'GRNBSKT');
  const cafeId = await vendor('Corner Cafe', 'CORNER CAFE');
  const transitId = await vendor('City Transit', 'CITY TRANSIT');
  const streamingId = await vendor('StreamBox', 'STREAMBOX');
  const powerId = await vendor('Northside Power', 'NORTHSIDE PWR');

  return { marketId, cafeId, transitId, streamingId, powerId };
}
