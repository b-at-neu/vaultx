import { ReceiptText } from 'lucide-react';

import type { listPeople } from '@/prisma/data/person';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PersonLedger({
  name,
  history,
}: {
  name: string;
  history: Awaited<ReturnType<typeof listPeople>>[number]['history'];
}) {
  if (!history.length)
    return (
      <EmptyState
        icon={ReceiptText}
        title={`Nothing shared with ${name} yet`}
        description="Bills you split and paybacks will show up here."
      />
    );

  const year = new Date().getUTCFullYear();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{`History with ${name}`}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y">
        {history.map((item) => {
          const isPayback = item.type === 'SETTLEMENT';
          const verb = item.type === 'REFUND' || item.type === 'INCOME' ? 'received' : 'paid';

          return (
            <div key={item.id} className="flex items-start gap-3 py-3">
              <p className="text-muted-foreground w-14 shrink-0 text-xs">
                <FormattedDate
                  date={item.transactionDate}
                  month="short"
                  day="numeric"
                  year={item.transactionDate.getUTCFullYear() === year ? undefined : 'numeric'}
                />
              </p>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {isPayback ? `Payback ${item.paidByYou ? 'to' : 'from'} ${name}` : item.description}
                </p>
                <p className="text-muted-foreground text-xs">
                  {item.isRecurring && 'Repeating · '}
                  {isPayback ? (
                    item.description
                  ) : (
                    <>
                      {`${item.paidByYou ? 'You' : name} ${verb} `}
                      <Money amount={item.amount} currency={item.currency} />
                      {` · ${item.paidByYou ? `${name}'s` : 'your'} part `}
                      <Money amount={Math.abs(item.effect)} currency={item.currency} />
                    </>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end md:flex-row md:items-start md:gap-4">
                <p
                  className={cn(
                    'text-sm md:w-24 md:text-right',
                    isPayback
                      ? 'text-muted-foreground'
                      : item.effect > 0
                        ? 'text-green-700 dark:text-green-400'
                        : 'text-red-700 dark:text-red-400',
                  )}
                >
                  <Money amount={item.effect} currency={item.currency} showSign />
                </p>
                <p className="text-muted-foreground text-xs md:w-28 md:text-right md:text-sm">
                  {item.balance === 0 ? (
                    'settled'
                  ) : (
                    <>
                      {item.balance > 0 ? 'owes ' : 'you owe '}
                      <Money amount={Math.abs(item.balance)} currency={item.currency} />
                    </>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
