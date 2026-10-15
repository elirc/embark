/**
 * The device side of sync (lib/progress/sync.ts) against an in-process server that uses the
 * real `applySync` on an in-memory database: guest merge on sign-in, debounced sync through
 * the IndexedDB queue, offline retry, 401, log-out and settings.
 */
import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/lib/auth/client";
import { openDb, type Db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import {
  exportSnapshot,
  getOwner,
  listCompletions,
  loadCode,
  markComplete,
  recordAchievement,
  recordActivity,
  recordReveal,
  replaceLocalData,
  resetGuestStoreForTests,
  saveCode,
  deleteCode,
} from "@/lib/progress/local";
import { emptyProgress } from "@/lib/progress/merge";
import { addCardsForLesson, answerCard } from "@/lib/progress/review";
import { applySync, getStoredSettings, loadProgress } from "@/lib/progress/server";
import { resetProgressStoreForTests, useProgress } from "@/lib/progress/store";
import {
  applyServerSettings,
  bootAccount,
  changeToEvent,
  clearQueue,
  compact,
  configureSyncForTests,
  enqueue,
  flush,
  getSyncStatus,
  isSyncing,
  logOut,
  pendingEvents,
  resetSyncForTests,
  SETTINGS_UPDATED_AT_KEY,
  signInMerge,
  startSync,
  stopSync,
  subscribeSyncStatus,
  withoutDeletedCode,
} from "@/lib/progress/sync";
import { MAX_FILE_CHARS, SyncRequestSchema, type SyncEventInput } from "@/lib/progress/sync-schema";
import { readSettings, resetSettingsCache, writeSettings } from "@/lib/settings/schema";

let db: Db;
let mode: "online" | "offline" | "unauthorized" | "bad" = "online";
let sessionUser: {
  id: string;
  email: string;
  displayName: string;
  plan: "free";
  createdAt: number;
} | null;
const requests: { path: string; body: Record<string, unknown> }[] = [];

function addUser(id = randomUUID()) {
  db.insert(users)
    .values({ id, email: `${id}@example.com`, passwordHash: "x", displayName: "Ada" })
    .run();
  return {
    id,
    email: `${id}@example.com`,
    displayName: "Ada",
    plan: "free" as const,
    createdAt: 0,
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input);
  const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
  requests.push({ path, body });
  if (mode === "offline") throw new TypeError("Failed to fetch");
  if (path === "/api/auth/session") return json({ user: sessionUser });
  if (path === "/api/auth/logout") return json({ ok: true });
  if (mode === "unauthorized" || !sessionUser)
    return json({ error: { code: "unauthorized", message: "Log in" } }, 401);
  if (mode === "bad") return json({ error: { code: "validation", message: "bad" } }, 400);
  if (path === "/api/progress/sync") {
    // Like the route: a body that fails validation is a 400 for the whole request.
    const parsed = SyncRequestSchema.safeParse(body);
    if (!parsed.success) return json({ error: { code: "validation", message: "bad" } }, 400);
    return json(
      applySync(db, sessionUser.id, parsed.data, { index: { tracks: [], challenges: {} } }),
    );
  }
  return json({ error: { code: "not_found", message: "?" } }, 404);
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  resetSyncForTests();
  db = openDb(":memory:").db;
  mode = "online";
  sessionUser = null;
  requests.length = 0;
  fakeFetch.mockClear();
  configureSyncForTests({ fetcher: fakeFetch as unknown as typeof fetch, debounceMs: 5 });
  window.localStorage.clear();
  resetSettingsCache();
  useAuth.setState({ status: "loading", user: null });
});

afterEach(() => {
  resetSyncForTests();
  configureSyncForTests({});
});

const until = async (check: () => boolean | Promise<boolean>, ms = 2000) => {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > ms) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 5));
  }
};

