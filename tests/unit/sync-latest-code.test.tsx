/**
 * Milestone 12 sync regression fix (SPEC 5.16 "logging in on a second browser shows the same
 * progress and code"): the header loads the sync engine lazily, so a workspace could read the
 * device copy before `bootAccount()` had set its read gate, show the content's starting files
 * and never pick up the account's code. These tests pin the three parts of the fix:
 *
 * - the boot signal holds a signed-in device's reads until the (late) boot's pull is applied;
 * - `loadLatestCode` merges the account's copy per file, the newer file winning; guests unchanged;
 * - `useSavedFiles` saves nothing before its load, so the first autosave cannot overwrite the
 *   account's code with the starting files.
 */
import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/lib/auth/client";
import { openDb, type Db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import {
  BOOT_SIGNAL_FALLBACK_MS,
  expectAccountBoot,
  pendingAccountBoot,
  resetAccountBootForTests,
} from "@/lib/progress/boot-signal";
import { fetchServerCode, loadLatestCode } from "@/lib/progress/latest-code";
import {
  loadCode,
  replaceLocalData,
  resetGuestStoreForTests,
  saveCode,
  subscribeLocalChanges,
} from "@/lib/progress/local";
import { emptyProgress } from "@/lib/progress/merge";
import { applySync, getCode } from "@/lib/progress/server";
import { resetProgressStoreForTests } from "@/lib/progress/store";
import { bootAccount, configureSyncForTests, resetSyncForTests } from "@/lib/progress/sync";
import { SyncRequestSchema } from "@/lib/progress/sync-schema";
import type { SavedCode } from "@/lib/progress/types";
import { resetSettingsCache } from "@/lib/settings/schema";
import { useSavedFiles, type SavedFilesDeps } from "@/lib/workspace/use-saved-files";

let db: Db;
let sessionUser: { id: string; email: string; displayName: string; plan: "free"; createdAt: 0 };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const syncFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input);
  if (path === "/api/auth/session") return json({ user: sessionUser });
  if (path === "/api/progress/sync") {
    const body = SyncRequestSchema.parse(JSON.parse(String(init?.body ?? "{}")));
    return json(applySync(db, sessionUser.id, body, { index: { tracks: [], challenges: {} } }));
  }
  return json({ error: { code: "not_found", message: "?" } }, 404);
});

/** `GET /api/code/...` against the in-memory database. */
const codeFetch = vi.fn(async (input: RequestInfo | URL) => {
  const [, , , scope, id] = String(input).split("/");
  const code = getCode(db, sessionUser.id, scope as SavedCode["scope"], decodeURIComponent(id!));
  return code ? json(code) : json({ error: { code: "not_found", message: "?" } }, 404);
});

function accountWrites(files: Record<string, string>, at: number) {
  applySync(
    db,
    sessionUser.id,
    SyncRequestSchema.parse({
      events: [
        {
          id: randomUUID(),
          type: "code",
          code: {
            scope: "project",
            scopeId: "map",
            files,
            updatedAt: at,
            fileUpdatedAt: Object.fromEntries(Object.keys(files).map((p) => [p, at])),
          },
        },
      ],
    }),
    { index: { tracks: [], challenges: {} } },
  );
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  resetSyncForTests();
  db = openDb(":memory:").db;
  const id = randomUUID();
  db.insert(users)
    .values({ id, email: `${id}@example.com`, passwordHash: "x", displayName: "Ada" })
    .run();
  sessionUser = { id, email: `${id}@example.com`, displayName: "Ada", plan: "free", createdAt: 0 };
  syncFetch.mockClear();
  codeFetch.mockClear();
  configureSyncForTests({ fetcher: syncFetch as unknown as typeof fetch, debounceMs: 5 });
  window.localStorage.clear();
  resetSettingsCache();
  useAuth.setState({ status: "loading", user: null });
});

afterEach(() => {
  resetSyncForTests();
  resetAccountBootForTests();
  configureSyncForTests({});
});

