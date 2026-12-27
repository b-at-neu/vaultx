import { TransactionDetails } from '@/app/(app)/transactions/transaction-details';
import { TransactionRow } from '@/app/(app)/transactions/transaction-row';

import type { TransactionOptions, ViewerTransaction } from '@/prisma/data/transaction';

import { DataTable } from '@/components/features/data-table';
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
import { DialogTrigger } from '@/components/ui/dialog';
import { TableCell } from '@/components/ui/table';

export function TransactionTable({
  transactions,
  options,
}: {
  transactions: ViewerTransaction[];
  options: Promise<TransactionOptions>;
}) {
  return (
    <DataTable
      columns={[
        { label: 'Date' },
        { label: 'Description' },
        { label: 'Type', className: 'hidden md:table-cell' },
        { label: 'Categories', className: 'hidden md:table-cell' },
        { label: 'Paid with', className: 'hidden md:table-cell' },
        { label: 'Split', className: 'hidden md:table-cell' },
        { label: 'Amount', className: 'text-right' },
      ]}
    >
      {transactions.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          details={<TransactionDetails transaction={transaction} options={options} />}
        >
          <TableCell>
            <FormattedDate date={transaction.transactionDate} variant="short" />
          </TableCell>
          <TableCell className="wrap-anywhere whitespace-normal">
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
          <TableCell className="hidden whitespace-normal md:table-cell">{categoryNames(transaction) || '—'}</TableCell>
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
    </DataTable>
  );
}
