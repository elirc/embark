/**
 * Guest progress store (SPEC 3 "Local first", SPEC 7): completions, saved code, activity,
 * solution reveals and per-project localStorage shim contents, kept in IndexedDB through
 * idb-keyval under a stable local user id.
 *
 * Every write is idempotent and keyed by the row's natural key, so replaying a write (two tabs,
 * a retry, the milestone 6 sync queue) never double-counts XP or loses a newer file:
 *
 * | key                              | value           |
 * | -------------------------------- | --------------- |
 * | `meta:user-id`                   | local user id   |
 * | `completion:<type>:<id>`         | Completion      |
 * | `code:<scope>:<scopeId>`         | SavedCode       |
 * | `activity:<YYYY-MM-DD>`          | ActivityDay     |
 * | `reveal:<type>:<id>`             | Reveal          |
 * | `storage:<storageKey>`           | shim contents   |
 *
 * When IndexedDB is unavailable (server rendering, some private windows) the store falls back
 * to memory for the page's lifetime, so the UI keeps working without persistence.
 */
import { createStore, del, entries, get, set, update, type UseStore } from "idb-keyval";
import type {
  ActivityDay,
  Completion,
  GuestSnapshot,
  ItemType,
  Reveal,
  SavedCode,
  SavedCodeScope,
} from "./types";

export const GUEST_DB_NAME = "hoist-guest";
export const GUEST_STORE_NAME = "progress";

interface Kv {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  update<T>(key: string, fn: (old: T | undefined) => T): Promise<void>;
  entries(): Promise<[string, unknown][]>;
}

function memoryKv(): Kv {
  const map = new Map<string, unknown>();
  const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
  return {
    async get<T>(key: string) {
      return clone(map.get(key) as T | undefined);
    },
    async set(key, value) {
      map.set(key, clone(value));
    },
    async del(key) {
      map.delete(key);
    },
    async update<T>(key: string, fn: (old: T | undefined) => T) {
      map.set(key, clone(fn(clone(map.get(key) as T | undefined))));
    },
    async entries() {
      return [...map.entries()].map(([k, v]) => [k, clone(v)] as [string, unknown]);
    },
  };
}

function idbKv(store: UseStore): Kv {
  return {
    get: <T>(key: string) => get<T>(key, store),
    set: (key, value) => set(key, value, store),
    del: (key) => del(key, store),
    update: <T>(key: string, fn: (old: T | undefined) => T) => update<T>(key, fn, store),
    entries: async () => (await entries(store)).map(([k, v]) => [String(k), v]),
  };
}

let kv: Kv | null = null;

function store(): Kv {
  if (kv) return kv;
  try {
    if (typeof indexedDB === "undefined") throw new Error("no IndexedDB");
    kv = idbKv(createStore(GUEST_DB_NAME, GUEST_STORE_NAME));
  } catch {
    kv = memoryKv();
  }
  return kv;
}

/** Tests: start over with a fresh store (a new IndexedDB factory, or memory). */
export function resetGuestStoreForTests(options: { memory?: boolean } = {}): void {
  kv = options.memory ? memoryKv() : null;
}

const now = () => Date.now();

/** Local calendar day `YYYY-MM-DD` (streaks and the activity grid use the learner's time zone). */
export function localDay(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const completionKey = (type: ItemType, id: string) => `completion:${type}:${id}`;
const revealKey = (type: ItemType, id: string) => `reveal:${type}:${id}`;
const codeKey = (scope: SavedCodeScope, id: string) => `code:${scope}:${id}`;
const activityKey = (day: string) => `activity:${day}`;
const storageKey = (key: string) => `storage:${key}`;

// ---------------------------------------------------------------------------
// Local user id
// ---------------------------------------------------------------------------

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `local-${Math.random().toString(36).slice(2)}-${now().toString(36)}`;
}

