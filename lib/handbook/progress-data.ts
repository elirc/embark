/**
 * Handbook reading progress: the stored format, its parser and the import merge. Pure (no
 * storage, no React), so the store (lib/handbook/progress.ts) and the unit tests share it.
 *
 * Handbook progress is browser-local, like the Learning Studio's data (DECISIONS.md, "Learning
 * Studio"): it never enters the synced learner progress store (lib/progress), whose item types
 * are validated by the server and shared across devices. A JSON export and import move it.
 *
 * Stored under `HANDBOOK_STORAGE_KEY` as:
 *
 * ```json
 * {
 *   "version": 1,
 *   "read": { "08-system-design/01-approaching-a-design": "2026-10-17T09:30:00.000Z" },
 *   "worksheets": {
 *     "07-practice/01-bisect-a-regression": {
 *       "checks": { "1x9k2m": true },
 *       "scores": { "0p3d7a": 2 },
 *       "reflections": { "4hq8zz": "My answer" },
 *       "notes": "Free text",
 *       "updatedAt": "2026-10-17T09:31:00.000Z"
 *     }
 *   },
 *   "lastVisited": { "slug": "...", "title": "...", "at": "2026-10-17T09:30:00.000Z" }
 * }
 * ```
 *
 * Worksheet keys are `worksheetKey()` hashes of the item text (lib/handbook/worksheet.ts), so
 * reordering or re-wrapping the Markdown keeps the answers attached to their items.
 */

export const HANDBOOK_STORAGE_KEY = "hoist-handbook";
export const HANDBOOK_DATA_VERSION = 1;
/** An import larger than this is refused before it is parsed. */
export const MAX_HANDBOOK_IMPORT_BYTES = 4 * 1024 * 1024;
export const MAX_READ_ENTRIES = 2_000;
export const MAX_WORKSHEETS = 500;
/** Per worksheet: checklist items, rubric rows or reflection questions. */
export const MAX_WORKSHEET_ITEMS = 100;
export const MAX_REFLECTION_LENGTH = 10_000;
export const MAX_NOTES_LENGTH = 20_000;

export type RubricScore = 0 | 1 | 2;

export interface HandbookWorksheetState {
  /** Acceptance-criteria items by item key: true when checked. */
  checks: Record<string, boolean>;
  /** Self-review rubric rows by row key. */
  scores: Record<string, RubricScore>;
  /** Reflection answers by question key. */
  reflections: Record<string, string>;
  /** Free notes for the exercise ("" when none). */
  notes: string;
  /** When anything on this worksheet last changed (ISO). */
  updatedAt: string;
}

export interface HandbookLastVisited {
  slug: string;
  /** The page title when it was visited, so the "continue" card needs no lookup. */
  title: string;
  at: string;
}

export interface HandbookProgressData {
  version: typeof HANDBOOK_DATA_VERSION;
  /** Page slug to when it was marked as read (ISO). Unread pages have no entry. */
  read: Record<string, string>;
  /** Exercise slug to its worksheet. */
  worksheets: Record<string, HandbookWorksheetState>;
  lastVisited: HandbookLastVisited | null;
}

export const EMPTY_HANDBOOK: HandbookProgressData = Object.freeze({
  version: HANDBOOK_DATA_VERSION,
  read: Object.freeze({}) as Record<string, string>,
  worksheets: Object.freeze({}) as Record<string, HandbookWorksheetState>,
  lastVisited: null,
}) as HandbookProgressData;

export function emptyHandbookData(): HandbookProgressData {
  return { version: HANDBOOK_DATA_VERSION, read: {}, worksheets: {}, lastVisited: null };
}

export function emptyWorksheet(at = new Date().toISOString()): HandbookWorksheetState {
  return { checks: {}, scores: {}, reflections: {}, notes: "", updatedAt: at };
}

