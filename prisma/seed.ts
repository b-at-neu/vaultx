import type { Prisma, TransactionType } from '@/prisma/generated/client';

import { auth } from '@/lib/auth';
import { getCycleStart } from '@/lib/budgets';
import { dbAs, rawDb } from '@/lib/db';

const PASSWORD = 'vaultx-demo';
const DEMO = { name: 'Alex Morgan', email: 'demo@vaultx.test' };
const FRIEND = { name: 'Sam Rivera', email: 'sam@vaultx.test' };

const today = new Date(new Date().toISOString().slice(0, 10));

const dayOfMonth = (monthsAgo: number, day: number) =>
  new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, day));

// Days still ahead in the current month are pulled back to today, so this month is never empty.
const onOrBeforeToday = (monthsAgo: number, day: number) =>
  new Date(Math.min(dayOfMonth(monthsAgo, day).getTime(), today.getTime()));

async function createUser(user: { name: string; email: string }) {
  const { id } = (await auth.api.signUpEmail({ body: { ...user, password: PASSWORD } })).user;
  const db = dbAs(id);
  const audit = { createdById: id, updatedById: id };
  const self = await db.person.findFirstOrThrow({ where: { userId: id, linkedUserId: id }, select: { id: true } });
  const categories = new Map(
    (await db.category.findMany({ where: { userId: id } })).map((category) => [category.name, category.id]),
  );
  return { id, db, audit, selfId: self.id, categories };
}

type SeedUser = Awaited<ReturnType<typeof createUser>>;

/** Records a transaction; `splits` are `[personId, amount, category?]` and default to one for the owner. */
function record(
  owner: SeedUser,
  {
    category,
    splits,
    ...data
  }: Omit<
    Prisma.TransactionUncheckedCreateInput,
    'userId' | 'createdById' | 'updatedById' | 'splits' | 'currency' | 'paidById'
  > & {
    type: TransactionType;
    currency?: string;
    paidById?: string;
    category?: string;
    splits?: [personId: string, amount: number, category?: string][];
  },
) {
  const hasSplits = data.type !== 'TRANSFER' && data.type !== 'ADJUSTMENT';
  return owner.db.transaction.create({
    data: {
      currency: 'USD',
      paidById: owner.selfId,
      ...data,
      userId: owner.id,
      ...owner.audit,
      ...(hasSplits && {
        splits: {
          create: (splits ?? [[owner.selfId, data.amount, category]]).map(([personId, amount, name]) => ({
            personId,
            amount,
            ...owner.audit,
            ...(name && { categories: { connect: { id: owner.categories.get(name)! } } }),
          })),
        },
      }),
    },
  });
}

