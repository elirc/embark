import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  exportSnapshot,
  getActivity,
  getCompletion,
  getLocalUserId,
  getReveal,
  getXpTotal,
  listActivity,
  listCompletions,
  loadCode,
  loadStorage,
  localDay,
  markComplete,
  recordActivity,
  recordReveal,
  resetGuestStoreForTests,
  saveCode,
  saveStorage,
  deleteCode,
} from "@/lib/progress/local";
import {
  itemKey,
  resetProgressStoreForTests,
  selectXpTotal,
  useProgress,
} from "@/lib/progress/store";
import { taskXp, XP } from "@/lib/progress/xp";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
});

describe("guest progress store (IndexedDB)", () => {
  it("creates one local user id and keeps it", async () => {
    const id = await getLocalUserId();
    expect(id).toMatch(/[0-9a-f-]{20,}/);
    expect(await getLocalUserId()).toBe(id);
  });

  it("marks completions idempotently and keeps the highest XP", async () => {
    const first = await markComplete({ itemType: "task", itemId: "map/first", xp: 10 });
    expect(first).toMatchObject({ created: true, xpAwarded: 10 });
    const again = await markComplete({ itemType: "task", itemId: "map/first", xp: 10 });
    expect(again).toMatchObject({ created: false, xpAwarded: 0 });
    expect(again.completion.completedAt).toBe(first.completion.completedAt);
    const lower = await markComplete({ itemType: "task", itemId: "map/first", xp: 5 });
    expect(lower.xpAwarded).toBe(0);
    expect((await getCompletion("task", "map/first"))!.xp).toBe(10);
    const quiz = await markComplete({ itemType: "quiz", itemId: "t/l/q1", xp: 0 });
    const higher = await markComplete({ itemType: "quiz", itemId: "t/l/q1", xp: 5 });
    expect(quiz.xpAwarded).toBe(0);
    expect(higher).toMatchObject({ created: false, xpAwarded: 5 });
    expect(await getXpTotal()).toBe(15);
    expect((await listCompletions("task")).map((c) => c.itemId)).toEqual(["map/first"]);
    expect(await listCompletions()).toHaveLength(2);
  });

  it("records reveals and marks later completions as revealed", async () => {
    expect(await getReveal("exercise", "t/l/e")).toBeUndefined();
    const reveal = await recordReveal("exercise", "t/l/e");
    expect((await recordReveal("exercise", "t/l/e")).revealedAt).toBe(reveal.revealedAt);
    const done = await markComplete({ itemType: "exercise", itemId: "t/l/e", xp: taskXp(true) });
    expect(done.completion).toMatchObject({ solutionRevealed: true, xp: 5 });
  });

  it("adds XP and minutes to the local day", async () => {
    await markComplete({ itemType: "lesson", itemId: "t/l", xp: XP.lesson });
    await recordActivity({ minutes: 3 });
    await recordActivity({ minutes: 2, xp: 5 });
    // Milestone 6: rows also count streak items and keep per-device counters.
    expect(await getActivity()).toMatchObject({ day: localDay(), minutes: 5, xp: 55, items: 1 });
    expect((await getActivity())!.sources).toEqual({
      [await getLocalUserId()]: { minutes: 5, xp: 55, items: 1 },
    });
    await recordActivity({ day: "2026-01-01", minutes: 1 });
    expect((await listActivity()).map((d) => d.day)).toEqual(["2026-01-01", localDay()]);
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("saves code with per-file timestamps", async () => {
    const first = await saveCode({
      scope: "project",
      scopeId: "map",
      files: { "main.js": "a", "util.js": "b" },
      stepId: "one",
      at: 1000,
    });
    expect(first).toMatchObject({
      updatedAt: 1000,
      fileUpdatedAt: { "main.js": 1000, "util.js": 1000 },
      stepId: "one",
    });
    const second = await saveCode({
      scope: "project",
      scopeId: "map",
      files: { "main.js": "a2", "util.js": "b" },
      at: 2000,
    });
    expect(second.fileUpdatedAt).toEqual({ "main.js": 2000, "util.js": 1000 });
    expect(second.stepId).toBe("one");
    const same = await saveCode({
      scope: "project",
      scopeId: "map",
      files: second.files,
      stepId: "two",
      at: 3000,
    });
    expect(same.updatedAt).toBe(2000);
    expect(same.stepId).toBe("two");
    expect((await loadCode("project", "map"))!.files).toEqual({ "main.js": "a2", "util.js": "b" });
    await deleteCode("project", "map");
    expect(await loadCode("project", "map")).toBeUndefined();
  });

  it("stores localStorage shim contents per storage key and exports everything", async () => {
    await saveStorage("project:todo", { items: "[]" });
    expect(await loadStorage("project:todo")).toEqual({ items: "[]" });
    await markComplete({ itemType: "task", itemId: "p/t", xp: 10 });
    await saveCode({ scope: "exercise", scopeId: "t/l/e", files: { "main.js": "x" } });
    await recordReveal("task", "p/u");
    const snapshot = await exportSnapshot();
    expect(snapshot.localUserId).toBe(await getLocalUserId());
    expect(snapshot.completions).toHaveLength(1);
    expect(snapshot.savedCode).toHaveLength(1);
    expect(snapshot.reveals).toHaveLength(1);
    expect(snapshot.activity).toHaveLength(1);
    expect(snapshot.storage).toEqual({ "project:todo": { items: "[]" } });
  });

  it("falls back to memory when IndexedDB is missing", async () => {
    resetGuestStoreForTests({ memory: true });
    await markComplete({ itemType: "task", itemId: "p/t", xp: 10 });
    expect(await getXpTotal()).toBe(10);
  });
});

describe("reactive progress store", () => {
  it("loads, completes and reveals through the guest store", async () => {
    await markComplete({ itemType: "task", itemId: "p/before", xp: 10 });
    await useProgress.getState().load();
    expect(useProgress.getState().loaded).toBe(true);
    expect(useProgress.getState().completions[itemKey("task", "p/before")]).toBeDefined();
    await useProgress.getState().reveal("task", "p/next");
    expect(useProgress.getState().reveals[itemKey("task", "p/next")]).toBe(true);
    const result = await useProgress
      .getState()
      .complete({ itemType: "task", itemId: "p/next", xp: 5 });
    expect(result.completion.solutionRevealed).toBe(true);
    expect(useProgress.getState().sessionXp).toBe(5);
    expect(selectXpTotal(useProgress.getState())).toBe(15);
    // Loading again does not reset anything.
    await useProgress.getState().load();
    expect(selectXpTotal(useProgress.getState())).toBe(15);
  });

  it("halves task XP when the solution was revealed", () => {
    expect(taskXp(false)).toBe(10);
    expect(taskXp(true)).toBe(5);
    expect(taskXp(true, 25)).toBe(12);
    expect(XP).toMatchObject({ task: 10, lesson: 50, project: 200, quizAnswer: 5, reviewCard: 2 });
    expect(XP.challenge).toEqual({ easy: 20, medium: 40, hard: 80 });
  });
});
