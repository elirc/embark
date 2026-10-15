// @vitest-environment node
/**
 * Server side of sync (SPEC 5.16, SPEC 7): merging snapshots and events into the tables,
 * day trust rules, settings, saved code and certificates — on an in-memory database with the
 * real migrations.
 */
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db/client";
import { activityDays, users } from "@/lib/db/schema";
import {
  getPublicCertificate,
  isCertificateId,
  listCertificates,
  maybeIssueCertificates,
  newCertificateId,
} from "@/lib/progress/certificates";
import type { ContentIndex } from "@/lib/progress/content-index";
import { emptyProgress, mergeProgress } from "@/lib/progress/merge";
import {
  applySync,
  CODE_DELETION_TTL_MS,
  deleteCodeRow,
  eventsToProgress,
  getCode,
  getCodeDeletion,
  getStoredSettings,
  listCodeDeletions,
  loadProgress,
  mergeSettings,
  putCode,
  trustedSnapshot,
} from "@/lib/progress/server";
import { codeFitsSync, MAX_FILE_CHARS, MAX_FILES } from "@/lib/progress/limits";
import {
  SavedCodeSchema,
  SyncRequestSchema,
  type SyncEventInput,
} from "@/lib/progress/sync-schema";
import type { ProgressData } from "@/lib/progress/types";

const INDEX: ContentIndex = {
  tracks: [
    {
      slug: "first-steps",
      title: "First steps",
      order: 1,
      lessons: [{ id: "first-steps/printing", title: "Printing" }],
      projects: [{ slug: "constellation-map", title: "Constellation map" }],
    },
  ],
  challenges: {},
};

const NOW = Date.UTC(2026, 2, 10, 12, 0);

let db: Db;
let userId: string;

beforeEach(() => {
  db = openDb(":memory:").db;
  userId = randomUUID();
  db.insert(users)
    .values({
      id: userId,
      email: `${userId}@example.com`,
      passwordHash: "x",
      displayName: "Ada Lovelace",
    })
    .run();
});

const sync = (body: unknown) =>
  applySync(db, userId, SyncRequestSchema.parse(body), { index: INDEX, now: NOW });

const guestSnapshot = (): ProgressData & { localUserId: string } => ({
  localUserId: "guest-device",
  completions: [
    {
      itemType: "task",
      itemId: "constellation-map/first-star",
      xp: 10,
      solutionRevealed: false,
      completedAt: NOW - 5000,
    },
    {
      itemType: "exercise",
      itemId: "first-steps/printing/hello",
      xp: 10,
      solutionRevealed: false,
      completedAt: NOW - 4000,
    },
  ],
  savedCode: [
    {
      scope: "project",
      scopeId: "constellation-map",
      files: { "main.js": "guest code" },
      updatedAt: NOW - 3000,
      fileUpdatedAt: { "main.js": NOW - 3000 },
      stepId: "first-star",
    },
  ],
  activity: [
    {
      day: "2026-03-10",
      minutes: 7,
      xp: 20,
      items: 2,
      sources: { "guest-device": { minutes: 7, xp: 20, items: 2 } },
    },
  ],
  reveals: [{ itemType: "task", itemId: "constellation-map/second-star", revealedAt: NOW - 2000 }],
  reviewCards: [
    {
      cardId: "first-steps/printing/q1",
      lessonId: "first-steps/printing",
      kind: "quiz",
      box: 1,
      dueOn: "2026-03-11",
    },
  ],
  achievements: [{ achievementId: "first-task", earnedAt: NOW - 5000 }],
});

