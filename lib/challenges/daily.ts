/**
 * The daily challenge (SPEC 5.9): one challenge per local calendar day, chosen
 * deterministically from the date so every learner sees the same pick on the same day, with no
 * server and no stored state.
 *
 * pick = sortedIds[ hash(YYYY-MM-DD) mod n ]
 *
 * The ids are sorted first so the pick does not depend on the order content was loaded in. The
 * hash is FNV-1a (32-bit) followed by the murmur3 finaliser, so consecutive dates spread evenly
 * over the list instead of walking through it in order.
 */

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** FNV-1a over UTF-16 code units, then murmur3's fmix32 to spread nearby inputs. */
export function seededHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * The id of the day's challenge, or undefined when there are none.
 * @param day the learner's local date, `YYYY-MM-DD`
 */
export function dailyChallengeId(ids: readonly string[], day: string): string | undefined {
  if (!DAY_PATTERN.test(day)) throw new RangeError(`day must be YYYY-MM-DD, got "${day}"`);
  if (ids.length === 0) return undefined;
  const sorted = [...new Set(ids)].sort();
  return sorted[seededHash(`hoist-daily:${day}`) % sorted.length];
}
