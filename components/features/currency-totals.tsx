import { DEFAULT_CURRENCY, Money } from '@/lib/money';

/**
 * The first total as the headline and the other non-zero ones below, or a zero in the default currency when there are
 * none. `colorFor` colors each amount.
 */
export function CurrencyTotals({
  totals,
  colorFor,
}: {
  totals: { currency: string; amount: number }[];
  colorFor?: (amount: number) => string | undefined;
}) {
  const [main = { currency: DEFAULT_CURRENCY, amount: 0 }, ...others] = totals;

  return (
    <>
      <div className={colorFor?.(main.amount)}>
        <Money amount={main.amount} currency={main.currency} />
      </div>
      {others
        .filter(({ amount }) => amount !== 0)
        .map(({ currency, amount }) => (
          <div key={currency} className="text-muted-foreground text-sm font-normal">
            plus{' '}
            <span className={colorFor?.(amount)}>
              <Money amount={amount} currency={currency} />
            </span>{' '}
            in {currency}
          </div>
        ))}
    </>
  );
}
