import currencies from '@/lib/currencies.json';

/** Digits are pinned to ISO 4217, never derived from Intl, because stored minor-unit amounts depend on them. */
export const CURRENCY_DIGITS: ReadonlyMap<string, number> = new Map(
  currencies.map(({ code, digits }) => [code, digits]),
);

export const DEFAULT_CURRENCY = 'USD';

const DEFAULT_LOCALE = 'en-US';

const formatters = new Map<string, Intl.NumberFormat>();

function getDigits(currency: string): number {
  const digits = CURRENCY_DIGITS.get(currency);
  if (digits === undefined)
    throw new RangeError(`Unsupported currency: ${currency}`);
  return digits;
}

export function fromMinorUnits(amount: number, currency: string): string {
  if (!Number.isSafeInteger(amount))
    throw new RangeError(`Invalid minor-unit amount: ${amount}`);
  const digits = getDigits(currency);
  const sign = amount < 0 ? '-' : '';
  const padded = Math.abs(amount)
    .toString()
    .padStart(digits + 1, '0');
  if (digits === 0) return sign + padded;
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

export function toMinorUnits(input: string, currency: string): number | null {
  const digits = getDigits(currency);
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

interface MoneyProps {
  amount: number;
  currency: string;
  locale?: string;
  signDisplay?: Intl.NumberFormatOptions['signDisplay'];
}

/** Displays an amount given in minor units, e.g. `<Money amount={1999} currency="USD" />` renders `$19.99`. */
export function Money({
  amount,
  currency,
  locale = DEFAULT_LOCALE,
  signDisplay,
}: MoneyProps) {
  const key = `${locale}|${currency}|${signDisplay ?? ''}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    const digits = getDigits(currency);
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
      {formatter.format(fromMinorUnits(amount, currency) as `${number}`)}
    </span>
  );
}
