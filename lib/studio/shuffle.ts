/** FNV-1a over UTF-16 code units; `basis` lets callers mix in a numeric seed. */
export function fnv1a(value: string, basis = 2166136261): number {
  let result = basis;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return result >>> 0;
}

/**
 * A deterministic shuffle keyed by a string, so server and client markup match. It never
 * returns the source order for two or more items, so ordering tasks always start unsolved.
 */
export function stableShuffle<T>(items: readonly T[], key: string): T[] {
  let seed = 2166136261;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const other = (seed >>> 0) % (index + 1);
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  if (result.length > 1 && result.every((item, index) => item === items[index]))
    [result[0], result[1]] = [result[1]!, result[0]!];
  return result;
}
