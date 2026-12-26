'use client';

import { useState } from 'react';

import currencies from '@/lib/currencies.json';
import { parseCurrency } from '@/lib/money';
import { cn } from '@/lib/utils';

/** Large currency-aware amount field whose value is an integer in minor units, or `null` while empty. */
export function AmountInput({
  value,
  onChange,
  onBlur,
  currency,
  className,
  ...props
}: { value: number | null; onChange: (amount: number | null) => void; currency: string } & Omit<
  React.ComponentProps<'input'>,
  'value' | 'onChange' | 'type' | 'defaultValue'
>) {
  // `parseCurrency` below rejects unknown currencies.
  const digits = currencies.find(({ code }) => code === currency)?.digits ?? 0;
  const toText = (amount: number | null) => (amount === null ? '' : (amount / 10 ** digits).toFixed(digits));
  const [text, setText] = useState(() => toText(value));

  // Follows changes made by the parent, such as a form reset or another currency.
  if (parseCurrency(text, currency) !== value) setText(toText(value));

  const allowed = new RegExp(digits === 0 ? '^\\d*$' : `^\\d*(\\.\\d{0,${digits}})?$`);
  // A fixed locale keeps the server and client renders identical.
  const symbol = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find(({ type }) => type === 'currency')?.value;

  return (
    <div className="border-input focus-within:border-ring has-aria-invalid:border-destructive flex items-baseline gap-2 border-b pb-2 has-disabled:opacity-50">
      {symbol !== currency && (
        <span aria-hidden className="text-muted-foreground text-4xl font-semibold">
          {symbol}
        </span>
      )}

      <input
        inputMode="decimal"
        autoComplete="off"
        aria-label={`Amount in ${currency}`}
        placeholder={toText(0)}
        {...props}
        className={cn(
          'placeholder:text-muted-foreground/50 min-w-0 flex-1 bg-transparent text-5xl font-bold tabular-nums outline-none disabled:cursor-not-allowed',
          className,
        )}
        value={text}
        onChange={(event) => {
          const next = event.target.value.replaceAll(',', '');
          if (!allowed.test(next)) return;

          const amount = parseCurrency(next, currency);
          // Amounts are stored in Postgres `Int` columns.
          if (amount !== null && amount > 2_147_483_647) return;

          setText(next);
          onChange(amount);
        }}
        onBlur={(event) => {
          if (value !== null) setText(toText(value));
          onBlur?.(event);
        }}
      />

      <span aria-hidden className="text-muted-foreground text-sm font-medium">
        {currency}
      </span>
    </div>
  );
}
