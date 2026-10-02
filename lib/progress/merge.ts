/**
 * Merging two copies of a learner's progress (SPEC 5.16 "merge guest progress into the
 * account"), used on sign-up and log-in, for every sync batch on the server, and when a device
 * pulls the account's state.
 *
 * `mergeProgress(a, b)` is commutative (a ⊔ b = b ⊔ a), associative and idempotent (a ⊔ a = a),
 * so the order in which devices sync, retries and replays of the offline queue never change the
 * result. Every rule picks a maximum under a total order, or a field-wise maximum:
 *
 * - Completions: union by (itemType, itemId); the highest XP; `solutionRevealed` is the OR of
 *   both copies and of any reveal of the item; the earliest `completedAt`.
 * - Reveals: union; the earliest `revealedAt`.
 * - Saved code: per (scope, scopeId), per file the copy with the newer `fileUpdatedAt`; on a tie
 *   the longer text, then the lexicographically greater text. `updatedAt` is the newer one;
 *   `stepId` and `name` come from the newer copy (ties: the greater value).
 * - Activity: per day and per device (`sources`), the larger minutes, XP and item counts;
 *   totals are the sums over devices, minutes capped at 1,440. A row without `sources` (written
 *   before milestone 6) counts as one device named `LEGACY_SOURCE`.
 * - Review cards: the copy answered most recently (`lastReviewedAt`); between copies answered at
 *   the same time (or never), the higher box, then the later due day. "Most recent answer wins"
 *   keeps a wrong answer on one device from being undone by an older, higher box elsewhere.
 * - Achievements: union; the earliest `earnedAt`.
 *
 * Output arrays are sorted by key so equal inputs give structurally equal outputs.
 */
import type {
  ActivityCounts,
  ActivityDay,
  Completion,
  EarnedAchievement,
  ProgressData,
  Reveal,
  ReviewCard,
  SavedCode,
} from "./types";

export const LEGACY_SOURCE = "_";
export const MAX_MINUTES_PER_DAY = 1440;

export function emptyProgress(): ProgressData {
  return {
    completions: [],
    savedCode: [],
    activity: [],
    reveals: [],
    reviewCards: [],
    achievements: [],
  };
}

/** Compare strings for a total order without locale effects. */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Rows by key; duplicate keys inside one copy are merged with the same rule. */
function byKey<T>(rows: readonly T[], key: (row: T) => string, merge: (x: T, y: T) => T) {
  const map = new Map<string, T>();
  for (const row of rows) {
    const k = key(row);
    const old = map.get(k);
    map.set(k, old === undefined ? row : merge(old, row));
  }
  return map;
}

function mergeMaps<T>(
  a: readonly T[],
  b: readonly T[],
  key: (row: T) => string,
  merge: (x: T, y: T) => T,
): T[] {
  const left = byKey(a, key, merge);
  const right = byKey(b, key, merge);
  const keys = [...new Set([...left.keys(), ...right.keys()])].sort(cmp);
  return keys.map((k) => {
    const x = left.get(k);
    const y = right.get(k);
    if (x && y) return merge(x, y);
    return (x ?? y)!;
  });
}

export const completionKey = (c: Pick<Completion, "itemType" | "itemId">) =>
  `${c.itemType}:${c.itemId}`;
export const codeKey = (c: Pick<SavedCode, "scope" | "scopeId">) => `${c.scope}:${c.scopeId}`;

// ---------------------------------------------------------------------------
// Row rules
// ---------------------------------------------------------------------------

function mergeCompletion(a: Completion, b: Completion): Completion {
  return {
    itemType: a.itemType,
    itemId: a.itemId,
    xp: Math.max(a.xp, b.xp),
    solutionRevealed: a.solutionRevealed || b.solutionRevealed,
    completedAt: Math.min(a.completedAt, b.completedAt),
  };
}

function mergeReveal(a: Reveal, b: Reveal): Reveal {
  return {
    itemType: a.itemType,
    itemId: a.itemId,
    revealedAt: Math.min(a.revealedAt, b.revealedAt),
  };
}

function mergeAchievement(a: EarnedAchievement, b: EarnedAchievement): EarnedAchievement {
  return { achievementId: a.achievementId, earnedAt: Math.min(a.earnedAt, b.earnedAt) };
}

/** Order of two file versions: newer, then longer, then lexicographically greater text. */
function fileWins(
  aText: string,
  aAt: number,
  bText: string,
  bAt: number,
): boolean /* true when a wins (or equal) */ {
  if (aAt !== bAt) return aAt > bAt;
  if (aText.length !== bText.length) return aText.length > bText.length;
  return aText >= bText;
}

const optMax = (a: string | undefined, b: string | undefined) =>
  a === undefined ? b : b === undefined ? a : a >= b ? a : b;

