import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  EMPTY_STUDIO,
  MAX_ATTEMPTS,
  MAX_SAVED_CONCEPTS,
  STUDIO_STORAGE_KEY,
  latestAttempts,
  mergeStudioData,
  modeStats,
  parseStudioData,
} from "@/lib/studio/data";
import { STUDIO_WRITE_DELAY_MS, resetStudioCache, useStudio } from "@/lib/studio/store";

describe("Studio persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    resetStudioCache();
  });

  it("persists goals, confidence, and ordered saved sessions through reload and removal", () => {
    const first = renderHook(() => useStudio());
    act(() => {
      first.result.current.setWeeklyGoal(24);
      first.result.current.setConfidence("closures", 1);
      first.result.current.savePreset("Practice", [
        { conceptId: "closures", modeId: "quiz" },
        { conceptId: "closures", modeId: "teach" },
      ]);
    });
    first.unmount();
    resetStudioCache();
    const next = renderHook(() => useStudio());
    expect(next.result.current.data.weeklyGoal).toBe(24);
    expect(next.result.current.data.confidence).toEqual({ closures: 1 });
    expect(next.result.current.data.presets[0]?.items.map((item) => item.modeId)).toEqual([
      "quiz",
      "teach",
    ]);
    act(() => next.result.current.removePreset(next.result.current.data.presets[0]!.id));
    expect(next.result.current.data.presets).toEqual([]);
    expect(next.result.current.data.confidence.closures).toBe(1);
  });

  it("opens older version 1 exports with empty collections and drafts", () => {
    const legacy = { ...EMPTY_STUDIO } as Record<string, unknown>;
    delete legacy.collections;
    delete legacy.drafts;
    expect(parseStudioData(legacy)).toMatchObject({ collections: [], drafts: {} });
  });

  it("keeps more than 1000 activity drafts through reload and saving a session", () => {
    const drafts = Object.fromEntries(
      Array.from({ length: 1200 }, (_, index) => [
        `concept-${index}:teach`,
        { text: `Draft ${index}`, checks: [] },
      ]),
    );
    localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify({ ...EMPTY_STUDIO, drafts }));
    const loaded = renderHook(() => useStudio());
    expect(Object.keys(loaded.result.current.data.drafts)).toHaveLength(1200);
    act(() =>
      loaded.result.current.savePreset("Keep drafts", [
        { conceptId: "concept-1199", modeId: "teach" },
      ]),
    );
    loaded.unmount();
    resetStudioCache();
    const next = renderHook(() => useStudio());
    expect(next.result.current.data.drafts["concept-1199:teach"]?.text).toBe("Draft 1199");
    expect(Object.keys(next.result.current.data.drafts)).toHaveLength(1200);
  });

  it("validates collection membership and draft fields without accepting arbitrary keys", () => {
    const parsed = parseStudioData({
      ...EMPTY_STUDIO,
      collections: [
        { id: "interview", name: "  Interview  ", conceptIds: ["closures", "closures", "../bad"] },
        { id: "interview", name: "duplicate", conceptIds: [] },
      ],
      drafts: {
        "closures:teach": { text: "a".repeat(11000), checks: [0, 0, -1, 16, "1", 2] },
        "closures:unknown": { text: "no" },
        "closures:teach:extra": { text: "no" },
      },
    });
    expect(parsed.collections).toEqual([
      { id: "interview", name: "Interview", conceptIds: ["closures"] },
    ]);
    expect(Object.keys(parsed.drafts)).toEqual(["closures:teach"]);
    expect(parsed.drafts["closures:teach"]?.text).toHaveLength(10000);
    expect(parsed.drafts["closures:teach"]?.checks).toEqual([0, 2]);
  });

  it("merges collection membership while retaining local names and draft work", () => {
    const local = parseStudioData({
      ...EMPTY_STUDIO,
      collections: [{ id: "mine", name: "My plan", conceptIds: ["a"] }],
      drafts: { "a:teach": { text: "my work", checks: [0] } },
    });
    const incoming = parseStudioData({
      ...EMPTY_STUDIO,
      collections: [{ id: "mine", name: "Other name", conceptIds: ["a", "b"] }],
      drafts: { "a:teach": { text: "other", checks: [] }, "b:build": { text: "", checks: [1] } },
    });
    const merged = mergeStudioData(local, incoming);
    expect(merged.collections).toEqual([{ id: "mine", name: "My plan", conceptIds: ["a", "b"] }]);
    expect(merged.drafts["a:teach"]?.text).toBe("my work");
    expect(merged.drafts["b:build"]?.checks).toEqual([1]);
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
  });

  it("persists collections and mode-specific drafts through a fresh load", () => {
    const first = renderHook(() => useStudio());
    let id = "";
    act(() => {
      id = first.result.current.createCollection("Interview");
      first.result.current.addCollectionConcepts(id, ["closures", "arrays", "arrays"]);
      first.result.current.toggleCollectionConcept(id, "arrays");
      first.result.current.setDraft("closures", "teach", { text: "My explanation", checks: [0] });
    });
    first.unmount();
    // Leaving the page flushes the debounced draft write, as a real reload would.
    window.dispatchEvent(new Event("pagehide"));
    resetStudioCache();
    const next = renderHook(() => useStudio());
    expect(next.result.current.data.collections[0]).toMatchObject({
      id,
      name: "Interview",
      conceptIds: ["closures"],
    });
    expect(next.result.current.data.drafts["closures:teach"]?.text).toBe("My explanation");
    act(() => next.result.current.removeCollection(id));
    expect(next.result.current.data.collections).toEqual([]);
    expect(next.result.current.data.drafts["closures:teach"]?.text).toBe("My explanation");
  });

  it("validates untrusted exports and bounds content without accepting unknown mode keys", () => {
    expect(() => parseStudioData({ version: 2 })).toThrow("version 1");
    const parsed = parseStudioData({
      ...EMPTY_STUDIO,
      bookmarks: ["closures", "closures", "../bad"],
      notes: { closures: "a".repeat(12000) },
      ratings: { quiz: "keep", unknown: "hide", recall: "wrong" },
      attempts: [{ conceptId: "closures", modeId: "quiz", outcome: "correct", at: "not a date" }],
      lastVisited: { conceptId: "closures", modeId: "unknown" },
    });
    expect(parsed.bookmarks).toEqual(["closures"]);
    expect(parsed.notes.closures).toHaveLength(10000);
    expect(parsed.ratings).toEqual({ quiz: "keep" });
    expect(parsed.attempts).toEqual([]);
    expect(parsed.lastVisited).toBeNull();
  });

  it("merges imports idempotently, preserving local notes and most recent history", () => {
    const old = parseStudioData({
      ...EMPTY_STUDIO,
      notes: { closures: "my words" },
      attempts: [
        { conceptId: "closures", modeId: "quiz", outcome: "incorrect", at: "2026-01-01T00:00:00Z" },
      ],
    });
    const incoming = parseStudioData({
      ...EMPTY_STUDIO,
      bookmarks: ["arrays"],
      notes: { closures: "other", arrays: "new" },
      attempts: [
        { conceptId: "closures", modeId: "quiz", outcome: "correct", at: "2026-01-02T00:00:00Z" },
      ],
    });
    const merged = mergeStudioData(old, incoming);
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
    expect(merged.notes).toEqual({ closures: "my words", arrays: "new" });
    expect(latestAttempts(merged)[0]?.outcome).toBe("correct");
    expect(modeStats(merged, "quiz")).toEqual({ tried: 1, complete: 1, accuracy: 100 });
  });

  it("keeps local notes when a full import reaches the storage limit", () => {
    const local = parseStudioData({ ...EMPTY_STUDIO, notes: { closures: "my note" } });
    const incoming = parseStudioData({
      ...EMPTY_STUDIO,
      notes: Object.fromEntries(
        Array.from({ length: MAX_SAVED_CONCEPTS }, (_, index) => [
          `concept-${index}`,
          `import ${index}`,
        ]),
      ),
    });
    const merged = mergeStudioData(local, incoming);
    expect(Object.keys(merged.notes)).toHaveLength(MAX_SAVED_CONCEPTS);
    expect(merged.notes.closures).toBe("my note");
    expect(merged.notes["concept-0"]).toBe("import 0");
    expect(merged.notes[`concept-${MAX_SAVED_CONCEPTS - 1}`]).toBeUndefined();
  });

  it("keeps local confidence ratings when a full import reaches the limit", () => {
    const local = parseStudioData({ ...EMPTY_STUDIO, confidence: { closures: 1, arrays: 3 } });
    const incoming = parseStudioData({
      ...EMPTY_STUDIO,
      confidence: {
        arrays: 1,
        ...Object.fromEntries(
          Array.from({ length: MAX_SAVED_CONCEPTS }, (_, index) => [`concept-${index}`, 2]),
        ),
      },
    });
    const merged = mergeStudioData(local, incoming);
    expect(Object.keys(merged.confidence)).toHaveLength(MAX_SAVED_CONCEPTS);
    expect(merged.confidence.closures).toBe(1);
    expect(merged.confidence.arrays).toBe(3);
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
  });

  it("does not call self-assessed completions automatically checked correct answers", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      attempts: [
        {
          conceptId: "closures",
          modeId: "teach",
          outcome: "completed",
          at: "2026-01-01T00:00:00Z",
        },
      ],
    });
    expect(modeStats(data, "teach")).toEqual({ tried: 1, complete: 1, accuracy: null });
  });

  it("caps history so repeated practice cannot grow browser storage forever", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      attempts: Array.from({ length: MAX_ATTEMPTS + 50 }, (_, i) => ({
        conceptId: "arrays",
        modeId: "quiz",
        outcome: "correct",
        at: new Date(i * 1000).toISOString(),
      })),
    });
    expect(data.attempts).toHaveLength(MAX_ATTEMPTS);
    expect(data.attempts[0]!.at).toBe(new Date(50000).toISOString());
  });

  it("preserves a recall revisit request without counting it as a checked answer or completion", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      attempts: [
        { conceptId: "closures", modeId: "recall", outcome: "revisit", at: "2026-01-01T00:00:00Z" },
      ],
    });
    expect(data.attempts[0]?.outcome).toBe("revisit");
    expect(modeStats(data, "recall")).toEqual({ tried: 1, complete: 0, accuracy: null });
  });

  it("persists notes, bookmarks, mode choices and outcomes across a fresh load", () => {
    const first = renderHook(() => useStudio());
    act(() => {
      first.result.current.setNote("closures", "Remember the lexical environment.");
      first.result.current.toggleBookmark("closures");
      first.result.current.setRating("quiz", "keep");
      first.result.current.recordAttempt("closures", "quiz", "correct");
    });
    first.unmount();
    resetStudioCache();
    const next = renderHook(() => useStudio());
    expect(next.result.current.data.notes.closures).toContain("lexical");
    expect(next.result.current.data.bookmarks).toEqual(["closures"]);
    expect(next.result.current.data.ratings.quiz).toBe("keep");
    expect(next.result.current.data.attempts).toHaveLength(1);
  });

  it("keeps in-memory work and reports storage failure instead of crashing", () => {
    const { result } = renderHook(() => useStudio());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    act(() => result.current.toggleBookmark("arrays"));
    expect(result.current.storageError).toBe(true);
    expect(result.current.data.bookmarks).toEqual(["arrays"]);
  });

  it("debounces typing writes and flushes a pending draft on pagehide", () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useStudio());
      const setItem = vi.spyOn(Storage.prototype, "setItem");
      act(() => {
        for (const text of ["M", "My", "My plan"])
          result.current.setDraft("closures", "teach", { text, checks: [] });
      });
      expect(result.current.data.drafts["closures:teach"]?.text).toBe("My plan");
      expect(setItem).not.toHaveBeenCalled();
      act(() => window.dispatchEvent(new Event("pagehide")));
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(
        JSON.parse(localStorage.getItem(STUDIO_STORAGE_KEY)!).drafts["closures:teach"].text,
      ).toBe("My plan");
      // Nothing is left to write when the debounce timer would have fired.
      act(() => vi.advanceTimersByTime(STUDIO_WRITE_DELAY_MS));
      expect(setItem).toHaveBeenCalledTimes(1);
      act(() => result.current.setNote("closures", "Later"));
      act(() => vi.advanceTimersByTime(STUDIO_WRITE_DELAY_MS));
      expect(JSON.parse(localStorage.getItem(STUDIO_STORAGE_KEY)!).notes.closures).toBe("Later");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a storage failure during a debounced flush and keeps the typed note", () => {
    const { result } = renderHook(() => useStudio());
    act(() => result.current.setNote("arrays", "Still here"));
    expect(result.current.storageError).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    expect(result.current.storageError).toBe(true);
    expect(result.current.data.notes.arrays).toBe("Still here");
  });

  it("parses another tab's write once for every subscriber and keeps unsaved typing", () => {
    const hooks = Array.from({ length: 4 }, () => renderHook(() => useStudio()));
    act(() => hooks[0]!.result.current.setNote("closures", "typed here"));
    localStorage.setItem(
      STUDIO_STORAGE_KEY,
      JSON.stringify({ ...EMPTY_STUDIO, bookmarks: ["arrays"] }),
    );
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    const parse = vi.spyOn(JSON, "parse");
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STUDIO_STORAGE_KEY,
          newValue: JSON.stringify({ ...EMPTY_STUDIO, bookmarks: ["arrays"] }),
        }),
      );
    });
    expect(getItem).toHaveBeenCalledTimes(1);
    expect(parse).toHaveBeenCalledTimes(1);
    for (const hook of hooks) {
      expect(hook.result.current.data.notes.closures).toBe("typed here");
      expect(hook.result.current.data.bookmarks).toEqual(["arrays"]);
    }
  });

  it("reacts to another tab updating or clearing the Studio key", () => {
    const { result } = renderHook(() => useStudio());
    act(() => {
      localStorage.setItem(
        STUDIO_STORAGE_KEY,
        JSON.stringify({ ...EMPTY_STUDIO, bookmarks: ["arrays"] }),
      );
      window.dispatchEvent(new StorageEvent("storage", { key: STUDIO_STORAGE_KEY }));
    });
    expect(result.current.data.bookmarks).toEqual(["arrays"]);
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(result.current.data.bookmarks).toEqual([]);
  });
});
