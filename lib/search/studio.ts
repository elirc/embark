import type { ConceptSummary } from "@/lib/studio/planner";
import { excerpt } from "./build";
import type { SearchDoc } from "./options";
import { STUDIO_MODES } from "@/lib/studio/modes";

/** Index the authored concepts and practice families, not thousands of near-duplicate variants. */
export function buildStudioSearchDocs(
  concepts: readonly ConceptSummary[],
  families: readonly { id: string; title: string; description: string; difficulty: string }[],
): SearchDoc[] {
  return [
    ...concepts.map((concept): SearchDoc => ({
      id: `studio:${concept.id}`,
      type: "studio",
      title: concept.title,
      text: concept.summary,
      keywords: `${concept.tags.join(" ")} ${concept.track} ${concept.level} learning modes`,
      excerpt: excerpt(concept.summary),
      meta: `Studio · ${STUDIO_MODES.length} ways to learn`,
      href: `/studio/${concept.id}`,
    })),
    ...families.map((family): SearchDoc => ({
      id: `practice:${family.id}`,
      type: "practice",
      title: family.title,
      text: family.description,
      keywords: `${family.difficulty} coding practice variations ${family.id}`,
      excerpt: excerpt(family.description),
      meta: `Practice bank · ${family.difficulty}`,
      href: `/practice/practice-${family.id}-001`,
    })),
  ];
}
