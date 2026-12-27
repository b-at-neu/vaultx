import { BudgetLimitDialog } from '@/app/(app)/budgets/budget-limit-dialog';
import { Pencil } from 'lucide-react';

import type { getBudgetHistory } from '@/prisma/data/budget';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { BudgetProgress, ConversionNotes } from '@/components/features/budget-progress';
import { FormattedDate } from '@/components/features/formatted-date';
import { Button } from '@/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function BudgetHistory({ budget }: { budget: NonNullable<Awaited<ReturnType<typeof getBudgetHistory>>> }) {
  const { id, name, category, period, currency, amount, cycles } = budget;
  const unit = period.toLowerCase();
  const limitBudget = { id, name, categoryId: category?.id ?? null, currency };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{name}</DialogTitle>
        <DialogDescription>
          {category?.name ?? 'All spending'} · {period === 'DAY' ? 'daily' : `${period.toLowerCase()}ly`} · {currency}
        </DialogDescription>
      </DialogHeader>
      <div className="bg-muted flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3">
        <div>
          <p className="text-muted-foreground text-xs font-medium">Default limit</p>
          <p className="text-xl font-semibold">
            <Money amount={amount} currency={currency} />
          </p>
          <p className="text-muted-foreground text-xs">Used by every cycle that has no limit of its own</p>
        </div>
        <BudgetLimitDialog
          trigger={
            <Button variant="outline">
              <Pencil />
              Change default
            </Button>
          }
          title="Change default limit"
          description={`Applies to future ${unit}s that have no limit of their own. This ${unit} keeps its limit.`}
          budget={limitBudget}
          amount={amount}
        />
      </div>
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cycle</TableHead>
              <TableHead className="w-full">Spent vs limit</TableHead>
              <TableHead className="hidden md:table-cell">Limit</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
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
                      variant={period === 'YEAR' ? 'year' : period === 'MONTH' ? 'short-month' : 'short'}
                    />
                  </TableCell>
                  <TableCell className="whitespace-normal">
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
                            override: 'text-warning',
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
                      <span className="text-muted-foreground text-xs md:hidden">
                        Limit <Money amount={limit} currency={currency} />
                      </span>
                      <ConversionNotes converted={converted} unconverted={unconverted} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden font-semibold md:table-cell">
                    <Money amount={limit} currency={currency} />
                  </TableCell>
                  <TableCell>
                    {status !== 'frozen' && (
                      <BudgetLimitDialog
                        trigger={
                          <Button variant="outline" size="sm">
                            <Pencil />
                            <span className="sr-only sm:not-sr-only">Set limit</span>
                            <span className="sr-only">
                              {' '}
                              for{' '}
                              <FormattedDate
                                date={start}
                                variant={period === 'YEAR' ? 'year' : period === 'MONTH' ? 'short-month' : 'short'}
                              />
                            </span>
                          </Button>
                        }
                        title={
                          <>
                            Set limit for {period === 'WEEK' && 'the week of '}
                            <FormattedDate
                              date={start}
                              variant={period === 'YEAR' ? 'year' : period === 'MONTH' ? 'long-month' : 'medium'}
                            />
                          </>
                        }
                        description={
                          <>
                            Only this {unit} changes. Other {unit}s keep their own limit or the default of{' '}
                            <Money amount={amount} currency={currency} />.
                          </>
                        }
                        budget={limitBudget}
                        amount={limit}
                        date={start.toISOString().slice(0, 10)}
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-muted-foreground text-xs">
        Past cycles are frozen at the limit they had. Set a single future cycle and later ones go back to the default.
      </p>
      <DialogFooter showCloseButton />
    </>
  );
}
