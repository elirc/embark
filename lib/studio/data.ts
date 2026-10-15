import { isStudioMode } from "./modes";
import { EMPTY_WORKSPACE, mergeWorkspace, parseWorkspace } from "./workspace-data";
import type {
  ModeRating,
  StudioAttempt,
  StudioCollection,
  StudioData,
  StudioDraft,
  StudioModeId,
  StudioPreset,
} from "./types";

export const STUDIO_STORAGE_KEY = "hoist:studio:v1";
export const MAX_ATTEMPTS = 30000;
export const MAX_COLLECTIONS = 24;
/** Covers every activity in the current catalog, including future writing-mode drafts. */
export const MAX_DRAFTS = 30000;
export const MAX_SAVED_CONCEPTS = 1200;
export const MAX_IMPORT_BYTES = 32 * 1024 * 1024;
export const EMPTY_STUDIO: StudioData = {
  version: 1,
  bookmarks: [],
  notes: {},
  collections: [],
  drafts: {},
  weeklyGoal: 12,
  confidence: {},
  presets: [],
  workspace: EMPTY_WORKSPACE,
  attempts: [],
  ratings: {},
  feedback: {},
  preferredMode: "walkthrough",
  lastVisited: null,
};

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const validId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
const rating = (value: unknown): value is ModeRating =>
  value === "keep" || value === "tune" || value === "hide";

/** Treat local files/storage as untrusted. Copy known fields, and bound their size. */
export function parseStudioData(input: unknown): StudioData {
  if (!record(input) || input.version !== 1)
    throw new Error("Choose a Hoist Studio version 1 export.");
  const notes = Object.fromEntries(
    Object.entries(record(input.notes) ? input.notes : {})
      .filter(([key, value]) => validId(key) && typeof value === "string")
      .slice(0, MAX_SAVED_CONCEPTS)
      .map(([key, value]) => [key, (value as string).slice(0, 10000)]),
  );
  const ratings: StudioData["ratings"] = {};
  for (const [key, value] of Object.entries(record(input.ratings) ? input.ratings : {})) {
    if (isStudioMode(key) && rating(value)) ratings[key] = value;
  }
  const feedback: StudioData["feedback"] = {};
  for (const [key, value] of Object.entries(record(input.feedback) ? input.feedback : {})) {
    if (isStudioMode(key) && typeof value === "string") feedback[key] = value.slice(0, 3000);
  }
  const attempts: StudioAttempt[] = [];
  for (const item of (Array.isArray(input.attempts) ? input.attempts : []).slice(-MAX_ATTEMPTS)) {
    if (
      record(item) &&
      validId(item.conceptId) &&
      isStudioMode(item.modeId) &&
      (item.outcome === "correct" ||
        item.outcome === "incorrect" ||
        item.outcome === "revisit" ||
        item.outcome === "completed") &&
      typeof item.at === "string" &&
      Number.isFinite(Date.parse(item.at))
    ) {
      attempts.push({
        conceptId: item.conceptId,
        modeId: item.modeId,
        outcome: item.outcome,
        at: item.at,
      });
    }
  }
  const visited = input.lastVisited;
  const collections: StudioCollection[] = [];
  const collectionIds = new Set<string>();
  for (const item of Array.isArray(input.collections) ? input.collections : []) {
    if (collections.length === MAX_COLLECTIONS) break;
    if (
      !record(item) ||
      !validId(item.id) ||
      collectionIds.has(item.id) ||
      typeof item.name !== "string" ||
      !item.name.trim()
    )
      continue;
    collectionIds.add(item.id);
    collections.push({
      id: item.id,
      name: item.name.trim().slice(0, 80),
      conceptIds: [
        ...new Set((Array.isArray(item.conceptIds) ? item.conceptIds : []).filter(validId)),
      ].slice(0, MAX_SAVED_CONCEPTS),
    });
  }
  const drafts: Record<string, StudioDraft> = {};
  let draftCount = 0;
  for (const [key, value] of Object.entries(record(input.drafts) ? input.drafts : {})) {
    if (draftCount >= MAX_DRAFTS) break;
    const [conceptId, modeId, extra] = key.split(":");
    if (extra !== undefined || !validId(conceptId) || !isStudioMode(modeId) || !record(value))
      continue;
    drafts[key] = {
      text: typeof value.text === "string" ? value.text.slice(0, 10000) : "",
      checks: [
        ...new Set(
          (Array.isArray(value.checks) ? value.checks : []).filter(
            (index): index is number =>
              typeof index === "number" && Number.isInteger(index) && index >= 0 && index < 16,
          ),
        ),
      ],
    };
    draftCount++;
  }
  const confidence = Object.fromEntries(
    Object.entries(record(input.confidence) ? input.confidence : {})
      .filter(([key, value]) => validId(key) && (value === 1 || value === 2 || value === 3))
      .slice(0, MAX_SAVED_CONCEPTS),
  ) as StudioData["confidence"];
  const presets: StudioPreset[] = [];
  for (const item of Array.isArray(input.presets) ? input.presets : []) {
    if (presets.length >= 16) break;
    if (
      !record(item) ||
      !validId(item.id) ||
      presets.some((p) => p.id === item.id) ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      !Array.isArray(item.items)
    )
      continue;
    const items: StudioPreset["items"] = [];
    for (const entry of item.items) {
      if (items.length >= 12) break;
      if (
        record(entry) &&
        validId(entry.conceptId) &&
        isStudioMode(entry.modeId) &&
        !items.some((p) => p.conceptId === entry.conceptId && p.modeId === entry.modeId)
      ) {
        items.push({ conceptId: entry.conceptId, modeId: entry.modeId });
      }
    }
    if (items.length) presets.push({ id: item.id, name: item.name.trim().slice(0, 80), items });
  }
  return {
    version: 1,
    notes,
    collections,
    drafts,
    weeklyGoal:
      typeof input.weeklyGoal === "number" && Number.isInteger(input.weeklyGoal)
        ? Math.max(1, Math.min(60, input.weeklyGoal))
        : 12,
    confidence,
    presets,
    workspace: parseWorkspace(input.workspace),
    ratings,
    feedback,
    attempts,
    bookmarks: [
      ...new Set((Array.isArray(input.bookmarks) ? input.bookmarks : []).filter(validId)),
    ].slice(0, MAX_SAVED_CONCEPTS),
    preferredMode: isStudioMode(input.preferredMode) ? input.preferredMode : "walkthrough",
    lastVisited:
      record(visited) && validId(visited.conceptId) && isStudioMode(visited.modeId)
        ? { conceptId: visited.conceptId, modeId: visited.modeId }
        : null,
  };
}

