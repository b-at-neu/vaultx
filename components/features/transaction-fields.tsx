import type { ViewerTransaction } from '@/prisma/data/transaction';

import { Money } from '@/lib/money';

import { Badge } from '@/components/ui/badge';

/** A string rather than a component, because the dialog's avatar also needs its first letter. */
export function transactionTitle({ type, paidBy, splits, vendor, description }: ViewerTransaction) {
  if (type === 'TRANSFER') return description;
  if (type !== 'SETTLEMENT') return vendor?.name ?? description;
  if (!paidBy.isYou) return `${paidBy.name} paid you back`;
  return `You paid ${splits[0] ? (splits[0].isYou ? 'You' : splits[0].person.name) : 'someone'} back`;
}

export function repeatLabel({ interval, unit }: NonNullable<ViewerTransaction['recurringPayment']>) {
  if (interval !== 1) return `Every ${interval} ${unit.toLowerCase()}s`;
  return { DAY: 'Daily', WEEK: 'Weekly', MONTH: 'Monthly', YEAR: 'Yearly' }[unit];
}

export function categoryNames({ splits }: ViewerTransaction) {
  return [...new Set(splits.flatMap(({ categories }) => categories.map(({ name }) => name)))].join(', ');
}

export function PaidWith({
  transaction: { type, paidBy, card, account, toAccount },
}: {
  transaction: ViewerTransaction;
}) {
  if (type === 'SETTLEMENT' && !paidBy.isYou) return toAccount ? `Into ${toAccount.name}` : '—';
  return (card ?? account)?.name ?? '—';
}

export function TransactionSubtitle({ transaction }: { transaction: ViewerTransaction }) {
  const { type, paidBy, vendor, description, account, toAccount, card, recurringPayment, notes } = transaction;
  if (type === 'SETTLEMENT') return description;
  if (type === 'TRANSFER') return account && (toAccount ?? card) && `${account.name} → ${(toAccount ?? card)!.name}`;
  if (!paidBy.isYou && type !== 'ADJUSTMENT') return `Paid by ${paidBy.name}`;
  if (vendor && description) return description;
  if (recurringPayment) return `Repeats ${repeatLabel(recurringPayment).toLowerCase()}`;
  return notes;
}

export function TransactionBadge({ type }: { type: ViewerTransaction['type'] }) {
  if (type === 'EXPENSE') return <Badge className="bg-muted text-foreground">Expense</Badge>;
  if (type === 'REFUND')
    return <Badge className="bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">Refund</Badge>;
  if (type === 'INCOME')
    return <Badge className="bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">Income</Badge>;
  if (type === 'TRANSFER')
    return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">Transfer</Badge>;
  if (type === 'ADJUSTMENT')
    return <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300">Adjustment</Badge>;
  return <Badge className="bg-accent text-accent-foreground">Payback</Badge>;
}

export function SplitSummary({ transaction: { type, paidBy, splits, currency } }: { transaction: ViewerTransaction }) {
  if (!splits.length || type === 'SETTLEMENT' || (splits.length === 1 && splits[0].isYou && paidBy.isYou)) return '—';
  if (splits.length === 1)
    return (
      <>
        {splits[0].isYou ? 'Your part' : splits[0].person.name} <Money amount={splits[0].amount} currency={currency} />
      </>
    );
  if (splits.length === 2 && splits[0].person.id !== splits[1].person.id)
    return (
      <>
        {splits[0].isYou ? 'You' : splits[0].person.name} <Money amount={splits[0].amount} currency={currency} /> ·{' '}
        {splits[1].isYou ? 'You' : splits[1].person.name} <Money amount={splits[1].amount} currency={currency} />
      </>
    );
  return `${splits.length} splits`;
}
