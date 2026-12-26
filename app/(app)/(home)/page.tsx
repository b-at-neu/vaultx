import Link from 'next/link';

import { format, parseISO } from 'date-fns';
import { ArrowLeftRight, ArrowRight, Landmark, PiggyBank, Plus, Repeat, UserPlus, Users } from 'lucide-react';

import { getDashboard } from '@/prisma/data/dashboard';
import { requireUser } from '@/prisma/data/session';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { monthSchema } from '@/lib/validations';

import { BudgetProgress, ConversionNotes } from '@/components/features/budget-progress';
import { CurrencyTotals } from '@/components/features/currency-totals';
import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { MonthSwitcher } from '@/components/features/month-switcher';
import { PersonAvatar } from '@/components/features/person-avatar';
import { StatCard } from '@/components/features/stat-card';
import { TransactionAmount, isMoneyIn } from '@/components/features/transaction-amount';
import { SplitSummary, categoryNames, repeatLabel, transactionTitle } from '@/components/features/transaction-fields';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <Card className="gap-3 px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {link && (
          <Button asChild variant="link" size="sm" className="h-auto p-0 has-[>svg]:px-0">
            <Link href={link.href}>
              {link.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        )}
      </div>
      {children}
    </Card>
  );
}

function Row({ name, detail, children }: { name: string; detail: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-muted-foreground text-xs">{detail}</p>
      </div>
      <div className="shrink-0 text-right text-sm font-medium">{children}</div>
    </li>
  );
}

function SpentCard({
  label,
  spent,
  budget,
}: {
  label: string;
  spent: Dashboard['spent'];
  budget: Dashboard['spendingBudget'];
}) {
  if (!budget)
    return <StatCard label={label} value={<CurrencyTotals totals={spent} />} subline="No monthly spending budget" />;

  const { currency, cycle } = budget;
  const { limit, health, converted, unconverted } = cycle;

  return (
    <StatCard
      label={label}
      value={<Money amount={cycle.spent} currency={currency} />}
      badge={
        limit === 0 ? undefined : (
          <Badge
            className={
              {
                'on-track': 'bg-muted text-foreground',
                close: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
                over: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
              }[health]
            }
          >
            {Math.round((cycle.spent / limit) * 100)}%
          </Badge>
        )
      }
      subline={
        <>
          <Money amount={Math.abs(limit - cycle.spent)} currency={currency} />{' '}
          {cycle.spent > limit ? 'over' : 'left of'} <Money amount={limit} currency={currency} />
          <ConversionNotes converted={converted} unconverted={unconverted} />
        </>
      }
    />
  );
}

function BudgetsSection({ title, budgets }: { title: string; budgets: Dashboard['budgets'] }) {
  // Other periods' amounts don't cover the month.
  const monthly = budgets
    .filter(({ period }) => period === 'MONTH')
    .toSorted((a, b) => Number(!!a.category) - Number(!!b.category));

  return (
    <Section title={title} link={{ href: '/budgets', label: 'All budgets' }}>
      {!monthly.length && <EmptyState icon={PiggyBank} title="No monthly budgets yet" className="border-0" />}
      {monthly.map(({ id, name, currency, cycle: { spent, limit, health } }) => (
        <div key={id} className="grid gap-1">
          <div className="flex justify-between gap-2 text-sm">
            <span className="truncate font-medium">{name}</span>
            <span className="text-muted-foreground shrink-0">
              <span
                className={cn(
                  'font-semibold',
                  health === 'over' ? 'text-red-700 dark:text-red-400' : 'text-foreground',
                )}
              >
                <Money amount={spent} currency={currency} />
              </span>{' '}
              of <Money amount={limit} currency={currency} />
            </span>
          </div>
          <BudgetProgress spent={spent} limit={limit} health={health} />
        </div>
      ))}
    </Section>
  );
}

