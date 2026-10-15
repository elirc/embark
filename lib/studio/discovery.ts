import { latestAttempts } from "./data";
import { STUDIO_MODES } from "./modes";
import {
  buildStudyPlan,
  localDateKey,
  type ConceptSummary,
  type PlanItem,
  type PlanOptions,
} from "./planner";
import type { StudioData, StudioModeId } from "./types";

export const SESSION_RECIPES: {
  id: string;
  title: string;
  description: string;
  modes: StudioModeId[];
}[] = [
  {
    id: "warm-up",
    title: "Recall, predict, check",
    description: "Retrieve an idea, trace an example, then test your reasoning.",
    modes: ["recall", "predict", "quiz"],
  },
  {
    id: "make-it",
    title: "Read it, build it, change it",
    description: "Move from a worked explanation to a project and a new requirement.",
    modes: ["walkthrough", "build", "transfer"],
  },
  {
    id: "debug-loop",
    title: "The debugging loop",
    description: "Predict behavior, investigate a defect, and explain the repair.",
    modes: ["predict", "debug", "teach"],
  },
  {
    id: "interview",
    title: "Interview rehearsal",
    description: "Warm up your memory, reason aloud, and compare tradeoffs.",
    modes: ["recall", "interview", "compare"],
  },
  {
    id: "picture-it",
    title: "Picture the idea",
    description: "Use a familiar story, ordered steps, and explicit connections.",
    modes: ["analogy", "visual", "connections"],
  },
  {
    id: "reconstruct",
    title: "Reconstruct the example",
    description: "Read a walkthrough, reorder its code, and restore missing tokens.",
    modes: ["walkthrough", "order", "cloze"],
  },
  {
    id: "explain",
    title: "Find the words",
    description: "Answer guided questions before teaching and discussing the idea.",
    modes: ["socratic", "teach", "interview"],
  },
  {
    id: "design",
    title: "Design with constraints",
    description: "Compare approaches, adapt a brief, and work through acceptance criteria.",
    modes: ["compare", "transfer", "build"],
  },
];

/** One concept stays in focus for a full recipe; hidden modes are omitted, never substituted. */
export function recipePlan(
  concepts: readonly ConceptSummary[],
  data: StudioData,
  recipeId: string,
  options: Pick<PlanOptions, "track" | "focus" | "seed"> & { concepts: number },
): PlanItem[] {
  const recipe = SESSION_RECIPES.find((item) => item.id === recipeId);
  const modes = recipe?.modes.filter((id) => data.ratings[id] !== "hide") ?? [];
  if (!modes.length) return [];
  const selected = buildStudyPlan(concepts, data, {
    ...options,
    count: Math.max(1, Math.min(4, options.concepts)),
    mode: modes[0]!,
  });
  return selected.flatMap(({ conceptId }) => modes.map((modeId) => ({ conceptId, modeId })));
}

export function usablePreset(
  items: readonly PlanItem[],
  concepts: readonly ConceptSummary[],
  data: StudioData,
) {
  const ids = new Set(concepts.map((item) => item.id));
  return items
    .filter(
      (item) =>
        ids.has(item.conceptId) &&
        data.ratings[item.modeId] !== "hide" &&
        STUDIO_MODES.some((mode) => mode.id === item.modeId),
    )
    .slice(0, 12);
}

export function learningActivity(
  concepts: readonly ConceptSummary[],
  data: StudioData,
  now = new Date(),
) {
  const ids = new Set(concepts.map((item) => item.id));
  const valid = data.attempts.filter(
    (item) => ids.has(item.conceptId) && Date.parse(item.at) <= now.getTime(),
  );
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = valid.filter(
    (item) =>
      Date.parse(item.at) >= monday.getTime() &&
      (item.outcome === "correct" || item.outcome === "completed"),
  );
  const weeklyFinished = new Set(week.map((item) => `${item.conceptId}:${item.modeId}`)).size;
  const days = Array.from({ length: 28 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    date.setDate(date.getDate() - (27 - index));
    const key = localDateKey(date);
    const items = valid.filter((item) => localDateKey(new Date(item.at)) === key);
    return {
      date: key,
      tried: new Set(items.map((item) => `${item.conceptId}:${item.modeId}`)).size,
      finished: new Set(
        items
          .filter((item) => item.outcome === "correct" || item.outcome === "completed")
          .map((item) => `${item.conceptId}:${item.modeId}`),
      ).size,
    };
  });
  return {
    weeklyFinished,
    days,
    activeDays: days.filter((day) => day.tried > 0).length,
    weekStart: localDateKey(monday),
  };
}

export function recommendations(concepts: readonly ConceptSummary[], data: StudioData) {
  const latest = latestAttempts(data);
  return concepts
    .map((concept, index) => {
      const attempts = latest.filter((item) => item.conceptId === concept.id);
      const revisit = attempts.find(
        (item) => item.outcome === "incorrect" || item.outcome === "revisit",
      );
      const confidence = data.confidence[concept.id];
      const reason = revisit
        ? "A recent response needs another look"
        : confidence === 1
          ? "You marked this as unsure"
          : confidence === 2
            ? "You marked this as getting there"
            : !attempts.length
              ? "A fresh concept to explore"
              : "Practice it in another way";
      const priority = revisit
        ? 0
        : confidence === 1
          ? 1
          : confidence === 2
            ? 2
            : !attempts.length
              ? 3
              : 4;
      const enabled = STUDIO_MODES.filter((mode) => data.ratings[mode.id] !== "hide");
      const modeId = (
        enabled.find((mode) => mode.id === revisit?.modeId) ??
        enabled.find((mode) => mode.id === (priority < 3 ? "walkthrough" : "quiz")) ??
        enabled[0]
      )?.id;
      return { concept, reason, priority, index, modeId };
    })
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .slice(0, 6);
}

export function modeTrialPlan(
  concepts: readonly ConceptSummary[],
  data: StudioData,
  first: StudioModeId,
  second: StudioModeId,
  track: string,
  seed: string,
) {
  if (first === second || data.ratings[first] === "hide" || data.ratings[second] === "hide")
    return [];
  const selected = buildStudyPlan(concepts, data, {
    track,
    focus: "mixed",
    mode: first,
    count: 3,
    seed,
  });
  // Reverse the order on the middle concept to reduce a constant first-mode advantage.
  return selected.flatMap(({ conceptId }, index) =>
    (index % 2 ? [second, first] : [first, second]).map((modeId) => ({ conceptId, modeId })),
  );
}