const settledWithin = async (promise: Promise<unknown>, ms: number) =>
  Promise.race([
    promise.then(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), ms)),
  ]);

describe("boot signal (the sync engine loads after the page's first reads)", () => {
  it("holds a signed-in device's reads until the late boot has applied the account's pull", async () => {
    accountWrites({ "main.js": "from browser A" }, 10);
    await replaceLocalData(emptyProgress(), sessionUser.id);
    expectAccountBoot(); // the header's module, evaluated before any effect
    // The workspace asks for its code before the sync chunk has arrived.
    const read = loadCode("project", "map");
    expect(await settledWithin(read, 50)).toBe(false);
    await bootAccount(); // the lazily imported engine finally runs
    expect((await read)?.files["main.js"]).toBe("from browser A");
    expect(pendingAccountBoot()).toBeNull();
  });

  it("never holds a guest's reads", async () => {
    await saveCode({ scope: "project", scopeId: "map", files: { "main.js": "guest" } });
    expectAccountBoot();
    expect(await settledWithin(loadCode("project", "map"), 200)).toBe(true);
    expect((await loadCode("project", "map"))?.files["main.js"]).toBe("guest");
  });

  it("gives up after the fallback when the engine never loads", async () => {
    await replaceLocalData(emptyProgress(), sessionUser.id);
    expectAccountBoot(Date.now() - BOOT_SIGNAL_FALLBACK_MS + 30);
    const read = loadCode("project", "map");
    expect(await settledWithin(read, 1000)).toBe(true);
  });
});

describe("loadLatestCode", () => {
  const options = () => ({ fetcher: codeFetch as unknown as typeof fetch });

  it("takes the account's newer file over the device's older copy, without echoing it", async () => {
    await saveCode({
      scope: "project",
      scopeId: "map",
      files: { "main.js": "old device", "style.css": "device css" },
      at: 5,
    });
    await replaceLocalData(
      { ...emptyProgress(), savedCode: [(await loadCode("project", "map"))!] },
      sessionUser.id,
    );
    accountWrites({ "main.js": "newer on the account" }, 20);
    const changes: unknown[] = [];
    const off = subscribeLocalChanges((c) => changes.push(c));
    const latest = await loadLatestCode("project", "map", options());
    off();
    expect(latest?.files).toEqual({ "main.js": "newer on the account", "style.css": "device css" });
    expect(latest?.fileUpdatedAt["main.js"]).toBe(20);
    // The device store keeps the merge, and the sync queue never sees the server's files.
    expect((await loadCode("project", "map"))?.files["main.js"]).toBe("newer on the account");
    expect(changes).toEqual([]);
  });

  it("keeps the device's newer file over the account's older copy", async () => {
    await replaceLocalData(emptyProgress(), sessionUser.id);
    accountWrites({ "main.js": "older on the account" }, 5);
    await saveCode({
      scope: "project",
      scopeId: "map",
      files: { "main.js": "newer here" },
      at: 50,
    });
    const latest = await loadLatestCode("project", "map", options());
    expect(latest?.files["main.js"]).toBe("newer here");
  });

  it("reads only the device for a guest (no request)", async () => {
    await saveCode({ scope: "project", scopeId: "map", files: { "main.js": "guest" } });
    const latest = await loadLatestCode("project", "map", options());
    expect(latest?.files["main.js"]).toBe("guest");
    expect(codeFetch).not.toHaveBeenCalled();
  });

  it("falls back to the device copy when the account cannot be reached", async () => {
    await replaceLocalData(emptyProgress(), sessionUser.id);
    await saveCode({ scope: "project", scopeId: "map", files: { "main.js": "device" } });
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const latest = await loadLatestCode("project", "map", {
      fetcher: offline as unknown as typeof fetch,
    });
    expect(latest?.files["main.js"]).toBe("device");
    expect(
      await fetchServerCode("project", "map", {
        fetcher: (async () => json({ files: "nope" })) as unknown as typeof fetch,
      }),
    ).toBeUndefined();
  });

  it("encodes exercise ids that contain slashes", async () => {
    await replaceLocalData(emptyProgress(), sessionUser.id);
    await loadLatestCode("exercise", "first-steps/printing/e1", options());
    expect(String(codeFetch.mock.calls[0]![0])).toBe(
      "/api/code/exercise/first-steps%2Fprinting%2Fe1",
    );
  });
});

