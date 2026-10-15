import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { EMPTY_STUDIO, mergeStudioData, parseStudioData } from "@/lib/studio/data";
import { parseWorkspace } from "@/lib/studio/workspace-data";
import {
  courseSchedule,
  mistakeEntries,
  portfolioMarkdown,
  relatedConcepts,
  topicEvidence,
  worksheetHref,
} from "@/lib/studio/workspace";
import { selectCards } from "@/lib/studio/cards";
import { resetStudioCache, useStudio } from "@/lib/studio/store";
import type { ConceptSummary } from "@/lib/studio/planner";

const concepts: ConceptSummary[] = [
  {
    id: "alpha",
    title: "Alpha",
    summary: "A",
    level: "beginner",
    track: "first",
    tags: ["values", "loops"],
  },
  { id: "beta", title: "Beta", summary: "B", level: "beginner", track: "first", tags: ["values"] },
  {
    id: "gamma",
    title: "Gamma",
    summary: "C",
    level: "advanced",
    track: "second",
    tags: ["trees"],
  },
];
const course = {
  id: "course-one",
  name: "My course",
  conceptIds: ["alpha", "beta", "gamma"],
  modes: ["walkthrough", "quiz", "build"] as const,
  dailyMinutes: 10,
};
const makeCourse = () => ({
  ...course,
  conceptIds: [...course.conceptIds],
  modes: [...course.modes],
});