describe("applySync", () => {
  it("merges a guest snapshot into an empty account and returns the merged state", () => {
    const result = sync({ snapshot: guestSnapshot(), today: "2026-03-10" });
    expect(result.data).toBeDefined();
    const stored = loadProgress(db, userId);
    expect(stored.completions).toHaveLength(2);
    expect(stored.savedCode[0]).toMatchObject({
      files: { "main.js": "guest code" },
      stepId: "first-star",
    });
    expect(stored.activity[0]).toMatchObject({ day: "2026-03-10", minutes: 7, xp: 20, items: 2 });
    expect(stored.reveals).toHaveLength(1);
    expect(stored.reviewCards[0]).toMatchObject({ cardId: "first-steps/printing/q1", box: 1 });
    // The server evaluated achievements too.
    expect(stored.achievements.map((a) => a.achievementId).sort()).toEqual([
      "first-exercise",
      "first-task",
    ]);
    expect(result.earned.map((a) => a.achievementId)).toEqual(["first-exercise"]);
    expect(result.data).toEqual(stored);
  });

  it("is idempotent: the same snapshot or events twice change nothing", () => {
    sync({ snapshot: guestSnapshot() });
    const once = loadProgress(db, userId);
    sync({ snapshot: guestSnapshot() });
    expect(loadProgress(db, userId)).toEqual(once);
  });

  it("merges with existing account rows by the merge rules", () => {
    sync({ snapshot: guestSnapshot() });
    const other: ProgressData = {
      ...emptyProgress(),
      completions: [
        {
          itemType: "task",
          itemId: "constellation-map/first-star",
          xp: 5,
          solutionRevealed: true,
          completedAt: NOW - 9000,
        },
      ],
      savedCode: [
        {
          scope: "project",
          scopeId: "constellation-map",
          files: { "main.js": "newer code", "extra.js": "x" },
          updatedAt: NOW - 1000,
          fileUpdatedAt: { "main.js": NOW - 1000, "extra.js": NOW - 1000 },
          stepId: "second-star",
        },
      ],
      activity: [
        {
          day: "2026-03-10",
          minutes: 3,
          xp: 0,
          items: 0,
          sources: { laptop: { minutes: 3, xp: 0, items: 0 } },
        },
      ],
    };
    const result = sync({ snapshot: other, full: true });
    expect(result.data!.completions.find((c) => c.itemType === "task")).toMatchObject({
      xp: 10,
      solutionRevealed: true,
      completedAt: NOW - 9000,
    });
    expect(getCode(db, userId, "project", "constellation-map")).toMatchObject({
      files: { "main.js": "newer code", "extra.js": "x" },
      stepId: "second-star",
    });
    expect(loadProgress(db, userId).activity[0]).toMatchObject({ minutes: 10, xp: 20 });
  });

  it("applies events in order and acknowledges their ids", () => {
    const events: SyncEventInput[] = [
      {
        id: "e1",
        type: "completion",
        completion: {
          itemType: "lesson",
          itemId: "first-steps/printing",
          xp: 50,
          solutionRevealed: false,
          completedAt: NOW,
        },
      },
      {
        id: "e2",
        type: "reveal",
        reveal: { itemType: "task", itemId: "constellation-map/x", revealedAt: NOW },
      },
      {
        id: "e3",
        type: "activity",
        day: "2026-03-10",
        source: "phone",
        counts: { minutes: 4, xp: 50, items: 1 },
        at: NOW,
      },
      {
        id: "e4",
        type: "activity",
        day: "2026-03-10",
        source: "phone",
        counts: { minutes: 5, xp: 50, items: 1 },
        at: NOW,
      },
      {
        id: "e5",
        type: "review",
        card: {
          cardId: "first-steps/printing/q2",
          lessonId: "first-steps/printing",
          kind: "quiz",
          box: 2,
          dueOn: "2026-03-13",
          lastResult: "correct",
          lastReviewedAt: NOW,
        },
      },
      {
        id: "e6",
        type: "achievement",
        achievement: { achievementId: "first-lesson", earnedAt: NOW - 1 },
      },
      {
        id: "e7",
        type: "code",
        code: {
          scope: "exercise",
          scopeId: "first-steps/printing/hello",
          files: { "main.js": "hi" },
          updatedAt: NOW,
          fileUpdatedAt: { "main.js": NOW },
        },
      },
    ];
    const result = sync({ events });
    expect(result.applied).toEqual(["e1", "e2", "e3", "e4", "e5", "e6", "e7"]);
    expect(result.data).toBeUndefined();
    const stored = loadProgress(db, userId);
    expect(stored.activity[0]).toMatchObject({ minutes: 5, xp: 50, items: 1 });
    expect(stored.reviewCards[0]).toMatchObject({ box: 2, lastReviewedAt: NOW });
    expect(stored.achievements.find((a) => a.achievementId === "first-lesson")!.earnedAt).toBe(
      NOW - 1,
    );
    // The lesson completes the only lesson, but not the project: no certificate yet.
    expect(listCertificates(userId, db)).toEqual([]);
    // Replaying the batch is harmless.
    sync({ events });
    expect(loadProgress(db, userId)).toEqual(stored);
  });

  it("drops activity whose day is implausible for its time, and future snapshot days", () => {
    const events: SyncEventInput[] = [
      {
        id: "ok",
        type: "activity",
        day: "2026-03-09",
        source: "d",
        counts: { minutes: 1, xp: 1, items: 1 },
        at: Date.UTC(2026, 2, 9, 20),
      },
      {
        id: "far",
        type: "activity",
        day: "2026-03-01",
        source: "d",
        counts: { minutes: 9, xp: 9, items: 9 },
        at: NOW,
      },
      {
        id: "future",
        type: "activity",
        day: "2026-03-12",
        source: "d",
        counts: { minutes: 9, xp: 9, items: 9 },
        at: NOW + 2 * 86_400_000,
      },
    ];
    expect(
      eventsToProgress(SyncRequestSchema.parse({ events }).events, NOW).activity.map((a) => a.day),
    ).toEqual(["2026-03-09"]);
    const snap = {
      ...emptyProgress(),
      activity: [
        { day: "2026-03-11", minutes: 1, xp: 0 },
        { day: "2026-03-12", minutes: 1, xp: 0 },
      ],
    };
    expect(trustedSnapshot(snap, NOW).activity.map((a) => a.day)).toEqual(["2026-03-11"]);
  });

  it("keeps activity from a device whose clock runs fast (clamped, not dropped)", () => {
    const today = new Date(NOW).toISOString().slice(0, 10);
    const events: SyncEventInput[] = [
      {
        id: "fast",
        type: "activity",
        day: today,
        source: "d",
        counts: { minutes: 3, xp: 5, items: 1 },
        at: NOW + 60 * 60_000,
      },
    ];
    const activity = eventsToProgress(SyncRequestSchema.parse({ events }).events, NOW).activity;
    expect(activity.map((a) => [a.day, a.minutes])).toEqual([[today, 3]]);
  });

  it("deletes code unless it was saved again after the delete", () => {
    sync({ snapshot: guestSnapshot() });
    sync({
      events: [
        {
          id: "d1",
          type: "codeDelete",
          scope: "project",
          scopeId: "constellation-map",
          at: NOW - 3500,
        },
      ],
    });
    expect(getCode(db, userId, "project", "constellation-map")).not.toBeNull();
    sync({
      events: [
        { id: "d2", type: "codeDelete", scope: "project", scopeId: "constellation-map", at: NOW },
      ],
    });
    expect(getCode(db, userId, "project", "constellation-map")).toBeNull();
  });

  it("remembers a deletion so a device that still has the row cannot bring it back", () => {
    const code = (updatedAt: number) => ({
      scope: "snippet" as const,
      scopeId: "snip-x",
      files: { "main.js": `v${updatedAt}` },
      updatedAt,
      fileUpdatedAt: { "main.js": updatedAt },
    });
    sync({ events: [{ id: "c1", type: "code", code: code(NOW - 5000) }] });
    // Device A deletes it.
    const deleted = sync({
      events: [
        { id: "d", type: "codeDelete", scope: "snippet", scopeId: "snip-x", at: NOW - 1000 },
      ],
      full: true,
    });
    expect(getCode(db, userId, "snippet", "snip-x")).toBeNull();
    expect(getCodeDeletion(db, userId, "snippet", "snip-x")).toEqual({
      scope: "snippet",
      scopeId: "snip-x",
      at: NOW - 1000,
    });
    expect(deleted.codeDeletes).toEqual([{ scope: "snippet", scopeId: "snip-x", at: NOW - 1000 }]);

    // Device B, which still had the old copy, sends it back (snapshot or event): it stays deleted.
    const stale = sync({
      events: [{ id: "c2", type: "code", code: code(NOW - 5000) }],
      full: true,
    });
    expect(getCode(db, userId, "snippet", "snip-x")).toBeNull();
    expect(stale.data!.savedCode.map((c) => c.scopeId)).not.toContain("snip-x");
    expect(stale.codeDeletes).toHaveLength(1);
    putCode(db, userId, { ...code(NOW - 4000) }, NOW);
    expect(getCode(db, userId, "snippet", "snip-x")).toBeNull();
    // A partial sync does not carry the deletions (older clients never see the field either).
    expect(sync({ events: [] }).codeDeletes).toBeUndefined();

    // A save after the deletion is new work: it is kept and the tombstone is dropped.
    sync({ events: [{ id: "c3", type: "code", code: code(NOW) }] });
    expect(getCode(db, userId, "snippet", "snip-x")?.files["main.js"]).toBe(`v${NOW}`);
    expect(getCodeDeletion(db, userId, "snippet", "snip-x")).toBeNull();
  });

  it("drops the tombstone when the code is saved again through the code API", () => {
    deleteCodeRow(db, userId, "challenge", "shout", NOW - 1000);
    expect(getCodeDeletion(db, userId, "challenge", "shout")).not.toBeNull();
    putCode(db, userId, { scope: "challenge", scopeId: "shout", files: { "main.js": "new" } }, NOW);
    expect(getCode(db, userId, "challenge", "shout")?.files["main.js"]).toBe("new");
    expect(getCodeDeletion(db, userId, "challenge", "shout")).toBeNull();
  });

  it("prunes deletions older than about 90 days", () => {
    deleteCodeRow(db, userId, "snippet", "old", NOW - CODE_DELETION_TTL_MS - 1);
    deleteCodeRow(db, userId, "snippet", "recent", NOW - 1000);
    expect(listCodeDeletions(db, userId, NOW).map((d) => d.scopeId)).toEqual(["recent"]);
    expect(getCodeDeletion(db, userId, "snippet", "old")).toBeNull();
  });

  it("keeps the newer settings as a whole", () => {
    expect(getStoredSettings(db, userId)).toEqual({});
    sync({ settings: { values: { keymap: "vim", dailyGoalMinutes: 40 }, updatedAt: 100 } });
    expect(getStoredSettings(db, userId)).toMatchObject({
      keymap: "vim",
      dailyGoalMinutes: 40,
      updatedAt: 100,
    });
    // Older edit loses.
    const result = sync({
      events: [
        { id: "s", type: "settings", settings: { values: { keymap: "default" }, updatedAt: 50 } },
      ],
    });
    expect(result.settings).toMatchObject({ keymap: "vim" });
    expect(mergeSettings(db, userId, { values: { tabWidth: 4 }, updatedAt: 200 })).toMatchObject({
      keymap: "vim",
      tabWidth: 4,
      updatedAt: 200,
    });
  });

  it("reads rows written before milestone 6 (no per-device counters)", () => {
    db.insert(activityDays).values({ userId, day: "2026-03-01", minutes: 5, xp: 10 }).run();
    expect(loadProgress(db, userId).activity[0]).toMatchObject({
      day: "2026-03-01",
      minutes: 5,
      xp: 10,
    });
  });
});

