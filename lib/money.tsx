import currencies from '@/lib/currencies.json';

/** Currency used when none is specified. */
export const DEFAULT_CURRENCY = 'USD';

/**
 * Looks up how many fraction digits a currency has.
 *
 * @param currency - ISO 4217 code.
 * @returns The number of digits after the decimal point.
 * @throws RangeError if the currency is unknown.
 */
export function digitsOf(currency: string): number {
  const digits = currencies.find(({ code }) => code === currency)?.digits;
  if (digits === undefined) throw new RangeError(`Unsupported currency: ${currency}`);
  return digits;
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
  const digits = digitsOf(currency);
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
 * @returns One total per currency, the default currency first and the rest ordered by code.
 */
export function totalByCurrency(amounts: { currency: string; amount: number }[]) {
  const totals = new Map<string, number>();
  for (const { currency, amount } of amounts) totals.set(currency, (totals.get(currency) ?? 0) + amount);
  return [...totals]
    .map(([currency, amount]) => ({ currency, amount }))
    .sort(
      (a, b) =>
        Number(b.currency === DEFAULT_CURRENCY) - Number(a.currency === DEFAULT_CURRENCY) ||
        a.currency.localeCompare(b.currency),
    );
}

/**
 * Splits a total into even whole minor-unit amounts, giving leftover units to the first splits.
 *
 * @param splits - Splits to assign amounts to.
 * @param total - Total in minor units, or `NaN` while empty.
 * @returns Copies of the splits with their new amounts, all `NaN` for a `NaN` total.
 */
export function splitEvenly<T extends { amount: number }>(splits: T[], total: number): T[] {
  const share = Math.floor(total / splits.length);
  const leftover = total - share * splits.length;
  return splits.map((split, index) => ({ ...split, amount: share + (index < leftover ? 1 : 0) }));
}

/**
 * Tells whether the splits share the total evenly, in any order.
 *
 * @param splits - Splits with amounts in minor units, `NaN` while empty.
 * @param total - Total in minor units, or `NaN` while empty.
 * @returns `true` if the amounts add up and differ by at most one unit, or if all of them and the total are empty.
 */
export function isSplitEvenly(splits: { amount: number }[], total: number): boolean {
  const amounts = splits.map(({ amount }) => amount);
  if (Number.isNaN(total)) return amounts.every(Number.isNaN);

  const sum = amounts.reduce((sum, amount) => sum + amount, 0);
  return sum === total && Math.max(...amounts) - Math.min(...amounts) <= 1;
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
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Invalid minor-unit amount: ${amount}`);
  const digits = digitsOf(currency);

  const sign = amount < 0 ? '-' : '';
  const padded = Math.abs(amount)
    .toString()
    .padStart(digits + 1, '0');
  const decimal = digits === 0 ? sign + padded : `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    signDisplay: showSign ? 'exceptZero' : 'auto',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return <span className="tabular-nums">{formatter.format(decimal as `${number}`)}</span>;
}
