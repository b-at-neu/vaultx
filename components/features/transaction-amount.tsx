import type { ViewerTransaction } from '@/prisma/data/transaction';

import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';

/** `large` is the dialog's headline amount, which has no caption. */
type Props = { transaction: ViewerTransaction; large?: boolean };

function Amount({
  large,
  className,
  caption,
  ...money
}: React.ComponentProps<typeof Money> & { large?: boolean; className?: string; caption?: React.ReactNode }) {
  return (
    <>
      <p className={cn(large ? 'text-3xl font-semibold' : 'font-medium', className)}>
        <Money {...money} />
      </p>
      {!large && caption && <p className="text-muted-foreground text-xs">{caption}</p>}
    </>
  );
}

function OwnCaption({ transaction }: Props) {
  const { merchantAmount, merchantCurrency, currency, recurringPayment } = transaction;
  if (merchantAmount === null || !merchantCurrency || merchantCurrency === currency)
    return recurringPayment && 'repeating';
  return (
    <>
      <Money amount={merchantAmount} currency={merchantCurrency} /> charged
    </>
  );
}

function ExpenseAmount({ transaction, large }: Props) {
  return (
    <Amount
      large={large}
      amount={-transaction.amount}
      currency={transaction.currency}
      showSign
      caption={<OwnCaption transaction={transaction} />}
    />
  );
}

function IncomeAmount({ transaction, large }: Props) {
  return (
    <Amount
      large={large}
      amount={transaction.amount}
      currency={transaction.currency}
      showSign
      className="text-green-600 dark:text-green-400"
      caption={<OwnCaption transaction={transaction} />}
    />
  );
}

/** A bill, refund or income that someone else paid or received. */
function SomeoneElsesAmount({ transaction, large }: Props) {
  const { type, splits, paidBy, currency } = transaction;
  const yourSplits = splits.filter((split) => split.isYou);
  if (!yourSplits.length)
    return (
      <Amount
        large={large}
        amount={transaction.amount}
        currency={currency}
        className="text-muted-foreground"
        caption={`paid by ${paidBy.name}`}
      />
    );

  const yourPart = yourSplits.reduce((sum, split) => sum + split.amount, 0);
  if (type === 'EXPENSE')
    return (
      <Amount
        large={large}
        amount={yourPart}
        currency={currency}
        className="text-red-600 dark:text-red-400"
        caption={`you owe ${paidBy.name}`}
      />
    );
  return (
    <Amount
      large={large}
      amount={yourPart}
      currency={currency}
      showSign
      className="text-green-600 dark:text-green-400"
      caption={`${paidBy.name} owes you`}
    />
  );
}

function TransferAmount({ transaction, large }: Props) {
  const { card, toAccount, toAmount, currency } = transaction;
  return (
    <Amount
      large={large}
      amount={transaction.amount}
      currency={currency}
      className="text-muted-foreground"
      caption={
        card && !toAccount
          ? 'card pay-off'
          : toAmount !== null &&
            toAccount &&
            toAccount.currency !== currency && (
              <>
                <Money amount={toAmount} currency={toAccount.currency} /> received
              </>
            )
      }
    />
  );
}

function PaybackAmount({ transaction, large }: Props) {
  const { paidBy, splits, currency } = transaction;
  if (!paidBy.isYou)
    return (
      <Amount
        large={large}
        amount={transaction.amount}
        currency={currency}
        showSign
        className="text-green-600 dark:text-green-400"
        caption={`from ${paidBy.name}`}
      />
    );
  return (
    <Amount
      large={large}
      amount={-transaction.amount}
      currency={currency}
      showSign
      caption={splits[0] && `to ${splits[0].isYou ? 'You' : splits[0].person.name}`}
    />
  );
}

function AdjustmentAmount({ transaction, large }: Props) {
  return (
    <Amount
      large={large}
      amount={transaction.amount}
      currency={transaction.currency}
      showSign
      className="text-orange-600 dark:text-orange-400"
    />
  );
}

/** Whether a payment's stored amount comes to you, shown green with a plus. */
export function isMoneyIn({ type, paidBy, amount }: Pick<ViewerTransaction, 'type' | 'paidBy' | 'amount'>) {
  return (
    type === 'INCOME' ||
    type === 'REFUND' ||
    (type === 'ADJUSTMENT' && amount > 0) ||
    (type === 'SETTLEMENT' && !paidBy.isYou)
  );
}

export function TransactionAmount(props: Props) {
  const { type, paidBy } = props.transaction;
  if (type === 'SETTLEMENT') return <PaybackAmount {...props} />;
  if (type === 'TRANSFER') return <TransferAmount {...props} />;
  if (type === 'ADJUSTMENT') return <AdjustmentAmount {...props} />;
  if (!paidBy.isYou) return <SomeoneElsesAmount {...props} />;
  if (type === 'EXPENSE') return <ExpenseAmount {...props} />;
  return <IncomeAmount {...props} />;
}
