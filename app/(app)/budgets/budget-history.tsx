import type { getBudgetHistory } from '@/prisma/data/budget';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { BudgetProgress, ConversionNotes } from '@/components/features/budget-progress';
import { FormattedDate } from '@/components/features/formatted-date';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function BudgetHistory({ budget }: { budget: NonNullable<Awaited<ReturnType<typeof getBudgetHistory>>> }) {
  const { name, category, period, currency, amount, cycles } = budget;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{name}</DialogTitle>
        <DialogDescription>
          {category?.name ?? 'All spending'} · {period === 'DAY' ? 'daily' : `${period.toLowerCase()}ly`} · {currency}
        </DialogDescription>
      </DialogHeader>
      <div className="bg-muted rounded-lg px-4 py-3">
        <p className="text-muted-foreground text-xs font-medium">Default limit</p>
        <p className="text-xl font-semibold">
          <Money amount={amount} currency={currency} />
        </p>
        <p className="text-muted-foreground text-xs">Used by every cycle that has no limit of its own</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cycle</TableHead>
              <TableHead className="w-full">Spent vs limit</TableHead>
              <TableHead>Limit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cycles.map(({ start, limit, spent, status, health, converted, unconverted }) => {
              const untouched = (status === 'override' || status === 'default') && spent === 0;
              return (
                <TableRow
                  key={start.toISOString()}
                  data-current={status === 'current' || undefined}
                  className={cn(status === 'current' && 'bg-accent hover:bg-accent')}
                >
                  <TableCell className="font-semibold">
                    <FormattedDate
                      date={start}
                      month={period === 'YEAR' ? undefined : 'short'}
                      day={period === 'DAY' || period === 'WEEK' ? 'numeric' : undefined}
                      year={
                        period !== 'YEAR' && start.getUTCFullYear() === new Date().getUTCFullYear()
                          ? undefined
                          : 'numeric'
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <div className="text-muted-foreground flex justify-between text-xs">
                        {untouched ? <span>—</span> : <Money amount={spent} currency={currency} />}
                        {!untouched && limit > 0 && <span>{Math.round((spent / limit) * 100)}%</span>}
                      </div>
                      <BudgetProgress spent={spent} limit={limit} health={health} />
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          {
                            frozen: 'text-muted-foreground',
                            current: 'text-primary',
                            override: 'text-orange-700 dark:text-orange-400',
                            default: 'text-muted-foreground',
                          }[status],
                        )}
                      >
                        {
                          {
                            frozen: 'Frozen',
                            current: 'Current',
                            override: `Set for this ${period.toLowerCase()} only`,
                            default: 'Uses default',
                          }[status]
                        }
                      </span>
                      <ConversionNotes converted={converted} unconverted={unconverted} />
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold">
                    <Money amount={limit} currency={currency} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-muted-foreground text-xs">Past cycles are frozen at the limit they had.</p>
      <DialogFooter showCloseButton />
    </>
  );
}