export function mergeSavedCode(a: SavedCode, b: SavedCode): SavedCode {
  const files: Record<string, string> = {};
  const fileUpdatedAt: Record<string, number> = {};
  const paths = [...new Set([...Object.keys(a.files), ...Object.keys(b.files)])].sort(cmp);
  for (const path of paths) {
    const inA = path in a.files;
    const inB = path in b.files;
    const aAt = a.fileUpdatedAt?.[path] ?? a.updatedAt;
    const bAt = b.fileUpdatedAt?.[path] ?? b.updatedAt;
    if (inA && (!inB || fileWins(a.files[path]!, aAt, b.files[path]!, bAt))) {
      files[path] = a.files[path]!;
      fileUpdatedAt[path] = aAt;
    } else {
      files[path] = b.files[path]!;
      fileUpdatedAt[path] = bAt;
    }
  }
  // Step and name come from the newer copy; on a tie, the greater value (absent is lowest).
  // Picking the maximum of (updatedAt, value) keeps the rule associative.
  const newer = a.updatedAt === b.updatedAt ? null : a.updatedAt > b.updatedAt ? a : b;
  const stepId = newer ? newer.stepId : optMax(a.stepId, b.stepId);
  const name = newer ? newer.name : optMax(a.name, b.name);
  return {
    scope: a.scope,
    scopeId: a.scopeId,
    files,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    fileUpdatedAt,
    ...(stepId !== undefined ? { stepId } : {}),
    ...(name !== undefined ? { name } : {}),
  };
}

/** The per-device counters of a row (a pre-milestone-6 row is one legacy device). */
export function activitySources(row: ActivityDay): Record<string, ActivityCounts> {
  if (row.sources && Object.keys(row.sources).length > 0) return row.sources;
  return {
    [LEGACY_SOURCE]: {
      minutes: row.minutes,
      xp: row.xp,
      items: row.items ?? (row.xp > 0 ? 1 : 0),
    },
  };
}

/** Build a row's totals from its per-device counters. */
export function activityFromSources(
  day: string,
  sources: Record<string, ActivityCounts>,
): ActivityDay {
  let minutes = 0;
  let xp = 0;
  let items = 0;
  const sorted: Record<string, ActivityCounts> = {};
  for (const key of Object.keys(sources).sort(cmp)) {
    const s = sources[key]!;
    sorted[key] = { minutes: s.minutes, xp: s.xp, items: s.items };
    minutes += s.minutes;
    xp += s.xp;
    items += s.items;
  }
  return { day, minutes: Math.min(MAX_MINUTES_PER_DAY, minutes), xp, items, sources: sorted };
}

export function mergeActivity(a: ActivityDay, b: ActivityDay): ActivityDay {
  const sa = activitySources(a);
  const sb = activitySources(b);
  const merged: Record<string, ActivityCounts> = {};
  for (const key of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
    const x = sa[key];
    const y = sb[key];
    merged[key] =
      x && y
        ? {
            minutes: Math.max(x.minutes, y.minutes),
            xp: Math.max(x.xp, y.xp),
            items: Math.max(x.items, y.items),
          }
        : { ...(x ?? y)! };
  }
  return activityFromSources(a.day, merged);
}

/** Normalise one row (sorted sources, totals recomputed) so lone rows compare like merged ones. */
function normaliseActivity(row: ActivityDay): ActivityDay {
  return activityFromSources(row.day, activitySources(row));
}

/** Total order on two copies of a card: true when `a` should be kept. */
function cardWins(a: ReviewCard, b: ReviewCard): boolean {
  const ar = a.lastReviewedAt ?? -1;
  const br = b.lastReviewedAt ?? -1;
  if (ar !== br) return ar > br;
  if (a.box !== b.box) return a.box > b.box;
  if (a.dueOn !== b.dueOn) return a.dueOn > b.dueOn;
  const keyA = `${a.lastResult ?? ""}|${a.lessonId}|${a.kind}`;
  const keyB = `${b.lastResult ?? ""}|${b.lessonId}|${b.kind}`;
  return keyA >= keyB;
}

export function mergeReviewCard(a: ReviewCard, b: ReviewCard): ReviewCard {
  return cardWins(a, b) ? a : b;
}

// ---------------------------------------------------------------------------
// Whole snapshots
// ---------------------------------------------------------------------------

/** Merge two copies of a learner's progress. See the module comment for the rules. */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const reveals = mergeMaps(a.reveals, b.reveals, completionKey, mergeReveal);
  const revealed = new Set(reveals.map(completionKey));
  const completions = mergeMaps(a.completions, b.completions, completionKey, mergeCompletion).map(
    (c) =>
      c.solutionRevealed || !revealed.has(completionKey(c)) ? c : { ...c, solutionRevealed: true },
  );
  return {
    completions,
    reveals,
    savedCode: mergeMaps(a.savedCode, b.savedCode, codeKey, mergeSavedCode).map(normaliseCode),
    activity: mergeMaps(a.activity, b.activity, (r) => r.day, mergeActivity).map(normaliseActivity),
    reviewCards: mergeMaps(a.reviewCards, b.reviewCards, (c) => c.cardId, mergeReviewCard),
    achievements: mergeMaps(
      a.achievements,
      b.achievements,
      (x) => x.achievementId,
      mergeAchievement,
    ),
  };
}

/** Saved code with every file timestamped and keys in a stable order. */
function normaliseCode(code: SavedCode): SavedCode {
  return mergeSavedCode(code, code);
}

/** Merge any number of copies (an empty list gives empty progress). */
export function mergeAll(...copies: ProgressData[]): ProgressData {
  return copies.reduce((acc, next) => mergeProgress(acc, next), emptyProgress());
}

/** Keep only the progress rows of a snapshot (drops device-only fields such as `storage`). */
export function progressOf(snapshot: ProgressData): ProgressData {
  return {
    completions: snapshot.completions ?? [],
    savedCode: snapshot.savedCode ?? [],
    activity: snapshot.activity ?? [],
    reveals: snapshot.reveals ?? [],
    reviewCards: snapshot.reviewCards ?? [],
    achievements: snapshot.achievements ?? [],
  };
}
