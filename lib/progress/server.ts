/**
 * Server side of progress sync (SPEC 5.16, SPEC 7 "API"): reads a learner's rows, merges a guest
 * snapshot or a batch of events into them with the same rules as the device
 * (lib/progress/merge.ts), and writes back only the rows that changed.
 *
 * Trust rules for client-supplied days (SPEC 5.15 "local time zone"): an activity event's day
 * must be within one day of the UTC day of the event's own time, and that time must not be in
 * the future; snapshot days may not be later than tomorrow (UTC). Anything else is dropped.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import {
  achievements,
  activityDays,
  completions,
  reveals,
  reviewCards,
  savedCode,
  users,
  type UserSettings,
} from "@/lib/db/schema";
import { parseSettings } from "@/lib/settings/schema";
import { newAchievements } from "./achievements";
import type { ContentIndex } from "./content-index";
import { addDays, isPlausibleLocalDay, utcDay } from "./days";
import {
  activityFromSources,
  codeKey,
  completionKey,
  emptyProgress,
  mergeProgress,
  mergeSavedCode,
  progressOf,
} from "./merge";
import type { SettingsPayload, SyncEvent, SyncRequest } from "./sync-schema";
import type {
  ActivityDay,
  Completion,
  EarnedAchievement,
  ProgressData,
  Reveal,
  ReviewCard,
  SavedCode,
  SavedCodeScope,
} from "./types";

/** Clock skew allowed for event times. */
const FUTURE_SLACK_MS = 10 * 60_000;

// ---------------------------------------------------------------------------
// Rows <-> progress shapes
// ---------------------------------------------------------------------------

const ms = (d: Date | null | undefined) => (d ? d.getTime() : undefined);

export function loadProgress(db: Db, userId: string): ProgressData {
  const data = emptyProgress();
  data.completions = db
    .select()
    .from(completions)
    .where(eq(completions.userId, userId))
    .all()
    .map((r) => ({
      itemType: r.itemType as Completion["itemType"],
      itemId: r.itemId,
      xp: r.xp,
      solutionRevealed: r.solutionRevealed,
      completedAt: r.completedAt.getTime(),
    }));
  data.savedCode = db
    .select()
    .from(savedCode)
    .where(eq(savedCode.userId, userId))
    .all()
    .map(rowToCode);
  data.activity = db
    .select()
    .from(activityDays)
    .where(eq(activityDays.userId, userId))
    .all()
    .map((r) =>
      Object.keys(r.sources).length > 0
        ? activityFromSources(r.day, r.sources)
        : { day: r.day, minutes: r.minutes, xp: r.xp, items: r.items },
    );
  data.reveals = db
    .select()
    .from(reveals)
    .where(eq(reveals.userId, userId))
    .all()
    .map((r) => ({
      itemType: r.itemType as Reveal["itemType"],
      itemId: r.itemId,
      revealedAt: r.revealedAt.getTime(),
    }));
  data.reviewCards = db
    .select()
    .from(reviewCards)
    .where(eq(reviewCards.userId, userId))
    .all()
    .map((r) => {
      const card: ReviewCard = {
        cardId: r.cardId,
        lessonId: r.lessonId,
        kind: r.kind,
        box: r.box,
        dueOn: r.dueOn,
      };
      if (r.lastResult) card.lastResult = r.lastResult;
      const at = ms(r.lastReviewedAt);
      if (at !== undefined) card.lastReviewedAt = at;
      return card;
    });
  data.achievements = db
    .select()
    .from(achievements)
    .where(eq(achievements.userId, userId))
    .all()
    .map((r) => ({ achievementId: r.achievementId, earnedAt: r.earnedAt.getTime() }));
  // Normalise through the merge so stored and merged rows compare equal.
  return mergeProgress(data, emptyProgress());
}

function rowToCode(r: typeof savedCode.$inferSelect): SavedCode {
  const code: SavedCode = {
    scope: r.scope,
    scopeId: r.scopeId,
    files: r.files,
    updatedAt: r.updatedAt.getTime(),
    fileUpdatedAt: r.fileUpdatedAt ?? {},
  };
  if (r.stepId !== null) code.stepId = r.stepId;
  if (r.name !== null) code.name = r.name;
  return code;
}

function changed<T>(before: readonly T[], after: readonly T[], key: (row: T) => string): T[] {
  const old = new Map(before.map((r) => [key(r), JSON.stringify(r)]));
  return after.filter((r) => old.get(key(r)) !== JSON.stringify(r));
}