describe("sign-in merge", () => {
  it("moves a guest's progress and code into the account and takes the merged state back", async () => {
    sessionUser = addUser();
    // Account already has a completion from another device.
    applySync(
      db,
      sessionUser.id,
      SyncRequestSchema.parse({
        events: [
          {
            id: "x",
            type: "completion",
            completion: {
              itemType: "lesson",
              itemId: "t/other",
              xp: 50,
              solutionRevealed: false,
              completedAt: 1,
            },
          },
        ],
      }),
      { index: { tracks: [], challenges: {} } },
    );

    await markComplete({ itemType: "task", itemId: "map/first-star", xp: 10 });
    await recordReveal("task", "map/second");
    await saveCode({
      scope: "project",
      scopeId: "map",
      files: { "main.js": "guest" },
      stepId: "s2",
    });
    await recordActivity({ minutes: 3 });
    await addCardsForLesson("t/l", [{ cardId: "t/l/q1", kind: "quiz" }], "2026-03-10");
    await recordAchievement("first-task");
    await useProgress.getState().load();

    await signInMerge(sessionUser);
    expect(requests[0]!.body.snapshot).toBeDefined();
    const server = loadProgress(db, sessionUser.id);
    expect(server.completions.map((c) => c.itemId).sort()).toEqual(["map/first-star", "t/other"]);
    expect(server.savedCode[0]!.files["main.js"]).toBe("guest");
    expect(server.reviewCards).toHaveLength(1);
    expect(server.reveals).toHaveLength(1);
    // The device now holds the account's merged state.
    expect((await listCompletions()).map((c) => c.itemId).sort()).toEqual([
      "map/first-star",
      "t/other",
    ]);
    expect(await getOwner()).toBe(sessionUser.id);
    expect(Object.keys(useProgress.getState().completions)).toContain("lesson:t/other");
    expect(isSyncing()).toBe(true);
  });

  it("never merges another account's leftovers into this one", async () => {
    const other = addUser();
    sessionUser = addUser();
    await replaceLocalData(
      {
        ...emptyProgress(),
        completions: [
          { itemType: "task", itemId: "theirs/t", xp: 10, solutionRevealed: false, completedAt: 1 },
        ],
      },
      other.id,
    );
    await signInMerge(sessionUser);
    expect(requests[0]!.body.snapshot).toMatchObject({ completions: [] });
    expect(loadProgress(db, sessionUser.id).completions).toEqual([]);
    expect(await listCompletions()).toEqual([]);
  });

  it("for the same account, sends the queued changes instead of a snapshot", async () => {
    sessionUser = addUser();
    await replaceLocalData(emptyProgress(), sessionUser.id);
    await enqueue(
      changeToEvent({
        kind: "completion",
        completion: {
          itemType: "task",
          itemId: "q/t",
          xp: 10,
          solutionRevealed: false,
          completedAt: 5,
        },
      }),
    );
    await signInMerge(sessionUser);
    expect(requests[0]!.body.snapshot).toBeUndefined();
    expect(requests[0]!.body.events).toHaveLength(1);
    expect(await pendingEvents()).toEqual([]);
    expect(loadProgress(db, sessionUser.id).completions[0]!.itemId).toBe("q/t");
  });
});

