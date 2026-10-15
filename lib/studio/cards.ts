import { latestAttempts } from "./data";
import { fnv1a } from "./shuffle";
import type { ConceptSummary } from "./planner";
import type { StudioData } from "./types";

export type CardFocus = "all" | "bookmarked" | "revisit" | "new";
export function selectCards<T extends Pick<ConceptSummary, "id" | "track">>(
  concepts: readonly T[],
  data: StudioData,
  options: { topic: string; focus: CardFocus; count: number; seed: number },
): T[] {
  const latest = latestAttempts(data);
  const seen = new Set(latest.map((a) => a.conceptId));
  const revisit = new Set(
    latest
      .filter((a) => a.outcome === "incorrect" || a.outcome === "revisit")
      .map((a) => a.conceptId),
  );
  const hash = (id: string) => fnv1a(id, options.seed + 2166136261);
  return concepts
    .filter(
      (c) =>
        (options.topic === "all" || c.track === options.topic) &&
        (options.focus === "all" ||
          (options.focus === "bookmarked" && data.bookmarks.includes(c.id)) ||
          (options.focus === "revisit" && revisit.has(c.id)) ||
          (options.focus === "new" && !seen.has(c.id))),
    )
    .sort((a, b) => hash(a.id) - hash(b.id) || a.id.localeCompare(b.id))
    .slice(0, Math.max(1, Math.min(20, Math.floor(options.count) || 6)));
}