describe("saved code API helpers", () => {
  it("merges an upload per file and stores timestamps", () => {
    putCode(
      db,
      userId,
      { scope: "snippet", scopeId: "snip-1", files: { "main.js": "a", "b.js": "b" }, name: "Mine" },
      1000,
    );
    const later = putCode(
      db,
      userId,
      {
        scope: "snippet",
        scopeId: "snip-1",
        files: { "main.js": "a2" },
        fileUpdatedAt: { "main.js": 2000 },
        updatedAt: 2000,
      },
      3000,
    );
    expect(later.files).toEqual({ "b.js": "b", "main.js": "a2" });
    expect(later.name).toBe("Mine");
    // A clock far in the future is clamped.
    const clamped = putCode(
      db,
      userId,
      { scope: "challenge", scopeId: "c", files: { "main.js": "x" }, updatedAt: 9e12 },
      1000,
    );
    expect(clamped.updatedAt).toBeLessThan(1000 + 11 * 60_000);
    deleteCodeRow(db, userId, "snippet", "snip-1");
    expect(getCode(db, userId, "snippet", "snip-1")).toBeNull();
  });
});

describe("certificates", () => {
  const complete: ProgressData = {
    ...emptyProgress(),
    completions: [
      {
        itemType: "lesson",
        itemId: "first-steps/printing",
        xp: 50,
        solutionRevealed: false,
        completedAt: 1,
      },
      {
        itemType: "project",
        itemId: "constellation-map",
        xp: 200,
        solutionRevealed: false,
        completedAt: 2,
      },
    ],
  };

  it("issues one certificate per completed track, once", () => {
    expect(maybeIssueCertificates(userId, { index: INDEX, db, data: emptyProgress() })).toEqual([]);
    const issued = maybeIssueCertificates(userId, { index: INDEX, db, data: complete, now: 1234 });
    expect(issued).toHaveLength(1);
    expect(issued[0]).toMatchObject({ track: "first-steps", issuedAt: 1234 });
    expect(isCertificateId(issued[0]!.id)).toBe(true);
    expect(maybeIssueCertificates(userId, { index: INDEX, db, data: complete })).toEqual([]);
    expect(getPublicCertificate(issued[0]!.id, INDEX, db)).toEqual({
      id: issued[0]!.id,
      displayName: "Ada Lovelace",
      trackTitle: "First steps",
      issuedAt: 1234,
    });
    expect(getPublicCertificate("aaaaaaaaaa", INDEX, db)).toBeNull();
    expect(getPublicCertificate("../etc", INDEX, db)).toBeNull();
    expect(
      getPublicCertificate(issued[0]!.id, { tracks: [], challenges: {} }, db)!.trackTitle,
    ).toBe("first-steps");
  });

  it("reads stored progress when none is passed, and ids are 10 base32 characters", () => {
    sync({ snapshot: { ...complete } });
    expect(maybeIssueCertificates(userId, { index: INDEX, db })).toHaveLength(1);
    const ids = new Set(Array.from({ length: 200 }, newCertificateId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[a-z2-7]{10}$/);
  });

  it("goes away with the user (cascade)", () => {
    maybeIssueCertificates(userId, { index: INDEX, db, data: complete });
    db.delete(users).run();
    expect(listCertificates(userId, db)).toEqual([]);
  });

  it("merges the stored copy with incoming data the same way as the device", () => {
    const a = guestSnapshot();
    sync({ snapshot: a });
    expect(loadProgress(db, userId)).toEqual(
      mergeProgress(loadProgress(db, userId), { ...emptyProgress(), completions: a.completions }),
    );
  });
});

describe("code size limits (device side agrees with the protocol)", () => {
  const row = (over: Record<string, unknown>) => ({
    scope: "snippet",
    scopeId: "s",
    files: { "main.js": "x" },
    updatedAt: 1,
    fileUpdatedAt: {},
    ...over,
  });
  const files = (n: number) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}.js`, ""]));
  it.each([
    ["a small file set", row({})],
    ["a file at the size limit", row({ files: { "main.js": "x".repeat(MAX_FILE_CHARS) } })],
    ["a file over the size limit", row({ files: { "main.js": "x".repeat(MAX_FILE_CHARS + 1) } })],
    ["the most files allowed", row({ files: files(MAX_FILES) })],
    ["one file too many", row({ files: files(MAX_FILES + 1) })],
    ["a very long path", row({ files: { [`${"p".repeat(201)}.js`]: "" } })],
    ["a very long name", row({ name: "n".repeat(201) })],
    ["a very long id", row({ scopeId: "i".repeat(301) })],
  ])("%s", (_label, code) => {
    expect(codeFitsSync(code as never)).toBe(SavedCodeSchema.safeParse(code).success);
  });
});