describe("running sync", () => {
  it("queues every local change and flushes it, debounced, in order", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    requests.length = 0;
    await markComplete({ itemType: "exercise", itemId: "t/l/e1", xp: 10 });
    await saveCode({ scope: "exercise", scopeId: "t/l/e1", files: { "main.js": "a" } });
    await saveCode({ scope: "exercise", scopeId: "t/l/e1", files: { "main.js": "ab" } });
    await addCardsForLesson("t/l", [{ cardId: "t/l/q1", kind: "quiz" }], "2026-03-10");
    await answerCard("t/l/q1", true, "2026-03-11");
    await deleteCode("snippet", "gone");
    await until(
      async () => (await pendingEvents()).length === 0 && getSyncStatus().state === "idle",
    );
    const server = loadProgress(db, sessionUser.id);
    expect(server.completions.map((c) => c.itemId).sort()).toEqual(["t/l/e1", "t/l/q1@2026-03-11"]);
    expect(server.savedCode[0]!.files["main.js"]).toBe("ab");
    expect(server.reviewCards[0]).toMatchObject({ box: 2 });
    expect(server.activity[0]!.xp).toBe(12);
    // Superseded code and activity events were compacted out of the batch.
    const sent = requests.flatMap((r) => (r.body.events as SyncEventInput[]) ?? []);
    expect(sent.filter((e) => e.type === "code")).toHaveLength(1);
    expect(getSyncStatus().lastSyncedAt).not.toBeNull();
  });

  it("keeps the queue while offline and replays it when back online", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    mode = "offline";
    await markComplete({ itemType: "task", itemId: "p/offline", xp: 10 });
    await until(() => getSyncStatus().state === "offline");
    expect((await pendingEvents()).length).toBeGreaterThan(0);
    mode = "online";
    window.dispatchEvent(new Event("online"));
    await until(async () => (await pendingEvents()).length === 0);
    expect(loadProgress(db, sessionUser.id).completions.map((c) => c.itemId)).toContain(
      "p/offline",
    );
  });

  it("drops a batch the server rejects as invalid, and stops on 401", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    mode = "bad";
    await enqueue({
      id: "bad",
      type: "completion",
      completion: {
        itemType: "task",
        itemId: "p/t",
        xp: 1,
        solutionRevealed: false,
        completedAt: 1,
      },
    });
    await flush();
    expect(await pendingEvents()).toEqual([]);
    mode = "unauthorized";
    useAuth.getState().setUser(sessionUser);
    await enqueue({
      id: "u",
      type: "reveal",
      reveal: { itemType: "task", itemId: "p/t", revealedAt: 1 },
    });
    await flush();
    expect(isSyncing()).toBe(false);
    expect(useAuth.getState().status).toBe("guest");
    expect(await pendingEvents()).toHaveLength(1);
    await expect(flush()).resolves.toBeUndefined();
  });

  it("a rejected batch is retried one event at a time; only the invalid event is dropped", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    stopSync();
    const completion = (itemId: string, xp: number) => ({
      itemType: "task" as const,
      itemId,
      xp,
      solutionRevealed: false,
      completedAt: 1,
    });
    await enqueue({ id: "ok-1", type: "completion", completion: completion("p/one", 10) });
    // XP beyond the protocol's limit: the server refuses any request carrying it.
    await enqueue({ id: "bad", type: "completion", completion: completion("p/bad", 99_999) });
    await enqueue({ id: "ok-2", type: "completion", completion: completion("p/two", 10) });
    startSync(sessionUser.id);
    await flush();
    expect(await pendingEvents()).toEqual([]);
    const ids = loadProgress(db, sessionUser.id).completions.map((c) => c.itemId);
    expect(ids).toEqual(expect.arrayContaining(["p/one", "p/two"]));
    expect(ids).not.toContain("p/bad");
  });

  it("keeps oversized code on the device: never queued, never in the sign-in snapshot", async () => {
    const huge = "x".repeat(MAX_FILE_CHARS + 1);
    await saveCode({ scope: "snippet", scopeId: "big", files: { "main.js": huge } });
    await markComplete({ itemType: "task", itemId: "p/guest", xp: 10 });
    sessionUser = addUser();
    await signInMerge(sessionUser);
    const account = loadProgress(db, sessionUser.id);
    expect(account.completions.map((c) => c.itemId)).toContain("p/guest");
    expect(account.savedCode.map((c) => c.scopeId)).not.toContain("big");
    // Still on the device, and later edits are not queued either.
    expect((await loadCode("snippet", "big"))?.files["main.js"]).toHaveLength(huge.length);
    await saveCode({ scope: "snippet", scopeId: "big", files: { "main.js": huge + "y" } });
    await new Promise((r) => setTimeout(r, 30));
    expect((await pendingEvents()).some(([, e]) => e.type === "code")).toBe(false);
  });

  it("code deleted on another device disappears here at sign-in, unless edited here since", async () => {
    sessionUser = addUser();
    const deletedAt = Date.now() - 1000;
    const row = (scopeId: string, updatedAt: number, text: string) => ({
      scope: "snippet" as const,
      scopeId,
      files: { "main.js": text },
      updatedAt,
      fileUpdatedAt: { "main.js": updatedAt },
    });
    // Both snippets reached the account from this device (B) earlier.
    applySync(
      db,
      sessionUser.id,
      SyncRequestSchema.parse({
        events: [
          { id: "a", type: "code", code: row("stale", deletedAt - 5000, "old") },
          { id: "b", type: "code", code: row("edited", deletedAt - 5000, "old") },
        ],
      }),
      { index: { tracks: [], challenges: {} } },
    );
    // Device B: still has both; one was edited here after A deleted it.
    await replaceLocalData(
      {
        ...emptyProgress(),
        savedCode: [
          row("stale", deletedAt - 5000, "old"),
          row("edited", deletedAt + 500, "edited on B"),
        ],
      },
      sessionUser.id,
    );
    // Device A deletes both.
    applySync(
      db,
      sessionUser.id,
      SyncRequestSchema.parse({
        events: [
          { id: "d1", type: "codeDelete", scope: "snippet", scopeId: "stale", at: deletedAt },
          { id: "d2", type: "codeDelete", scope: "snippet", scopeId: "edited", at: deletedAt },
        ],
      }),
      { index: { tracks: [], challenges: {} } },
    );

    await signInMerge(sessionUser);
    expect(await loadCode("snippet", "stale")).toBeUndefined();
    expect((await loadCode("snippet", "edited"))?.files["main.js"]).toBe("edited on B");
  });

  it("an older server without codeDeletes still merges as before", () => {
    const data = { ...emptyProgress(), savedCode: [] };
    expect(withoutDeletedCode(data, undefined)).toBe(data);
  });

  it("after a 401 keeps queueing, and logging back in to the same account sends it", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    mode = "unauthorized";
    await markComplete({ itemType: "task", itemId: "p/before", xp: 10 });
    await until(() => useAuth.getState().status === "guest");
    expect(isSyncing()).toBe(false);
    // The page still works: what the learner does next is queued, not lost.
    await markComplete({ itemType: "task", itemId: "p/after", xp: 10 });
    await until(async () =>
      (await pendingEvents()).some(
        ([, e]) => e.type === "completion" && e.completion.itemId === "p/after",
      ),
    );
    const sent = requests.length;
    await new Promise((r) => setTimeout(r, 30));
    expect(requests.length).toBe(sent);
    mode = "online";
    await signInMerge(sessionUser);
    const ids = loadProgress(db, sessionUser.id).completions.map((c) => c.itemId);
    expect(ids).toEqual(expect.arrayContaining(["p/before", "p/after"]));
    expect(await pendingEvents()).toEqual([]);
  });

  it("records achievements the server awarded without echoing them back", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    const statuses: string[] = [];
    const off = subscribeSyncStatus(() => statuses.push(getSyncStatus().state));
    // A completion qualifies for "first-task" on the server.
    await markComplete({ itemType: "task", itemId: "p/first", xp: 10 });
    await until(async () => (await exportSnapshot()).achievements.length > 0);
    off();
    expect((await exportSnapshot()).achievements.map((a) => a.achievementId)).toContain(
      "first-task",
    );
    expect(statuses).toContain("syncing");
    await until(async () => (await pendingEvents()).length === 0);
  });

  it("logs out: pushes the queue, ends the session and forgets the device copy", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    await saveCode({ scope: "project", scopeId: "p", files: { "main.js": "mine" } });
    await logOut();
    expect(requests.some((r) => r.path === "/api/auth/logout")).toBe(true);
    expect(loadProgress(db, sessionUser.id).savedCode).toHaveLength(1);
    expect(await loadCode("project", "p")).toBeUndefined();
    expect(await getOwner()).toBeNull();
    expect(await pendingEvents()).toEqual([]);
    expect(useAuth.getState().status).toBe("guest");
    expect(isSyncing()).toBe(false);
  });
});

