import type { Prisma, TransactionType } from '@/prisma/generated/client';
import type { SeedDates } from '@/prisma/seed/dates';
import type { SeedUser } from '@/prisma/seed/user';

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

/**
 * Records all demo transactions of the last three months.
 *
 * @param demo - The seeded demo user.
 * @param friend - The seeded friend.
 * @param dates - The date helpers of this seeding run.
 * @param ids - The ids of the people, vendors, accounts, cards and repeating payments the transactions use.
 * @returns Nothing.
 */
export async function seedTransactions(
  demo: SeedUser,
  friend: SeedUser,
  { today, dayOfMonth, onOrBeforeToday }: SeedDates,
  ids: Record<
    | `${'sam' | 'jordan' | 'priya' | 'alex'}Id`
    | `${'market' | 'cafe' | 'transit' | 'streaming' | 'power'}Id`
    | `${'checking' | 'savings' | 'euro'}Id`
    | `${'debit' | 'credit'}Id`
    | `${'rent' | 'subscription'}Id`,
    string
  >,
) {
  const withDebit = { cardId: ids.debitId, accountId: ids.checkingId };

  for (const [accountId, currency, amount] of [
    [ids.checkingId, 'USD', 250_000],
    [ids.savingsId, 'USD', 800_000],
    [ids.euroId, 'EUR', 40_000],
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
      accountId: ids.checkingId,
      amount: 420_000,
      category: 'Income',
      ...on(1),
    });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Rent',
      accountId: ids.checkingId,
      amount: 180_000,
      category: 'Housing',
      recurringPaymentId: ids.rentId,
      ...on(1),
    });
    if (dayOfMonth(monthsAgo, 15) <= today)
      await record(demo, {
        type: 'EXPENSE',
        description: 'StreamBox subscription',
        vendorId: ids.streamingId,
        cardId: ids.creditId,
        amount: 1_599,
        category: 'Entertainment',
        recurringPaymentId: ids.subscriptionId,
        ...on(15),
      });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Electricity',
      vendorId: ids.powerId,
      accountId: ids.checkingId,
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
        vendorId: ids.marketId,
        amount,
        category: 'Groceries',
        ...withDebit,
        ...on(day),
      });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Transit pass top-up',
      vendorId: ids.transitId,
      amount: 4_000,
      category: 'Transport',
      ...withDebit,
      ...on(5),
    });
    await record(demo, {
      type: 'EXPENSE',
      description: 'Dinner with friends',
      vendorId: ids.cafeId,
      cardId: ids.creditId,
      amount: 9_600,
      splits: [
        [demo.selfId, 3_200, 'Dining'],
        [ids.samId, 3_200],
        [ids.jordanId, 3_200],
      ],
      ...on(10),
    });
    await record(friend, {
      type: 'EXPENSE',
      description: 'Concert tickets',
      amount: 11_000,
      splits: [
        [friend.selfId, 5_500, 'Entertainment'],
        [ids.alexId, 5_500],
      ],
      ...on(18),
    });
    await record(demo, {
      type: 'TRANSFER',
      description: 'Monthly savings',
      accountId: ids.checkingId,
      toAccountId: ids.savingsId,
      amount: 50_000,
      ...on(2),
    });
    await record(demo, {
      type: 'TRANSFER',
      description: 'Card payment',
      accountId: ids.checkingId,
      cardId: ids.creditId,
      amount: 10_000,
      ...on(25),
    });
  }

  await record(demo, {
    type: 'TRANSFER',
    description: 'Holiday money',
    accountId: ids.checkingId,
    toAccountId: ids.euroId,
    amount: 33_000,
    toAmount: 30_000,
    transactionDate: onOrBeforeToday(1, 6),
  });
  await record(demo, {
    type: 'EXPENSE',
    description: 'Hotel in Lisbon',
    cardId: ids.creditId,
    amount: 26_400,
    merchantAmount: 24_000,
    merchantCurrency: 'EUR',
    splits: [
      [demo.selfId, 13_200, 'Housing'],
      [ids.priyaId, 13_200],
    ],
    transactionDate: onOrBeforeToday(1, 14),
  });
  await record(demo, {
    type: 'REFUND',
    description: 'Returned headphones',
    cardId: ids.creditId,
    amount: 5_999,
    category: 'Shopping',
    transactionDate: onOrBeforeToday(0, 4),
  });
  await record(demo, {
    type: 'SETTLEMENT',
    description: 'Jordan paid me back',
    paidById: ids.jordanId,
    toAccountId: ids.checkingId,
    amount: 6_400,
    splits: [[demo.selfId, 6_400]],
    transactionDate: onOrBeforeToday(0, 6),
  });
  await record(demo, {
    type: 'SETTLEMENT',
    description: 'Paid Sam back',
    accountId: ids.checkingId,
    amount: 11_000,
    splits: [[ids.samId, 11_000]],
    transactionDate: onOrBeforeToday(0, 7),
  });

  await record(demo, {
    type: 'EXPENSE',
    description: 'Coffee',
    vendorId: ids.cafeId,
    amount: 650,
    category: 'Dining',
    ...withDebit,
    transactionDate: today,
  });
}
