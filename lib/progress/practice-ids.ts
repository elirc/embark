/**
 * Practice ids on the client without the practice bank's metadata (review follow-up, agent A).
 *
 * The dashboard and achievements only need, for a practice id, its family's title and
 * difficulty and the next variant. Importing lib/practice/selection for that pulled every
 * practice family's metadata into the dashboard's first load. Instead the server attaches a
 * compact family table to the content index (`ContentIndex.practiceFamilies`, see
 * lib/progress/server-index.ts) and these helpers read it. `tests/unit/practice-ids.test.ts`
 * keeps them in step with lib/practice/selection.
 */
import type { ContentIndex, IndexedPracticeFamily } from "./content-index";

/** Variants per family (lib/practice/metadata.ts `VARIANTS_PER_FAMILY`). */
export const PRACTICE_VARIANTS = 60;

const PRACTICE_ID = /^practice-([a-z]+(?:-[a-z]+)*)-(\d{3})$/;

/** The shape of a practice id (family id and variant), without checking the family exists. */
export function practiceIdParts(id: string): { familyId: string; variant: number } | undefined {
  const match = PRACTICE_ID.exec(id);
  if (!match) return undefined;
  const variant = Number(match[2]);
  if (variant < 1 || variant > PRACTICE_VARIANTS) return undefined;
  return { familyId: match[1]!, variant };
}

/** True for ids shaped like a practice variant (they live under /practice). */
export function isPracticeId(id: string): boolean {
  return practiceIdParts(id) !== undefined;
}

/** A practice id resolved against the index: undefined when the family is unknown. */
export function practiceOf(
  index: ContentIndex,
  id: string,
): { family: IndexedPracticeFamily & { id: string }; variant: number } | undefined {
  const parts = practiceIdParts(id);
  const family = parts ? index.practiceFamilies?.[parts.familyId] : undefined;
  return parts && family
    ? { family: { id: parts.familyId, ...family }, variant: parts.variant }
    : undefined;
}

/** The next variant of the same family, wrapping from the last to the first. */
export function nextPracticeVariant(index: ContentIndex, id: string): string | undefined {
  const practice = practiceOf(index, id);
  if (!practice) return undefined;
  const next = (practice.variant % PRACTICE_VARIANTS) + 1;
  return `practice-${practice.family.id}-${String(next).padStart(3, "0")}`;
}