describe("log out while offline", () => {
  it("forgets nothing and rethrows, since the session was never ended", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    useAuth.getState().setUser(sessionUser);
    mode = "offline";
    await saveCode({ scope: "project", scopeId: "p", files: { "main.js": "offline work" } });
    await until(async () => (await pendingEvents()).length > 0);
    await expect(logOut()).rejects.toMatchObject({ status: 0 });
    expect((await loadCode("project", "p"))?.files["main.js"]).toBe("offline work");
    expect(await getOwner()).toBe(sessionUser.id);
    expect((await pendingEvents()).length).toBeGreaterThan(0);
    expect(useAuth.getState().status).toBe("user");
  });
});

describe("boot", () => {
  it("signs a returning learner in and merges", async () => {
    sessionUser = addUser();
    await markComplete({ itemType: "task", itemId: "p/guest", xp: 10 });
    await bootAccount();
    expect(useAuth.getState().user?.id).toBe(sessionUser.id);
    expect(await getOwner()).toBe(sessionUser.id);
    expect(loadProgress(db, sessionUser.id).completions).toHaveLength(1);
    // Only once per page load.
    await bootAccount();
    expect(requests.filter((r) => r.path === "/api/auth/session")).toHaveLength(1);
  });

  it("holds the page's reads until a signed-in device has the account's data", async () => {
    sessionUser = addUser();
    applySync(
      db,
      sessionUser.id,
      SyncRequestSchema.parse({
        events: [
          {
            id: "c",
            type: "code",
            code: {
              scope: "project",
              scopeId: "map",
              files: { "main.js": "from the account" },
              updatedAt: 10,
              fileUpdatedAt: { "main.js": 10 },
            },
          },
        ],
      }),
      { index: { tracks: [], challenges: {} } },
    );
    await replaceLocalData(emptyProgress(), sessionUser.id);
    const boot = bootAccount();
    // The workspace asks for its code while the refresh is still running.
    const code = await loadCode("project", "map");
    expect(code?.files["main.js"]).toBe("from the account");
    await boot;
  });

  it("gives a guest a clean store when the device still holds an account's data", async () => {
    await replaceLocalData(
      {
        ...emptyProgress(),
        completions: [
          { itemType: "task", itemId: "x/y", xp: 1, solutionRevealed: false, completedAt: 1 },
        ],
      },
      "someone",
    );
    await bootAccount();
    expect(useAuth.getState().status).toBe("guest");
    expect(await listCompletions()).toEqual([]);
  });

  it("keeps the device copy and queues offline", async () => {
    await replaceLocalData(emptyProgress(), "me");
    mode = "offline";
    await bootAccount();
    expect(isSyncing()).toBe(true);
    stopSync();
  });

  it("offline, shows the last signed-in learner (not a guest), wipes nothing, re-checks online", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    useAuth.getState().setUser(sessionUser); // remembers the profile on this device
    await saveCode({ scope: "project", scopeId: "p", files: { "main.js": "mine" } });
    await until(async () => (await pendingEvents()).length === 0);
    resetSyncForTests();
    useAuth.setState({ status: "loading", user: null });

    mode = "offline";
    await bootAccount();
    expect(useAuth.getState().status).toBe("offline");
    expect(useAuth.getState().user?.id).toBe(sessionUser.id);
    expect(await getOwner()).toBe(sessionUser.id);
    expect((await loadCode("project", "p"))?.files["main.js"]).toBe("mine");

    // Back online: the session is checked again and the learner is signed in for real.
    mode = "online";
    window.dispatchEvent(new Event("online"));
    await until(() => useAuth.getState().status === "user");
    expect(useAuth.getState().user?.id).toBe(sessionUser.id);
    // The merge that follows ends by starting sync; let it finish inside this test.
    await until(() => isSyncing());
  });

  it("offline with no remembered profile for this owner, falls back to the guest view", async () => {
    await replaceLocalData(emptyProgress(), "someone-else");
    mode = "offline";
    await bootAccount();
    expect(useAuth.getState().status).toBe("guest");
    expect(await getOwner()).toBe("someone-else");
    stopSync();
  });

  it("an expired session clears the device but parks the unsent queue for that account", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    stopSync();
    await markComplete({ itemType: "task", itemId: "p/unsent", xp: 10 });
    await enqueue({
      id: "unsent",
      type: "completion",
      completion: {
        itemType: "task",
        itemId: "p/unsent",
        xp: 10,
        solutionRevealed: false,
        completedAt: 1,
      },
    });
    const account = sessionUser;
    resetSyncForTests();

    // Page load: the session has expired.
    sessionUser = null;
    await bootAccount();
    expect(useAuth.getState().status).toBe("guest");
    expect(await getOwner()).toBeNull();
    expect(await listCompletions()).toEqual([]);
    expect((await pendingEvents()).length).toBe(1);

    // The same account logs in again: the parked queue reaches it.
    sessionUser = account;
    await signInMerge(account);
    expect(loadProgress(db, account.id).completions.map((c) => c.itemId)).toContain("p/unsent");
    expect(await pendingEvents()).toEqual([]);
  });

  it("a parked queue is dropped when a different account logs in", async () => {
    const first = addUser();
    sessionUser = first;
    await signInMerge(first);
    stopSync();
    await enqueue({
      id: "theirs",
      type: "completion",
      completion: {
        itemType: "task",
        itemId: "p/theirs",
        xp: 10,
        solutionRevealed: false,
        completedAt: 1,
      },
    });
    resetSyncForTests();
    sessionUser = null;
    await bootAccount();
    expect((await pendingEvents()).length).toBe(1);

    const second = addUser();
    sessionUser = second;
    await signInMerge(second);
    expect(loadProgress(db, second.id).completions.map((c) => c.itemId)).not.toContain("p/theirs");
    expect(loadProgress(db, first.id).completions.map((c) => c.itemId)).not.toContain("p/theirs");
    expect(await pendingEvents()).toEqual([]);
  });

  it("falls back to queueing when the merge fails", async () => {
    sessionUser = addUser();
    mode = "bad";
    await bootAccount();
    expect(isSyncing()).toBe(true);
  });
});