async function seed() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname))
    throw new Error(`Refusing to seed ${hostname}: the seed only runs against a local database.`);

  if (await rawDb.user.findUnique({ where: { email: DEMO.email } }))
    return console.log('Demo data already exists. Run `npm run db:reset` first to seed again.');

  const demo = await createUser(DEMO);
  const friend = await createUser(FRIEND);
  const { db, audit } = demo;
  const owned = { userId: demo.id, ...audit };

  const sam = await db.person.create({ data: { ...owned, ...FRIEND, linkedUserId: friend.id } });
  const jordan = await db.person.create({ data: { ...owned, name: 'Jordan Lee', email: 'jordan@vaultx.test' } });
  const priya = await db.person.create({ data: { ...owned, name: 'Priya Shah' } });
  const alex = await friend.db.person.create({
    data: { userId: friend.id, ...friend.audit, ...DEMO, linkedUserId: demo.id },
  });

  const vendor = async (name: string, ...matchPatterns: string[]) =>
    (await db.vendor.create({ data: { ...owned, name, matchPatterns } })).id;
  const market = await vendor('Green Basket Market', 'GREEN BASKET', 'GRNBSKT');
  const cafe = await vendor('Corner Cafe', 'CORNER CAFE');
  const transit = await vendor('City Transit', 'CITY TRANSIT');
  const streaming = await vendor('StreamBox', 'STREAMBOX');
  const power = await vendor('Northside Power', 'NORTHSIDE PWR');

  const account = async (name: string, currency: string) =>
    (await db.account.create({ data: { ...owned, name, currency } })).id;
  const checking = await account('Checking', 'USD');
  const savings = await account('Savings', 'USD');
  const euro = await account('Euro Account', 'EUR');

  const debit = (
    await db.card.create({
      data: { ...owned, type: 'DEBIT', name: 'Everyday Debit', currency: 'USD', accountId: checking },
    })
  ).id;
  const credit = (await db.card.create({ data: { ...owned, type: 'CREDIT', name: 'Travel Visa', currency: 'USD' } }))
    .id;
  const withDebit = { cardId: debit, accountId: checking };

  const schedule = async (day: number) =>
    (
      await db.recurringPayment.create({
        data: {
          ...owned,
          interval: 1,
          unit: 'MONTH',
          startDate: dayOfMonth(2, day),
          nextDueDate: dayOfMonth(dayOfMonth(0, day) > today ? 0 : -1, day),
        },
      })
    ).id;
  const rent = await schedule(1);
  const subscription = await schedule(15);

  for (const [accountId, currency, amount] of [
    [checking, 'USD', 250_000],
    [savings, 'USD', 800_000],
    [euro, 'EUR', 40_000],
  ] as const)
    await record(demo, {
      type: 'ADJUSTMENT',
      description: 'Opening balance',
      notes: 'Balance when tracking started',
      accountId,
      currency,
      amount,
      transactionDate: dayOfMonth(2, 1),
    });

  for (const monthsAgo of [2, 1, 0]) {
    const on = (day: number) => ({ transactionDate: onOrBeforeToday(monthsAgo, day) });

    await record(demo, {
      type: 'INCOME',
      description: 'Salary',
      accountId: checking,
      amount: 420_000,
      category: 'Income',
      ...on(1),
    });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Rent',
      accountId: checking,
      amount: 180_000,
      category: 'Housing',
      recurringPaymentId: rent,
      ...on(1),
    });
    if (dayOfMonth(monthsAgo, 15) <= today)
      await record(demo, {
        type: 'EXPENSE',
        description: 'StreamBox subscription',
        vendorId: streaming,
        cardId: credit,
        amount: 1_599,
        category: 'Entertainment',
        recurringPaymentId: subscription,
        ...on(15),
      });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Electricity',
      vendorId: power,
      accountId: checking,
      amount: 9_400,
      category: 'Utilities',
      ...on(8),
    });
    for (const [day, amount] of [
      [3, 8_240],
      [12, 6_715],
      [21, 9_130],
    ])
      await record(demo, {
        type: 'EXPENSE',
        description: 'Groceries',
        vendorId: market,
        amount,
        category: 'Groceries',
        ...withDebit,
        ...on(day),
      });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Transit pass top-up',
      vendorId: transit,
      amount: 4_000,
      category: 'Transport',
      ...withDebit,
      ...on(5),
    });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Dinner with friends',
      vendorId: cafe,
      cardId: credit,
      amount: 9_600,
      splits: [
        [demo.selfId, 3_200, 'Dining'],
        [sam.id, 3_200],
        [jordan.id, 3_200],
      ],
      ...on(10),
    });
    await record(friend, {
      type: 'EXPENSE',
      description: 'Concert tickets',
      amount: 11_000,
      splits: [
        [friend.selfId, 5_500, 'Entertainment'],
        [alex.id, 5_500],
      ],
      ...on(18),
    });
    await record(demo, {
      type: 'TRANSFER',
      description: 'Monthly savings',
      accountId: checking,
      toAccountId: savings,
      amount: 50_000,
      ...on(2),
    });
    await record(demo, {
      type: 'TRANSFER',
      description: 'Card payment',
      accountId: checking,
      cardId: credit,
      amount: 10_000,
      ...on(25),
    });
  }

  await record(demo, {
    type: 'TRANSFER',
    description: 'Holiday money',
    accountId: checking,
    toAccountId: euro,
    amount: 33_000,
    toAmount: 30_000,
    transactionDate: onOrBeforeToday(1, 6),
  });
  await record(demo, {
    type: 'EXPENSE',
    description: 'Hotel in Lisbon',
    cardId: credit,
    amount: 26_400,
    merchantAmount: 24_000,
    merchantCurrency: 'EUR',
    splits: [
      [demo.selfId, 13_200, 'Housing'],
      [priya.id, 13_200],
    ],
    transactionDate: onOrBeforeToday(1, 14),
  });
  await record(demo, {
    type: 'REFUND',
    description: 'Returned headphones',
    cardId: credit,
    amount: 5_999,
    category: 'Shopping',
    transactionDate: onOrBeforeToday(0, 4),
  });
  await record(demo, {
    type: 'SETTLEMENT',
    description: 'Jordan paid me back',
    paidById: jordan.id,
    toAccountId: checking,
    amount: 6_400,
    splits: [[demo.selfId, 6_400]],
    transactionDate: onOrBeforeToday(0, 6),
  });
  await record(demo, {
    type: 'SETTLEMENT',
    description: 'Paid Sam back',
    accountId: checking,
    amount: 11_000,
    splits: [[sam.id, 11_000]],
    transactionDate: onOrBeforeToday(0, 7),
  });

  await record(demo, {
    type: 'EXPENSE',
    description: 'Coffee',
    vendorId: cafe,
    amount: 650,
    category: 'Dining',
    ...withDebit,
    transactionDate: today,
  });

  for (const [name, category, period, amount] of [
    ['Groceries', 'Groceries', 'MONTH', 30_000],
    ['Dining', 'Dining', 'WEEK', 6_000],
    ['All spending', undefined, 'MONTH', 300_000],
  ] as const) {
    const current = getCycleStart(period, today);
    const previous = getCycleStart(period, new Date(current.getTime() - 1));
    await db.budget.create({
      data: {
        ...owned,
        name,
        categoryId: category && demo.categories.get(category),
        period,
        currency: 'USD',
        amount,
        history: { create: [previous, current].map((cycleStart) => ({ cycleStart, amount, ...audit })) },
      },
    });
  }

  console.log(`Seeded. Sign in as ${DEMO.email} or ${FRIEND.email} with password "${PASSWORD}".`);
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => rawDb.$disconnect());