/** Write the rows of `after` that differ from `before` (merges never remove rows). */
export function saveProgressDiff(
  db: Db,
  userId: string,
  before: ProgressData,
  after: ProgressData,
) {
  db.transaction((tx) => {
    for (const c of changed(before.completions, after.completions, completionKey)) {
      const values = {
        xp: c.xp,
        solutionRevealed: c.solutionRevealed,
        completedAt: new Date(c.completedAt),
      };
      tx.insert(completions)
        .values({ userId, itemType: c.itemType, itemId: c.itemId, ...values })
        .onConflictDoUpdate({
          target: [completions.userId, completions.itemType, completions.itemId],
          set: values,
        })
        .run();
    }
    for (const c of changed(before.savedCode, after.savedCode, codeKey)) writeCode(tx, userId, c);
    for (const a of changed(before.activity, after.activity, (r) => r.day)) {
      const values = {
        minutes: a.minutes,
        xp: a.xp,
        items: a.items ?? 0,
        sources: a.sources ?? {},
      };
      tx.insert(activityDays)
        .values({ userId, day: a.day, ...values })
        .onConflictDoUpdate({ target: [activityDays.userId, activityDays.day], set: values })
        .run();
    }
    for (const r of changed(before.reveals, after.reveals, completionKey)) {
      tx.insert(reveals)
        .values({
          userId,
          itemType: r.itemType,
          itemId: r.itemId,
          revealedAt: new Date(r.revealedAt),
        })
        .onConflictDoUpdate({
          target: [reveals.userId, reveals.itemType, reveals.itemId],
          set: { revealedAt: new Date(r.revealedAt) },
        })
        .run();
    }
    for (const c of changed(before.reviewCards, after.reviewCards, (r) => r.cardId)) {
      const values = {
        box: c.box,
        dueOn: c.dueOn,
        lastResult: c.lastResult ?? null,
        lessonId: c.lessonId,
        kind: c.kind,
        lastReviewedAt: c.lastReviewedAt !== undefined ? new Date(c.lastReviewedAt) : null,
      };
      tx.insert(reviewCards)
        .values({ userId, cardId: c.cardId, ...values })
        .onConflictDoUpdate({ target: [reviewCards.userId, reviewCards.cardId], set: values })
        .run();
    }
    for (const a of changed(before.achievements, after.achievements, (r) => r.achievementId)) {
      tx.insert(achievements)
        .values({ userId, achievementId: a.achievementId, earnedAt: new Date(a.earnedAt) })
        .onConflictDoUpdate({
          target: [achievements.userId, achievements.achievementId],
          set: { earnedAt: new Date(a.earnedAt) },
        })
        .run();
    }
  });
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function writeCode(tx: Db | Tx, userId: string, c: SavedCode) {
  const values = {
    files: c.files,
    fileUpdatedAt: c.fileUpdatedAt,
    stepId: c.stepId ?? null,
    name: c.name ?? null,
    updatedAt: new Date(c.updatedAt),
  };
  tx.insert(savedCode)
    .values({ userId, scope: c.scope, scopeId: c.scopeId, ...values })
    .onConflictDoUpdate({
      target: [savedCode.userId, savedCode.scope, savedCode.scopeId],
      set: values,
    })
    .run();
}

// ---------------------------------------------------------------------------
// Incoming data: validation of days, events -> progress
// ---------------------------------------------------------------------------

/** Drop snapshot activity days later than tomorrow (UTC): no time zone is that far ahead. */
export function trustedSnapshot(snapshot: ProgressData, now: number): ProgressData {
  const latest = addDays(utcDay(now), 1);
  return { ...progressOf(snapshot), activity: snapshot.activity.filter((d) => d.day <= latest) };
}

export function eventsToProgress(events: readonly SyncEvent[], now: number): ProgressData {
  const data = emptyProgress();
  for (const event of events) {
    switch (event.type) {
      case "completion":
        data.completions.push(event.completion);
        break;
      case "reveal":
        data.reveals.push(event.reveal);
        break;
      case "code":
        data.savedCode.push(event.code);
        break;
      case "activity":
        if (event.at <= now + FUTURE_SLACK_MS && isPlausibleLocalDay(event.day, event.at)) {
          data.activity.push(activityFromSources(event.day, { [event.source]: event.counts }));
        }
        break;
      case "review":
        data.reviewCards.push(event.card);
        break;
      case "achievement":
        data.achievements.push(event.achievement);
        break;
      default:
        break;
    }
  }
  return data;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function getStoredSettings(db: Db, userId: string): UserSettings {
  const row = db.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).get();
  return row?.settings ?? {};
}

/** Keep the newer copy of the settings (as a whole). Returns what is stored afterwards. */
export function mergeSettings(db: Db, userId: string, incoming: SettingsPayload): UserSettings {
  const stored = getStoredSettings(db, userId);
  if ((stored.updatedAt ?? -1) >= incoming.updatedAt) return stored;
  const values = parseSettings({ ...stored, ...incoming.values });
  const next: UserSettings = { ...values, updatedAt: incoming.updatedAt };
  db.update(users).set({ settings: next }).where(eq(users.id, userId)).run();
  return next;
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

export interface SyncResult {
  /** Ids of the events applied (every valid event; invalid days are dropped silently). */
  applied: string[];
  /** Achievements newly earned by this sync (also part of `data`). */
  earned: EarnedAchievement[];
  /** Present when the request asked for it (or sent a snapshot). */
  data?: ProgressData;
  settings: UserSettings;
}

export interface SyncContext {
  index: ContentIndex;
  now?: number;
  /** Called after the rows are written (certificates). */
  afterWrite?: (data: ProgressData) => void;
}

export function applySync(
  db: Db,
  userId: string,
  request: SyncRequest,
  ctx: SyncContext,
): SyncResult {
  const now = ctx.now ?? Date.now();
  const before = loadProgress(db, userId);
  let incoming = eventsToProgress(request.events, now);
  if (request.snapshot) incoming = mergeProgress(incoming, trustedSnapshot(request.snapshot, now));
  let after = mergeProgress(before, incoming);

  // Deleted code: drop the row unless it was saved again after the delete.
  for (const event of request.events) {
    if (event.type !== "codeDelete") continue;
    const key = `${event.scope}:${event.scopeId}`;
    const row = after.savedCode.find((c) => codeKey(c) === key);
    if (row && row.updatedAt > event.at) continue;
    after = { ...after, savedCode: after.savedCode.filter((c) => codeKey(c) !== key) };
    deleteCodeRow(db, userId, event.scope, event.scopeId);
  }

  let settings = getStoredSettings(db, userId);
  const settingsEvents = request.events.filter((e) => e.type === "settings");
  for (const event of settingsEvents) settings = mergeSettings(db, userId, event.settings);
  if (request.settings) settings = mergeSettings(db, userId, request.settings);

  const goal = parseSettings(settings).dailyGoalMinutes;
  const today = request.today ?? utcDay(now);
  const earned = newAchievements(after, ctx.index, { today, dailyGoalMinutes: goal }).map(
    (achievementId) => ({ achievementId, earnedAt: now }),
  );
  if (earned.length > 0) {
    after = mergeProgress(after, { ...emptyProgress(), achievements: earned });
  }
  saveProgressDiff(db, userId, before, after);
  ctx.afterWrite?.(after);
  const full = request.full ?? request.snapshot !== undefined;
  return {
    applied: request.events.map((e) => e.id),
    earned,
    settings,
    ...(full ? { data: after } : {}),
  };
}

// ---------------------------------------------------------------------------
// Saved code API (`/api/code/[scope]/[id]`)
// ---------------------------------------------------------------------------

export function getCode(db: Db, userId: string, scope: SavedCodeScope, scopeId: string) {
  const row = db
    .select()
    .from(savedCode)
    .where(
      and(eq(savedCode.userId, userId), eq(savedCode.scope, scope), eq(savedCode.scopeId, scopeId)),
    )
    .get();
  return row ? rowToCode(row) : null;
}

/** Merge an upload into the stored copy per file (newest file wins) and store the result. */
export function putCode(
  db: Db,
  userId: string,
  input: Omit<SavedCode, "fileUpdatedAt" | "updatedAt"> & {
    fileUpdatedAt?: Record<string, number>;
    updatedAt?: number;
  },
  now: number = Date.now(),
): SavedCode {
  const updatedAt = Math.min(input.updatedAt ?? now, now + FUTURE_SLACK_MS);
  const fileUpdatedAt: Record<string, number> = {};
  for (const path of Object.keys(input.files)) {
    fileUpdatedAt[path] = Math.min(input.fileUpdatedAt?.[path] ?? updatedAt, now + FUTURE_SLACK_MS);
  }
  const existing = getCode(db, userId, input.scope, input.scopeId);
  // An upload without `stepId` or `name` leaves them as they are.
  const stepId = input.stepId ?? existing?.stepId;
  const name = input.name ?? existing?.name;
  const incoming: SavedCode = {
    scope: input.scope,
    scopeId: input.scopeId,
    files: input.files,
    updatedAt,
    fileUpdatedAt,
    ...(stepId !== undefined ? { stepId } : {}),
    ...(name !== undefined ? { name } : {}),
  };
  const merged = existing ? mergeSavedCode(existing, incoming) : mergeSavedCode(incoming, incoming);
  writeCode(db, userId, merged);
  return merged;
}

export function deleteCodeRow(db: Db, userId: string, scope: SavedCodeScope, scopeId: string) {
  db.delete(savedCode)
    .where(
      and(eq(savedCode.userId, userId), eq(savedCode.scope, scope), eq(savedCode.scopeId, scopeId)),
    )
    .run();
}

export type { ActivityDay };
