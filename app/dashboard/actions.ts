"use server";

/**
 * Challenge and practice details on demand (perf follow-up P4). The dashboard page used to put
 * the whole content index in its RSC payload, including every challenge (title, difficulty,
 * track) and every practice family (title, difficulty): about 52 KB of the page's inline RSC
 * once the registry reached 300 challenges and 300 practice families. The page now sends the
 * tracks only, and the client asks for the few challenges and practice families the learner has
 * actually touched (the continue card's title, the "hard challenge" achievement).
 *
 * Everything returned here is public catalogue metadata (the challenge list shows it to
 * anyone), so no session is needed.
 */
import type { ContentIndex } from "@/lib/progress/content-index";
import { getContentIndex } from "@/lib/progress/server-index";

/**
 * More ids than the catalogue has (300 challenges, 300 practice families) are never needed.
 * Not exported: a "use server" module may only export async functions.
 */
const MAX_IDS = 1000;
const ID = /^[a-z0-9-]{1,120}$/;

function clean(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids)]
    .filter((id): id is string => typeof id === "string" && ID.test(id))
    .slice(0, MAX_IDS);
}

/**
 * The content index entries for the given challenge ids and practice family ids. Unknown ids
 * are left out.
 */
export async function lookupChallenges(
  challengeIds: string[],
  familyIds: string[],
): Promise<Required<Pick<ContentIndex, "challenges" | "practiceFamilies">>> {
  const index = getContentIndex();
  const challenges: ContentIndex["challenges"] = {};
  for (const id of clean(challengeIds)) {
    if (Object.hasOwn(index.challenges, id)) challenges[id] = index.challenges[id]!;
  }
  const practiceFamilies: NonNullable<ContentIndex["practiceFamilies"]> = {};
  for (const id of clean(familyIds)) {
    const families = index.practiceFamilies ?? {};
    if (Object.hasOwn(families, id)) practiceFamilies[id] = families[id]!;
  }
  return { challenges, practiceFamilies };
}
