import type { listBudgets } from '@/prisma/data/budget';

import { Money } from '@/lib/money';

import { Progress } from '@/components/ui/progress';

type Budget = Awaited<ReturnType<typeof listBudgets>>[number];

export function cycleName(start: Date, period: Budget['period']) {
  if (period === 'YEAR') return String(start.getUTCFullYear());
  return start.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: period === 'MONTH' ? undefined : 'numeric',
    year: start.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric',
  });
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
          close: '*:data-[slot=progress-indicator]:bg-orange-600',
          over: '*:data-[slot=progress-indicator]:bg-red-600',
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
