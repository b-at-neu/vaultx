import type { listBudgets } from '@/prisma/data/budget';

import { Money } from '@/lib/money';

import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

type Budget = Awaited<ReturnType<typeof listBudgets>>[number];

export function BudgetBadge({ health }: Pick<Budget['cycle'], 'health'>) {
  return {
    'on-track': <Badge variant="success">On track</Badge>,
    close: <Badge variant="warning">Close</Badge>,
    over: <Badge variant="destructive">Over</Badge>,
  }[health];
}

export function BudgetProgress({ spent, limit, health }: Pick<Budget['cycle'], 'spent' | 'limit' | 'health'>) {
  // Without a limit any spending fills the bar.
  const percent = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;

  return (
    <Progress
      aria-hidden
      value={Math.min(100, Math.max(0, percent))}
      className={
        {
          'on-track': undefined,
          close: '*:data-[slot=progress-indicator]:bg-warning',
          over: '*:data-[slot=progress-indicator]:bg-destructive',
        }[health]
      }
    />
  );
}

export function ConversionNotes({ converted, unconverted }: Pick<Budget['cycle'], 'converted' | 'unconverted'>) {
  const amounts = (totals: Budget['cycle']['converted']) =>
    totals
      .filter(({ amount }) => amount !== 0)
      .map(({ currency, amount }, index) => (
        <span key={currency}>
          {index > 0 && ', '}
          <Money amount={amount} currency={currency} />
        </span>
      ));
  const included = amounts(converted);
  const missing = amounts(unconverted);
  if (!included.length && !missing.length) return null;

  return (
    <div className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
      {included.length > 0 && <span>Includes {included} converted</span>}
      {missing.length > 0 && <span>Couldn&apos;t convert {missing}</span>}
    </div>
  );
}
