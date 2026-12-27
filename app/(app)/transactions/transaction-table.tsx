import { TransactionDetails } from '@/app/(app)/transactions/transaction-details';
import { TransactionRow } from '@/app/(app)/transactions/transaction-row';

import type { TransactionOptions, ViewerTransaction } from '@/prisma/data/transaction';

import { FormattedDate } from '@/components/features/formatted-date';
import { TransactionAmount } from '@/components/features/transaction-amount';
import {
  PaidWith,
  SplitSummary,
  TransactionBadge,
  TransactionSubtitle,
  categoryNames,
  transactionTitle,
} from '@/components/features/transaction-fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function TransactionTable({
  transactions,
  options,
  categories,
  accounts,
}: {
  transactions: ViewerTransaction[];
  options: Promise<TransactionOptions>;
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string; currency: string }[];
}) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="hidden md:table-cell">Type</TableHead>
            <TableHead className="hidden md:table-cell">Categories</TableHead>
            <TableHead className="hidden md:table-cell">Paid with</TableHead>
            <TableHead className="hidden md:table-cell">Split</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              details={
                <TransactionDetails
                  transaction={transaction}
                  options={options}
                  categories={categories}
                  accounts={accounts}
                />
              }
            >
              <TableCell>
                <FormattedDate date={transaction.transactionDate} variant="short" />
              </TableCell>
              <TableCell className="whitespace-normal">
                <DialogTrigger asChild>
                  <Button variant="link" className="text-foreground h-auto p-0 text-left whitespace-normal">
                    {transactionTitle(transaction)}
                  </Button>
                </DialogTrigger>
                <p className="text-muted-foreground text-xs">
                  <TransactionSubtitle transaction={transaction} />
                </p>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <TransactionBadge type={transaction.type} />
              </TableCell>
              <TableCell className="hidden whitespace-normal md:table-cell">
                {categoryNames(transaction) || '—'}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <PaidWith transaction={transaction} />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <SplitSummary transaction={transaction} />
              </TableCell>
              <TableCell className="text-right">
                <TransactionAmount transaction={transaction} />
              </TableCell>
            </TransactionRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
