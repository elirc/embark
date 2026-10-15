/**
 * The practice bank's families as the compact table the content index carries
 * (`ContentIndex.practiceFamilies`). Imported on the server (lib/progress/server-index.ts) and by
 * tests, never by client components: it pulls in the practice metadata.
 */
import { PRACTICE_FAMILIES } from "@/lib/practice/metadata";
import type { IndexedPracticeFamily } from "./content-index";

export function practiceFamilyIndex(): Record<string, IndexedPracticeFamily> {
  return Object.fromEntries(
    PRACTICE_FAMILIES.map((f) => [f.id, { title: f.title, difficulty: f.difficulty }]),
  );
}
