"use client";

/**
 * The handbook's browser-local progress store: pages marked as read, exercise worksheets
 * (checklist, rubric scores, reflection answers, notes) and the last page visited. The format,
 * parser and merge live in ./progress-data.ts.
 *
 * It follows the Learning Studio's store (lib/studio/store.ts): one in-memory snapshot shared by
 * every subscriber through `useSyncExternalStore`; discrete changes (a checkbox, a score, "Mark
 * as read") are written at once, typing (reflections, notes) and page visits are debounced and
 * flushed on `pagehide` and when the page is hidden; a refused write (quota, privacy mode) sets
 * `storageError` and keeps the change in memory (and replayable, like unsaved typing); and one
 * module-level `storage` listener parses another tab's write once for all subscribers, replaying
 * this tab's unsaved changes on top. The listener stays installed when the last subscriber
 * unmounts (a client-side visit to a page without handbook parts), so the in-memory snapshot never
 * goes stale and the next write never drops what another tab saved meanwhile.
 */
import { useSyncExternalStore } from "react";
import {
  EMPTY_HANDBOOK,
  HANDBOOK_STORAGE_KEY,
  HandbookDataError,
  MAX_HANDBOOK_IMPORT_BYTES,
  MAX_NOTES_LENGTH,
  MAX_REFLECTION_LENGTH,
  emptyHandbookData,
  emptyWorksheet,
  isHandbookSlug,
  isWorksheetKey,
  mergeHandbookData,
  parseHandbookData,
  type HandbookProgressData,
  type HandbookWorksheetState,
  type RubricScore,
} from "./progress-data";

export interface HandbookSnapshot {
  data: HandbookProgressData;
  /** False on the server and during hydration: the data is not read yet. */
  ready: boolean;
  /** True when the browser refused the last write (or the stored data could not be read). */
  storageError: boolean;
}

type Updater = (data: HandbookProgressData) => HandbookProgressData;

const serverSnapshot: HandbookSnapshot = {
  data: EMPTY_HANDBOOK,
  ready: false,
  storageError: false,
};
let snapshot: HandbookSnapshot | null = null;
const listeners = new Set<() => void>();
/** Typing and visits wait this long, so a keystroke never serializes all the data. */
export const HANDBOOK_WRITE_DELAY_MS = 300;
/**
 * Changes not yet in storage (deferred typing, or writes the browser refused), replayed over
 * another tab's update.
 */