/** The device's guest id, created once and kept forever (it is the merge's source id). */
export async function getLocalUserId(): Promise<string> {
  const db = store();
  let id: string | undefined;
  await db.update<string>("meta:user-id", (old) => {
    id = old ?? randomId();
    return id;
  });
  return id!;
}

// ---------------------------------------------------------------------------
// Completions and reveals
// ---------------------------------------------------------------------------

export function getCompletion(type: ItemType, id: string): Promise<Completion | undefined> {
  return store().get<Completion>(completionKey(type, id));
}

export async function listCompletions(type?: ItemType): Promise<Completion[]> {
  const prefix = type ? `completion:${type}:` : "completion:";
  return (await store().entries())
    .filter(([key]) => key.startsWith(prefix))
    .map(([, value]) => value as Completion);
}

export interface MarkCompleteInput {
  itemType: ItemType;
  itemId: string;
  xp: number;
  solutionRevealed?: boolean;
  completedAt?: number;
}

export interface MarkCompleteResult {
  completion: Completion;
  /** False when the item was already complete (nothing changed, no XP awarded twice). */
  created: boolean;
  /** XP added by this call (0 when already complete; the difference when xp rose). */
  xpAwarded: number;
}

/**
 * Record a completion. Idempotent: completing an item again keeps the first completion and
 * awards nothing, unless the new XP is higher (then the row keeps the highest XP, as the merge
 * does, and only the difference is added to today's activity). A recorded reveal marks the
 * completion `solutionRevealed`.
 */
export async function markComplete(input: MarkCompleteInput): Promise<MarkCompleteResult> {
  const db = store();
  const revealed =
    input.solutionRevealed ||
    (await db.get<Reveal>(revealKey(input.itemType, input.itemId))) !== undefined;
  let result: MarkCompleteResult | undefined;
  await db.update<Completion>(completionKey(input.itemType, input.itemId), (old) => {
    if (old) {
      if (input.xp > old.xp) {
        const next = { ...old, xp: input.xp };
        result = { completion: next, created: false, xpAwarded: input.xp - old.xp };
        return next;
      }
      result = { completion: old, created: false, xpAwarded: 0 };
      return old;
    }
    const completion: Completion = {
      itemType: input.itemType,
      itemId: input.itemId,
      xp: Math.max(0, Math.round(input.xp)),
      solutionRevealed: revealed,
      completedAt: input.completedAt ?? now(),
    };
    result = { completion, created: true, xpAwarded: completion.xp };
    return completion;
  });
  if (result!.xpAwarded > 0) await recordActivity({ xp: result!.xpAwarded });
  return result!;
}

/** Record that the learner revealed an item's solution (kept until and after completion). */
export async function recordReveal(type: ItemType, id: string): Promise<Reveal> {
  let reveal: Reveal | undefined;
  await store().update<Reveal>(revealKey(type, id), (old) => {
    reveal = old ?? { itemType: type, itemId: id, revealedAt: now() };
    return reveal;
  });
  return reveal!;
}

export function getReveal(type: ItemType, id: string): Promise<Reveal | undefined> {
  return store().get<Reveal>(revealKey(type, id));
}

export async function listReveals(): Promise<Reveal[]> {
  return (await store().entries())
    .filter(([key]) => key.startsWith("reveal:"))
    .map(([, value]) => value as Reveal);
}

/** Total XP over every completion. */
export async function getXpTotal(): Promise<number> {
  return (await listCompletions()).reduce((sum, c) => sum + c.xp, 0);
}

// ---------------------------------------------------------------------------
// Saved code
// ---------------------------------------------------------------------------

export interface SaveCodeInput {
  scope: SavedCodeScope;
  scopeId: string;
  files: Record<string, string>;
  stepId?: string;
  name?: string;
  /** Override the clock (tests, merges). */
  at?: number;
}

/**
 * Save a workspace's files. Only files whose text changed get a new `fileUpdatedAt`, so a merge
 * can keep the newest copy of each file. Saving identical files changes nothing but `stepId`.
 */
