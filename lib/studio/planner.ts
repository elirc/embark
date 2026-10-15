import { latestAttempts } from "./data";
import { STUDIO_MODES, isStudioMode } from "./modes";
import { fnv1a } from "./shuffle";
import type { StudioConcept, StudioData, StudioModeId } from "./types";

export type ConceptSummary = Pick<
  StudioConcept,
  "id" | "title" | "track" | "level" | "summary" | "tags"
>;
export interface PlanItem {
  conceptId: string;
  modeId: StudioModeId;
}
export interface PlanOptions {
  track: string;
  focus: "mixed" | "new" | "review" | "bookmarked";
  mode: StudioModeId | "mixed";
  count: number;
  seed: string;
}

/** Stable ordering makes the daily mix repeatable; misses rank first in review plans. */
export function buildStudyPlan(
  concepts: readonly Pick<ConceptSummary, "id" | "track">[],
  data: StudioData,
  options: PlanOptions,
): PlanItem[] {
  const latest = latestAttempts(data);
  const seen = new Set(latest.map((item) => item.conceptId));
  const misses = new Set(
    latest
      .filter((item) => item.outcome === "incorrect" || item.outcome === "revisit")
      .map((item) => item.conceptId),
  );
  const available = STUDIO_MODES.filter((mode) => data.ratings[mode.id] !== "hide");
  const categories = ["Understand", "Practice", "Apply"] as const;
  const groups = categories.map((category) =>
    available.filter((mode) => mode.category === category),
  );
  const enabled = Array.from(
    { length: Math.max(...groups.map((group) => group.length)) },
    (_, index) => groups.flatMap((group) => (group[index] ? [group[index]!] : [])),
  ).flat();
  const modes =
    options.mode === "mixed" ? enabled : enabled.filter((mode) => mode.id === options.mode);
  if (!modes.length) return [];
  return concepts
    .filter((concept) => {
      if (options.track !== "all" && concept.track !== options.track) return false;
      if (options.focus === "new") return !seen.has(concept.id);
      if (options.focus === "review") return seen.has(concept.id);
      if (options.focus === "bookmarked") return data.bookmarks.includes(concept.id);
      return true;
    })
    .sort((a, b) => {
      if (options.focus === "review" && misses.has(a.id) !== misses.has(b.id))
        return misses.has(a.id) ? -1 : 1;
      return (
        fnv1a(`${options.seed}:${a.id}`) - fnv1a(`${options.seed}:${b.id}`) ||
        a.id.localeCompare(b.id)
      );
    })
    .slice(0, Math.max(1, Math.min(12, options.count)))
    .map((concept, index) => ({
      conceptId: concept.id,
      modeId:
        (options.mode === "mixed" && options.focus === "review"
          ? modes.find((mode) =>
              latest.some(
                (item) =>
                  item.conceptId === concept.id &&
                  item.modeId === mode.id &&
                  (item.outcome === "incorrect" || item.outcome === "revisit"),
              ),
            )
          : null
        )?.id ?? modes[index % modes.length]!.id,
    }));
}

export function sessionHref(items: readonly PlanItem[]) {
  return `/studio/session?items=${encodeURIComponent(items.map((item) => `${item.conceptId}:${item.modeId}`).join(","))}`;
}

export function parsePlan(value: string | undefined, validIds: ReadonlySet<string>): PlanItem[] {
  if (!value || value.length > 2000) return [];
  const seen = new Set<string>();
  const items: PlanItem[] = [];
  for (const entry of value.split(",").slice(0, 12)) {
    const [conceptId, modeId, extra] = entry.split(":");
    if (
      !extra &&
      conceptId &&
      validIds.has(conceptId) &&
      isStudioMode(modeId) &&
      !seen.has(entry)
    ) {
      seen.add(entry);
      items.push({ conceptId, modeId });
    }
  }
  return items;
}

export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
