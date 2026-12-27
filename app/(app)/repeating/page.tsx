import { PauseButton, RepeatingPaymentDialog } from '@/app/(app)/repeating/repeating-payment-actions';
import { Pencil, Plus, Repeat } from 'lucide-react';

import { getRecurringPayments } from '@/prisma/data/recurring-payment';
import { requireUser } from '@/prisma/data/session';
import { getTransactionOptions } from '@/prisma/data/transaction';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

import { CurrencyTotals } from '@/components/features/currency-totals';
import { DataTable } from '@/components/features/data-table';
import { EmptyState } from '@/components/features/empty-state';
import { FormattedDate } from '@/components/features/formatted-date';
import { StatCard } from '@/components/features/stat-card';
import { isMoneyIn } from '@/components/features/transaction-amount';
import { TransactionDialog } from '@/components/features/transaction-dialog';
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
import { TableCell, TableRow } from '@/components/ui/table';

type Schedule = Awaited<ReturnType<typeof getRecurringPayments>>['schedules'][number];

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
  const { type, amount, currency } = transaction;
  const moneyIn = isMoneyIn(transaction);
  const muted = type === 'TRANSFER' || status !== 'active';

  return (
    <span className={cn('font-medium', muted ? 'text-muted-foreground' : moneyIn && 'text-success')}>
      <Money amount={amount} currency={currency} showSign={moneyIn} />
    </span>
  );
}

function StatusBadge({ status }: { status: Schedule['status'] }) {
  return (
    <Badge className={status === 'active' ? 'bg-success-muted text-success' : 'bg-muted text-muted-foreground'}>
      {{ active: 'Active', paused: 'Paused', ended: 'Ended' }[status]}
    </Badge>
  );
}

function ScheduleRow({ schedule }: { schedule: Schedule }) {
  const { id, status, transaction, interval, unit, startDate, endDate, nextDueDate } = schedule;
  const name = transaction ? transactionTitle(transaction) : 'Deleted payment';

  return (
    <TableRow>
      <TableCell className="wrap-anywhere whitespace-normal">
        <p className="font-medium">{name}</p>
        <p className="text-muted-foreground text-xs">
          {transaction ? <PaymentDetail transaction={transaction} /> : 'No payment left to copy'}
        </p>
        <p className="text-muted-foreground text-xs md:hidden">
          {repeatLabel(schedule)}
          {status === 'active' && (
            <>
              {' '}
              · next <FormattedDate date={nextDueDate} variant="short" />
            </>
          )}
        </p>
        <div className="mt-1 md:hidden">
          <StatusBadge status={status} />
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {repeatLabel(schedule)}
        {endDate && (
          <p className="text-muted-foreground text-xs">
            until <FormattedDate date={endDate} variant="medium" />
          </p>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {status === 'active' ? <FormattedDate date={nextDueDate} variant="short" /> : '—'}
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
      <TableCell className="hidden md:table-cell">
        <StatusBadge status={status} />
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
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

  const options = getTransactionOptions(user.id);
  const createDialog = (variant?: 'outline') => (
    <TransactionDialog
      options={options}
      repeating
      title="Add repeating payment"
      trigger={
        <Button variant={variant}>
          <Plus aria-hidden />
          Add repeating payment
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Repeating payments"
        description="Each repeat copies the latest payment in its series, splits included."
        actions={createDialog()}
      />
      {schedules.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Going out this month"
              value={<CurrencyTotals totals={monthly.out} />}
              subline="Your share, transfers excluded"
            />
            <StatCard
              label="Coming in this month"
              value={
                <div className="text-success">
                  <CurrencyTotals totals={monthly.in} />
                </div>
              }
              subline="Your share of repeating income"
            />
            <StatCard
              label="Next up"
              value={next ? <FormattedDate date={next.nextDueDate} variant="short" /> : '—'}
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
          <DataTable
            columns={[
              { label: 'Payment' },
              { label: 'Repeats', className: 'hidden md:table-cell' },
              { label: 'Next', className: 'hidden md:table-cell' },
              { label: 'Paid with', className: 'hidden md:table-cell' },
              { label: 'Shared', className: 'hidden md:table-cell' },
              { label: 'Amount', className: 'text-right' },
              { label: 'Status', className: 'hidden md:table-cell' },
              { label: 'Actions', className: 'text-right' },
            ]}
          >
            {schedules.map((schedule) => (
              <ScheduleRow key={schedule.id} schedule={schedule} />
            ))}
          </DataTable>
          <p className="text-muted-foreground text-sm">
            To change the price, edit the latest payment. Pausing stops new copies; past payments never change.
          </p>
        </>
      ) : (
        <EmptyState
          icon={Repeat}
          title="No repeating payments yet"
          description="Rent, subscriptions and paychecks that repeat will show up here."
          action={createDialog('outline')}
        />
      )}
    </>
  );
}
