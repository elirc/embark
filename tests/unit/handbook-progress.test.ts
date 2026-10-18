/**
 * Handbook reading progress (lib/handbook/progress*.ts) and exercise worksheets
 * (lib/handbook/worksheet.ts): the stored format and its parser, the import merge rules, the
 * browser-local store (immediate and debounced writes, flush on pagehide and hidden, quota
 * errors, another tab's write parsed once), export and import, the dashboard's chapter count,
 * and worksheet keys that survive whitespace changes.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HANDBOOK_WRITE_DELAY_MS,
  exportHandbookData,
  handbookActions,
  importHandbookData,
  resetHandbookCache,
  useHandbookProgress,
} from "@/lib/handbook/progress";
import {
  HANDBOOK_STORAGE_KEY,
  HandbookDataError,
  chapterProgress,
  emptyHandbookData,
  emptyWorksheet,
  mergeHandbookData,
  parseHandbookData,
  worksheetTotals,
  type HandbookOutlineEntry,
  type HandbookProgressData,
} from "@/lib/handbook/progress-data";
import { splitWorksheet, tableCells, worksheetKey } from "@/lib/handbook/worksheet";

const CHAPTER = "08-system-design/01-approaching-a-design";
const EXERCISE = "07-practice/01-bisect-a-regression";

const stored = (): HandbookProgressData =>
  JSON.parse(localStorage.getItem(HANDBOOK_STORAGE_KEY) ?? "null") as HandbookProgressData;

describe("parseHandbookData", () => {
  it("keeps valid entries and drops anything malformed", () => {
    const data = parseHandbookData({
      version: 1,
      read: {
        [CHAPTER]: "2026-10-01T10:00:00.000Z",
        "../escape": "2026-10-01T10:00:00.000Z",
        "Bad Slug": "2026-10-01T10:00:00.000Z",
        "01-foundations/02-the-debugging-method": "not a date",
      },
      worksheets: {
        [EXERCISE]: {
          checks: { abc123: true, "BAD KEY": true, def456: "yes" },
          scores: { abc123: 2, def456: 3, ghi789: 0 },
          reflections: { abc123: "An answer", def456: 42, empty1: "" },
          notes: "Notes",
          updatedAt: "2026-10-02T00:00:00Z",
          extra: "ignored",
        },
        "not a slug!": { checks: {} },
      },
      lastVisited: { slug: CHAPTER, title: "Approaching a system design", at: "2026-10-03" },
      unknown: true,
    });
    expect(data.read).toEqual({ [CHAPTER]: "2026-10-01T10:00:00.000Z" });
    expect(Object.keys(data.worksheets)).toEqual([EXERCISE]);
    expect(data.worksheets[EXERCISE]).toEqual({
      checks: { abc123: true },
      scores: { abc123: 2, ghi789: 0 },
      reflections: { abc123: "An answer" },
      notes: "Notes",
      updatedAt: "2026-10-02T00:00:00.000Z",
    });
    expect(data.lastVisited).toEqual({
      slug: CHAPTER,
      title: "Approaching a system design",
      at: "2026-10-03T00:00:00.000Z",
    });
  });

  it("refuses files that are not handbook data or come from a newer version", () => {
    expect(() => parseHandbookData([])).toThrow(HandbookDataError);
    expect(() => parseHandbookData({ version: 0 })).toThrow("not a handbook data file");
    expect(() => parseHandbookData({ version: 2 })).toThrow("newer version");
  });
});

describe("mergeHandbookData", () => {
  const local: HandbookProgressData = {
    version: 1,
    read: { a: "2026-10-05T00:00:00.000Z", b: "2026-10-01T00:00:00.000Z" },
    worksheets: {
      [EXERCISE]: {
        checks: { k1: false, k2: true },
        scores: { r1: 1 },
        reflections: { q1: "local answer" },
        notes: "local notes",
        updatedAt: "2026-10-05T00:00:00.000Z",
      },
    },
    lastVisited: { slug: "a", title: "A", at: "2026-10-05T00:00:00.000Z" },
  };
  const incoming: HandbookProgressData = {
    version: 1,
    read: {
      a: "2026-10-01T00:00:00.000Z",
      b: "2026-10-09T00:00:00.000Z",
      c: "2026-10-02T00:00:00.000Z",
    },
    worksheets: {
      [EXERCISE]: {
        checks: { k1: true, k3: true },
        scores: { r1: 2, r2: 0 },
        reflections: { q1: "imported answer", q2: "imported only" },
        notes: "imported notes",
        updatedAt: "2026-10-09T00:00:00.000Z",
      },
      "07-practice/02-error-explanation-engine": emptyWorksheet("2026-10-09T00:00:00.000Z"),
    },
    lastVisited: { slug: "c", title: "C", at: "2026-10-09T00:00:00.000Z" },
  };

  it("unions read pages and keeps the newer read date", () => {
    const merged = mergeHandbookData(local, incoming);
    expect(merged.read).toEqual({
      a: "2026-10-05T00:00:00.000Z",
      b: "2026-10-09T00:00:00.000Z",
      c: "2026-10-02T00:00:00.000Z",
    });
  });

  it("keeps local worksheet answers on conflict and adds the imported ones", () => {
    const sheet = mergeHandbookData(local, incoming).worksheets[EXERCISE]!;
    expect(sheet.checks).toEqual({ k1: false, k2: true, k3: true });
    expect(sheet.scores).toEqual({ r1: 1, r2: 0 });
    expect(sheet.reflections).toEqual({ q1: "local answer", q2: "imported only" });
    expect(sheet.notes).toBe("local notes");
    expect(sheet.updatedAt).toBe("2026-10-09T00:00:00.000Z");
    const empty = { ...local.worksheets[EXERCISE]!, notes: "  " };
    expect(
      mergeHandbookData({ ...local, worksheets: { [EXERCISE]: empty } }, incoming).worksheets[
        EXERCISE
      ]!.notes,
    ).toBe("imported notes");
  });

  it("adds worksheets only the import has and keeps the newer last visit", () => {
    const merged = mergeHandbookData(local, incoming);
    expect(Object.keys(merged.worksheets)).toHaveLength(2);
    expect(merged.lastVisited?.slug).toBe("c");
    expect(mergeHandbookData(incoming, local).lastVisited?.slug).toBe("c");
    expect(mergeHandbookData(local, emptyHandbookData()).lastVisited?.slug).toBe("a");
  });
});

describe("the handbook store", () => {
  beforeEach(() => {
    localStorage.clear();
    resetHandbookCache();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("marks pages read and unread, writing at once, and survives a reload", () => {
    const { result } = renderHook(() => useHandbookProgress());
    expect(result.current.ready).toBe(true);
    act(() => result.current.markRead(CHAPTER, "2026-10-17T09:00:00.000Z"));
    expect(result.current.data.read[CHAPTER]).toBe("2026-10-17T09:00:00.000Z");
    expect(stored().read[CHAPTER]).toBe("2026-10-17T09:00:00.000Z");
    // Marking again keeps the first date.
    act(() => result.current.markRead(CHAPTER, "2026-10-18T09:00:00.000Z"));
    expect(stored().read[CHAPTER]).toBe("2026-10-17T09:00:00.000Z");

    resetHandbookCache();
    const reloaded = renderHook(() => useHandbookProgress((s) => s.data.read[CHAPTER]));
    expect(reloaded.result.current).toBe("2026-10-17T09:00:00.000Z");

    act(() => handbookActions.markUnread(CHAPTER));
    expect(reloaded.result.current).toBeUndefined();
    expect(stored().read).toEqual({});
  });

  it("ignores invalid slugs and worksheet keys", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => {
      result.current.markRead("../etc/passwd");
      result.current.setCheck(EXERCISE, "NOT A KEY", true);
    });
    expect(result.current.data.read).toEqual({});
    expect(result.current.data.worksheets).toEqual({});
  });

  it("stores checklist items and rubric scores at once, and clears a score", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => {
      result.current.setCheck(EXERCISE, "k1", true);
      result.current.setScore(EXERCISE, "r1", 2);
      result.current.setScore(EXERCISE, "r2", 0);
    });
    expect(stored().worksheets[EXERCISE]).toMatchObject({
      checks: { k1: true },
      scores: { r1: 2, r2: 0 },
    });
    act(() => result.current.setScore(EXERCISE, "r1", null));
    expect(stored().worksheets[EXERCISE]!.scores).toEqual({ r2: 0 });
    expect(
      worksheetTotals(result.current.data.worksheets[EXERCISE], {
        checks: ["k1", "k2"],
        rows: ["r1", "r2", "r3"],
      }),
    ).toEqual({ checked: 1, checkTotal: 2, score: 0, scored: 1, rowTotal: 3, maxScore: 6 });
  });

  it("debounces typing and flushes it on pagehide and when the page is hidden", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useHandbookProgress());
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    act(() => {
      for (const text of ["M", "My", "My answer"])
        result.current.setReflection(EXERCISE, "q1", text);
    });
    expect(result.current.data.worksheets[EXERCISE]!.reflections.q1).toBe("My answer");
    expect(setItem).not.toHaveBeenCalled();
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(stored().worksheets[EXERCISE]!.reflections.q1).toBe("My answer");
    // Nothing is left for the timer.
    act(() => vi.advanceTimersByTime(HANDBOOK_WRITE_DELAY_MS));
    expect(setItem).toHaveBeenCalledTimes(1);

    act(() => result.current.setNotes(EXERCISE, "Later"));
    act(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    expect(stored().worksheets[EXERCISE]!.notes).toBe("Later");

    act(() => result.current.visit(CHAPTER, "Approaching a system design"));
    expect(stored().lastVisited).toBeNull();
    act(() => vi.advanceTimersByTime(HANDBOOK_WRITE_DELAY_MS));
    expect(stored().lastVisited).toMatchObject({
      slug: CHAPTER,
      title: "Approaching a system design",
    });
  });

  it("an empty answer removes the reflection", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => result.current.setReflection(EXERCISE, "q1", "Draft"));
    act(() => result.current.setReflection(EXERCISE, "q1", ""));
    act(() => result.current.flush());
    expect(stored().worksheets[EXERCISE]!.reflections).toEqual({});
  });

  it("keeps changes in memory and reports a refused write (quota)", () => {
    const { result } = renderHook(() => useHandbookProgress());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current.markRead(CHAPTER));
    expect(result.current.storageError).toBe(true);
    expect(result.current.data.read[CHAPTER]).toBeTruthy();
  });

  it("reports a refused debounced write and keeps the typed text", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => result.current.setNotes(EXERCISE, "Still here"));
    expect(result.current.storageError).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(result.current.storageError).toBe(true);
    expect(result.current.data.worksheets[EXERCISE]!.notes).toBe("Still here");
  });

  it("starts clean when the stored JSON is unreadable, without reporting a storage failure", () => {
    localStorage.setItem(HANDBOOK_STORAGE_KEY, "{not json");
    const { result } = renderHook(() => useHandbookProgress());
    expect(result.current.storageError).toBe(false);
    expect(result.current.data.read).toEqual({});
  });

  it("parses another tab's write once for every subscriber and keeps unsaved typing", () => {
    const hooks = Array.from({ length: 4 }, () => renderHook(() => useHandbookProgress()));
    act(() => hooks[0]!.result.current.setNotes(EXERCISE, "typed here"));
    const other = { ...emptyHandbookData(), read: { [CHAPTER]: "2026-10-17T00:00:00.000Z" } };
    localStorage.setItem(HANDBOOK_STORAGE_KEY, JSON.stringify(other));
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    const parse = vi.spyOn(JSON, "parse");
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: HANDBOOK_STORAGE_KEY, newValue: JSON.stringify(other) }),
      );
    });
    expect(getItem).toHaveBeenCalledTimes(1);
    expect(parse).toHaveBeenCalledTimes(1);
    for (const hook of hooks) {
      expect(hook.result.current.data.read[CHAPTER]).toBe("2026-10-17T00:00:00.000Z");
      expect(hook.result.current.data.worksheets[EXERCISE]!.notes).toBe("typed here");
    }
  });

  it("follows another tab's write made while nothing is mounted, and keeps it on the next write", () => {
    // Tab A leaves the handbook (client-side) for a page without handbook parts...
    const first = renderHook(() => useHandbookProgress());
    act(() => first.result.current.markRead(CHAPTER, "2026-10-17T00:00:00.000Z"));
    first.unmount();
    // ...tab B marks another chapter as read...
    const other = {
      ...emptyHandbookData(),
      read: { [CHAPTER]: "2026-10-17T00:00:00.000Z", "a/two": "2026-10-17T01:00:00.000Z" },
    };
    localStorage.setItem(HANDBOOK_STORAGE_KEY, JSON.stringify(other));
    window.dispatchEvent(new StorageEvent("storage", { key: HANDBOOK_STORAGE_KEY }));
    // ...and tab A comes back: it shows B's change, and its own next write keeps it.
    const again = renderHook(() => useHandbookProgress((s) => s.data.read));
    expect(again.result.current["a/two"]).toBe("2026-10-17T01:00:00.000Z");
    act(() => handbookActions.markRead("a/three"));
    expect(Object.keys(stored().read).sort()).toEqual([CHAPTER, "a/three", "a/two"].sort());
  });

  it("replays a refused write over another tab's update and retries it", () => {
    const { result } = renderHook(() => useHandbookProgress());
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => {
      result.current.markRead(CHAPTER, "2026-10-17T00:00:00.000Z");
      result.current.setNotes(EXERCISE, "typed while full");
      result.current.flush();
    });
    expect(result.current.storageError).toBe(true);
    setItem.mockRestore();
    // Another tab frees space and writes.
    const other = { ...emptyHandbookData(), read: { "a/two": "2026-10-17T01:00:00.000Z" } };
    localStorage.setItem(HANDBOOK_STORAGE_KEY, JSON.stringify(other));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: HANDBOOK_STORAGE_KEY }));
    });
    expect(result.current.data.read[CHAPTER]).toBe("2026-10-17T00:00:00.000Z");
    expect(result.current.data.read["a/two"]).toBe("2026-10-17T01:00:00.000Z");
    expect(result.current.data.worksheets[EXERCISE]!.notes).toBe("typed while full");
    // The next flush writes it all.
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(result.current.storageError).toBe(false);
    expect(Object.keys(stored().read).sort()).toEqual([CHAPTER, "a/two"].sort());
    expect(stored().worksheets[EXERCISE]!.notes).toBe("typed while full");
  });

  it("ignores other keys and follows a cleared storage", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => result.current.markRead(CHAPTER));
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: "hoist-studio" })));
    expect(result.current.data.read[CHAPTER]).toBeTruthy();
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(result.current.data.read).toEqual({});
  });

  it("exports pending typing and imports by merging", () => {
    const { result } = renderHook(() => useHandbookProgress());
    act(() => {
      result.current.markRead(CHAPTER, "2026-10-10T00:00:00.000Z");
      result.current.setReflection(EXERCISE, "q1", "exported answer");
    });
    const json = exportHandbookData();
    const exported = JSON.parse(json) as HandbookProgressData & { exportedAt: string };
    expect(exported.version).toBe(1);
    expect(exported.worksheets[EXERCISE]!.reflections.q1).toBe("exported answer");
    expect(exported.exportedAt).toMatch(/^\d{4}-/);

    // Another browser: its own answer to q1 wins; the read page arrives.
    localStorage.clear();
    resetHandbookCache();
    const other = renderHook(() => useHandbookProgress());
    act(() => other.result.current.setReflection(EXERCISE, "q1", "mine"));
    let counts: { read: number; worksheets: number } | undefined;
    act(() => {
      counts = importHandbookData(json);
    });
    expect(counts).toEqual({ read: 1, worksheets: 1 });
    expect(other.result.current.data.read[CHAPTER]).toBe("2026-10-10T00:00:00.000Z");
    expect(other.result.current.data.worksheets[EXERCISE]!.reflections.q1).toBe("mine");
    expect(stored().worksheets[EXERCISE]!.reflections.q1).toBe("mine");
  });

  it("refuses unreadable, foreign and oversized imports with a message", () => {
    renderHook(() => useHandbookProgress());
    expect(() => importHandbookData("{oops")).toThrow("not a readable JSON file");
    expect(() => importHandbookData(JSON.stringify({ version: 1, kind: "studio" }))).not.toThrow();
    expect(() => importHandbookData(JSON.stringify({ notes: {} }))).toThrow(
      "not a handbook data file",
    );
    expect(() => importHandbookData(" ".repeat(4 * 1024 * 1024 + 1))).toThrow("too large");
  });
});

describe("chapterProgress", () => {
  const entry = (slug: string, kind: HandbookOutlineEntry["kind"] = "chapter") => ({
    slug,
    title: slug.toUpperCase(),
    href: `/handbook/${slug}`,
    kind,
  });
  const outline = [
    entry("a"),
    entry("b"),
    entry("x", "exercise"),
    entry("c"),
    entry("t", "template"),
  ];

  it("counts chapters only and continues after the last page visited", () => {
    const read = { a: "2026-10-01T00:00:00.000Z", t: "2026-10-01T00:00:00.000Z" };
    expect(chapterProgress(outline, read, null)).toMatchObject({
      read: 1,
      total: 3,
      next: { slug: "b" },
    });
    const visitedX = { slug: "x", title: "X", at: "2026-10-02T00:00:00.000Z" };
    expect(chapterProgress(outline, read, visitedX).next?.slug).toBe("c");
    const visitedB = { slug: "b", title: "B", at: "2026-10-02T00:00:00.000Z" };
    expect(chapterProgress(outline, read, visitedB).next?.slug).toBe("b");
    // After the last chapter, wrap to the first unread one.
    const visitedT = { slug: "t", title: "T", at: "2026-10-02T00:00:00.000Z" };
    expect(chapterProgress(outline, read, visitedT).next?.slug).toBe("b");
  });

  it("has nothing next when every chapter is read", () => {
    const at = "2026-10-01T00:00:00.000Z";
    expect(chapterProgress(outline, { a: at, b: at, c: at }, null)).toEqual({
      read: 3,
      total: 3,
      next: null,
    });
  });
});

describe("worksheets", () => {
  const EXERCISE_BODY = `## Goal

Find the commit.

## Steps

### Steps

Do it.

## Acceptance criteria

Check each one honestly.

- [ ] The repository has at least 20 commits and a tag marking the known good commit.
- [ ] \`git bisect run\` finishes without manual answers
  and names exactly one commit.
- [ ] Your note names the faulty line.

## Stretch goals

- Rewrite the check in TypeScript.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Test script correctness | Exit codes wrong | Good, bad and skip distinguished | Script isolated, \`a \\| b\` explained |
| Write-up | Missing | Names commit and line | Explains root cause |

## Reflection questions

1. Your check passed on the good commit. How do you know it could fail at all?
2. When would bisecting be the wrong first move?

Back to the [practice set](README.md).
`;

  it("keys survive whitespace, wrapping and emphasis changes", () => {
    const key = worksheetKey(
      "`git bisect run` finishes without manual answers and names exactly one commit.",
    );
    expect(
      worksheetKey(
        "`git bisect run`   finishes without manual answers\n  and names exactly one commit.",
      ),
    ).toBe(key);
    expect(
      worksheetKey(
        "  `git bisect run` finishes **without** manual answers and names exactly one commit. ",
      ),
    ).toBe(key);
    expect(
      worksheetKey("`git bisect run` finishes without manual answers and names two commits."),
    ).not.toBe(key);
    expect(key).toMatch(/^[a-z0-9]{1,16}$/);
  });

  it("splits an exercise into Markdown and worksheet segments", () => {
    const split = splitWorksheet(EXERCISE_BODY)!;
    expect(split.segments.map((s) => s.type)).toEqual([
      "markdown",
      "checklist",
      "markdown",
      "rubric",
      "reflections",
    ]);
    const checklist = split.segments[1]!;
    if (checklist.type !== "checklist") throw new Error("expected the checklist");
    expect(checklist.heading).toEqual({ text: "Acceptance criteria", id: "acceptance-criteria" });
    expect(checklist.before).toBe("Check each one honestly.");
    expect(checklist.items).toHaveLength(3);
    expect(checklist.items[1]!.markdown).toBe(
      "`git bisect run` finishes without manual answers\nand names exactly one commit.",
    );
    expect(checklist.items[1]!.key).toBe(
      worksheetKey(
        "`git bisect run` finishes without manual answers and names exactly one commit.",
      ),
    );

    const rubric = split.segments[3]!;
    if (rubric.type !== "rubric") throw new Error("expected the rubric");
    expect(rubric.levels.map((l) => [l.score, l.label])).toEqual([
      [0, "not yet"],
      [1, "working"],
      [2, "senior"],
    ]);
    expect(rubric.rows.map((r) => r.criterion)).toEqual(["Test script correctness", "Write-up"]);
    expect(rubric.rows[0]!.cells[2]!.markdown).toBe("Script isolated, `a | b` explained");

    const reflections = split.segments[4]!;
    if (reflections.type !== "reflections") throw new Error("expected the reflections");
    expect(reflections.questions.map((q) => q.text)).toEqual([
      "Your check passed on the good commit. How do you know it could fail at all?",
      "When would bisecting be the wrong first move?",
    ]);
    expect(reflections.after).toBe("Back to the [practice set](README.md).");
    expect(split.keys.checks).toHaveLength(3);
    expect(split.keys.rows).toHaveLength(2);
    expect(split.keys.questions).toHaveLength(2);
    expect(split.anchors).toEqual({
      checklist: "acceptance-criteria",
      rubric: "self-review-rubric",
      reflections: "reflection-questions",
    });
  });

  it("keeps the same keys when the Markdown is re-wrapped", () => {
    const rewrapped = EXERCISE_BODY.replace(
      "- [ ] The repository has at least 20 commits and a tag marking the known good commit.",
      "- [ ]   The repository has at least 20 commits\n      and a tag marking the known good commit.",
    ).replace("| Write-up | Missing |", "|   Write-up   | Missing |");
    expect(splitWorksheet(rewrapped)!.keys).toEqual(splitWorksheet(EXERCISE_BODY)!.keys);
  });

  it("gives repeated items distinct keys", () => {
    const split = splitWorksheet("## Acceptance criteria\n\n- [ ] Same\n- [ ] Same\n")!;
    const [a, b] = split.keys.checks;
    expect(b).toBe(`${a}-2`);
  });

  it("returns null without worksheet sections, or when a cut would change a heading id", () => {
    expect(splitWorksheet("## Goal\n\nText.\n")).toBeNull();
    // "Notes" appears before and after the cut: rendered alone, the second would lose its "-1".
    const clash = "## Notes\n\nA.\n\n## Acceptance criteria\n\n- [ ] One\n\n## Notes\n\nB.\n";
    expect(splitWorksheet(clash)).toBeNull();
  });

  it("splits table rows at unescaped pipes only", () => {
    expect(tableCells("| a | b \\| c | `d` |")).toEqual(["a", "b | c", "`d`"]);
  });
});
