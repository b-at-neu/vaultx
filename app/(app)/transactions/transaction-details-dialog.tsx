import type { ComponentProps } from 'react';

import type { describeTransaction } from '@/app/(app)/transactions/describe-transaction';

import { cn } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function TransactionDetailsDialog({
  transaction,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  transaction: ReturnType<typeof describeTransaction> | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: ComponentProps<typeof DialogContent>['onCloseAutoFocus'];
}) {
  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader className="flex-row items-center gap-3 p-6 pr-12 pb-4 text-left">
          <span
            aria-hidden
            className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full font-semibold uppercase"
          >
            {[...transaction.title][0]}
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="leading-snug break-words">{transaction.title}</DialogTitle>
            <DialogDescription>{transaction.longDate}</DialogDescription>
          </div>
          <Badge className={transaction.badge.className}>{transaction.badge.label}</Badge>
        </DialogHeader>

        <div className="flex flex-col gap-5 overflow-y-auto px-6 pb-6">
          <div>
            <p className={cn('text-3xl font-semibold', transaction.amountClassName)}>{transaction.amount}</p>
            {transaction.paidLine && <p className="text-muted-foreground text-sm">{transaction.paidLine}</p>}
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            {transaction.facts.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>

          {transaction.parts.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Who it was for</h3>
              {transaction.parts.map((part) => (
                <div key={part.id} className="flex items-start gap-3 rounded-md border p-3 text-sm">
                  <span
                    aria-hidden
                    className="bg-primary/20 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  >
                    {part.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{part.name}</p>
                    <p className="text-muted-foreground text-xs">{part.categories}</p>
                    {part.description && <p className="text-xs break-words">{part.description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{part.amount}</p>
                    <p className="text-muted-foreground text-xs">{part.status}</p>
                  </div>
                </div>
              ))}
            </section>
          )}

          {transaction.notes && (
            <section className="text-sm">
              <h3 className="font-semibold">Notes</h3>
              <p className="break-words whitespace-pre-wrap">{transaction.notes}</p>
            </section>
          )}
        </div>

        {transaction.isOwner && (
          <DialogFooter className="flex-row justify-between border-t p-4 sm:justify-between">
            <Button variant="destructive" disabled>
              Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" disabled>
                Duplicate
              </Button>
              <Button disabled>Edit</Button>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