describe("Study workshop", () => {
  beforeEach(() => {
    localStorage.clear();
    resetStudioCache();
  });
  it("opens legacy backups and bounds malformed workspace content", () => {
    expect(parseStudioData({ version: 1 }).workspace).toEqual({
      courses: [],
      experiments: [],
      reflections: {},
    });
    const parsed = parseWorkspace({
      courses: [
        {
          ...course,
          conceptIds: ["alpha", "alpha", "bad:id"],
          modes: ["quiz", "quiz", "missing"],
          dailyMinutes: Infinity,
        },
      ],
      reflections: {
        "bad:id": { text: "bad" },
        alpha: { text: "a", resolved: true, updatedAt: "bad" },
      },
      experiments: [{ id: "exp-one", name: "Test", modes: ["quiz"], verdict: "unknown" }],
    });
    expect(parsed.courses[0]).toMatchObject({
      conceptIds: ["alpha"],
      modes: ["quiz"],
      dailyMinutes: 20,
    });
    expect(Object.keys(parsed.reflections)).toEqual(["alpha"]);
    expect(parsed.reflections.alpha.updatedAt).toBe("1970-01-01T00:00:00.000Z");
    expect(parsed.experiments[0].verdict).toBe("trying");
  });
  it("merges new workspace records while preserving same-ID local work", () => {
    const local = parseStudioData({
      version: 1,
      workspace: { courses: [makeCourse()], reflections: { alpha: { text: "mine" } } },
    });
    const incoming = parseStudioData({
      version: 1,
      workspace: {
        courses: [
          { ...makeCourse(), name: "theirs" },
          { ...makeCourse(), id: "course-two" },
        ],
        reflections: { alpha: { text: "theirs" }, beta: { text: "new" } },
      },
    });
    const merged = mergeStudioData(local, incoming);
    expect(merged.workspace.courses.map((c) => c.name)).toEqual(["My course", "My course"]);
    expect(merged.workspace.reflections.alpha.text).toBe("mine");
    expect(merged.workspace.reflections.beta.text).toBe("new");
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
  });
  it("persists courses, reflections, and experiment edits without reordering cards", () => {
    const hook = renderHook(() => useStudio());
    act(() => {
      hook.result.current.saveCourse(makeCourse());
      hook.result.current.setReflection("alpha", { text: "Check equality first", resolved: true });
      hook.result.current.saveExperiment({
        id: "exp-one",
        name: "Recall",
        question: "Does explaining help?",
        modes: ["recall", "teach"],
        verdict: "trying",
        notes: "",
      });
      hook.result.current.saveExperiment({
        id: "exp-two",
        name: "Second",
        question: "",
        modes: ["quiz"],
        verdict: "trying",
        notes: "",
      });
    });
    act(() => {
      hook.result.current.saveExperiment({
        ...hook.result.current.data.workspace.experiments[0],
        notes: "Keep short sessions",
      });
    });
    hook.unmount();
    resetStudioCache();
    const reloaded = renderHook(() => useStudio());
    expect(reloaded.result.current.data.workspace.courses[0].name).toBe("My course");
    expect(reloaded.result.current.data.workspace.reflections.alpha.resolved).toBe(true);
    expect(reloaded.result.current.data.workspace.experiments.map((e) => e.id)).toEqual([
      "exp-one",
      "exp-two",
    ]);
    expect(reloaded.result.current.data.workspace.experiments[0].notes).toBe("Keep short sessions");
    act(() => reloaded.result.current.removeCourse("course-one"));
    expect(reloaded.result.current.data.workspace.reflections.alpha.text).toBe(
      "Check equality first",
    );
  });
  it("preserves local reflections when imported additions reach the record limit", () => {
    const local = parseStudioData({
      version: 1,
      workspace: { reflections: { alpha: { text: "My existing reflection" } } },
    });
    const incoming = parseStudioData({
      version: 1,
      workspace: {
        reflections: Object.fromEntries(
          Array.from({ length: 1200 }, (_, i) => [`imported-${i}`, { text: `Note ${i}` }]),
        ),
      },
    });
    const merged = mergeStudioData(local, incoming);
    expect(Object.keys(merged.workspace.reflections)).toHaveLength(1200);
    expect(merged.workspace.reflections.alpha.text).toBe("My existing reflection");
    expect(merged.workspace.reflections["imported-0"].text).toBe("Note 0");
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
  });
  it("persists reopening on a new miss even if an imported reflection clock is ahead", () => {
    const hook = renderHook(() => useStudio());
    act(() =>
      hook.result.current.importData(
        JSON.stringify({
          version: 1,
          workspace: {
            reflections: {
              alpha: {
                text: "Keep my reasoning",
                resolved: true,
                updatedAt: "9999-01-01T00:00:00.000Z",
              },
            },
          },
        }),
      ),
    );
    expect(mistakeEntries(concepts, hook.result.current.data)[0].resolved).toBe(true);
    act(() => hook.result.current.recordAttempt("alpha", "quiz", "incorrect"));
    expect(mistakeEntries(concepts, hook.result.current.data)[0].resolved).toBe(false);
    hook.unmount();
    resetStudioCache();
    const reloaded = renderHook(() => useStudio());
    expect(reloaded.result.current.data.workspace.reflections.alpha).toMatchObject({
      text: "Keep my reasoning",
      resolved: false,
    });
    expect(reloaded.result.current.data.attempts[0].outcome).toBe("incorrect");
  });
  it("rejects a new reflection at capacity, permits edits, and saves a replacement after deletion", () => {
    const hook = renderHook(() => useStudio());
    act(() =>
      hook.result.current.importData(
        JSON.stringify({
          version: 1,
          attempts: [
            { conceptId: "imported-0", modeId: "quiz", outcome: "incorrect", at: "2026-01-01" },
          ],
          workspace: {
            reflections: Object.fromEntries(
              Array.from({ length: 1200 }, (_, i) => [`imported-${i}`, { text: `Note ${i}` }]),
            ),
          },
        }),
      ),
    );
    const before = hook.result.current.data.workspace.reflections;
    expect(() =>
      hook.result.current.setReflection("alpha", { text: "New work", resolved: false }),
    ).toThrow("Delete a saved reflection");
    expect(hook.result.current.data.workspace.reflections).toBe(before);
    act(() => hook.result.current.setReflection("imported-1", { text: "Updated", resolved: true }));
    expect(hook.result.current.data.workspace.reflections["imported-1"].text).toBe("Updated");
    act(() => {
      hook.result.current.removeReflection("imported-0");
      hook.result.current.setReflection("alpha", { text: "New work", resolved: false });
    });
    hook.unmount();
    resetStudioCache();
    const reloaded = renderHook(() => useStudio());
    expect(Object.keys(reloaded.result.current.data.workspace.reflections)).toHaveLength(1200);
    expect(reloaded.result.current.data.workspace.reflections.alpha.text).toBe("New work");
    expect(reloaded.result.current.data.workspace.reflections["imported-0"]).toBeUndefined();
    expect(reloaded.result.current.data.attempts).toHaveLength(1);
  });
  it("schedules ordered stages by time, skips completed work and hidden modes", () => {
    const data = structuredClone(EMPTY_STUDIO);
    data.attempts = [{ conceptId: "alpha", modeId: "quiz", outcome: "correct", at: "2026-01-01" }];
    data.ratings.walkthrough = "hide";
    const result = courseSchedule(makeCourse(), concepts, data);
    expect(result.total).toBe(6);
    expect(result.completed).toBe(1);
    expect(result.remaining[0]).toEqual({ conceptId: "alpha", modeId: "build" });
    expect(
      result.days.every((d) => d.items.length <= 12 && (d.minutes <= 10 || d.items.length === 1)),
    ).toBe(true);
    data.ratings.quiz = "hide";
    data.ratings.build = "hide";
    expect(courseSchedule(makeCourse(), concepts, data).days).toEqual([]);
  });
  it("keeps course sessions inside the shareable twelve-activity limit", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...concepts[0], id: `item-${i}` }));
    const result = courseSchedule(
      { ...makeCourse(), conceptIds: many.map((c) => c.id), modes: ["quiz"], dailyMinutes: 90 },
      many,
      EMPTY_STUDIO,
    );
    expect(result.days.map((day) => day.items.length)).toEqual([12, 12, 6]);
  });
  it("reopens a reflection after a later miss without altering checked evidence", () => {
    const data = parseStudioData({
      version: 1,
      attempts: [{ conceptId: "alpha", modeId: "quiz", outcome: "incorrect", at: "2026-01-01" }],
      workspace: {
        reflections: {
          alpha: { text: "fixed my assumption", resolved: true, updatedAt: "2026-01-02" },
        },
      },
    });
    expect(mistakeEntries(concepts, data)[0].resolved).toBe(true);
    data.attempts.push({
      conceptId: "alpha",
      modeId: "quiz",
      outcome: "incorrect",
      at: "2026-01-03",
    });
    expect(mistakeEntries(concepts, data)[0].resolved).toBe(false);
    expect(data.attempts[1].outcome).toBe("incorrect");
  });
  it("connects concepts by actual shared tags and counts distinct coverage", () => {
    expect(relatedConcepts(concepts[0], concepts).map((r) => r.concept.id)).toEqual(["beta"]);
    const data = parseStudioData({
      version: 1,
      attempts: [
        { conceptId: "alpha", modeId: "quiz", outcome: "correct", at: "2026-01-01" },
        { conceptId: "alpha", modeId: "predict", outcome: "incorrect", at: "2026-01-01" },
        { conceptId: "retired", modeId: "quiz", outcome: "correct", at: "2026-01-01" },
      ],
    });
    expect(topicEvidence(concepts, data)[0]).toEqual({
      track: "first",
      total: 2,
      explored: 1,
      checked: 1,
      revisit: 1,
    });
  });
  it("builds repeatable filtered recall decks without changing saved work", () => {
    const data = parseStudioData({
      version: 1,
      bookmarks: ["gamma"],
      attempts: [{ conceptId: "alpha", modeId: "quiz", outcome: "incorrect", at: "2026-01-01" }],
    });
    const options = { topic: "all", focus: "all" as const, count: 20, seed: 3 };
    expect(selectCards(concepts, data, options)).toEqual(selectCards(concepts, data, options));
    expect(
      selectCards(concepts, data, { ...options, focus: "bookmarked" }).map((c) => c.id),
    ).toEqual(["gamma"]);
    expect(selectCards(concepts, data, { ...options, focus: "revisit" }).map((c) => c.id)).toEqual([
      "alpha",
    ]);
    expect(
      selectCards(concepts, data, { ...options, focus: "new" }).map((c) => c.id),
    ).not.toContain("alpha");
  });
  it("exports a readable portfolio and limits sheets to six distinct concepts", () => {
    const data = parseStudioData({
      version: 1,
      notes: { alpha: "Remember boundaries", retired: "Old" },
      workspace: { reflections: { beta: { text: "Trace first" } } },
    });
    const markdown = portfolioMarkdown(concepts, data);
    expect(markdown).toContain("Remember boundaries");
    expect(markdown).toContain("Trace first");
    expect(markdown).not.toContain("Old");
    expect(worksheetHref(["alpha", "alpha", "beta"], true)).toBe(
      "/studio/worksheet?ids=alpha%2Cbeta&answers=1",
    );
  });
});