describe("settings sync", () => {
  it("sends local settings on sign-in and keeps the newer copy", async () => {
    sessionUser = addUser();
    writeSettings({ keymap: "vim" });
    window.localStorage.setItem(SETTINGS_UPDATED_AT_KEY, "500");
    await signInMerge(sessionUser);
    expect(getStoredSettings(db, sessionUser.id)).toMatchObject({ keymap: "vim", updatedAt: 500 });
  });

  it("applies the account's settings when they are newer than the device's", () => {
    window.localStorage.setItem(SETTINGS_UPDATED_AT_KEY, "100");
    expect(applyServerSettings({ keymap: "vim", tabWidth: 4, theme: "dark", updatedAt: 200 })).toBe(
      true,
    );
    resetSettingsCache();
    expect(readSettings()).toMatchObject({ keymap: "vim", tabWidth: 4, theme: "dark" });
    expect(window.localStorage.getItem(SETTINGS_UPDATED_AT_KEY)).toBe("200");
    expect(applyServerSettings({ keymap: "default", updatedAt: 150 })).toBe(false);
    expect(applyServerSettings({})).toBe(false);
    expect(applyServerSettings(null)).toBe(false);
  });

  it("queues a settings event when the learner edits settings", async () => {
    sessionUser = addUser();
    await signInMerge(sessionUser);
    writeSettings({ dailyGoalMinutes: 40 });
    await until(async () => getStoredSettings(db, sessionUser!.id).dailyGoalMinutes === 40);
    expect(Number(window.localStorage.getItem(SETTINGS_UPDATED_AT_KEY))).toBeGreaterThan(0);
  });
});

