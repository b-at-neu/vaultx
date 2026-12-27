import { BudgetCard } from '@/app/(app)/budgets/budget-card';
import { BudgetDialog } from '@/app/(app)/budgets/budget-dialog';
import { BudgetHistory } from '@/app/(app)/budgets/budget-history';
import { BudgetHistoryDialog } from '@/app/(app)/budgets/budget-history-dialog';
import { PiggyBank, Plus } from 'lucide-react';

import { getBudgetHistory, listBudgets } from '@/prisma/data/budget';
import { listCategories } from '@/prisma/data/category';
import { requireUser } from '@/prisma/data/session';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { monthSchema } from '@/lib/validations';

import { EmptyState } from '@/components/features/empty-state';
import { MonthSwitcher } from '@/components/features/month-switcher';
import { StatCard } from '@/components/features/stat-card';
import { PageHeader } from '@/components/layouts/page-header';
import { Button } from '@/components/ui/button';

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[]; budget?: string | string[] }>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const params = await searchParams;
  const month = monthSchema.safeParse(params.month).data ?? currentMonth;
  const budgetId = typeof params.budget === 'string' ? params.budget : undefined;
  const user = await requireUser();
  const [budgets, history, categories] = await Promise.all([
    // The day decides which week a weekly budget shows.
    listBudgets(user.id, month === currentMonth ? today : `${month}-01`),
    budgetId ? getBudgetHistory(user.id, budgetId) : null,
    listCategories(user.id).then((categories) => categories.map(({ id, name }) => ({ id, name }))),
  ]);

  const totals = new Map<string, { limit: number; spent: number }>();
  for (const { period, currency, cycle } of budgets) {
    if (period !== 'MONTH') continue;
    const { limit, spent } = totals.get(currency) ?? { limit: 0, spent: 0 };
    totals.set(currency, { limit: limit + cycle.limit, spent: spent + cycle.spent });
  }

  const addButton = (
    <BudgetDialog
      categories={categories}
      trigger={
        <Button>
          <Plus aria-hidden />
          Add budget
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Budgets"
        description="Your share of spending against each limit. Click a budget to see its history."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MonthSwitcher month={month} />
            {addButton}
          </div>
        }
      />
      {totals.size > 0 && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <StatCard
            label={month === currentMonth ? 'Budgeted this month' : 'Budgeted'}
            value={[...totals].map(([currency, { limit }]) => (
              <div key={currency}>
                <Money amount={limit} currency={currency} />
              </div>
            ))}
            subline="Monthly budgets only"
          />
          <StatCard
            label="Spent"
            value={[...totals].map(([currency, { spent }]) => (
              <div key={currency}>
                <Money amount={spent} currency={currency} />
              </div>
            ))}
          />
          <StatCard
            label="Remaining"
            value={[...totals].map(([currency, { limit, spent }]) => (
              <div key={currency} className={cn(spent > limit ? 'text-destructive' : 'text-success')}>
                <Money amount={limit - spent} currency={currency} />
              </div>
            ))}
          />
        </div>
      )}
      {budgets.length ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((budget) => (
            <BudgetCard key={budget.id} budget={budget} categories={categories} month={month} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={PiggyBank}
          title="No budgets yet"
          description="Set a limit for a category or for all your spending, and it will show up here."
          action={addButton}
        />
      )}
      {history && (
        <BudgetHistoryDialog key={history.id} id={history.id}>
          <BudgetHistory budget={history} />
        </BudgetHistoryDialog>
      )}
    </>
  );
}
