import { DEFAULT_CURRENCY, Money } from '@/lib/money';

/** One line per currency, or a zero in the default currency when there are none. */
export function CurrencyTotals({ totals }: { totals: { currency: string; amount: number }[] }) {
  return (totals.length ? totals : [{ currency: DEFAULT_CURRENCY, amount: 0 }]).map(({ currency, amount }) => (
    <div key={currency}>
      <Money amount={amount} currency={currency} />
    </div>
  ));
}