export async function saveCode(input: SaveCodeInput): Promise<SavedCode> {
  const at = input.at ?? now();
  let saved: SavedCode | undefined;
  await store().update<SavedCode>(codeKey(input.scope, input.scopeId), (old) => {
    const fileUpdatedAt: Record<string, number> = {};
    let changed = !old;
    for (const [path, text] of Object.entries(input.files)) {
      if (old && old.files[path] === text) {
        fileUpdatedAt[path] = old.fileUpdatedAt[path] ?? old.updatedAt;
      } else {
        fileUpdatedAt[path] = at;
        changed = true;
      }
    }
    if (old && Object.keys(old.files).some((p) => !(p in input.files))) changed = true;
    saved = {
      scope: input.scope,
      scopeId: input.scopeId,
      files: { ...input.files },
      updatedAt: changed ? at : old!.updatedAt,
      fileUpdatedAt,
      ...(input.stepId !== undefined
        ? { stepId: input.stepId }
        : old?.stepId !== undefined
          ? { stepId: old.stepId }
          : {}),
      ...(input.name !== undefined ? { name: input.name } : old?.name ? { name: old.name } : {}),
    };
    return saved;
  });
  return saved!;
}

export function loadCode(scope: SavedCodeScope, scopeId: string): Promise<SavedCode | undefined> {
  return store().get<SavedCode>(codeKey(scope, scopeId));
}

export function deleteCode(scope: SavedCodeScope, scopeId: string): Promise<void> {
  return store().del(codeKey(scope, scopeId));
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

/** Add minutes and XP to a local day (today by default). */
export async function recordActivity(input: {
  minutes?: number;
  xp?: number;
  day?: string;
}): Promise<ActivityDay> {
  const day = input.day ?? localDay();
  let result: ActivityDay | undefined;
  await store().update<ActivityDay>(activityKey(day), (old) => {
    result = {
      day,
      minutes: (old?.minutes ?? 0) + Math.max(0, input.minutes ?? 0),
      xp: (old?.xp ?? 0) + Math.max(0, input.xp ?? 0),
    };
    return result;
  });
  return result!;
}

export function getActivity(day: string = localDay()): Promise<ActivityDay | undefined> {
  return store().get<ActivityDay>(activityKey(day));
}

export async function listActivity(): Promise<ActivityDay[]> {
  return (await store().entries())
    .filter(([key]) => key.startsWith("activity:"))
    .map(([, value]) => value as ActivityDay)
    .sort((a, b) => a.day.localeCompare(b.day));
}

// ---------------------------------------------------------------------------
// localStorage shim contents (RunRequest.storageKey)
// ---------------------------------------------------------------------------

export function saveStorage(key: string, contents: Record<string, string>): Promise<void> {
  return store().set(storageKey(key), { ...contents });
}

export function loadStorage(key: string): Promise<Record<string, string> | undefined> {
  return store().get<Record<string, string>>(storageKey(key));
}

// ---------------------------------------------------------------------------
// Export (data export, milestone 6 merge)
// ---------------------------------------------------------------------------

export async function exportSnapshot(): Promise<GuestSnapshot> {
  const localUserId = await getLocalUserId();
  const snapshot: GuestSnapshot = {
    localUserId,
    completions: [],
    savedCode: [],
    activity: [],
    reveals: [],
    storage: {},
  };
  for (const [key, value] of await store().entries()) {
    if (key.startsWith("completion:")) snapshot.completions.push(value as Completion);
    else if (key.startsWith("code:")) snapshot.savedCode.push(value as SavedCode);
    else if (key.startsWith("activity:")) snapshot.activity.push(value as ActivityDay);
    else if (key.startsWith("reveal:")) snapshot.reveals.push(value as Reveal);
    else if (key.startsWith("storage:")) {
      snapshot.storage[key.slice("storage:".length)] = value as Record<string, string>;
    }
  }
  return snapshot;
}
