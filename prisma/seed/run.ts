import { DEMO_PASSWORD, seedDemoData } from '@/prisma/seed';

import { rawDb } from '@/lib/db';

const DEMO = { name: 'Alex Morgan', email: 'demo@vaultx.test' };
const FRIEND = { name: 'Sam Rivera', email: 'sam@vaultx.test' };

async function seed() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname))
    throw new Error(`Refusing to seed ${hostname}: the seed only runs against a local database.`);

  if (await rawDb.user.findUnique({ where: { email: DEMO.email } }))
    return console.log('Demo data already exists. Run `npm run db:reset` first to seed again.');

  await seedDemoData(DEMO, FRIEND);

  console.log(`Seeded. Sign in as ${DEMO.email} or ${FRIEND.email} with password "${DEMO_PASSWORD}".`);
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => rawDb.$disconnect());
