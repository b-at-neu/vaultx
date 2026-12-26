/**
 * Finds the vendor a description refers to, ignoring case.
 *
 * @param description - The text typed for a transaction.
 * @param vendors - The vendors to choose from, each with its match patterns.
 * @returns The vendor with the longest match, or `undefined`. A pattern may match anywhere, a name only as whole words.
 */
export function matchVendor<T extends { name: string; matchPatterns: string[] }>(description: string, vendors: T[]) {
  const text = description.toLowerCase();
  const isWholeWords = (name: string) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);

  let best: T | undefined;
  let longest = 0;
  for (const vendor of vendors) {
    const matches = vendor.matchPatterns.filter((pattern) => text.includes(pattern.toLowerCase()));
    if (isWholeWords(vendor.name)) matches.push(vendor.name);

    const length = Math.max(0, ...matches.map((match) => match.length));
    if (length > longest) [best, longest] = [vendor, length];
  }
  return best;
}
