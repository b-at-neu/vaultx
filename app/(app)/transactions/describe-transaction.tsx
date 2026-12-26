import type { listTransactions } from '@/prisma/data/transaction';

import { Money } from '@/lib/money';

const green = 'text-green-600 dark:text-green-400';
const greenBadge = 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300';

const badges = {
  EXPENSE: { label: 'Expense', className: 'bg-muted text-foreground' },
  REFUND: { label: 'Refund', className: greenBadge },
  INCOME: { label: 'Income', className: greenBadge },
  TRANSFER: { label: 'Transfer', className: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' },
  ADJUSTMENT: {
    label: 'Adjustment',
    className: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  },
  SETTLEMENT: { label: 'Payback', className: 'bg-accent text-accent-foreground' },
};

/**
 * Turns a transaction into the data the table and the details dialog display.
 *
 * @param transaction - A transaction as the viewer is allowed to see it.
 * @returns Only what is displayed: texts, amounts, colours, facts and split parts.
 */
export function describeTransaction(transaction: Awaited<ReturnType<typeof listTransactions>>[number]) {
  const { type, description, currency, paidBy, splits, vendor, card, account, toAccount, recurringPayment, notes } =
    transaction;

  const money = (amount: number, code = currency, showSign = false) => (
    <Money amount={amount} currency={code} showSign={showSign} />
  );
  const date = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(transaction.transactionDate);

  const isPayback = type === 'SETTLEMENT';
  const isTransfer = type === 'TRANSFER';
  const isMoneyIn = type === 'REFUND' || type === 'INCOME';
  const receivedPayback = isPayback && !paidBy.isYou;
  const someoneElsePaid = !paidBy.isYou && (type === 'EXPENSE' || isMoneyIn);
  const yourSplits = splits.filter((split) => split.isYou);
  const yourPart = yourSplits.reduce((sum, split) => sum + split.amount, 0);
  const recipient = splits[0] && (splits[0].isYou ? 'You' : splits[0].person.name);
  const repeats =
    recurringPayment &&
    (recurringPayment.interval === 1
      ? { DAY: 'Daily', WEEK: 'Weekly', MONTH: 'Monthly', YEAR: 'Yearly' }[recurringPayment.unit]
      : `Every ${recurringPayment.interval} ${recurringPayment.unit.toLowerCase()}s`);

  let title = vendor?.name ?? description;
  let subtitle: string | null =
    (vendor ? description : null) || (repeats ? `Repeats ${repeats.toLowerCase()}` : null) || notes;
  if (isPayback) {
    title = receivedPayback ? `${paidBy.name} paid you back` : `You paid ${recipient ?? 'someone'} back`;
    subtitle = description;
  } else if (isTransfer) {
    const destination = toAccount ?? card;
    title = description;
    subtitle = account && destination ? `${account.name} → ${destination.name}` : null;
  } else if (someoneElsePaid) subtitle = `Paid by ${paidBy.name}`;

  let amount = money(transaction.amount);
  let amountClassName = '';
  let caption: React.ReactNode = null;
  if (isPayback) {
    amount = money(receivedPayback ? transaction.amount : -transaction.amount, currency, true);
    amountClassName = receivedPayback ? green : '';
    caption = receivedPayback ? `from ${paidBy.name}` : recipient && `to ${recipient}`;
  } else if (isTransfer) {
    amountClassName = 'text-muted-foreground';
    if (card && !toAccount) caption = 'card pay-off';
    else if (transaction.toAmount !== null && toAccount && toAccount.currency !== currency)
      caption = <>{money(transaction.toAmount, toAccount.currency)} received</>;
  } else if (type === 'ADJUSTMENT') {
    amount = money(transaction.amount, currency, true);
    amountClassName = 'text-orange-600 dark:text-orange-400';
  } else if (someoneElsePaid && !yourSplits.length) {
    amountClassName = 'text-muted-foreground';
    caption = `paid by ${paidBy.name}`;
  } else if (someoneElsePaid) {
    amount = money(yourPart, currency, isMoneyIn);
    amountClassName = isMoneyIn ? green : 'text-red-600 dark:text-red-400';
    caption = isMoneyIn ? `${paidBy.name} owes you` : `you owe ${paidBy.name}`;
  } else {
    amount = money(isMoneyIn ? transaction.amount : -transaction.amount, currency, true);
    amountClassName = isMoneyIn ? green : '';
    const { merchantAmount, merchantCurrency } = transaction;
    if (merchantAmount !== null && merchantCurrency && merchantCurrency !== currency)
      caption = <>{money(merchantAmount, merchantCurrency)} charged</>;
    else if (repeats) caption = 'repeating';
  }

  const name = (split: (typeof splits)[number]) => (split.isYou ? 'You' : split.person.name);
  let split: React.ReactNode = `${splits.length} splits`;
  if (!splits.length || isPayback || (splits.length === 1 && yourSplits.length === 1 && paidBy.isYou)) split = null;
  else if (splits.length === 1)
    split = (
      <>
        {yourSplits.length ? 'Your part' : splits[0].person.name} {money(splits[0].amount)}
      </>
    );
  else if (splits.length === 2 && splits[0].person.id !== splits[1].person.id)
    split = (
      <>
        {name(splits[0])} {money(splits[0].amount)} · {name(splits[1])} {money(splits[1].amount)}
      </>
    );

  const ownAccount = receivedPayback ? toAccount : account;
  const paidWith = receivedPayback ? toAccount && `Into ${toAccount.name}` : (card ?? account)?.name;

  let paidLine: React.ReactNode = null;
  if (someoneElsePaid) {
    if (yourSplits.length)
      paidLine = (
        <>
          Your part of {money(transaction.amount)}, paid by {paidBy.name}
        </>
      );
  } else if (isTransfer || isPayback) {
    if (ownAccount) paidLine = `${receivedPayback ? 'Into' : 'Paid from'} ${ownAccount.name}`;
  } else if (card ?? account) {
    const isIncoming = isMoneyIn || (type === 'ADJUSTMENT' && transaction.amount > 0);
    paidLine = `${isIncoming ? 'Into' : card ? 'Charged to' : 'Paid from'} ${(card ?? account)!.name}`;
  }

  const payer = paidBy.isYou ? 'You' : paidBy.name;
  const facts: [label: string, value: string | null | undefined][] = isTransfer
    ? [
        ['From', account?.name],
        ['To', (toAccount ?? card)?.name],
      ]
    : isPayback
      ? [
          ['Paid by', payer],
          ['Paid to', recipient],
          ['Account', ownAccount?.name],
        ]
      : [
          ['Paid by', payer],
          ['Paid with', card ? `${card.name} · ${card.type.toLowerCase()}` : account?.name],
          ['Vendor', vendor?.name],
          ['Repeats', transaction.isOwner ? (repeats ?? 'No') : null],
        ];

  return {
    id: transaction.id,
    isOwner: transaction.isOwner,
    title,
    subtitle,
    date: date({
      month: 'short',
      day: 'numeric',
      year: transaction.transactionDate.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric',
    }),
    longDate: date({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    badge: badges[type],
    categories: [...new Set(splits.flatMap(({ categories }) => categories.map(({ name }) => name)))].join(', '),
    paidWith,
    split,
    amount,
    amountClassName,
    caption,
    paidLine,
    // The viewer's own transaction shows a dash for an unset fact; someone else's leaves hidden facts out.
    facts: facts
      .filter(([, value]) => transaction.isOwner || value)
      .map(([label, value]) => ({ label, value: value || '—' })),
    parts:
      isTransfer || isPayback || type === 'ADJUSTMENT'
        ? []
        : splits.map((part) => {
            let status = 'their part';
            if (part.isYou && paidBy.isYou) status = 'your part';
            else if (part.isYou) status = isMoneyIn ? `${paidBy.name} owes you` : `you owe ${paidBy.name}`;
            else if (paidBy.isYou) status = isMoneyIn ? `you owe ${part.person.name}` : 'owes you';

            return {
              id: part.id,
              name: part.person.name,
              initials: part.person.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => [...word][0])
                .join('')
                .toUpperCase(),
              categories:
                part.categories.map(({ name }) => name).join(', ') ||
                (part.isLinked && !part.isYou ? `${part.person.name} picks their own category` : 'No category'),
              description: part.description,
              amount: money(part.amount),
              status,
            };
          }),
    notes,
  };
}
