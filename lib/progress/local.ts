/**
 * Guest progress store (SPEC 3 "Local first", SPEC 7): completions, saved code, activity,
 * solution reveals and per-project localStorage shim contents, kept in IndexedDB through
 * idb-keyval under a stable local user id. Milestone 6 adds review cards, achievements and the
 * account that owns the data; for a signed-in learner this same store is the cache that
 * `lib/progress/sync.ts` keeps in step with the server.
 *
 * Every write is idempotent and keyed by the row's natural key, so replaying a write (two tabs,
 * a retry, the sync queue) never double-counts XP or loses a newer file:
 *
 * | key                              | value                                       |
 * | -------------------------------- | ------------------------------------------- |
 * | `meta:user-id`                   | local user id (this device's activity source) |
 * | `meta:owner`                     | account id the data belongs to (absent: guest) |
 * | `completion:<type>:<id>`         | Completion                                  |
 * | `code:<scope>:<scopeId>`         | SavedCode                                   |
 * | `activity:<YYYY-MM-DD>`          | ActivityDay                                 |
 * | `reveal:<type>:<id>`             | Reveal                                      |
 * | `review:<cardId>`                | ReviewCard                                  |
 * | `achievement:<id>`               | EarnedAchievement                           |
 * | `storage:<storageKey>`           | shim contents                               |
 *
 * Writes that change something are announced to `subscribeLocalChanges` listeners (the sync
 * engine). `replaceLocalData` (data from the server) announces nothing.
 *
 * When IndexedDB is unavailable (server rendering, some private windows) the store falls back
 * to memory for the page's lifetime, so the UI keeps working without persistence.
 */
import {
  clear,
  createStore,
  del,
  delMany,
  entries,
  get,
  set,
  setMany,
  update,
  type UseStore,
} from "idb-keyval";
import { pendingAccountBoot, resetAccountBootForTests } from "./boot-signal";
import { activityFromSources, activitySources, mergeSavedCode } from "./merge";
import type {
  ActivityCounts,
  ActivityDay,
  Completion,
  EarnedAchievement,
  GuestSnapshot,
  ItemType,
  ProgressData,
  Reveal,
  ReviewCard,
  SavedCode,
  SavedCodeScope,
} from "./types";
import { codeFitsSync } from "./limits";

export const GUEST_DB_NAME = "hoist-guest";
export const GUEST_STORE_NAME = "progress";

interface Kv {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  update<T>(key: string, fn: (old: T | undefined) => T): Promise<void>;
  entries(): Promise<[string, unknown][]>;
  setMany(rows: [string, unknown][]): Promise<void>;
  delMany(keys: string[]): Promise<void>;
  clear(): Promise<void>;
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
    async setMany(rows) {
      for (const [k, v] of rows) map.set(k, clone(v));
    },
    async delMany(keys) {
      for (const k of keys) map.delete(k);
    },
    async clear() {
      map.clear();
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
    setMany: (rows) => setMany(rows, store),
    delMany: (keys) => delMany(keys, store),
    clear: () => clear(store),
  };
}

let kv: Kv | null = null;
let cachedUserId: string | null = null;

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
  cachedUserId = null;
  listeners.clear();
  readGate = null;
  resetAccountBootForTests();
}

// ---------------------------------------------------------------------------
// Read gate (milestone 6)
// ---------------------------------------------------------------------------

let readGate: Promise<void> | null = null;

/**
 * Hold the UI's reads until `gate` settles. On a signed-in page load the sync engine refreshes
 * this store from the account; holding reads for that moment (it also times out) means a page
 * never shows, and then autosaves over, data older than the account's. Writes are not held.
 */
export function gateReads(gate: Promise<unknown>): void {
  const settled: Promise<void> = gate.then(
    () => undefined,
    () => undefined,
  );
  const current = settled.then(() => {
    if (readGate === current) readGate = null;
  });
  readGate = current;
}

