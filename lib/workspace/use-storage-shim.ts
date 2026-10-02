"use client";

/**
 * Content tooling pass 3: the `localStorage` shim of a visible preview, kept current.
 *
 * The sandbox's `localStorage` lives only as long as one run. To make a preview behave like a
 * real page across runs (save a to-do, press Run, the to-do is still there), the host keeps the
 * latest contents here and hands them to the next run:
 *
 * - on mount the saved contents are loaded for `key` (IndexedDB, lib/progress/local.ts), or the
 *   content's `seed` when nothing was saved yet;
 * - `save()` is wired to `RunHandlers.onStorage` (and `RunResult.storage`): it updates the copy
 *   in memory at once, so the very next run starts from it, and persists it under `key`;
 * - `current()` is what the next run's `RunRequest.storage` should be.
 *
 * Saves that arrive before the saved contents have loaded are ignored, so a run that started
 * early can never overwrite what an earlier visit saved. With `key: null` nothing persists and
 * every run starts from `seed` (exercises without a `storageKey`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadStorage, saveStorage } from "@/lib/progress/local";

export type StorageContents = Record<string, string>;

export interface StorageShim {
  /** True once the saved contents (or the seed) are known. Gate the first preview run on it. */
  ready: boolean;
  /** The contents the next run should start with; undefined for an empty store. */
  current(): StorageContents | undefined;
  /** New contents reported by the sandbox: kept for the next run and persisted. */
  save(storage: StorageContents): void;
}

export interface StorageShimDeps {
  load(key: string): Promise<StorageContents | undefined>;
  save(key: string, contents: StorageContents): Promise<void>;
}

const DEFAULT_DEPS: StorageShimDeps = { load: loadStorage, save: saveStorage };

export function useStorageShim(
  key: string | null,
  seed?: StorageContents,
  deps: StorageShimDeps = DEFAULT_DEPS,
): StorageShim {
  const contents = useRef<StorageContents | undefined>(seed ? { ...seed } : undefined);
  const loadedKey = useRef<string | null>(null);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const depsRef = useRef(deps);
  const seedRef = useRef(seed);
  useEffect(() => {
    depsRef.current = deps;
    seedRef.current = seed;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    loadedKey.current = null;
    contents.current = seedRef.current ? { ...seedRef.current } : undefined;
    depsRef.current.load(key).then(
      (stored) => {
        if (cancelled) return;
        if (stored) contents.current = { ...stored };
        loadedKey.current = key;
        setReadyKey(key);
      },
      () => {
        if (cancelled) return;
        loadedKey.current = key;
        setReadyKey(key);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  const ready = key === null || readyKey === key;

  const current = useCallback(() => {
    if (key === null) return seedRef.current ? { ...seedRef.current } : undefined;
    return contents.current ? { ...contents.current } : undefined;
  }, [key]);

  const save = useCallback(
    (storage: StorageContents) => {
      if (key === null || loadedKey.current !== key) return;
      contents.current = { ...storage };
      void depsRef.current.save(key, storage).catch(() => {});
    },
    [key],
  );

  return useMemo(() => ({ ready, current, save }), [ready, current, save]);
}
