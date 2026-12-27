'use client';

import { useState } from 'react';

import { digitsOf, parseCurrency } from '@/lib/money';
import { cn } from '@/lib/utils';

import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';

/**
 * Large currency-aware amount field whose value is an integer in minor units. While empty, `value` may be `null`
 * or `NaN`, and `onChange` sends `NaN`.
 */
export function AmountInput({
  value,
  onChange,
  onBlur,
  currency,
  className,
  ...props
}: { value: number | null; onChange: (amount: number) => void; currency: string } & Omit<
  React.ComponentProps<'input'>,
  'value' | 'onChange' | 'type' | 'defaultValue'
>) {
  // `NaN` never equals itself, so comparing it with the parsed text would re-render forever.
  const current = Number.isNaN(value) ? null : value;
  const digits = digitsOf(currency);
  const toText = (amount: number | null) => (amount === null ? '' : (amount / 10 ** digits).toFixed(digits));
  const [text, setText] = useState(() => toText(current));

  // Follows changes made by the parent, such as a form reset or another currency.
  if (parseCurrency(text, currency) !== current) setText(toText(current));

  const allowed = new RegExp(digits === 0 ? '^\\d*$' : `^\\d*(\\.\\d{0,${digits}})?$`);
  // A fixed locale keeps the server and client renders identical.
  const symbol = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find(({ type }) => type === 'currency')?.value;

  return (
    <InputGroup className="h-auto" data-disabled={props.disabled}>
      {symbol !== currency && (
        <InputGroupAddon>
          <InputGroupText aria-hidden className="text-3xl font-semibold">
            {symbol}
          </InputGroupText>
        </InputGroupAddon>
      )}

      <InputGroupInput
        inputMode="decimal"
        autoComplete="off"
        aria-label={`Amount in ${currency}`}
        placeholder={toText(0)}
        {...props}
        className={cn('h-auto text-4xl font-bold tabular-nums md:text-4xl', className)}
        value={text}
        onChange={(event) => {
          const next = event.target.value.replaceAll(',', '');
          if (!allowed.test(next)) return;

          const amount = parseCurrency(next, currency);
          // Amounts are stored in Postgres `Int` columns.
          if (amount !== null && amount > 2_147_483_647) return;

          setText(next);
          onChange(amount ?? NaN);
        }}
        onBlur={(event) => {
          if (current !== null) setText(toText(current));
          onBlur?.(event);
        }}
      />

      <InputGroupAddon align="inline-end">
        <InputGroupText aria-hidden>{currency}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
