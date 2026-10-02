/**
 * Account sync on the device (SPEC 5.16): guest → account merge on sign-up and log-in, and
 * debounced sync of every later change through an offline queue.
 *
 * - The IndexedDB store (lib/progress/local.ts) stays the source the UI reads, for guests and
 *   signed-in learners alike. `meta:owner` records which account the data belongs to.
 * - `signInMerge(user)` runs after sign-up, log-in and on every page load while signed in:
 *   a guest's data (no owner) is sent as a snapshot and merged into the account; data of the
 *   same account just sends its queued events; data of another account is wiped first. The
 *   server answers with the merged state, which is merged once more with whatever the device
 *   wrote meanwhile and then replaces the local rows.
 * - `startSync(userId)` listens to local writes (`subscribeLocalChanges`) and settings changes,
 *   appends one event per change to a queue in IndexedDB (database `hoist-sync`) and flushes it
 *   one second after the last change. Batches go out in order; the server acknowledges event
 *   ids and the device deletes exactly those. Failures keep the queue and retry with backoff
 *   (1 s doubling to 60 s), and immediately when the browser comes back online. Every event is
 *   state-based and idempotent, so a replay after a lost response is harmless.
 * - `signOutLocal()` forgets the device copy (progress, code, queue) after logging out or
 *   deleting the account, so the next person on this device starts as a fresh guest.
 *
 * Settings: a whole-object "newer edit wins" rule. The device keeps the time of its last
 * settings edit in `localStorage["hoist-settings-updated-at"]`; the account keeps
 * `users.settings.updatedAt`. On log-in the newer copy wins; later edits sync as events.
 */
import { createStore, del, delMany, entries, set, type UseStore } from "idb-keyval";
import { api, ApiError, useAuth, type ClientUser } from "@/lib/auth/client";
import {
  readSettings,
  subscribeSettings,
  writeSettings,
  type Settings,
} from "@/lib/settings/schema";
import { isThemePreference, setThemePreference, subscribeTheme } from "@/lib/theme/theme";
import {
  clearLocalData,
  exportSnapshot,
  gateReads,
  getOwner,
  localDay,
  recordAchievement,
  replaceLocalData,
  subscribeLocalChanges,
  type LocalChange,
} from "./local";
import { mergeProgress, progressOf } from "./merge";
import { useProgress } from "./store";
import type { SettingsPayload, SyncEventInput } from "./sync-schema";
import type { EarnedAchievement, ProgressData } from "./types";
import type { UserSettings } from "@/lib/db/schema";

export const SYNC_DEBOUNCE_MS = 1000;
export const SYNC_BATCH_SIZE = 200;
const MAX_BACKOFF_MS = 60_000;
export const SETTINGS_UPDATED_AT_KEY = "hoist-settings-updated-at";

// ---------------------------------------------------------------------------
// Queue (IndexedDB `hoist-sync`/`queue`, memory fallback)
// ---------------------------------------------------------------------------

interface QueueKv {
  entries(): Promise<[string, SyncEventInput][]>;
  set(key: string, value: SyncEventInput): Promise<void>;
  delMany(keys: string[]): Promise<void>;
  del(key: string): Promise<void>;
}

function memoryQueue(): QueueKv {
  const map = new Map<string, SyncEventInput>();
  return {
    async entries() {
      return [...map.entries()];
    },
    async set(key, value) {
      map.set(key, structuredClone(value));
    },
    async delMany(keys) {
      for (const k of keys) map.delete(k);
    },
    async del(key) {
      map.delete(key);
    },
  };
}

function idbQueue(store: UseStore): QueueKv {
  return {
    entries: async () =>
      (await entries<string, SyncEventInput>(store)).map(([k, v]) => [String(k), v]),
    set: (key, value) => set(key, value, store),
    delMany: (keys) => delMany(keys, store),
    del: (key) => del(key, store),
  };
}

let queueKv: QueueKv | null = null;
function queue(): QueueKv {
  if (queueKv) return queueKv;
  try {
    if (typeof indexedDB === "undefined") throw new Error("no IndexedDB");
    queueKv = idbQueue(createStore("hoist-sync", "queue"));
  } catch {
    queueKv = memoryQueue();
  }
  return queueKv;
}

