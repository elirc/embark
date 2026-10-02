/**
 * Guest → account merge (SPEC 5.16): the rules, and property-style checks over many seeded
 * random snapshots that the merge is commutative, associative and idempotent.
 */
import { describe, expect, it } from "vitest";
import {
  activitySources,
  emptyProgress,
  LEGACY_SOURCE,
  MAX_MINUTES_PER_DAY,
  mergeAll,
  mergeProgress,
  mergeSavedCode,
  progressOf,
} from "@/lib/progress/merge";
import type { ItemType, ProgressData, SavedCode } from "@/lib/progress/types";

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomProgress(seed: number): ProgressData {
  const r = rng(seed);
  const int = (n: number) => Math.floor(r() * n);
  const pick = <T>(xs: readonly T[]) => xs[int(xs.length)]!;
  const types: ItemType[] = ["task", "exercise", "lesson", "quiz", "project", "challenge"];
  const data = emptyProgress();
  for (let i = int(8); i > 0; i--) {
    data.completions.push({
      itemType: pick(types),
      itemId: `item-${int(5)}`,
      xp: pick([0, 5, 10, 50]),
      solutionRevealed: r() < 0.3,
      completedAt: 1000 + int(5) * 100,
    });
  }
  for (let i = int(4); i > 0; i--) {
    data.reveals.push({
      itemType: pick(types),
      itemId: `item-${int(5)}`,
      revealedAt: 500 + int(4),
    });
  }
  for (let i = int(4); i > 0; i--) {
    const files: Record<string, string> = {};
    const fileUpdatedAt: Record<string, number> = {};
    for (const path of ["main.js", "util.js", "index.html"]) {
      if (r() < 0.6) {
        files[path] = pick(["a", "bb", "ccc", "b", "a2"]);
        if (r() < 0.8) fileUpdatedAt[path] = 100 + int(3);
      }
    }
    data.savedCode.push({
      scope: pick(["project", "exercise"] as const),
      scopeId: `s-${int(3)}`,
      files,
      updatedAt: 100 + int(4),
      fileUpdatedAt,
      ...(r() < 0.5 ? { stepId: pick(["one", "two", "three"]) } : {}),
      ...(r() < 0.3 ? { name: pick(["x", "y"]) } : {}),
    });
  }
  for (let i = int(4); i > 0; i--) {
    const day = `2026-0${1 + int(2)}-1${int(3)}`;
    if (r() < 0.3) {
      data.activity.push({
        day,
        minutes: int(30),
        xp: int(60),
        ...(r() < 0.5 ? { items: int(3) } : {}),
      });
    } else {
      const sources: Record<string, { minutes: number; xp: number; items: number }> = {};
      for (const device of ["dev-a", "dev-b", "dev-c"]) {
        if (r() < 0.5) sources[device] = { minutes: int(900), xp: int(100), items: int(4) };
      }
      data.activity.push({ day, minutes: 0, xp: 0, sources });
    }
  }
  for (let i = int(4); i > 0; i--) {
    data.reviewCards.push({
      cardId: `t/l/q${int(3)}`,
      lessonId: "t/l",
      kind: pick(["quiz", "predict"] as const),
      box: 1 + int(5),
      dueOn: `2026-03-0${1 + int(5)}`,
      ...(r() < 0.6 ? { lastResult: pick(["correct", "wrong"] as const) } : {}),
      ...(r() < 0.6 ? { lastReviewedAt: 10 + int(3) } : {}),
    });
  }
  for (let i = int(3); i > 0; i--) {
    data.achievements.push({
      achievementId: pick(["first-task", "first-lesson", "xp-1000"]),
      earnedAt: int(4),
    });
  }
  return data;
}

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe("merge properties", () => {
  it("is commutative: merge(a, b) equals merge(b, a)", () => {
    for (const seed of SEEDS) {
      const a = randomProgress(seed);
      const b = randomProgress(seed * 7919);
      expect(mergeProgress(a, b), `seed ${seed}`).toEqual(mergeProgress(b, a));
    }
  });

  it("is idempotent: merging a copy with itself (or with a merge it is part of) changes nothing", () => {
    for (const seed of SEEDS) {
      const a = randomProgress(seed);
      const b = randomProgress(seed + 1000);
      const ab = mergeProgress(a, b);
      expect(mergeProgress(ab, ab), `seed ${seed}`).toEqual(ab);
      expect(mergeProgress(ab, b), `seed ${seed}`).toEqual(ab);
      expect(mergeProgress(a, a), `seed ${seed}`).toEqual(mergeProgress(a, emptyProgress()));
    }
  });

  it("is associative, so the order devices sync in does not matter", () => {
    for (const seed of SEEDS.slice(0, 120)) {
      const [a, b, c] = [randomProgress(seed), randomProgress(seed + 1), randomProgress(seed + 2)];
      const left = mergeProgress(mergeProgress(a, b), c);
      expect(mergeProgress(a, mergeProgress(b, c)), `seed ${seed}`).toEqual(left);
      expect(mergeAll(c, a, b), `seed ${seed}`).toEqual(left);
    }
  });

  it("merges a duplicated key inside one copy like two copies", () => {
    const a = randomProgress(42);
    const doubled = { ...a, completions: [...a.completions, ...a.completions] };
    expect(mergeProgress(doubled, emptyProgress())).toEqual(mergeProgress(a, emptyProgress()));
  });
});