/** A handbook slug: lower-case path segments ("07-practice/01-bisect-a-regression"). */
const SLUG = /^[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)*$/;
/** A worksheet item key: a base-36 hash, with "-n" when two items share a text. */
const KEY = /^[a-z0-9]{1,16}(?:-\d{1,3})?$/;

export function isHandbookSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && SLUG.test(value);
}

export function isWorksheetKey(value: unknown): value is string {
  return typeof value === "string" && KEY.test(value);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A valid ISO timestamp, normalised, or null. */
function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function parseWorksheet(value: unknown): HandbookWorksheetState | null {
  if (!isRecord(value)) return null;
  const checks: Record<string, boolean> = {};
  const scores: Record<string, RubricScore> = {};
  const reflections: Record<string, string> = {};
  if (isRecord(value.checks)) {
    for (const [key, v] of Object.entries(value.checks).slice(0, MAX_WORKSHEET_ITEMS)) {
      if (isWorksheetKey(key) && typeof v === "boolean") checks[key] = v;
    }
  }
  if (isRecord(value.scores)) {
    for (const [key, v] of Object.entries(value.scores).slice(0, MAX_WORKSHEET_ITEMS)) {
      if (isWorksheetKey(key) && (v === 0 || v === 1 || v === 2)) scores[key] = v;
    }
  }
  if (isRecord(value.reflections)) {
    for (const [key, v] of Object.entries(value.reflections).slice(0, MAX_WORKSHEET_ITEMS)) {
      if (isWorksheetKey(key) && typeof v === "string" && v !== "") {
        reflections[key] = v.slice(0, MAX_REFLECTION_LENGTH);
      }
    }
  }
  const notes = typeof value.notes === "string" ? value.notes.slice(0, MAX_NOTES_LENGTH) : "";
  return {
    checks,
    scores,
    reflections,
    notes,
    updatedAt: isoOrNull(value.updatedAt) ?? new Date(0).toISOString(),
  };
}

export class HandbookDataError extends Error {}

/**
 * Stored or imported JSON to clean data: unknown fields, invalid slugs and keys, and values of
 * the wrong type are dropped, never thrown on. A file from a newer version of the format, or
 * something that is not handbook data at all, throws a `HandbookDataError` (imports report it;
 * the store treats it as unreadable).
 */
export function parseHandbookData(value: unknown): HandbookProgressData {
  if (!isRecord(value)) throw new HandbookDataError("This is not a handbook data file.");
  if (typeof value.version === "number" && value.version > HANDBOOK_DATA_VERSION) {
    throw new HandbookDataError(
      "This file comes from a newer version of Hoist. Reload the page and try again.",
    );
  }
  if (value.version !== HANDBOOK_DATA_VERSION) {
    throw new HandbookDataError("This is not a handbook data file.");
  }
  const data = emptyHandbookData();
  if (isRecord(value.read)) {
    for (const [slug, at] of Object.entries(value.read).slice(0, MAX_READ_ENTRIES)) {
      const iso = isoOrNull(at);
      if (isHandbookSlug(slug) && iso) data.read[slug] = iso;
    }
  }
  if (isRecord(value.worksheets)) {
    for (const [slug, sheet] of Object.entries(value.worksheets).slice(0, MAX_WORKSHEETS)) {
      const clean = isHandbookSlug(slug) ? parseWorksheet(sheet) : null;
      if (clean) data.worksheets[slug] = clean;
    }
  }
  if (isRecord(value.lastVisited)) {
    const { slug, title, at } = value.lastVisited;
    const iso = isoOrNull(at);
    if (isHandbookSlug(slug) && iso) {
      data.lastVisited = {
        slug,
        title: typeof title === "string" ? title.slice(0, 300) : "",
        at: iso,
      };
    }
  }
  return data;
}

const later = (a: string, b: string) => (Date.parse(b) > Date.parse(a) ? b : a);

/** Imported keys are added; a key both sides have keeps the local value. */
function mergeKeys<T>(local: Record<string, T>, incoming: Record<string, T>): Record<string, T> {
  const out = { ...local };
  for (const [key, value] of Object.entries(incoming)) {
    if (!Object.hasOwn(out, key)) out[key] = value;
  }
  return out;
}

function mergeWorksheet(
  local: HandbookWorksheetState,
  incoming: HandbookWorksheetState,
): HandbookWorksheetState {
  return {
    checks: mergeKeys(local.checks, incoming.checks),
    scores: mergeKeys(local.scores, incoming.scores),
    reflections: mergeKeys(local.reflections, incoming.reflections),
    notes: local.notes.trim() ? local.notes : incoming.notes,
    updatedAt: later(local.updatedAt, incoming.updatedAt),
  };
}

/**
 * Merge an import into this browser's data. Nothing local is lost:
 *
 * - read pages are the union; a page read on both sides keeps the newer `readAt`;
 * - worksheets merge item by item, and an item answered on both sides keeps the local answer
 *   (local wins on conflict); notes are taken from the import only when the local notes are
 *   empty;
 * - `lastVisited` is the newer of the two.
 */
export function mergeHandbookData(
  local: HandbookProgressData,
  incoming: HandbookProgressData,
): HandbookProgressData {
  const read = { ...local.read };
  for (const [slug, at] of Object.entries(incoming.read)) {
    read[slug] = read[slug] ? later(read[slug], at) : at;
  }
  const worksheets = { ...local.worksheets };
  for (const [slug, sheet] of Object.entries(incoming.worksheets)) {
    const mine = worksheets[slug];
    worksheets[slug] = mine ? mergeWorksheet(mine, sheet) : sheet;
  }
  const a = local.lastVisited;
  const b = incoming.lastVisited;
  const lastVisited = !a ? b : !b ? a : Date.parse(b.at) > Date.parse(a.at) ? b : a;
  return { version: HANDBOOK_DATA_VERSION, read, worksheets, lastVisited };
}

/** Counts for an exercise's worksheet summary, given the item keys the page has. */
export function worksheetTotals(
  sheet: HandbookWorksheetState | undefined,
  keys: { checks: readonly string[]; rows: readonly string[] },
) {
  const checked = keys.checks.filter((k) => sheet?.checks[k] === true).length;
  let score = 0;
  let scored = 0;
  for (const k of keys.rows) {
    const s = sheet?.scores[k];
    if (s !== undefined) {
      score += s;
      scored++;
    }
  }
  return {
    checked,
    checkTotal: keys.checks.length,
    score,
    scored,
    rowTotal: keys.rows.length,
    maxScore: keys.rows.length * 2,
  };
}

/** One page of the handbook outline (`/handbook/outline.json`), in reading order. */
export interface HandbookOutlineEntry {
  slug: string;
  title: string;
  href: string;
  kind: "chapter" | "exercise" | "template" | "section" | "page";
}

/**
 * Chapters read out of the handbook's chapters, and the chapter to continue with: the last page
 * visited when it is an unread chapter, else the first unread chapter after it in reading order,
 * else the first unread chapter from the start; null when every chapter is read.
 */
export function chapterProgress(
  outline: readonly HandbookOutlineEntry[],
  read: Readonly<Record<string, string>>,
  lastVisited: HandbookLastVisited | null,
): { read: number; total: number; next: HandbookOutlineEntry | null } {
  const chapters = outline.filter((e) => e.kind === "chapter");
  const done = chapters.filter((c) => read[c.slug]).length;
  const at = lastVisited ? outline.findIndex((e) => e.slug === lastVisited.slug) : -1;
  const unreadChapter = (e: HandbookOutlineEntry) => e.kind === "chapter" && !read[e.slug];
  const next =
    (at >= 0 ? outline.slice(at).find(unreadChapter) : undefined) ??
    chapters.find((c) => !read[c.slug]) ??
    null;
  return { read: done, total: chapters.length, next };
}
