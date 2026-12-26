import currencies from '@/lib/currencies.json';

/** Currency used when none is specified. */
export const DEFAULT_CURRENCY = 'USD';

/**
 * Looks up how many fraction digits a currency has.
 *
 * @param currency - ISO 4217 code.
 * @returns The number of digits, or `undefined` if the currency is unknown.
 */
export const digitsFor = (currency: string) => currencies.find(({ code }) => code === currency)?.digits;

/**
 * Writes an amount given in minor units as a plain decimal string, e.g. `8000` USD becomes `"80.00"`.
 *
 * @param amount - Integer amount in minor units.
 * @param currency - ISO 4217 code that decides the number of fraction digits.
 * @returns The decimal string, without symbol or thousands separators.
 * @throws RangeError if the amount is not a safe integer or the currency is unknown.
 */
export function minorUnitsToDecimalString(amount: number, currency: string) {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Invalid minor-unit amount: ${amount}`);
  const digits = digitsFor(currency);
  if (digits === undefined) throw new RangeError(`Unsupported currency: ${currency}`);

  const sign = amount < 0 ? '-' : '';
  const padded = Math.abs(amount)
    .toString()
    .padStart(digits + 1, '0');
  return digits === 0 ? sign + padded : `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

/**
 * Parses user input such as `"1,234.50"` into an integer amount in minor units, ready for math and storage.
 *
 * @param input - Amount as typed by the user; thousands separators and a leading `-` are allowed.
 * @param currency - ISO 4217 code that decides how many fraction digits are allowed.
 * @returns The amount in minor units, or `null` for malformed input or more fraction digits than the currency allows.
 * @throws RangeError if the currency is unknown.
 */
export function parseCurrency(input: string, currency: string): number | null {
  const digits = digitsFor(currency);
  if (digits === undefined) throw new RangeError(`Unsupported currency: ${currency}`);
  const match = /^(-)?(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d*))?$/.exec(input.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  if (!whole && !fraction) return null;
  if (fraction.length > digits) return null;
  const amount = Number(whole.replaceAll(',', '') + fraction.padEnd(digits, '0'));
  if (!Number.isSafeInteger(amount)) return null;
  return sign && amount !== 0 ? -amount : amount;
}

/**
 * Sums amounts separately for each currency.
 *
 * @param amounts - Amounts in minor units, each with its ISO 4217 code.
 * @returns One total per currency, ordered by currency.
 */
export function totalByCurrency(amounts: { currency: string; amount: number }[]) {
  const totals = new Map<string, number>();
  for (const { currency, amount } of amounts) totals.set(currency, (totals.get(currency) ?? 0) + amount);
  return [...totals]
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

/**
 * Displays an amount given in minor units inline, e.g. `<Money amount={1999} currency="USD" />` renders `$19.99`.
 *
 * @param amount - Integer amount in minor units (e.g. cents).
 * @param currency - ISO 4217 code; unknown codes throw a `RangeError`.
 * @param locale - BCP 47 locale used for formatting; defaults to `en-US`.
 * @param showSign - Also show `+` for positive amounts; negative amounts always show `-`.
 * @returns A `<span>` containing the formatted amount.
 * @throws RangeError if the amount is not a safe integer or the currency is unknown.
 */
export function Money({
  amount,
  currency,
  locale = 'en-US',
  showSign = false,
}: {
  amount: number;
  currency: string;
  locale?: string;
  showSign?: boolean;
}) {
  const decimal = minorUnitsToDecimalString(amount, currency);
  const digits = digitsFor(currency);

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    signDisplay: showSign ? 'exceptZero' : 'auto',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return <span className="tabular-nums">{formatter.format(decimal as `${number}`)}</span>;
}
