import { BudgetDialog } from '@/app/(app)/budgets/budget-dialog';
import { BudgetHistoryLink } from '@/app/(app)/budgets/budget-history-dialog';
import { Pencil } from 'lucide-react';

import type { listBudgets } from '@/prisma/data/budget';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { BudgetProgress, ConversionNotes } from '@/components/features/budget-progress';
import { FormattedDate } from '@/components/features/formatted-date';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function BudgetCard({
  budget,
  categories,
  month,
}: {
  budget: Awaited<ReturnType<typeof listBudgets>>[number];
  categories: { id: string; name: string }[];
  month: string;
}) {
  const { id, name, category, period, currency, cycle } = budget;
  const { spent, limit, health } = cycle;
  const daysToGo = (cycle.end.getTime() - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000;

  return (
    <Card className="has-[a:focus-visible]:ring-ring/50 relative gap-3 px-5 py-4 has-[a:focus-visible]:ring-[3px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{name}</h2>
          <p className="text-muted-foreground text-xs">
            {category?.name ?? 'All spending'} · {period === 'DAY' ? 'daily' : `${period.toLowerCase()}ly`} · {currency}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {
            {
              'on-track': <Badge className="bg-success-muted text-success">On track</Badge>,
              close: <Badge className="bg-warning-muted text-warning">Close</Badge>,
              over: <Badge className="bg-destructive-muted text-destructive">Over</Badge>,
            }[health]
          }
          <BudgetDialog
            budget={budget}
            categories={categories}
            trigger={
              <Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Edit ${name}`}>
                <Pencil aria-hidden />
              </Button>
            }
          />
        </div>
      </div>
      <p className="text-muted-foreground text-sm">
        <span className={cn('text-2xl font-semibold', health === 'over' ? 'text-destructive' : 'text-foreground')}>
          <Money amount={spent} currency={currency} />
        </span>{' '}
        of <Money amount={limit} currency={currency} />
      </p>
      <BudgetProgress spent={spent} limit={limit} health={health} />
      <div className="mt-auto flex items-end justify-between gap-2">
        <div>
          <p className="text-muted-foreground text-xs">
            <Money amount={Math.abs(limit - spent)} currency={currency} /> {spent > limit ? 'over' : 'left'}
            {cycle.status === 'current'
              ? ` · ${daysToGo} ${daysToGo === 1 ? 'day' : 'days'} to go`
              : (period === 'DAY' || period === 'WEEK') && (
                  <>
                    {` · ${period === 'WEEK' ? 'week of ' : ''}`}
                    <FormattedDate date={cycle.start} variant="short" />
                  </>
                )}
          </p>
          <ConversionNotes converted={cycle.converted} unconverted={cycle.unconverted} />
        </div>
        <BudgetHistoryLink id={id} name={name} month={month} />
      </div>
    </Card>
  );
}
