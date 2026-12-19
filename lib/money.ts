import currencies from '@/lib/currencies.json';

export type CurrencyCode = string & { readonly __brand: 'CurrencyCode' };

interface FormatMoneyOptions {
  locale?: string;
  signDisplay?: Intl.NumberFormatOptions['signDisplay'];
}

/** Digits are pinned to ISO 4217, never derived from Intl, because stored minor-unit amounts depend on them. */
const DIGITS_BY_CODE: ReadonlyMap<string, number> = new Map(
  currencies.map(({ code, digits }) => [code, digits]),
);

export const SUPPORTED_CURRENCIES: readonly CurrencyCode[] = currencies.map(
  ({ code }) => code as CurrencyCode,
);

export const DEFAULT_CURRENCY = 'USD' as CurrencyCode;

const DEFAULT_LOCALE = 'en-US';

const displayNames = new Map<string, Intl.DisplayNames>();
const formatters = new Map<string, Intl.NumberFormat>();

export function isSupportedCurrency(code: string): code is CurrencyCode {
  return DIGITS_BY_CODE.has(code);
}

export function getMinorUnitDigits(currency: CurrencyCode): number {
  const digits = DIGITS_BY_CODE.get(currency);
  if (digits === undefined)
    throw new RangeError(`Unsupported currency: ${currency}`);
  return digits;
}

export function getCurrencyName(
  currency: CurrencyCode,
  locale = DEFAULT_LOCALE,
): string {
  let names = displayNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames(locale, { type: 'currency' });
    displayNames.set(locale, names);
  }
  return names.of(currency) ?? currency;
}

export function fromMinorUnits(amount: number, currency: CurrencyCode): string {
  if (!Number.isSafeInteger(amount))
    throw new RangeError(`Invalid minor-unit amount: ${amount}`);
  const digits = getMinorUnitDigits(currency);
  const sign = amount < 0 ? '-' : '';
  const padded = Math.abs(amount)
    .toString()
    .padStart(digits + 1, '0');
  if (digits === 0) return sign + padded;
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

export function toMinorUnits(
  input: string,
  currency: CurrencyCode,
): number | null {
  const digits = getMinorUnitDigits(currency);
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

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  { locale = DEFAULT_LOCALE, signDisplay }: FormatMoneyOptions = {},
): string {
  const key = `${locale}|${currency}|${signDisplay ?? ''}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    const digits = getMinorUnitDigits(currency);
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      signDisplay,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(fromMinorUnits(amount, currency) as `${number}`);
}