describe("queue helpers", () => {
  it("turns every kind of change into an event", () => {
    const kinds = [
      changeToEvent({
        kind: "completion",
        completion: {
          itemType: "task",
          itemId: "a",
          xp: 1,
          solutionRevealed: false,
          completedAt: 1,
        },
      }),
      changeToEvent({ kind: "reveal", reveal: { itemType: "task", itemId: "a", revealedAt: 1 } }),
      changeToEvent({
        kind: "code",
        code: { scope: "project", scopeId: "p", files: {}, updatedAt: 1, fileUpdatedAt: {} },
      }),
      changeToEvent({ kind: "codeDelete", scope: "snippet", scopeId: "s", at: 1 }),
      changeToEvent({
        kind: "activity",
        day: "2026-03-10",
        source: "d",
        counts: { minutes: 1, xp: 0, items: 0 },
        at: 1,
      }),
      changeToEvent({
        kind: "review",
        card: { cardId: "t/l/q", lessonId: "t/l", kind: "quiz", box: 1, dueOn: "2026-03-11" },
      }),
      changeToEvent({ kind: "achievement", achievement: { achievementId: "x", earnedAt: 1 } }),
    ].map((e) => e.type);
    expect(kinds).toEqual([
      "completion",
      "reveal",
      "code",
      "codeDelete",
      "activity",
      "review",
      "achievement",
    ]);
  });

  it("compacts superseded events and keeps order", () => {
    const events: SyncEventInput[] = [
      {
        id: "1",
        type: "activity",
        day: "d",
        source: "s",
        counts: { minutes: 1, xp: 0, items: 0 },
        at: 1,
      } as never,
      { id: "2", type: "reveal", reveal: { itemType: "task", itemId: "a", revealedAt: 1 } },
      {
        id: "3",
        type: "activity",
        day: "d",
        source: "s",
        counts: { minutes: 2, xp: 0, items: 0 },
        at: 2,
      } as never,
      { id: "4", type: "settings", settings: { values: {}, updatedAt: 1 } },
      { id: "5", type: "settings", settings: { values: {}, updatedAt: 2 } },
    ];
    expect(compact(events).map((e) => e.id)).toEqual(["2", "3", "5"]);
  });

  it("clears the queue", async () => {
    await enqueue({
      id: "a",
      type: "reveal",
      reveal: { itemType: "task", itemId: "a", revealedAt: 1 },
    });
    await clearQueue();
    expect(await pendingEvents()).toEqual([]);
    startSync("u1");
    startSync("u1");
    expect(isSyncing()).toBe(true);
    stopSync();
    stopSync();
  });
});
