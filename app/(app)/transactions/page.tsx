import Link from 'next/link';

import { TransactionFilters } from '@/app/(app)/transactions/transaction-filters';
import { TransactionTable } from '@/app/(app)/transactions/transaction-table';
import { ArrowLeftRight } from 'lucide-react';

import { listAccounts } from '@/prisma/data/account';
import { listCards } from '@/prisma/data/card';
import { requireUser } from '@/prisma/data/session';
import { listTransactions } from '@/prisma/data/transaction';

import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { PageHeader } from '@/components/layouts/page-header';
import { Button } from '@/components/ui/button';

function NoTransactions({ month, filtered }: { month: string; filtered: boolean }) {
  if (filtered)
    return (
      <EmptyState
        icon={ArrowLeftRight}
        title="No transactions match"
        description="Try a different search or filter."
        action={
          <Button asChild variant="outline">
            <Link href={`/transactions?month=${month}`} replace scroll={false}>
              Clear filters
            </Link>
          </Button>
        }
      />
    );
  if (month === 'all')
    return (
      <EmptyState
        icon={ArrowLeftRight}
        title="No transactions yet"
        description="Everything you pay, receive or move will show up here."
      />
    );
  return (
    <EmptyState
      icon={ArrowLeftRight}
      title={
        <>
          Nothing in <FormattedDate date={month} month="long" year="numeric" />
        </>
      }
      description="Pick another month or look at everything."
      action={
        <Button asChild variant="outline">
          <Link href="/transactions?month=all" replace scroll={false}>
            Show all time
          </Link>
        </Button>
      }
    />
  );
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    type?: 'spending' | 'income' | 'transfers' | 'shared';
    month?: string;
    account?: string;
  }>;
}) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const { q, type, month = currentMonth, account } = await searchParams;
  const user = await requireUser();
  const [transactions, accounts, cards] = await Promise.all([
    listTransactions(user.id, {
      search: q,
      type,
      month: month === 'all' ? undefined : month,
      cardOrAccountId: account,
    }),
    listAccounts(user.id),
    listCards(user.id),
  ]);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Everything you paid, received or moved, plus bills others paid for you. Click a row for details."
      />
      <TransactionFilters
        currentMonth={currentMonth}
        cards={cards.map(({ id, name }) => ({ id, name }))}
        accounts={accounts.map(({ id, name }) => ({ id, name }))}
      />
      {transactions.length ? (
        <TransactionTable transactions={transactions} />
      ) : (
        <NoTransactions month={month} filtered={!!(q || type || account)} />
      )}
    </>
  );
}
