import { PauseButton, RepeatingPaymentDialog } from '@/app/(app)/repeating/repeating-payment-actions';
import { Pencil, Plus, Repeat } from 'lucide-react';

import { getRecurringPayments } from '@/prisma/data/recurring-payment';
import { requireUser } from '@/prisma/data/session';

import { DEFAULT_CURRENCY, Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { StatCard } from '@/components/features/stat-card';
import {
  PaidWith,
  SplitSummary,
  TransactionSubtitle,
  categoryNames,
  repeatLabel,
  transactionTitle,
} from '@/components/features/transaction-fields';
import { PageHeader } from '@/components/layouts/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Schedule = Awaited<ReturnType<typeof getRecurringPayments>>['schedules'][number];

function Totals({ totals }: { totals: { currency: string; amount: number }[] }) {
  return (totals.length ? totals : [{ currency: DEFAULT_CURRENCY, amount: 0 }]).map(({ currency, amount }) => (
    <div key={currency}>
      <Money amount={amount} currency={currency} />
    </div>
  ));
}

function NextDate({ date }: { date: Date }) {
  return (
    <FormattedDate
      date={date}
      month="short"
      day="numeric"
      year={date.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric'}
    />
  );
}

function PaymentDetail({ transaction }: { transaction: NonNullable<Schedule['transaction']> }) {
  const { type, paidBy } = transaction;
  if (type === 'TRANSFER')
    return (
      <>
        Transfer · <TransactionSubtitle transaction={transaction} />
      </>
    );
  if (type === 'SETTLEMENT') return 'Payback';
  if (type === 'ADJUSTMENT') return 'Adjustment';
  return [!paidBy.isYou && `Paid by ${paidBy.name}`, categoryNames(transaction)].filter(Boolean).join(' · ');
}

function Amount({ schedule: { status, transaction } }: { schedule: Schedule }) {
  if (!transaction) return '—';
  const { type, paidBy, amount, currency } = transaction;
  const moneyIn =
    type === 'INCOME' ||
    type === 'REFUND' ||
    (type === 'ADJUSTMENT' && amount > 0) ||
    (type === 'SETTLEMENT' && !paidBy.isYou);
  const muted = type === 'TRANSFER' || status !== 'active';

  return (
    <span
      className={cn('font-medium', muted ? 'text-muted-foreground' : moneyIn && 'text-green-600 dark:text-green-400')}
    >
      <Money amount={amount} currency={currency} showSign={moneyIn} />
    </span>
  );
}

function ScheduleRow({ schedule }: { schedule: Schedule }) {
  const { id, status, transaction, interval, unit, startDate, endDate, nextDueDate } = schedule;
  const name = transaction ? transactionTitle(transaction) : 'Deleted payment';

  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <p className="font-medium">{name}</p>
        <p className="text-muted-foreground text-xs">
          {transaction ? <PaymentDetail transaction={transaction} /> : 'No payment left to copy'}
        </p>
        <p className="text-muted-foreground text-xs md:hidden">
          {repeatLabel(schedule)}
          {status === 'active' && (
            <>
              {' '}
              · next <NextDate date={nextDueDate} />
            </>
          )}
        </p>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {repeatLabel(schedule)}
        {endDate && (
          <p className="text-muted-foreground text-xs">
            until <FormattedDate date={endDate} month="short" day="numeric" year="numeric" />
          </p>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {status === 'active' ? <NextDate date={nextDueDate} /> : '—'}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {transaction ? <PaidWith transaction={transaction} /> : '—'}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {transaction ? <SplitSummary transaction={transaction} /> : '—'}
      </TableCell>
      <TableCell className="text-right">
        <Amount schedule={schedule} />
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          <Badge
            className={
              status === 'active'
                ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                : 'bg-muted text-muted-foreground'
            }
          >
            {{ active: 'Active', paused: 'Paused', ended: 'Ended' }[status]}
          </Badge>
          {status !== 'ended' && <PauseButton id={id} name={name} active={status === 'active'} />}
          <RepeatingPaymentDialog
            schedule={{ id, interval, unit, startDate, endDate }}
            name={name}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Edit ${name}`}>
                <Pencil />
              </Button>
            }
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export default async function RepeatingPage() {
  const user = await requireUser();
  const { schedules, monthly } = await getRecurringPayments(user.id);
  const next = schedules.find(({ status, transaction }) => status === 'active' && transaction);

  return (
    <>
      <PageHeader
        title="Repeating payments"
        description="Each repeat copies the latest payment in its series, splits included."
        actions={
          // Disabled until there is a create dialog.
          <Button disabled>
            <Plus />
            New repeating payment
          </Button>
        }
      />
      {schedules.length ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Going out this month"
              value={<Totals totals={monthly.out} />}
              subline="Your share, transfers excluded"
            />
            <StatCard
              label="Coming in this month"
              value={
                <div className="text-green-700 dark:text-green-400">
                  <Totals totals={monthly.in} />
                </div>
              }
              subline="Your share of repeating income"
            />
            <StatCard
              label="Next up"
              value={next ? <NextDate date={next.nextDueDate} /> : '—'}
              subline={
                next?.transaction ? (
                  <>
                    {transactionTitle(next.transaction)} ·{' '}
                    <Money amount={next.transaction.amount} currency={next.transaction.currency} />
                  </>
                ) : (
                  'Nothing scheduled'
                )
              }
            />
          </div>
          <Card className="py-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payment</TableHead>
                  <TableHead className="hidden md:table-cell">Repeats</TableHead>
                  <TableHead className="hidden md:table-cell">Next</TableHead>
                  <TableHead className="hidden md:table-cell">Paid with</TableHead>
                  <TableHead className="hidden md:table-cell">Shared</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((schedule) => (
                  <ScheduleRow key={schedule.id} schedule={schedule} />
                ))}
              </TableBody>
            </Table>
          </Card>
          <p className="text-muted-foreground mt-2 text-sm">
            To change the price, edit the latest payment. Pausing stops new copies; past payments never change.
          </p>
        </>
      ) : (
        <EmptyState
          icon={Repeat}
          title="No repeating payments yet"
          description="Rent, subscriptions and paychecks that repeat will show up here."
        />
      )}
    </>
  );
}
