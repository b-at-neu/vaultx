'use client';

import { useRef, useState } from 'react';

import type { describeTransaction } from '@/app/(app)/transactions/describe-transaction';
import { TransactionDetailsDialog } from '@/app/(app)/transactions/transaction-details-dialog';

import { cn } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function TransactionTable({ transactions }: { transactions: ReturnType<typeof describeTransaction>[] }) {
  const [selected, setSelected] = useState<ReturnType<typeof describeTransaction> | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);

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
            <TableRow
              key={transaction.id}
              className="cursor-pointer"
              data-state={open && selected?.id === transaction.id ? 'selected' : undefined}
              onClick={(event) => {
                opener.current = event.currentTarget.querySelector('button');
                setSelected(transaction);
                setOpen(true);
              }}
            >
              <TableCell>{transaction.date}</TableCell>
              <TableCell className="whitespace-normal">
                {/* No handler: its click, from mouse or keyboard, reaches the row. */}
                <Button variant="link" className="text-foreground h-auto p-0 text-left whitespace-normal">
                  {transaction.title}
                </Button>
                {transaction.subtitle && <p className="text-muted-foreground text-xs">{transaction.subtitle}</p>}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Badge className={transaction.badge.className}>{transaction.badge.label}</Badge>
              </TableCell>
              <TableCell className="hidden whitespace-normal md:table-cell">{transaction.categories || '—'}</TableCell>
              <TableCell className="hidden md:table-cell">{transaction.paidWith || '—'}</TableCell>
              <TableCell className="hidden md:table-cell">{transaction.split ?? '—'}</TableCell>
              <TableCell className="text-right">
                <p className={cn('font-medium', transaction.amountClassName)}>{transaction.amount}</p>
                {transaction.caption && <p className="text-muted-foreground text-xs">{transaction.caption}</p>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TransactionDetailsDialog
        transaction={selected}
        open={open}
        onOpenChange={setOpen}
        onCloseAutoFocus={(event) => {
          // There is no DialogTrigger, so focus has to be handed back to the row by hand.
          event.preventDefault();
          opener.current?.focus();
        }}
      />
    </Card>
  );
}