describe("merge rules", () => {
  const base = (patch: Partial<ProgressData>): ProgressData => ({ ...emptyProgress(), ...patch });

  it("unions completions, keeps the highest XP and earliest time, and ORs reveals", () => {
    const guest = base({
      completions: [
        { itemType: "task", itemId: "p/a", xp: 5, solutionRevealed: true, completedAt: 300 },
        { itemType: "lesson", itemId: "t/l", xp: 50, solutionRevealed: false, completedAt: 100 },
      ],
      reveals: [{ itemType: "exercise", itemId: "t/l/e", revealedAt: 50 }],
    });
    const account = base({
      completions: [
        { itemType: "task", itemId: "p/a", xp: 10, solutionRevealed: false, completedAt: 200 },
        { itemType: "exercise", itemId: "t/l/e", xp: 10, solutionRevealed: false, completedAt: 90 },
      ],
    });
    const merged = mergeProgress(guest, account);
    expect(merged.completions).toEqual([
      { itemType: "exercise", itemId: "t/l/e", xp: 10, solutionRevealed: true, completedAt: 90 },
      { itemType: "lesson", itemId: "t/l", xp: 50, solutionRevealed: false, completedAt: 100 },
      { itemType: "task", itemId: "p/a", xp: 10, solutionRevealed: true, completedAt: 200 },
    ]);
    expect(merged.reveals).toEqual([{ itemType: "exercise", itemId: "t/l/e", revealedAt: 50 }]);
  });

  it("keeps the most recently edited copy of each file", () => {
    const device: SavedCode = {
      scope: "project",
      scopeId: "map",
      files: { "main.js": "device main", "util.js": "device util" },
      updatedAt: 300,
      fileUpdatedAt: { "main.js": 300, "util.js": 100 },
      stepId: "three",
    };
    const server: SavedCode = {
      scope: "project",
      scopeId: "map",
      files: { "main.js": "server main", "util.js": "server util", "extra.js": "x" },
      updatedAt: 200,
      fileUpdatedAt: { "main.js": 150, "util.js": 200, "extra.js": 50 },
      stepId: "two",
    };
    const merged = mergeSavedCode(device, server);
    expect(merged.files).toEqual({
      "extra.js": "x",
      "main.js": "device main",
      "util.js": "server util",
    });
    expect(merged.fileUpdatedAt).toEqual({ "extra.js": 50, "main.js": 300, "util.js": 200 });
    expect(merged.updatedAt).toBe(300);
    expect(merged.stepId).toBe("three");
    expect(mergeSavedCode(server, device)).toEqual(merged);
  });

  it("breaks timestamp ties by the longer text, then the greater text", () => {
    const make = (text: string, step?: string): SavedCode => ({
      scope: "exercise",
      scopeId: "t/l/e",
      files: { "main.js": text },
      updatedAt: 10,
      fileUpdatedAt: { "main.js": 10 },
      ...(step ? { stepId: step } : {}),
    });
    expect(mergeSavedCode(make("ab"), make("abc")).files["main.js"]).toBe("abc");
    expect(mergeSavedCode(make("abd"), make("abc")).files["main.js"]).toBe("abd");
    expect(mergeSavedCode(make("abc", "a"), make("abc", "b")).stepId).toBe("b");
    // A file without a per-file time uses the row's updatedAt.
    const legacy = { ...make("old"), fileUpdatedAt: {}, updatedAt: 5 };
    expect(mergeSavedCode(legacy, make("new")).files["main.js"]).toBe("new");
  });

  it("adds activity across devices, takes the larger counter per device and caps minutes", () => {
    const guest = base({
      activity: [
        {
          day: "2026-03-01",
          minutes: 20,
          xp: 30,
          items: 2,
          sources: { phone: { minutes: 20, xp: 30, items: 2 } },
        },
      ],
    });
    const account = base({
      activity: [
        {
          day: "2026-03-01",
          minutes: 25,
          xp: 40,
          items: 3,
          sources: {
            laptop: { minutes: 15, xp: 20, items: 1 },
            phone: { minutes: 10, xp: 20, items: 2 },
          },
        },
      ],
    });
    const [day] = mergeProgress(guest, account).activity;
    expect(day).toMatchObject({ day: "2026-03-01", minutes: 35, xp: 50, items: 3 });
    expect(day!.sources).toEqual({
      laptop: { minutes: 15, xp: 20, items: 1 },
      phone: { minutes: 20, xp: 30, items: 2 },
    });
    const huge = base({
      activity: [
        {
          day: "2026-03-02",
          minutes: 0,
          xp: 0,
          sources: { a: { minutes: 1000, xp: 0, items: 0 }, b: { minutes: 1000, xp: 0, items: 0 } },
        },
      ],
    });
    expect(mergeProgress(huge, emptyProgress()).activity[0]!.minutes).toBe(MAX_MINUTES_PER_DAY);
    // A pre-milestone-6 row is one legacy device.
    expect(activitySources({ day: "2026-03-03", minutes: 4, xp: 10 })).toEqual({
      [LEGACY_SOURCE]: { minutes: 4, xp: 10, items: 1 },
    });
  });

  it("keeps the most recently answered review card, then the higher box and later day", () => {
    const card = { cardId: "t/l/q1", lessonId: "t/l", kind: "quiz" as const };
    const answeredWrongLater = {
      ...card,
      box: 1,
      dueOn: "2026-03-02",
      lastResult: "wrong" as const,
      lastReviewedAt: 20,
    };
    const higherButOlder = {
      ...card,
      box: 4,
      dueOn: "2026-03-20",
      lastResult: "correct" as const,
      lastReviewedAt: 10,
    };
    expect(
      mergeProgress(
        base({ reviewCards: [answeredWrongLater] }),
        base({ reviewCards: [higherButOlder] }),
      ).reviewCards,
    ).toEqual([answeredWrongLater]);
    const fresh1 = { ...card, box: 1, dueOn: "2026-03-02" };
    const fresh2 = { ...card, box: 1, dueOn: "2026-03-05" };
    expect(
      mergeProgress(base({ reviewCards: [fresh1] }), base({ reviewCards: [fresh2] })).reviewCards,
    ).toEqual([fresh2]);
    const boxed = { ...card, box: 2, dueOn: "2026-03-01" };
    expect(
      mergeProgress(base({ reviewCards: [fresh2] }), base({ reviewCards: [boxed] })).reviewCards,
    ).toEqual([boxed]);
  });

  it("unions achievements with the earliest time and drops device-only fields", () => {
    const a = base({ achievements: [{ achievementId: "first-task", earnedAt: 9 }] });
    const b = base({
      achievements: [
        { achievementId: "first-task", earnedAt: 3 },
        { achievementId: "xp-1000", earnedAt: 5 },
      ],
    });
    expect(mergeProgress(a, b).achievements).toEqual([
      { achievementId: "first-task", earnedAt: 3 },
      { achievementId: "xp-1000", earnedAt: 5 },
    ]);
    const snapshot = { ...a, localUserId: "x", storage: { k: { a: "1" } } };
    expect(progressOf(snapshot)).toEqual(a);
    expect(progressOf({} as ProgressData)).toEqual(emptyProgress());
  });
});
