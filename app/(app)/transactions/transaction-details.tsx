import { SettlementAccountForm, SplitCategoriesForm } from '@/app/(app)/transactions/linked-person-forms';
import { Copy, Pencil, Trash2 } from 'lucide-react';

import type { TransactionOptions, ViewerTransaction } from '@/prisma/data/transaction';
import { deleteTransaction } from '@/prisma/services/transaction';

import { Money } from '@/lib/money';

import { ConfirmDialog } from '@/components/features/confirm-dialog';
import { FormattedDate } from '@/components/features/formatted-date';
import { TransactionAmount } from '@/components/features/transaction-amount';
import { TransactionDialog } from '@/components/features/transaction-dialog';
import { TransactionBadge, repeatLabel, transactionTitle } from '@/components/features/transaction-fields';
import { Button } from '@/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

function PaidLine({ transaction }: { transaction: ViewerTransaction }) {
  const { type, paidBy, splits, card, account, toAccount, amount, currency } = transaction;
  if (type === 'SETTLEMENT' && !paidBy.isYou) return toAccount && `Into ${toAccount.name}`;
  if (type === 'SETTLEMENT' || type === 'TRANSFER') return account && `Paid from ${account.name}`;
  if (!paidBy.isYou && type !== 'ADJUSTMENT')
    return (
      splits.some((split) => split.isYou) && (
        <>
          Your part of <Money amount={amount} currency={currency} />, paid by {paidBy.name}
        </>
      )
    );
  if (!card && !account) return null;
  if (type === 'REFUND' || type === 'INCOME' || (type === 'ADJUSTMENT' && amount > 0))
    return `Into ${(card ?? account)!.name}`;
  return card ? `Charged to ${card.name}` : `Paid from ${account!.name}`;
}

/** The viewer's own transaction shows a dash for an unset fact; someone else's leaves hidden facts out. */
function Fact({ label, value, isOwner }: { label: string; value?: string | null; isOwner: boolean }) {
  if (!value && !isOwner) return null;
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value || '—'}</dd>
    </div>
  );
}

function Facts({ transaction }: { transaction: ViewerTransaction }) {
  const { type, isOwner, paidBy, splits, vendor, card, account, toAccount, recurringPayment } = transaction;
  if (type === 'TRANSFER')
    return (
      <>
        <Fact label="From" value={account?.name} isOwner={isOwner} />
        <Fact label="To" value={(toAccount ?? card)?.name} isOwner={isOwner} />
      </>
    );
  if (type === 'SETTLEMENT')
    return (
      <>
        <Fact label="Paid by" value={paidBy.isYou ? 'You' : paidBy.name} isOwner={isOwner} />
        <Fact
          label="Paid to"
          value={splits[0] && (splits[0].isYou ? 'You' : splits[0].person.name)}
          isOwner={isOwner}
        />
        {/* On someone else's payback the account is chosen in the form below. */}
        {isOwner && <Fact label="Account" value={(paidBy.isYou ? account : toAccount)?.name} isOwner={isOwner} />}
      </>
    );
  return (
    <>
      <Fact label="Paid by" value={paidBy.isYou ? 'You' : paidBy.name} isOwner={isOwner} />
      <Fact
        label="Paid with"
        value={card ? `${card.name} · ${card.type.toLowerCase()}` : account?.name}
        isOwner={isOwner}
      />
      <Fact label="Vendor" value={vendor?.name} isOwner={isOwner} />
      {isOwner && (
        <Fact label="Repeats" value={recurringPayment ? repeatLabel(recurringPayment) : 'No'} isOwner={isOwner} />
      )}
    </>
  );
}

function SplitPart({
  part,
  transaction: { type, isOwner, paidBy, currency },
  categories,
}: {
  part: ViewerTransaction['splits'][number];
  transaction: ViewerTransaction;
  categories: { id: string; name: string }[];
}) {
  const isMoneyIn = type === 'REFUND' || type === 'INCOME';
  const picksCategories = !isOwner && part.isYou;

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3 text-sm">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="bg-primary/20 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase"
        >
          {part.person.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => [...word][0])}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{part.person.name}</p>
          {!picksCategories && (
            <p className="text-muted-foreground text-xs">
              {part.categories.map(({ name }) => name).join(', ') ||
                (part.isLinked && !part.isYou ? `${part.person.name} picks their own category` : 'No category')}
            </p>
          )}
          {part.description && <p className="text-xs break-words">{part.description}</p>}
        </div>
        <div className="text-right">
          <p className="font-medium">
            <Money amount={part.amount} currency={currency} />
          </p>
          <p className="text-muted-foreground text-xs">
            {part.isYou
              ? paidBy.isYou
                ? 'your part'
                : isMoneyIn
                  ? `${paidBy.name} owes you`
                  : `you owe ${paidBy.name}`
              : paidBy.isYou
                ? isMoneyIn
                  ? `you owe ${part.person.name}`
                  : 'owes you'
                : 'their part'}
          </p>
        </div>
      </div>

      {picksCategories && (
        <SplitCategoriesForm
          splitId={part.id}
          selected={part.categories.map(({ id, name }) => ({ id, name }))}
          categories={categories}
        />
      )}
    </div>
  );
}