async function ready(): Promise<void> {
  // Milestone 12 sync regression fix: the sync engine loads lazily, so its own gate may not be
  // set yet when the first read arrives. A signed-in device (one with an owner) also waits for
  // the header's pending boot (lib/progress/boot-signal.ts); guests never wait.
  const boot = pendingAccountBoot();
  if (boot && (await getOwner())) await boot;
  while (readGate) await readGate;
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
const reviewKey = (cardId: string) => `review:${cardId}`;
const achievementKey = (id: string) => `achievement:${id}`;
const OWNER_KEY = "meta:owner";
const USER_ID_KEY = "meta:user-id";

/** Key prefixes of progress rows (what `replaceLocalData` swaps out). */
const PROGRESS_PREFIXES = [
  "completion:",
  "code:",
  "activity:",
  "reveal:",
  "review:",
  "achievement:",
];

/** Completions that make a day count toward the streak (SPEC 5.15). */
export const STREAK_ITEM_TYPES: ReadonlySet<ItemType> = new Set<ItemType>([
  "task",
  "exercise",
  "quiz",
  "challenge",
  "review",
  "lesson",
  "project",
]);

// ---------------------------------------------------------------------------
// Change notifications (milestone 6 sync)
// ---------------------------------------------------------------------------

export type LocalChange =
  | { kind: "completion"; completion: Completion }
  | { kind: "reveal"; reveal: Reveal }
  | { kind: "code"; code: SavedCode }
  | { kind: "codeDelete"; scope: SavedCodeScope; scopeId: string; at: number }
  | { kind: "activity"; day: string; source: string; counts: ActivityCounts; at: number }
  | { kind: "review"; card: ReviewCard }
  | { kind: "achievement"; achievement: EarnedAchievement };

type ChangeListener = (change: LocalChange) => void;
const listeners = new Set<ChangeListener>();

/** Listen to every write that changed the store. Returns an unsubscribe function. */
export function subscribeLocalChanges(listener: ChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(change: LocalChange): void {
  for (const listener of listeners) {
    try {
      listener(change);
    } catch {
      // A listener's failure never breaks a write.
    }
  }
}

// ---------------------------------------------------------------------------
// Local user id and owner
// ---------------------------------------------------------------------------

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `local-${Math.random().toString(36).slice(2)}-${now().toString(36)}`;
}

/** The device's guest id, created once and kept until the data is cleared (log out). */
export async function getLocalUserId(): Promise<string> {
  if (cachedUserId) return cachedUserId;
  const db = store();
  let id: string | undefined;
  await db.update<string>(USER_ID_KEY, (old) => {
    id = old ?? randomId();
    return id;
  });
  cachedUserId = id!;
  return id!;
}

/** The account the stored progress belongs to, or null for a guest. */
export async function getOwner(): Promise<string | null> {
  return (await store().get<string>(OWNER_KEY)) ?? null;
}

export async function setOwner(owner: string | null): Promise<void> {
  if (owner) await store().set(OWNER_KEY, owner);
  else await store().del(OWNER_KEY);
}

// ---------------------------------------------------------------------------
// Completions and reveals
// ---------------------------------------------------------------------------

export async function getCompletion(type: ItemType, id: string): Promise<Completion | undefined> {
  await ready();
  return store().get<Completion>(completionKey(type, id));
}

async function listByPrefix<T>(prefix: string): Promise<T[]> {
  await ready();
  return (await store().entries())
    .filter(([key]) => key.startsWith(prefix))
    .map(([, value]) => value as T);
}

export function listCompletions(type?: ItemType): Promise<Completion[]> {
  return listByPrefix<Completion>(type ? `completion:${type}:` : "completion:");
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
 * completion `solutionRevealed`. A new completion of a task, exercise, quiz answer, challenge,
 * review card, lesson or project also counts toward today's streak.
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
  const done = result!;
  const items = done.created && STREAK_ITEM_TYPES.has(input.itemType) ? 1 : 0;
  if (done.created || done.xpAwarded > 0) emit({ kind: "completion", completion: done.completion });
  if (done.xpAwarded > 0 || items > 0) await recordActivity({ xp: done.xpAwarded, items });
  return done;
}

/** Record that the learner revealed an item's solution (kept until and after completion). */
export async function recordReveal(type: ItemType, id: string): Promise<Reveal> {
  let reveal: Reveal | undefined;
  let created = false;
  await store().update<Reveal>(revealKey(type, id), (old) => {
    created = !old;
    reveal = old ?? { itemType: type, itemId: id, revealedAt: now() };
    return reveal;
  });
  if (created) emit({ kind: "reveal", reveal: reveal! });
  return reveal!;
}

export async function getReveal(type: ItemType, id: string): Promise<Reveal | undefined> {
  await ready();
  return store().get<Reveal>(revealKey(type, id));
}

export function listReveals(): Promise<Reveal[]> {
  return listByPrefix<Reveal>("reveal:");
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
  let before: string | undefined;
  await store().update<SavedCode>(codeKey(input.scope, input.scopeId), (old) => {
    before = old ? JSON.stringify(old) : undefined;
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
  // Code larger than the sync protocol allows stays on this device (the server would reject
  // the whole batch or sign-in snapshot that carried it).
  if (before !== JSON.stringify(saved) && codeFitsSync(saved!))
    emit({ kind: "code", code: saved! });
  return saved!;
}

export async function loadCode(
  scope: SavedCodeScope,
  scopeId: string,
): Promise<SavedCode | undefined> {
  await ready();
  return store().get<SavedCode>(codeKey(scope, scopeId));
}

/**
 * Merge the account's copy of a file set (`GET /api/code/...`) into the device copy, per file
 * (the newer `fileUpdatedAt` wins, lib/progress/merge.ts), and return the result. Announces
 * nothing: the newer files came from the server, and the device's own newer files were queued
 * when they were saved.
 */
export async function mergeCodeFromServer(code: SavedCode): Promise<SavedCode> {
  let merged!: SavedCode;
  await store().update<SavedCode>(codeKey(code.scope, code.scopeId), (old) => {
    merged = old ? mergeSavedCode(old, code) : structuredClone(code);
    return merged;
  });
  return merged;
}

export async function deleteCode(scope: SavedCodeScope, scopeId: string): Promise<void> {
  await store().del(codeKey(scope, scopeId));
  emit({ kind: "codeDelete", scope, scopeId, at: now() });
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

/**
 * Add minutes, XP and streak items to a local day (today by default). The amounts go to this
 * device's counters (`sources[localUserId]`); the row's totals are the sums over devices.
 */
export async function recordActivity(input: {
  minutes?: number;
  xp?: number;
  items?: number;
  day?: string;
}): Promise<ActivityDay> {
  const day = input.day ?? localDay();
  const source = await getLocalUserId();
  let result: ActivityDay | undefined;
  await store().update<ActivityDay>(activityKey(day), (old) => {
    const sources = old ? { ...activitySources(old) } : {};
    // A milestone 4 row (no sources) belonged to this device.
    if (old && !old.sources && sources._) {
      sources[source] = sources._;
      delete sources._;
    }
    const mine = sources[source] ?? { minutes: 0, xp: 0, items: 0 };
    sources[source] = {
      minutes: mine.minutes + Math.max(0, input.minutes ?? 0),
      xp: mine.xp + Math.max(0, input.xp ?? 0),
      items: mine.items + Math.max(0, input.items ?? 0),
    };
    result = activityFromSources(day, sources);
    return result;
  });
  emit({
    kind: "activity",
    day,
    source,
    counts: result!.sources![source]!,
    at: now(),
  });
  return result!;
}

export async function getActivity(day: string = localDay()): Promise<ActivityDay | undefined> {
  await ready();
  return store().get<ActivityDay>(activityKey(day));
}

export async function listActivity(): Promise<ActivityDay[]> {
  return (await listByPrefix<ActivityDay>("activity:")).sort((a, b) => a.day.localeCompare(b.day));
}

// ---------------------------------------------------------------------------
// Review cards (lib/progress/review.ts is the public API)
// ---------------------------------------------------------------------------

export async function getReviewCard(cardId: string): Promise<ReviewCard | undefined> {
  await ready();
  return store().get<ReviewCard>(reviewKey(cardId));
}

export async function putReviewCard(card: ReviewCard): Promise<void> {
  await store().set(reviewKey(card.cardId), card);
  emit({ kind: "review", card });
}

/** Add a card unless it exists. Returns true when it was added. */
export async function addReviewCardIfMissing(card: ReviewCard): Promise<boolean> {
  let added = false;
  await store().update<ReviewCard>(reviewKey(card.cardId), (old) => {
    added = !old;
    return old ?? card;
  });
  if (added) emit({ kind: "review", card });
  return added;
}

export function listReviewCards(): Promise<ReviewCard[]> {
  return listByPrefix<ReviewCard>("review:");
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

export function listAchievements(): Promise<EarnedAchievement[]> {
  return listByPrefix<EarnedAchievement>("achievement:");
}

/**
 * Record an achievement once (the first `earnedAt` is kept). Returns true when it was new.
 * `silent` skips the change notification (the server already has it).
 */
export async function recordAchievement(
  achievementId: string,
  at: number = now(),
  options: { silent?: boolean } = {},
) {
  let created = false;
  let row: EarnedAchievement | undefined;
  await store().update<EarnedAchievement>(achievementKey(achievementId), (old) => {
    created = !old;
    row = old ?? { achievementId, earnedAt: at };
    return row;
  });
  if (created && !options.silent) emit({ kind: "achievement", achievement: row! });
  return created;
}

// ---------------------------------------------------------------------------
// localStorage shim contents (RunRequest.storageKey)
// ---------------------------------------------------------------------------

export function saveStorage(key: string, contents: Record<string, string>): Promise<void> {
  return store().set(storageKey(key), { ...contents });
}

export async function loadStorage(key: string): Promise<Record<string, string> | undefined> {
  await ready();
  return store().get<Record<string, string>>(storageKey(key));
}

// ---------------------------------------------------------------------------
// Export, replace and clear (milestone 6)
// ---------------------------------------------------------------------------

/** Every row in the store. `ungated` is for the sync engine itself (see `gateReads`). */
export async function exportSnapshot(options: { ungated?: boolean } = {}): Promise<GuestSnapshot> {
  if (!options.ungated) await ready();
  const localUserId = await getLocalUserId();
  const snapshot: GuestSnapshot = {
    localUserId,
    completions: [],
    savedCode: [],
    activity: [],
    reveals: [],
    reviewCards: [],
    achievements: [],
    storage: {},
  };
  for (const [key, value] of await store().entries()) {
    if (key.startsWith("completion:")) snapshot.completions.push(value as Completion);
    else if (key.startsWith("code:")) snapshot.savedCode.push(value as SavedCode);
    else if (key.startsWith("activity:")) {
      const row = value as ActivityDay;
      // Rows from before milestone 6 belong to this device.
      snapshot.activity.push(
        row.sources
          ? row
          : activityFromSources(row.day, { [localUserId]: activitySources(row)._! }),
      );
    } else if (key.startsWith("reveal:")) snapshot.reveals.push(value as Reveal);
    else if (key.startsWith("review:")) snapshot.reviewCards.push(value as ReviewCard);
    else if (key.startsWith("achievement:")) {
      snapshot.achievements.push(value as EarnedAchievement);
    } else if (key.startsWith("storage:")) {
      snapshot.storage[key.slice("storage:".length)] = value as Record<string, string>;
    }
  }
  return snapshot;
}

/**
 * Swap every progress row for `data` (the account's merged state) and record the owner.
 * The device id and localStorage shim contents stay. Announces nothing: the data came from the
 * server.
 */
export async function replaceLocalData(data: ProgressData, owner: string | null): Promise<void> {
  const db = store();
  const old = (await db.entries())
    .map(([key]) => key)
    .filter((key) => PROGRESS_PREFIXES.some((prefix) => key.startsWith(prefix)));
  await db.delMany(old);
  const rows: [string, unknown][] = [
    ...data.completions.map((c) => [completionKey(c.itemType, c.itemId), c] as [string, unknown]),
    ...data.savedCode.map((c) => [codeKey(c.scope, c.scopeId), c] as [string, unknown]),
    ...data.activity.map((a) => [activityKey(a.day), a] as [string, unknown]),
    ...data.reveals.map((r) => [revealKey(r.itemType, r.itemId), r] as [string, unknown]),
    ...data.reviewCards.map((c) => [reviewKey(c.cardId), c] as [string, unknown]),
    ...data.achievements.map((a) => [achievementKey(a.achievementId), a] as [string, unknown]),
  ];
  if (rows.length > 0) await db.setMany(rows);
  await setOwner(owner);
}

/**
 * Forget everything on this device (log out, account deleted): progress, code, shim contents,
 * the owner and the device id (the next guest is a new activity source).
 */
export async function clearLocalData(): Promise<void> {
  await store().clear();
  cachedUserId = null;
}
