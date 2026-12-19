import currencies from '@/lib/currencies.json';

/** Currency used when none is specified. */
export const DEFAULT_CURRENCY = 'USD';

const DEFAULT_LOCALE = 'en-US';

/** Lazily filled on first render of each locale/currency/sign combination. */
const formatters = new Map<string, Intl.NumberFormat>();

/** Digits come from the pinned ISO 4217 JSON, never from Intl, because stored minor-unit amounts depend on them. */
const digitsFor = (currency: string) =>
  currencies.find(({ code }) => code === currency)?.digits;

/**
 * Converts an integer amount in minor units to a plain decimal string, e.g. `1999` USD becomes `"19.99"`.
 * Throws a `RangeError` for a non-integer amount or an unknown currency.
 */
export function minorUnitsToDecimalString(
  amount: number,
  currency: string,
): string {
  if (!Number.isSafeInteger(amount))
    throw new RangeError(`Invalid minor-unit amount: ${amount}`);
  const digits = digitsFor(currency);
  if (digits === undefined)
    throw new RangeError(`Unsupported currency: ${currency}`);
  const sign = amount < 0 ? '-' : '';
  const padded = Math.abs(amount)
    .toString()
    .padStart(digits + 1, '0');
  if (digits === 0) return sign + padded;
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

/**
 * Parses user input such as `"1,234.50"` into an integer amount in minor units, ready for math and storage.
 * Returns `null` for malformed input or more fraction digits than the currency allows; throws a `RangeError` for an unknown currency.
 */
export function toMinorUnits(input: string, currency: string): number | null {
  const digits = digitsFor(currency);
  if (digits === undefined)
    throw new RangeError(`Unsupported currency: ${currency}`);
  const match = /^(-)?(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d*))?$/.exec(input.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  if (!whole && !fraction) return null;
  if (fraction.length > digits) return null;
  const amount = Number(
    whole.replaceAll(',', '') + fraction.padEnd(digits, '0'),
  );
  if (!Number.isSafeInteger(amount)) return null;
  return sign && amount !== 0 ? -amount : amount;
}

/** Displays an amount given in minor units, e.g. `<Money amount={1999} currency="USD" />` renders `$19.99`. */
export function Money({
  amount,
  currency,
  locale = DEFAULT_LOCALE,
  signDisplay,
}: {
  amount: number;
  currency: string;
  locale?: string;
  signDisplay?: Intl.NumberFormatOptions['signDisplay'];
}) {
  const decimal = minorUnitsToDecimalString(amount, currency);
  const key = `${locale}|${currency}|${signDisplay ?? ''}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    const digits = decimal.split('.')[1]?.length ?? 0;
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      signDisplay,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, formatter);
  }
  return (
    <span className="tabular-nums">
      {formatter.format(decimal as `${number}`)}
    </span>
  );
}