function RecentRow({ transaction }: { transaction: Dashboard['recentTransactions'][number] }) {
  const { type, paidBy, splits, card, account, toAccount, transactionDate } = transaction;
  const title = transactionTitle(transaction);
  const kind =
    type === 'EXPENSE' || type === 'REFUND'
      ? categoryNames(transaction)
      : { TRANSFER: 'Transfer', INCOME: 'Income', SETTLEMENT: 'Payback', ADJUSTMENT: 'Adjustment' }[type];
  const target = toAccount ?? card;
  const source =
    type === 'TRANSFER'
      ? account && target && `${account.name} → ${target.name}`
      : (type === 'SETTLEMENT' && !paidBy.isYou ? toAccount : (card ?? account))?.name;

  return (
    <li className="flex items-center gap-3 py-2">
      <span
        aria-hidden
        className="bg-primary/20 text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-md text-sm font-semibold"
      >
        {title?.[0]?.toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="text-muted-foreground text-xs">
          {[kind, source].filter(Boolean).map((part) => `${part} · `)}
          <FormattedDate date={transactionDate} variant="short" />
        </p>
      </div>
      <div className="text-right text-sm">
        <TransactionAmount transaction={transaction} />
        {type !== 'SETTLEMENT' && paidBy.isYou && splits.some((split) => !split.isYou) && (
          <p className="text-muted-foreground text-xs">
            <SplitSummary transaction={transaction} />
          </p>
        )}
      </div>
    </li>
  );
}

function PeopleSection({ people }: { people: Dashboard['people'] }) {
  return (
    <Section title="People" link={{ href: '/people', label: 'Settle up' }}>
      {!people.length ? (
        <EmptyState
          icon={Users}
          title="No people yet"
          className="border-0"
          action={
            <Button asChild variant="outline">
              <Link href="/people">
                <UserPlus aria-hidden />
                Add people
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y border-t">
          {people
            .toSorted((a, b) => Number(!a.balances.length) - Number(!b.balances.length))
            .slice(0, 5)
            .map(({ id, name, email, isLinked, balances }) => (
              <li key={id}>
                <Link href={`/people?person=${id}`} className="hover:bg-accent flex items-center gap-3 rounded-md p-2">
                  <PersonAvatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="text-muted-foreground text-xs">
                      {isLinked ? 'Linked' : email ? 'Invite sent' : 'Not linked'}
                    </p>
                  </div>
                  <div className="text-right text-sm font-medium">
                    {balances.map(({ currency, amount }) => (
                      <p
                        key={currency}
                        className={amount > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}
                      >
                        {amount > 0 ? 'owes you' : 'you owe'} <Money amount={Math.abs(amount)} currency={currency} />
                      </p>
                    ))}
                    {!balances.length && <p className="text-muted-foreground">Settled</p>}
                  </div>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </Section>
  );
}

function AccountsSection({ accounts, cards }: { accounts: Dashboard['accounts']; cards: Dashboard['cards'] }) {
  return (
    <Section title="Accounts and cards">
      {!accounts.length && !cards.length ? (
        <EmptyState
          icon={Landmark}
          title="No accounts or cards yet"
          className="border-0"
          action={
            <Button asChild variant="outline">
              <Link href="/accounts">
                <Plus aria-hidden />
                Add an account
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y border-t">
          {accounts.map(({ id, name, currency, balance }) => (
            <Row key={id} name={name} detail={`Account · ${currency}`}>
              <span className={cn(balance < 0 && 'text-red-700 dark:text-red-400')}>
                <Money amount={balance} currency={currency} />
              </span>
            </Row>
          ))}
          {cards.map(({ id, name, type, currency, account, owed }) => (
            <Row key={id} name={name} detail={`${type === 'CREDIT' ? 'Credit' : 'Debit'} card · ${currency}`}>
              {type === 'DEBIT' ? (
                <span className="text-muted-foreground">{account ? `Uses ${account.name}` : 'No account linked'}</span>
              ) : (
                <span
                  className={cn(owed > 0 && 'text-red-700 dark:text-red-400', owed === 0 && 'text-muted-foreground')}
                >
                  <Money amount={Math.abs(owed)} currency={currency} /> {owed < 0 ? 'in credit' : 'owed'}
                </span>
              )}
            </Row>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ComingUpSection({ schedules }: { schedules: Dashboard['comingUp'] }) {
  return (
    <Section title="Coming up">
      {!schedules.length ? (
        <EmptyState icon={Repeat} title="Nothing scheduled" className="border-0" />
      ) : (
        <ul className="divide-y border-t">
          {schedules.map((schedule) => {
            const transaction = schedule.transaction!;
            const { type, splits, amount, currency } = transaction;
            const others = [
              ...new Map(splits.filter((s) => !s.isYou).map((s) => [s.person.id, s.person.name])).values(),
            ];
            const moneyIn = isMoneyIn(transaction);

            return (
              <Row
                key={schedule.id}
                name={transactionTitle(transaction) ?? ''}
                detail={
                  <>
                    {repeatLabel(schedule)} · <FormattedDate date={schedule.nextDueDate} variant="short" />
                    {type === 'TRANSFER'
                      ? ' · transfer'
                      : type !== 'SETTLEMENT' &&
                        others.length > 0 &&
                        ` · shared with ${others.length === 1 ? others[0] : `${others.length} people`}`}
                  </>
                }
              >
                <span
                  className={cn(
                    type === 'TRANSFER' ? 'text-muted-foreground' : moneyIn && 'text-green-700 dark:text-green-400',
                  )}
                >
                  <Money amount={amount} currency={currency} showSign={moneyIn} />
                </span>
              </Row>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const month = monthSchema.safeParse((await searchParams).month).data ?? currentMonth;
  const user = await requireUser();
  const data = await getDashboard(user.id, month);

  const monthName = month === currentMonth ? null : format(parseISO(month), 'MMMM yyyy');
  const debtors = data.people.filter(({ balances }) => balances.some(({ amount }) => amount > 0)).length;
  const creditors = data.people.filter(({ balances }) => balances.some(({ amount }) => amount < 0)).length;
  const count = (total: number) => `${total} ${total === 1 ? 'person' : 'people'}`;

  return (
    <>
      <PageHeader
        title="Overview"
        description="Your money, budgets and shared balances"
        actions={<MonthSwitcher month={month} />}
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net worth"
          value={<CurrencyTotals totals={data.netWorth} />}
          badge={
            data.netWorth.length === 1 ? (
              <Badge className="bg-accent text-accent-foreground">{data.netWorth[0].currency}</Badge>
            ) : undefined
          }
          subline="Accounts minus card balances"
        />
        <SpentCard
          label={monthName ? `Spent in ${monthName}` : 'Spent this month'}
          spent={data.spent}
          budget={data.spendingBudget}
        />
        <StatCard
          label="Owed to you"
          value={<CurrencyTotals totals={data.owedToYou} />}
          subline={debtors ? `${debtors === 1 ? 'From' : 'Across'} ${count(debtors)}` : 'Nobody owes you'}
        />
        <StatCard
          label="You owe"
          value={<CurrencyTotals totals={data.youOwe} />}
          subline={creditors ? `To ${count(creditors)}` : "You're all settled"}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <BudgetsSection title={monthName ? `Budgets in ${monthName}` : 'Budgets this month'} budgets={data.budgets} />
          <Section title="Recent transactions" link={{ href: '/transactions?month=all', label: 'View all' }}>
            {!data.recentTransactions.length ? (
              <EmptyState icon={ArrowLeftRight} title="No transactions yet" className="border-0" />
            ) : (
              <ul className="divide-y border-t">
                {data.recentTransactions.map((transaction) => (
                  <RecentRow key={transaction.id} transaction={transaction} />
                ))}
              </ul>
            )}
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <PeopleSection people={data.people} />
          <AccountsSection accounts={data.accounts} cards={data.cards} />
          <ComingUpSection schedules={data.comingUp} />
        </div>
      </div>
    </>
  );
}