let seq = 0;
/** Sortable key: time, then a counter, so the queue replays in the order changes happened. */
function queueKey(): string {
  seq = (seq + 1) % 1_000_000;
  return `${String(Date.now()).padStart(15, "0")}-${String(seq).padStart(6, "0")}`;
}

function eventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Turn a local change into a sync event. */
export function changeToEvent(change: LocalChange): SyncEventInput {
  const id = eventId();
  switch (change.kind) {
    case "completion":
      return { id, type: "completion", completion: change.completion };
    case "reveal":
      return { id, type: "reveal", reveal: change.reveal };
    case "code":
      return { id, type: "code", code: change.code };
    case "codeDelete":
      return {
        id,
        type: "codeDelete",
        scope: change.scope,
        scopeId: change.scopeId,
        at: change.at,
      };
    case "activity":
      return {
        id,
        type: "activity",
        day: change.day,
        source: change.source,
        counts: change.counts,
        at: change.at,
      };
    case "review":
      return { id, type: "review", card: change.card };
    case "achievement":
      return { id, type: "achievement", achievement: change.achievement };
  }
}

export async function enqueue(event: SyncEventInput): Promise<void> {
  await queue().set(queueKey(), event);
  status.set({ pending: status.get().pending + 1 });
}

export async function pendingEvents(): Promise<[string, SyncEventInput][]> {
  return (await queue().entries()).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

export async function clearQueue(): Promise<void> {
  const keys = (await queue().entries()).map(([k]) => k);
  if (keys.length > 0) await queue().delMany(keys);
  status.set({ pending: 0 });
}

/**
 * Drop events superseded by a later one in the same batch: a later activity event for the same
 * day and device, or a later code event for the same file set, carries everything the earlier
 * one did. Order is kept.
 */
export function compact(events: SyncEventInput[]): SyncEventInput[] {
  const keyOf = (e: SyncEventInput) =>
    e.type === "activity"
      ? `a:${e.day}:${e.source}`
      : e.type === "code"
        ? `c:${e.code.scope}:${e.code.scopeId}`
        : e.type === "settings"
          ? "s"
          : null;
  const last = new Map<string, number>();
  events.forEach((e, i) => {
    const k = keyOf(e);
    if (k) last.set(k, i);
  });
  return events.filter((e, i) => {
    const k = keyOf(e);
    return k === null || last.get(k) === i;
  });
}

// ---------------------------------------------------------------------------
// Status (for a quiet "saved / offline" line)
// ---------------------------------------------------------------------------

export interface SyncStatus {
  state: "idle" | "syncing" | "offline";
  pending: number;
  lastSyncedAt: number | null;
}

const status = (() => {
  let value: SyncStatus = { state: "idle", pending: 0, lastSyncedAt: null };
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(patch: Partial<SyncStatus>) {
      value = { ...value, ...patch };
      for (const l of listeners) l();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
})();

export const getSyncStatus = status.get;
export const subscribeSyncStatus = status.subscribe;

// ---------------------------------------------------------------------------
// Server calls
// ---------------------------------------------------------------------------

interface SyncResponse {
  applied: string[];
  earned: EarnedAchievement[];
  settings: UserSettings;
  data?: ProgressData;
}

let fetcher: typeof fetch | undefined;
let debounceMs = SYNC_DEBOUNCE_MS;

/** Tests: swap `fetch` and the debounce. */
export function configureSyncForTests(options: { fetcher?: typeof fetch; debounceMs?: number }) {
  fetcher = options.fetcher;
  debounceMs = options.debounceMs ?? SYNC_DEBOUNCE_MS;
}

function postSync(body: object, keepalive = false): Promise<SyncResponse> {
  return api<SyncResponse>("/api/progress/sync", { body, keepalive, fetcher });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function readSettingsUpdatedAt(): number {
  try {
    return Number(window.localStorage.getItem(SETTINGS_UPDATED_AT_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

function writeSettingsUpdatedAt(at: number): void {
  try {
    window.localStorage.setItem(SETTINGS_UPDATED_AT_KEY, String(at));
  } catch {
    // Storage unavailable: the next log-in treats local settings as old.
  }
}

export function localSettingsPayload(): SettingsPayload {
  return { values: readSettings(), updatedAt: readSettingsUpdatedAt() };
}

let applyingRemoteSettings = false;

/** Apply the account's settings when they are newer than the device's last edit. */
export function applyServerSettings(server: UserSettings | null | undefined): boolean {
  if (!server || typeof server.updatedAt !== "number") return false;
  if (server.updatedAt <= readSettingsUpdatedAt()) return false;
  const { updatedAt, ...values } = server;
  applyingRemoteSettings = true;
  try {
    const next = writeSettings(values as Partial<Settings>);
    if (isThemePreference(next.theme)) setThemePreference(next.theme);
    writeSettingsUpdatedAt(updatedAt);
  } finally {
    applyingRemoteSettings = false;
  }
  return true;
}

function onSettingsEdited(): void {
  if (applyingRemoteSettings) return;
  const at = Date.now();
  writeSettingsUpdatedAt(at);
  if (!active) return;
  void enqueue({
    id: eventId(),
    type: "settings",
    settings: { values: readSettings(), updatedAt: at },
  }).then(() => schedule());
}

// ---------------------------------------------------------------------------
// Running sync
// ---------------------------------------------------------------------------

interface Active {
  userId: string;
  cleanup: () => void;
  timer: ReturnType<typeof setTimeout> | undefined;
  backoff: number;
  flushing: Promise<void> | null;
}

let active: Active | null = null;

export function isSyncing(): boolean {
  return active !== null;
}

function schedule(delay: number = debounceMs): void {
  if (!active) return;
  if (active.timer !== undefined) clearTimeout(active.timer);
  active.timer = setTimeout(() => {
    if (active) active.timer = undefined;
    void flush();
  }, delay);
}

/** Send everything queued, in order, batch by batch. Resolves when done or on failure. */
export function flush(options: { keepalive?: boolean } = {}): Promise<void> {
  if (!active) return Promise.resolve();
  const run = active;
  if (run.flushing) return run.flushing;
  run.flushing = (async () => {
    try {
      for (;;) {
        const batch = (await pendingEvents()).slice(0, SYNC_BATCH_SIZE);
        if (batch.length === 0) break;
        status.set({ state: "syncing", pending: batch.length });
        const events = compact(batch.map(([, e]) => e));
        let response: SyncResponse;
        try {
          response = await postSync({ events, today: localDay() }, options.keepalive);
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            // Signed out elsewhere (or the session expired): stop; the next page load decides.
            stopSync();
            useAuth.getState().setUser(null);
            return;
          }
          if (error instanceof ApiError && error.status === 400) {
            // A batch the server will never accept: drop it rather than block the queue.
            await queue().delMany(batch.map(([k]) => k));
            continue;
          }
          status.set({ state: "offline" });
          run.backoff = Math.min(MAX_BACKOFF_MS, Math.max(1000, run.backoff * 2));
          schedule(run.backoff);
          return;
        }
        // Events compacted away were superseded; the batch as a whole is acknowledged.
        const acked = new Set(response.applied);
        const sentIds = new Set(events.map((e) => e.id));
        await queue().delMany(
          batch.filter(([, e]) => acked.has(e.id) || !sentIds.has(e.id)).map(([k]) => k),
        );
        for (const a of response.earned ?? []) {
          await recordAchievement(a.achievementId, a.earnedAt, { silent: true });
        }
        run.backoff = 0;
      }
      status.set({ state: "idle", pending: 0, lastSyncedAt: Date.now() });
    } finally {
      run.flushing = null;
    }
  })();
  return run.flushing;
}

/** Start syncing local changes for a signed-in learner (idempotent per user). */
export function startSync(userId: string): void {
  if (active?.userId === userId) return;
  stopSync();
  const offChanges = subscribeLocalChanges((change) => {
    void enqueue(changeToEvent(change)).then(() => schedule());
  });
  const cleanups = [offChanges];
  if (typeof window !== "undefined") {
    cleanups.push(subscribeSettings(onSettingsEdited), subscribeTheme(onSettingsEdited));
    const online = () => schedule(0);
    const hidden = () => {
      if (document.visibilityState === "hidden") void flush({ keepalive: true });
    };
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", hidden);
    cleanups.push(() => {
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", hidden);
    });
  }
  active = {
    userId,
    cleanup: () => cleanups.forEach((fn) => fn()),
    timer: undefined,
    backoff: 0,
    flushing: null,
  };
  schedule();
}

export function stopSync(): void {
  if (!active) return;
  if (active.timer !== undefined) clearTimeout(active.timer);
  active.cleanup();
  active = null;
}

// ---------------------------------------------------------------------------
// Sign-in merge and sign-out
// ---------------------------------------------------------------------------

/** Release the read gate set by `bootAccount` (no-op when none is held). */
let releaseReads: () => void = () => {};

/**
 * Bring the device and the account together after sign-up / log-in, and on page load while
 * signed in. See the module comment. Starts sync when done.
 */
export async function signInMerge(user: Pick<ClientUser, "id">): Promise<void> {
  stopSync();
  const owner = await getOwner();
  if (owner && owner !== user.id) {
    await clearLocalData();
    await clearQueue();
  }
  // Changes made while the request is out are queued and sent once sync starts.
  const offTemp = subscribeLocalChanges((change) => void enqueue(changeToEvent(change)));
  try {
    const queued = owner === user.id ? await pendingEvents() : [];
    const body: Record<string, unknown> = {
      events: compact(queued.map(([, e]) => e)),
      settings: localSettingsPayload(),
      today: localDay(),
      full: true,
    };
    if (owner !== user.id) {
      const snapshot = await exportSnapshot({ ungated: true });
      body.snapshot = { ...progressOf(snapshot), localUserId: snapshot.localUserId };
    }
    const response = await postSync(body);
    if (queued.length > 0) await queue().delMany(queued.map(([k]) => k));
    // Keep anything written on this device while the request was out.
    const current = progressOf(await exportSnapshot({ ungated: true }));
    await replaceLocalData(mergeProgress(response.data ?? current, current), user.id);
    releaseReads();
    applyServerSettings(response.settings);
    await useProgress.getState().reload();
    status.set({
      state: "idle",
      pending: (await pendingEvents()).length,
      lastSyncedAt: Date.now(),
    });
  } finally {
    offTemp();
    releaseReads();
  }
  startSync(user.id);
}

/** Forget this device's copy of the account (after log-out or account deletion). */
export async function signOutLocal(): Promise<void> {
  stopSync();
  await clearLocalData();
  await clearQueue();
  releaseReads();
  await useProgress.getState().reload();
}

/** Log out: push what is queued (best effort), end the session, forget the device copy. */
export async function logOut(): Promise<void> {
  try {
    await flush();
  } catch {
    // Offline: the queue is dropped with the device copy.
  }
  try {
    await api("/api/auth/logout", { method: "POST", body: {}, fetcher });
  } finally {
    await signOutLocal();
    useAuth.getState().setUser(null);
  }
}

/** Longest a signed-in page waits for the account's data before showing the device copy. */
export const BOOT_READ_GATE_MS = 4000;

let booted: Promise<void> | null = null;

/**
 * Once per page load (the header calls it): find out who is signed in and bring the device in
 * step. While a signed-in device is refreshed from the account, the UI's reads wait (at most
 * `BOOT_READ_GATE_MS`). A guest whose device still holds an account's data (logged out
 * elsewhere, session expired) gets a clean guest store. Offline: keep the device copy and queue.
 */
export function bootAccount(): Promise<void> {
  if (booted) return booted;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
    setTimeout(resolve, BOOT_READ_GATE_MS);
  });
  releaseReads = release;
  gateReads(gate);
  booted = (async () => {
    try {
      const owner = await getOwner();
      // A guest device has nothing to refresh: let the page read at once.
      if (!owner) release();
      let user: ClientUser | null;
      try {
        user = (await api<{ user: ClientUser | null }>("/api/auth/session", { fetcher })).user;
      } catch {
        release();
        if (owner) startSync(owner);
        useAuth.getState().setUser(null);
        return;
      }
      useAuth.getState().setUser(user);
      if (user) {
        try {
          await signInMerge(user);
        } catch {
          // Offline or a server error: keep using the device copy and keep queueing.
          startSync(user.id);
        }
      } else if (owner) {
        await signOutLocal();
      }
    } finally {
      release();
    }
  })();
  return booted;
}

/** Tests: forget the boot and stop syncing. */
export function resetSyncForTests(): void {
  stopSync();
  releaseReads();
  releaseReads = () => {};
  booted = null;
  queueKv = null;
  status.set({ state: "idle", pending: 0, lastSyncedAt: null });
}