let pending: Updater[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let pageListenersInstalled = false;

function read(): HandbookSnapshot {
  try {
    const raw = window.localStorage.getItem(HANDBOOK_STORAGE_KEY);
    return {
      data: raw ? parseHandbookData(JSON.parse(raw)) : emptyHandbookData(),
      ready: true,
      storageError: false,
    };
  } catch (error) {
    // Unreadable JSON in storage is not a storage failure: start clean (the next write replaces
    // it). Blocked storage is reported.
    const unreadable = error instanceof SyntaxError || error instanceof HandbookDataError;
    return {
      data: snapshot?.data ?? emptyHandbookData(),
      ready: true,
      storageError: !unreadable,
    };
  }
}

function getSnapshot(): HandbookSnapshot {
  if (!snapshot) snapshot = typeof window === "undefined" ? serverSnapshot : read();
  return snapshot;
}

const getServerSnapshot = () => serverSnapshot;

function emit() {
  listeners.forEach((listener) => listener());
}

/** Write to storage; false when the browser refuses (quota, privacy mode). */
function persist(data: HandbookProgressData): boolean {
  try {
    window.localStorage.setItem(HANDBOOK_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function clearFlushTimer() {
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = null;
}

/**
 * Write deferred changes now: on `pagehide`, when the page is hidden, before an export or an
 * import, and when the debounce elapses. A refused write sets `storageError`.
 */
export function flushHandbook() {
  clearFlushTimer();
  if (!pending.length || !snapshot) return;
  const storageError = !persist(snapshot.data);
  // A refused write keeps its changes pending: another tab's update replays them, and the next
  // flush retries.
  if (!storageError) pending = [];
  if (storageError !== snapshot.storageError) {
    snapshot = { ...snapshot, storageError };
    emit();
  }
}

/** One storage listener for every subscriber: parse another tab's write once, then fan out. */
function onStorage(event: StorageEvent) {
  if (event.key !== HANDBOOK_STORAGE_KEY && event.key !== null) return;
  const next = read();
  snapshot =
    pending.length && !next.storageError
      ? { ...next, data: pending.reduce((data, updater) => updater(data), next.data) }
      : next;
  emit();
}

function onVisibilityChange() {
  if (document.visibilityState === "hidden") flushHandbook();
}

function installPageListeners() {
  if (pageListenersInstalled) return;
  pageListenersInstalled = true;
  // Never removed: a write pending after the last subscriber unmounts must still land, and
  // another tab's write while nothing is mounted must still reach the snapshot.
  window.addEventListener("pagehide", flushHandbook);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("storage", onStorage);
}

function subscribe(listener: () => void) {
  installPageListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Apply a change. Immediate writes (the default) also carry any deferred changes; deferred
 * writes update memory and the UI at once and reach storage after HANDBOOK_WRITE_DELAY_MS.
 */
function update(updater: Updater, { defer = false }: { defer?: boolean } = {}) {
  const current = getSnapshot();
  if (!current.ready) return; // server render
  const data = updater(current.data);
  if (data === current.data) return;
  if (defer) {
    pending.push(updater);
    snapshot = { data, ready: true, storageError: current.storageError };
    clearFlushTimer();
    flushTimer = setTimeout(flushHandbook, HANDBOOK_WRITE_DELAY_MS);
  } else {
    clearFlushTimer();
    const storageError = !persist(data);
    pending = storageError ? [...pending, updater] : [];
    snapshot = { data, ready: true, storageError };
  }
  emit();
}

/** Change one exercise's worksheet (created on first change). */
function updateSheet(
  slug: string,
  change: (sheet: HandbookWorksheetState) => HandbookWorksheetState | null,
): Updater {
  return (data) => {
    const now = new Date().toISOString();
    const current = data.worksheets[slug] ?? emptyWorksheet(now);
    const next = change(current);
    if (!next) return data;
    return { ...data, worksheets: { ...data.worksheets, [slug]: { ...next, updatedAt: now } } };
  };
}

export const handbookActions = {
  /** Mark a page as read now (or at `at`). */
  markRead(slug: string, at = new Date().toISOString()) {
    if (!isHandbookSlug(slug)) return;
    update((data) => (data.read[slug] ? data : { ...data, read: { ...data.read, [slug]: at } }));
  },
  markUnread(slug: string) {
    update((data) => {
      if (!Object.hasOwn(data.read, slug)) return data;
      const read = { ...data.read };
      delete read[slug];
      return { ...data, read };
    });
  },
  /** Record the page being read as the one to come back to. */
  visit(slug: string, title: string) {
    if (!isHandbookSlug(slug)) return;
    update(
      (data) =>
        data.lastVisited?.slug === slug && data.lastVisited.title === title
          ? data
          : {
              ...data,
              lastVisited: { slug, title: title.slice(0, 300), at: new Date().toISOString() },
            },
      { defer: true },
    );
  },
  setCheck(slug: string, key: string, checked: boolean) {
    if (!isHandbookSlug(slug) || !isWorksheetKey(key)) return;
    update(
      updateSheet(slug, (sheet) =>
        sheet.checks[key] === checked
          ? null
          : { ...sheet, checks: { ...sheet.checks, [key]: checked } },
      ),
    );
  },
  /** Score a rubric row 0, 1 or 2; null clears it. */
  setScore(slug: string, key: string, score: RubricScore | null) {
    if (!isHandbookSlug(slug) || !isWorksheetKey(key)) return;
    update(
      updateSheet(slug, (sheet) => {
        if (sheet.scores[key] === score || (score === null && !(key in sheet.scores))) return null;
        const scores = { ...sheet.scores };
        if (score === null) delete scores[key];
        else scores[key] = score;
        return { ...sheet, scores };
      }),
    );
  },
  /** Typing: debounced. An empty answer removes the entry. */
  setReflection(slug: string, key: string, text: string) {
    if (!isHandbookSlug(slug) || !isWorksheetKey(key)) return;
    const clean = text.slice(0, MAX_REFLECTION_LENGTH);
    update(
      updateSheet(slug, (sheet) => {
        if ((sheet.reflections[key] ?? "") === clean) return null;
        const reflections = { ...sheet.reflections };
        if (clean) reflections[key] = clean;
        else delete reflections[key];
        return { ...sheet, reflections };
      }),
      { defer: true },
    );
  },
  /** Typing: debounced. */
  setNotes(slug: string, text: string) {
    if (!isHandbookSlug(slug)) return;
    const clean = text.slice(0, MAX_NOTES_LENGTH);
    update(
      updateSheet(slug, (sheet) => (sheet.notes === clean ? null : { ...sheet, notes: clean })),
      { defer: true },
    );
  },
  flush: flushHandbook,
};

export type HandbookStore = HandbookSnapshot & typeof handbookActions;

/**
 * The store's snapshot and actions, or a selected slice of the snapshot. A selector must return
 * a primitive or a value already in the snapshot (`s.data.read[slug]`, `s.data.worksheets[slug]`)
 * so that React sees the same value until the data changes.
 */
export function useHandbookProgress(): HandbookStore;
export function useHandbookProgress<T>(selector: (snapshot: HandbookSnapshot) => T): T;
export function useHandbookProgress<T>(selector?: (snapshot: HandbookSnapshot) => T) {
  const select = selector ?? ((s: HandbookSnapshot) => s as unknown as T);
  const value = useSyncExternalStore(
    subscribe,
    () => select(getSnapshot()),
    () => select(getServerSnapshot()),
  );
  return selector ? value : { ...(value as HandbookSnapshot), ...handbookActions };
}

/** The current data as a JSON export (pending typing is written first). */
export function exportHandbookData(): string {
  flushHandbook();
  const { data } = getSnapshot();
  return JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2);
}

/**
 * Merge an export into this browser's data (`mergeHandbookData`: local answers win, the newer
 * read date wins). Throws an Error with a message for the reader when the file is unusable.
 * Returns how many read pages and worksheets the file held.
 */
export function importHandbookData(json: string): { read: number; worksheets: number } {
  if (json.length > MAX_HANDBOOK_IMPORT_BYTES) {
    throw new Error("This file is too large. Choose a handbook JSON export under 4 MB.");
  }
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("This is not a readable JSON file.");
  }
  const parsed = parseHandbookData(value);
  flushHandbook();
  update((data) => mergeHandbookData(data, parsed));
  return {
    read: Object.keys(parsed.read).length,
    worksheets: Object.keys(parsed.worksheets).length,
  };
}

/** Forget the in-memory cache and any pending write (tests). */
export function resetHandbookCache() {
  clearFlushTimer();
  pending = [];
  snapshot = null;
}
