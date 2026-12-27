import { BudgetCard } from '@/app/(app)/budgets/budget-card';
import { BudgetDialog } from '@/app/(app)/budgets/budget-dialog';
import { BudgetHistory } from '@/app/(app)/budgets/budget-history';
import { BudgetHistoryDialog } from '@/app/(app)/budgets/budget-history-dialog';
import { PiggyBank, Plus } from 'lucide-react';

import { getBudgetHistory, listBudgets } from '@/prisma/data/budget';
import { listCategories } from '@/prisma/data/category';
import { requireUser } from '@/prisma/data/session';

import { totalByCurrency } from '@/lib/money';
import { monthSchema } from '@/lib/validations';

import { CurrencyTotals } from '@/components/features/currency-totals';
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

  const monthly = budgets.filter(({ period }) => period === 'MONTH');
  const total = (amountOf: (cycle: (typeof monthly)[number]['cycle']) => number) =>
    totalByCurrency(monthly.map(({ currency, cycle }) => ({ currency, amount: amountOf(cycle) })));

  const addButton = (variant?: 'outline') => (
    <BudgetDialog
      categories={categories}
      trigger={
        <Button variant={variant}>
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
          <>
            <MonthSwitcher month={month} />
            {addButton()}
          </>
        }
      />
      {monthly.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label={month === currentMonth ? 'Budgeted this month' : 'Budgeted'}
            value={<CurrencyTotals totals={total(({ limit }) => limit)} />}
            subline="Monthly budgets only"
          />
          <StatCard label="Spent" value={<CurrencyTotals totals={total(({ spent }) => spent)} />} />
          <StatCard
            label="Remaining"
            value={
              <CurrencyTotals
                totals={total(({ limit, spent }) => limit - spent)}
                colorFor={(amount) => (amount < 0 ? 'text-destructive' : 'text-success')}
              />
            }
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
          action={addButton('outline')}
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