/** Delete, duplicate and edit, for a transaction the viewer recorded. */
function Actions({ transaction, options }: { transaction: ViewerTransaction; options: Promise<TransactionOptions> }) {
  const { type, paidBy, splits, recurringPayment } = transaction;
  const noun = type === 'SETTLEMENT' ? 'payback' : 'transaction';
  const shared = (!paidBy.isYou && paidBy.isLinked) || splits.some((split) => !split.isYou && split.isLinked);

  return (
    <DialogFooter className="flex-row flex-wrap items-center justify-between border-t p-4 sm:justify-between">
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <Trash2 aria-hidden />
            Delete
          </Button>
        }
        title={`Delete this ${noun}?`}
        description={[
          "Balances, budgets and what people owe will update. This can't be undone.",
          shared && 'The people you shared it with will no longer see it.',
          recurringPayment && 'The repeating payment stays. Stop it under Repeating payments.',
        ]
          .filter(Boolean)
          .join(' ')}
        onConfirm={deleteTransaction.bind(null, transaction.id)}
        successMessage={type === 'SETTLEMENT' ? 'Payback deleted' : 'Transaction deleted'}
      />

      {/* Only a linked person can record what they paid, so the server would refuse the change. */}
      {!paidBy.isYou && paidBy.isLinked ? (
        <p className="text-muted-foreground text-sm">
          You can&apos;t edit or duplicate this, because {paidBy.name} paid it and you&apos;re now linked.
        </p>
      ) : (
        <div className="flex gap-2">
          <TransactionDialog
            options={options}
            transaction={transaction}
            duplicate
            title={`Duplicate ${noun}`}
            trigger={
              <Button variant="outline">
                <Copy aria-hidden />
                Duplicate
              </Button>
            }
          />
          <TransactionDialog
            options={options}
            transaction={transaction}
            title={`Edit ${noun}`}
            trigger={
              <Button>
                <Pencil aria-hidden />
                Edit
              </Button>
            }
          />
        </div>
      )}
    </DialogFooter>
  );
}

/** What the details dialog shows. */
export function TransactionDetails({
  transaction,
  options,
  categories,
  accounts,
}: {
  transaction: ViewerTransaction;
  options: Promise<TransactionOptions>;
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string; currency: string }[];
}) {
  return (
    <>
      <DialogHeader className="flex-row items-center gap-3 p-6 pr-12 pb-4 text-left">
        <span
          aria-hidden
          className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full font-semibold uppercase"
        >
          {[...transactionTitle(transaction)][0]}
        </span>
        <div className="min-w-0 flex-1">
          <DialogTitle className="leading-snug break-words">{transactionTitle(transaction)}</DialogTitle>
          <DialogDescription>
            <FormattedDate date={transaction.transactionDate} variant="weekday" />
          </DialogDescription>
        </div>
        <TransactionBadge type={transaction.type} />
      </DialogHeader>

      <div className="flex flex-col gap-5 overflow-y-auto px-6 pb-6">
        <div>
          <TransactionAmount transaction={transaction} large />
          <p className="text-muted-foreground text-sm">
            <PaidLine transaction={transaction} />
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Facts transaction={transaction} />
        </dl>

        {!transaction.isOwner && transaction.type === 'SETTLEMENT' && (
          <SettlementAccountForm
            transactionId={transaction.id}
            currency={transaction.currency}
            selected={transaction.toAccount && { id: transaction.toAccount.id, name: transaction.toAccount.name }}
            accounts={accounts}
          />
        )}

        {transaction.splits.length > 0 && ['EXPENSE', 'REFUND', 'INCOME'].includes(transaction.type) && (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Who it was for</h3>
            {transaction.splits.map((part) => (
              <SplitPart key={part.id} part={part} transaction={transaction} categories={categories} />
            ))}
          </section>
        )}

        {transaction.notes && (
          <section className="text-sm">
            <h3 className="font-semibold">Notes</h3>
            <p className="break-words whitespace-pre-wrap">{transaction.notes}</p>
          </section>
        )}
      </div>

      {transaction.isOwner && <Actions transaction={transaction} options={options} />}
    </>
  );
}
