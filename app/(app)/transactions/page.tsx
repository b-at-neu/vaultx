import Link from 'next/link';

import { describeTransaction } from '@/app/(app)/transactions/describe-transaction';
import { TransactionFilters } from '@/app/(app)/transactions/transaction-filters';
import { TransactionTable } from '@/app/(app)/transactions/transaction-table';
import { ArrowLeftRight } from 'lucide-react';

import { listAccounts } from '@/prisma/data/account';
import { listCards } from '@/prisma/data/card';
import { requireUser } from '@/prisma/data/session';
import { listTransactions } from '@/prisma/data/transaction';

import { EmptyState } from '@/components/features/empty-state';
import { PageHeader } from '@/components/layouts/page-header';
import { Button } from '@/components/ui/button';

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

  let empty: { title: string; description: string; action?: { label: string; href: string } };
  if (q || type || account)
    empty = {
      title: 'No transactions match',
      description: 'Try a different search or filter.',
      action: { label: 'Clear filters', href: `/transactions?month=${month}` },
    };
  else if (month !== 'all')
    empty = {
      title: `Nothing in ${new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01`))}`,
      description: 'Pick another month or look at everything.',
      action: { label: 'Show all time', href: '/transactions?month=all' },
    };
  else empty = { title: 'No transactions yet', description: 'Everything you pay, receive or move will show up here.' };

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
        <TransactionTable transactions={transactions.map(describeTransaction)} />
      ) : (
        <EmptyState
          icon={ArrowLeftRight}
          title={empty.title}
          description={empty.description}
          action={
            empty.action && (
              <Button asChild variant="outline">
                <Link href={empty.action.href} replace scroll={false}>
                  {empty.action.label}
                </Link>
              </Button>
            )
          }
        />
      )}
    </>
  );
}
