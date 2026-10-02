/**
 * Content tooling pass 3: the preview's localStorage shim stays current between runs (the
 * workspace used to load it once at page open, so a re-Run started from stale contents).
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { forPreview } from "@/lib/checker/request";
import { useStorageShim, type StorageShimDeps } from "@/lib/workspace/use-storage-shim";

function memoryDeps(initial: Record<string, Record<string, string>> = {}) {
  const db = new Map(Object.entries(initial));
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const deps: StorageShimDeps & { db: typeof db; release(): void; held: boolean } = {
    db,
    held: false,
    release: () => release(),
    load: vi.fn(async (key: string) => {
      if (deps.held) await gate;
      return db.get(key);
    }),
    save: vi.fn(async (key: string, contents: Record<string, string>) => {
      db.set(key, { ...contents });
    }),
  };
  return deps;
}

describe("useStorageShim", () => {
  it("loads saved contents, then every save is what the next run starts with", async () => {
    const deps = memoryDeps({ "project:todo": { items: '["milk"]' } });
    const { result } = renderHook(() => useStorageShim("project:todo", undefined, deps));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.current()).toEqual({ items: '["milk"]' });

    // A click in the preview saves (RunHandlers.onStorage) ...
    act(() => result.current.save({ items: '["milk","eggs"]' }));
    // ... and the next Run starts from it at once, without reloading the page.
    expect(result.current.current()).toEqual({ items: '["milk","eggs"]' });
    expect(deps.db.get("project:todo")).toEqual({ items: '["milk","eggs"]' });

    act(() => result.current.save({}));
    expect(result.current.current()).toEqual({});
  });

  it("starts from the seed when nothing was saved, and copies so runs cannot mutate it", async () => {
    const seed = { visits: "3" };
    const deps = memoryDeps();
    const { result } = renderHook(() => useStorageShim("exercise:visits", seed, deps));
    await waitFor(() => expect(result.current.ready).toBe(true));
    const first = result.current.current()!;
    first.visits = "99";
    expect(result.current.current()).toEqual({ visits: "3" });
    expect(seed).toEqual({ visits: "3" });
  });

  it("ignores saves that arrive before the saved contents have loaded", async () => {
    const deps = memoryDeps({ "project:todo": { items: '["milk"]' } });
    deps.held = true;
    const { result } = renderHook(() => useStorageShim("project:todo", undefined, deps));
    expect(result.current.ready).toBe(false);
    act(() => result.current.save({}));
    expect(deps.save).not.toHaveBeenCalled();
    deps.release();
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.current()).toEqual({ items: '["milk"]' });
    expect(deps.db.get("project:todo")).toEqual({ items: '["milk"]' });
  });

  it("without a key, never persists and always starts from the seed", async () => {
    const deps = memoryDeps();
    const { result } = renderHook(() => useStorageShim(null, { a: "1" }, deps));
    expect(result.current.ready).toBe(true);
    act(() => result.current.save({ a: "2" }));
    expect(result.current.current()).toEqual({ a: "1" });
    expect(deps.load).not.toHaveBeenCalled();
    expect(deps.save).not.toHaveBeenCalled();
  });

  it("reloads when the key changes", async () => {
    const deps = memoryDeps({ a: { k: "a" }, b: { k: "b" } });
    const { result, rerender } = renderHook(({ key }) => useStorageShim(key, undefined, deps), {
      initialProps: { key: "a" },
    });
    await waitFor(() => expect(result.current.current()).toEqual({ k: "a" }));
    rerender({ key: "b" });
    await waitFor(() => expect(result.current.current()).toEqual({ k: "b" }));
  });
});

describe("forPreview", () => {
  const base = {
    id: "x",
    files: {},
    entry: "index.html",
    helpers: [],
    seed: 5,
    fakeClock: true,
  };

  it("runs dom and canvas previews on the real clock and keeps the seed", () => {
    expect(forPreview({ ...base, mode: "dom" })).toEqual({
      ...base,
      mode: "dom",
      fakeClock: false,
    });
    expect(forPreview({ ...base, mode: "canvas", entry: "main.js" })).toMatchObject({
      fakeClock: false,
      seed: 5,
    });
  });

  it("keeps console runs (shown only once finished) on the fake clock, like their checks", () => {
    const request = { ...base, mode: "console" as const, entry: "main.js" };
    expect(forPreview(request)).toBe(request);
  });

  it("leaves requests without a fake clock untouched", () => {
    const request = { ...base, mode: "dom" as const, fakeClock: undefined };
    expect(forPreview(request)).toBe(request);
  });
});
