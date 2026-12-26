import { TransactionAmount } from '@/app/(app)/transactions/transaction-amount';
import { TransactionDetails } from '@/app/(app)/transactions/transaction-details';
import {
  SplitSummary,
  TransactionBadge,
  TransactionSubtitle,
  transactionTitle,
} from '@/app/(app)/transactions/transaction-fields';
import { TransactionRow } from '@/app/(app)/transactions/transaction-row';

import type { ViewerTransaction } from '@/prisma/data/transaction';

import { FormattedDate } from '@/components/features/formatted-date';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function TransactionTable({ transactions }: { transactions: ViewerTransaction[] }) {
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
            <TransactionRow key={transaction.id} details={<TransactionDetails transaction={transaction} />}>
              <TableCell>
                <FormattedDate
                  date={transaction.transactionDate}
                  month="short"
                  day="numeric"
                  year={
                    transaction.transactionDate.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric'
                  }
                />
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
                {[...new Set(transaction.splits.flatMap(({ categories }) => categories.map(({ name }) => name)))].join(
                  ', ',
                ) || '—'}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {transaction.type === 'SETTLEMENT' && !transaction.paidBy.isYou
                  ? transaction.toAccount
                    ? `Into ${transaction.toAccount.name}`
                    : '—'
                  : ((transaction.card ?? transaction.account)?.name ?? '—')}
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