describe("useSavedFiles", () => {
  const initial = { "main.js": "// starting files\n" };

  function heldDeps(result: SavedCode | undefined) {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const deps: SavedFilesDeps & { release(): void } = {
      release: () => release(),
      load: vi.fn(async () => {
        await gate;
        return result;
      }),
      save: vi.fn(async () => undefined),
    };
    return deps;
  }

  it("applies the pull before the first autosave: nothing is saved before the load", async () => {
    const fromAccount: SavedCode = {
      scope: "project",
      scopeId: "map",
      files: { "main.js": "from browser A" },
      updatedAt: 10,
      fileUpdatedAt: { "main.js": 10 },
      stepId: "s2",
    };
    const deps = heldDeps(fromAccount);
    const { result } = renderHook(() => useSavedFiles("project", "map", initial, { deps }));
    expect(result.current.ready).toBe(false);
    // A step change (or anything else) before the load must not store the starting files.
    await act(() => result.current.flush({ stepId: "s1" }));
    expect(deps.save).not.toHaveBeenCalled();

    deps.release();
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.files["main.js"]).toBe("from browser A");
    expect(result.current.restored?.stepId).toBe("s2");

    act(() => result.current.setFile("main.js", "from browser A\n// and B"));
    await waitFor(() => expect(deps.save).toHaveBeenCalledTimes(1));
    expect(deps.save).toHaveBeenCalledWith(
      expect.objectContaining({ files: { "main.js": "from browser A\n// and B" } }),
    );
  });

  it("loads the account's newer code for a signed-in device on a cold page load", async () => {
    // Device B: logged in earlier (owner set) but holds nothing for this project yet.
    await replaceLocalData(emptyProgress(), sessionUser.id);
    accountWrites({ "main.js": "from browser A" }, 10);
    const deps: SavedFilesDeps = {
      load: (scope, id) =>
        loadLatestCode(scope, id, { fetcher: codeFetch as unknown as typeof fetch }),
      save: saveCode,
    };
    const { result } = renderHook(() => useSavedFiles("project", "map", initial, { deps }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.files["main.js"]).toBe("from browser A");
    // Leaving the page flushes nothing new: the account's copy is not overwritten.
    await act(() => result.current.flush());
    expect(getCode(db, sessionUser.id, "project", "map")?.files["main.js"]).toBe("from browser A");
    expect((await loadCode("project", "map"))?.files["main.js"]).toBe("from browser A");
  });

  it("starts the read in the first render and uses it, once per scope", async () => {
    // Review pass (performance): the read overlaps hydration instead of waiting for effects.
    const deps = heldDeps(undefined);
    let renders = 0;
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => {
        renders++;
        const saved = useSavedFiles("project", id, initial, { deps });
        // The read began during the very first render, before any effect ran.
        if (renders === 1) expect(deps.load).toHaveBeenCalledTimes(1);
        return saved;
      },
      { initialProps: { id: "map" } },
    );
    expect(deps.load).toHaveBeenCalledTimes(1);
    expect(deps.load).toHaveBeenCalledWith("project", "map");
    deps.release();
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(deps.load).toHaveBeenCalledTimes(1);
    // Another scope on the same component reads afresh.
    rerender({ id: "other" });
    await waitFor(() => expect(deps.load).toHaveBeenCalledTimes(2));
    expect(deps.load).toHaveBeenLastCalledWith("project", "other");
  });

  it("keeps the guest path: device copy over the starting files", async () => {
    await saveCode({ scope: "project", scopeId: "map", files: { "main.js": "guest code" } });
    const { result } = renderHook(() => useSavedFiles("project", "map", initial));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.files["main.js"]).toBe("guest code");
  });
});
