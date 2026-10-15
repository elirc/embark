// @vitest-environment node
import { describe, expect, it } from "vitest";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { EMPTY_STUDIO } from "@/lib/studio/data";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { LEARNING_PATHS, pathActivities, pathProgress } from "@/lib/studio/paths";

describe("goal learning paths", () => {
  it("has six distinct original paths with eight resolvable concepts each", () => {
    expect(LEARNING_PATHS).toHaveLength(6);
    expect(new Set(LEARNING_PATHS.map((path) => path.id)).size).toBe(6);
    for (const path of LEARNING_PATHS) {
      expect(new Set(path.conceptIds).size).toBe(8);
      for (const id of path.conceptIds)
        expect(
          STUDIO_CONCEPTS.some((concept) => concept.id === id),
          id,
        ).toBe(true);
    }
  });
  it("tracks individual stages, so finishing an explanation does not finish a whole concept", () => {
    const path = LEARNING_PATHS[0]!;
    const stages = pathActivities(path, EMPTY_STUDIO);
    expect(stages).toHaveLength(24);
    const first = stages[0]!;
    const data = {
      ...EMPTY_STUDIO,
      attempts: [{ ...first, outcome: "completed" as const, at: "2026-01-01T00:00:00Z" }],
    };
    expect(pathProgress(path, data)).toMatchObject({ total: 24, done: 1 });
    expect(pathProgress(path, data).next[0]).toEqual(stages[1]);
  });
  it("replaces hidden stages with available modes and handles all hidden", () => {
    const path = LEARNING_PATHS[0]!;
    expect(
      pathActivities(path, { ...EMPTY_STUDIO, ratings: { walkthrough: "hide" } })[0]?.modeId,
    ).not.toBe("walkthrough");
    const ratings = Object.fromEntries(STUDIO_MODES.map((mode) => [mode.id, "hide" as const]));
    expect(pathProgress(path, { ...EMPTY_STUDIO, ratings })).toEqual({
      total: 0,
      done: 0,
      next: [],
    });
  });
});