function withoutKeys<T>(source: Record<string, T>, existing: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(source).filter(([key]) => !Object.hasOwn(existing, key)),
  );
}

/** Merge imports without losing notes or local work; repeated imports remain idempotent. */
export function mergeStudioData(local: StudioData, incoming: StudioData): StudioData {
  const attempts = new Map<string, StudioAttempt>();
  for (const item of [...local.attempts, ...incoming.attempts]) {
    attempts.set(`${item.at}:${item.conceptId}:${item.modeId}:${item.outcome}`, item);
  }
  // Insert local notes first so a full import cannot displace existing local notes.
  const notes = { ...local.notes };
  for (const [conceptId, note] of Object.entries(incoming.notes)) {
    if (!Object.hasOwn(notes, conceptId)) notes[conceptId] = note;
  }
  const drafts = { ...local.drafts };
  for (const [key, draft] of Object.entries(incoming.drafts)) {
    if (!Object.hasOwn(drafts, key)) drafts[key] = draft;
  }
  const collections = new Map(local.collections.map((collection) => [collection.id, collection]));
  for (const collection of incoming.collections) {
    const existing = collections.get(collection.id);
    collections.set(
      collection.id,
      existing
        ? {
            ...existing,
            conceptIds: [...new Set([...existing.conceptIds, ...collection.conceptIds])],
          }
        : collection,
    );
  }
  return parseStudioData({
    ...incoming,
    bookmarks: [...new Set([...local.bookmarks, ...incoming.bookmarks])],
    notes,
    drafts,
    weeklyGoal: local.weeklyGoal,
    workspace: mergeWorkspace(local.workspace, incoming.workspace),
    // Local keys first: parsing keeps the first 1,200, so an import cannot displace local ratings.
    confidence: { ...local.confidence, ...withoutKeys(incoming.confidence, local.confidence) },
    presets: [
      ...local.presets,
      ...incoming.presets.filter((p) => !local.presets.some((l) => l.id === p.id)),
    ],
    collections: [...collections.values()],
    ratings: { ...incoming.ratings, ...local.ratings },
    feedback: { ...incoming.feedback, ...local.feedback },
    preferredMode: local.preferredMode,
    lastVisited: local.lastVisited ?? incoming.lastVisited,
    attempts: [...attempts.values()]
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      .slice(-MAX_ATTEMPTS),
  });
}

export function latestAttempts(data: StudioData) {
  const latest = new Map<string, StudioAttempt>();
  for (const attempt of data.attempts) {
    const key = `${attempt.conceptId}:${attempt.modeId}`;
    const old = latest.get(key);
    if (!old || Date.parse(attempt.at) >= Date.parse(old.at)) latest.set(key, attempt);
  }
  return [...latest.values()];
}

export function modeStats(data: StudioData, modeId: StudioModeId) {
  const items = latestAttempts(data).filter((item) => item.modeId === modeId);
  const checked = items.filter(
    (item) => item.outcome === "correct" || item.outcome === "incorrect",
  );
  return {
    tried: items.length,
    complete: items.filter((item) => item.outcome === "correct" || item.outcome === "completed")
      .length,
    accuracy: checked.length
      ? Math.round(
          (100 * checked.filter((item) => item.outcome === "correct").length) / checked.length,
        )
      : null,
  };
}
