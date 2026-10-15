import { latestAttempts } from "./data";
import { STUDIO_MODES } from "./modes";
import type { PlanItem } from "./planner";
import type { StudioData } from "./types";

export interface LearningPath {
  id: string;
  title: string;
  description: string;
  outcome: string;
  conceptIds: string[];
}

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: "first-programs",
    title: "Make your first programs predictable",
    description: "Build a dependable foundation before adding more moving parts.",
    outcome: "Explain values, make decisions, and give functions clear contracts.",
    conceptIds: [
      "bindings-and-values",
      "explicit-number-conversion",
      "strict-equality",
      "nullish-defaults",
      "guard-clauses",
      "loop-boundaries",
      "function-contracts",
      "errors-as-information",
    ],
  },
  {
    id: "data-to-decisions",
    title: "Turn data into decisions",
    description: "Clean, reshape, summarize, and serialize useful information.",
    outcome: "Transform a messy collection into a trustworthy summary.",
    conceptIds: [
      "text-normalization",
      "property-access",
      "mapping-values",
      "filter-versus-find",
      "reduce-to-summary",
      "numeric-sort-contract",
      "maps-and-sets",
      "json-boundaries",
    ],
  },
  {
    id: "interactive-interfaces",
    title: "Build reliable interfaces",
    description: "Follow an interaction from selection and input to state and cleanup.",
    outcome: "Plan an interface whose rendering follows its state.",
    conceptIds: [
      "dom-tree-traversal",
      "selection-contracts",
      "text-versus-markup",
      "event-delegation",
      "form-normalization",
      "state-driven-rendering",
      "storage-versioning",
      "timer-cleanup",
    ],
  },
  {
    id: "requests-with-confidence",
    title: "Handle requests with confidence",
    description: "Reason about ordering, dependencies, and failures before reaching for retries.",
    outcome: "Design loading states and prevent stale results from replacing current work.",
    conceptIds: [
      "call-stack-order",
      "microtask-order",
      "promise-settlement",
      "async-dependencies",
      "loading-state-machine",
      "http-response-contract",
      "stale-request-results",
      "retry-budgets",
    ],
  },
  {
    id: "function-design",
    title: "Design functions you can reason about",
    description: "Use contracts and explicit state to make behavior easier to change and test.",
    outcome: "Separate decisions from state and check important boundaries.",
    conceptIds: [
      "short-circuiting",
      "function-contracts",
      "closure-state",
      "callbacks-as-strategies",
      "immutable-nested-updates",
      "recursive-progress",
      "pure-function-tests",
      "boundary-test-design",
    ],
  },
  {
    id: "algorithm-toolkit",
    title: "Build an algorithm toolkit",
    description: "Connect reusable data structures with invariants and careful iteration.",
    outcome: "Choose a useful pattern and explain why each step preserves correctness.",
    conceptIds: [
      "accumulator-invariants",
      "maps-and-sets",
      "frequency-map-pattern",
      "numeric-sort-contract",
      "binary-search-invariant",
      "stack-based-undo",
      "sliding-window-sums",
      "lazy-generators",
    ],
  },
];

/** Each concept has an understand/check/apply stage; completion is stage-specific. */
export function pathActivities(path: LearningPath, data: StudioData): PlanItem[] {
  const modes = ["Understand", "Practice", "Apply"].flatMap((category) => {
    const mode = STUDIO_MODES.find(
      (item) => item.category === category && data.ratings[item.id] !== "hide",
    );
    return mode ? [mode.id] : [];
  });
  return path.conceptIds.flatMap((conceptId) => modes.map((modeId) => ({ conceptId, modeId })));
}

export function pathProgress(path: LearningPath, data: StudioData) {
  const complete = new Set(
    latestAttempts(data)
      .filter((item) => item.outcome === "correct" || item.outcome === "completed")
      .map((item) => `${item.conceptId}:${item.modeId}`),
  );
  const activities = pathActivities(path, data);
  const remaining = activities.filter((item) => !complete.has(`${item.conceptId}:${item.modeId}`));
  return {
    total: activities.length,
    done: activities.length - remaining.length,
    next: remaining.slice(0, 6),
  };
}
