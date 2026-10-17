/**
 * Exercise worksheets: recognise the graded parts of a practice exercise's body (docs/07-practice,
 * see its README's "Every exercise has the same parts") so the page can make them interactive
 * without changing the docs:
 *
 * - "Acceptance criteria": the GFM task list becomes real checkboxes;
 * - "Self-review rubric": each row of the `Criterion | 0 | 1 | 2` table becomes a 0 / 1 / 2 choice;
 * - "Reflection questions": each list item gets an answer box.
 *
 * `splitWorksheet` cuts the body into Markdown segments (rendered as before) and worksheet
 * segments (rendered by components/handbook/Worksheet.tsx). Answers are keyed by `worksheetKey`,
 * a hash of the item's text as a reader sees it, so re-wrapping or reformatting the Markdown
 * keeps them attached. Pure, so it is unit-tested directly.
 */
import { atxHeadings, createSlugger, inlineText } from "./parse";
import type { RubricScore } from "./progress-data";

/* Keys ------------------------------------------------------------------------------------- */

/** cyrb53: a fast 53-bit string hash with good spread (public domain, bryc). */
function cyrb53(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** The text a key is computed from: what a reader sees, whitespace collapsed. */
export function worksheetText(markdown: string): string {
  return inlineText(markdown.normalize("NFC")).replace(/\s+/g, " ").trim();
}

/**
 * The stable key of a checklist item, rubric row or reflection question: a base-36 hash of its
 * visible text, so whitespace, line wrapping and emphasis changes keep the same key.
 */
export function worksheetKey(markdown: string): string {
  return cyrb53(worksheetText(markdown)).toString(36);
}

/** Keys for a list of items; repeated texts get "-2", "-3" so every key is unique. */
function keysFor(markdowns: string[]): string[] {
  const seen = new Map<string, number>();
  return markdowns.map((md) => {
    const key = worksheetKey(md);
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return n === 1 ? key : `${key}-${n}`;
  });
}

/* Types ------------------------------------------------------------------------------------ */

export interface WorksheetItem {
  key: string;
  /** Plain text (for labels and tests). */
  text: string;
  /** The item's Markdown (inline, continuation lines joined). */
  markdown: string;
}

export interface WorksheetLevel {
  score: RubricScore;
  /** The header cell without its number: "not yet", "working", "senior". */
  label: string;
  /** The header cell as written: "0 — not yet". */
  heading: string;
}

export interface WorksheetRubricRow {
  key: string;
  criterion: string;
  /** One cell per level, in level order. */
  cells: { score: RubricScore; markdown: string; text: string }[];
}

export interface WorksheetHeading {
  text: string;
  /** The GitHub-style id the heading has in the full page (and in the table of contents). */
  id: string;
}

interface SectionParts {
  heading: WorksheetHeading;
  /** Markdown in the section before the interactive part. */
  before: string;
  /** Markdown in the section after it. */
  after: string;
}

export type WorksheetSegment =
  | { type: "markdown"; markdown: string }
  | (SectionParts & { type: "checklist"; items: WorksheetItem[] })
  | (SectionParts & { type: "rubric"; levels: WorksheetLevel[]; rows: WorksheetRubricRow[] })
  | (SectionParts & { type: "reflections"; questions: WorksheetItem[] });

export interface WorksheetKeys {
  checks: string[];
  rows: string[];
  questions: string[];
}

export interface SplitWorksheet {
  segments: WorksheetSegment[];
  keys: WorksheetKeys;
  /** Heading ids of the worksheet sections found, for the summary's links. */
  anchors: { checklist?: string; rubric?: string; reflections?: string };
}

/* Lists ------------------------------------------------------------------------------------ */

const TASK = /^ {0,3}[-*+][ \t]+\[([ xX])\][ \t]+(.*)$/;
const ORDERED = /^ {0,3}\d{1,9}[.)][ \t]+(.*)$/;
const BULLET = /^ {0,3}[-*+][ \t]+(.*)$/;
const BLANK = /^\s*$/;
/** A line that starts a new block, so it cannot be a lazy continuation of a list item. */
const BLOCK_START = /^ {0,3}(?:[-*+][ \t]|\d{1,9}[.)][ \t]|#{1,6}(?:[ \t]|$)|>|\||```|~~~)/;

/**
 * The first list in `lines` whose items all match `item`: its items' Markdown (continuation
 * lines joined) and the line range it covers. Indented lines and lazy continuations belong to
 * the item above; a blank line followed by an unindented line ends the list.
 */
function firstList(
  lines: string[],
  item: (line: string) => string | null,
): { items: string[]; start: number; end: number } | null {
  const start = lines.findIndex((l) => item(l) !== null);
  if (start === -1) return null;
  const items: string[] = [];
  let i = start;
  let end = start;
  while (i < lines.length) {
    const line = lines[i]!;
    const text = item(line);
    if (text !== null) {
      items.push(text.trim());
      end = i + 1;
      i++;
      continue;
    }
    if (BLANK.test(line)) {
      // A blank line: the list goes on if the next non-blank line is an item or indented.
      let j = i + 1;
      while (j < lines.length && BLANK.test(lines[j]!)) j++;
      const next = lines[j];
      if (next === undefined) break;
      if (item(next) !== null) {
        i = j;
        continue;
      }
      if (/^(?: {2,}|\t)\S/.test(next) && items.length) {
        items[items.length - 1] += `\n\n${next.trim()}`;
        end = j + 1;
        i = j + 1;
        continue;
      }
      break;
    }
    if (/^(?: {2,}|\t)\S/.test(line) || !BLOCK_START.test(line)) {
      // Indented continuation, or a lazy continuation of the paragraph above.
      items[items.length - 1] += `\n${line.trim()}`;
      end = i + 1;
      i++;
      continue;
    }
    break; // another kind of block
  }
  return { items, start, end };
}

/* Tables ----------------------------------------------------------------------------------- */

/** A GFM table row's cells: split at unescaped pipes; `\|` becomes `|`. */
export function tableCells(line: string): string[] {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]!;
    if (ch === "\\" && row[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (ch === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += ch;
    }
  }
  cells.push(cell.trim());
  return cells;
}

const DELIMITER = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

function parseRubric(lines: string[]): {
  levels: WorksheetLevel[];
  rows: WorksheetRubricRow[];
  start: number;
  end: number;
} | null {
  const start = lines.findIndex((l) => l.trim().startsWith("|"));
  if (start === -1) return null;
  let end = start;
  while (end < lines.length && lines[end]!.trim().startsWith("|")) end++;
  const table = lines.slice(start, end);
  if (table.length < 3 || !DELIMITER.test(table[1]!.trim())) return null;
  const header = tableCells(table[0]!);
  if (header.length !== 4) return null;
  const numbered = header.slice(1).map((h) => /^([0-2])\s*(?:[—–:-]\s*)?(.*)$/.exec(inlineText(h)));
  const inOrder = numbered.every((m, i) => m && Number(m[1]) === i);
  const levels: WorksheetLevel[] = header.slice(1).map((h, i) => ({
    score: i as RubricScore,
    label: inOrder ? numbered[i]![2]!.trim() || inlineText(h) : inlineText(h),
    heading: inlineText(h),
  }));
  const bodyRows = table.slice(2).map(tableCells);
  const criteria = bodyRows.map((cells) => cells[0] ?? "");
  const keys = keysFor(criteria);
  const rows = bodyRows
    .map((cells, r) => ({
      key: keys[r]!,
      criterion: inlineText(cells[0] ?? ""),
      cells: levels.map((level, i) => {
        const markdown = cells[i + 1] ?? "";
        return { score: level.score, markdown, text: inlineText(markdown) };
      }),
    }))
    .filter((row) => row.criterion !== "");
  return rows.length ? { levels, rows, start, end } : null;
}

/* Splitting -------------------------------------------------------------------------------- */

const SECTIONS = [
  { type: "checklist", title: /^acceptance criteria$/i },
  { type: "rubric", title: /^self[- ]review rubric$/i },
  { type: "reflections", title: /^reflection questions$/i },
] as const;

const joinLines = (lines: string[]) => lines.join("\n").trim();

/**
 * Cut an exercise body into Markdown and worksheet segments, or return null when it has none of
 * the worksheet sections (or when cutting it would change a heading id: each Markdown segment is
 * rendered on its own, with its own heading slugger, so a repeated heading text after the first
 * cut would get a different id than the table of contents links to).
 */
export function splitWorksheet(body: string): SplitWorksheet | null {
  const lines = body.split("\n");
  const headings = atxHeadings(body);
  const slug = createSlugger();
  const ids = new Map<number, string>(); // line -> id in the whole page
  for (const h of headings) ids.set(h.line, slug(inlineText(h.raw)));

  // Worksheet sections: an H1/H2 with a known title, up to the next H1/H2.
  const tops = headings.filter((h) => h.depth <= 2);
  const found: {
    type: (typeof SECTIONS)[number]["type"];
    line: number;
    end: number;
    text: string;
  }[] = [];
  tops.forEach((h, n) => {
    const text = inlineText(h.raw);
    const kind = SECTIONS.find((s) => s.title.test(text));
    if (kind && !found.some((f) => f.type === kind.type)) {
      found.push({ type: kind.type, line: h.line, end: tops[n + 1]?.line ?? lines.length, text });
    }
  });
  if (!found.length) return null;

  const segments: WorksheetSegment[] = [];
  const keys: WorksheetKeys = { checks: [], rows: [], questions: [] };
  const anchors: SplitWorksheet["anchors"] = {};
  /** Line ranges rendered as separate Markdown documents, to check their heading ids. */
  const chunks: [number, number][] = [];
  let cursor = 0;

  const pushMarkdown = (from: number, to: number) => {
    const markdown = joinLines(lines.slice(from, to));
    if (markdown) segments.push({ type: "markdown", markdown });
    chunks.push([from, to]);
  };

  for (const section of found) {
    const inner = lines.slice(section.line + 1, section.end);
    const offset = section.line + 1;
    const heading = { text: section.text, id: ids.get(section.line)! };
    let segment: WorksheetSegment | null = null;
    let range: { start: number; end: number } | null = null;

    if (section.type === "checklist") {
      const list = firstList(inner, (l) => TASK.exec(l)?.[2] ?? null);
      if (list && list.items.length) {
        const itemKeys = keysFor(list.items);
        keys.checks = itemKeys;
        range = list;
        segment = {
          type: "checklist",
          heading,
          before: "",
          after: "",
          items: list.items.map((md, i) => ({
            key: itemKeys[i]!,
            text: worksheetText(md),
            markdown: md,
          })),
        };
      }
    } else if (section.type === "rubric") {
      const rubric = parseRubric(inner);
      if (rubric) {
        const { levels, rows } = rubric;
        keys.rows = rows.map((r) => r.key);
        range = rubric;
        segment = { type: "rubric", heading, before: "", after: "", levels, rows };
      }
    } else {
      const list = firstList(inner, (l) =>
        TASK.test(l) ? null : (ORDERED.exec(l)?.[1] ?? BULLET.exec(l)?.[1] ?? null),
      );
      if (list && list.items.length) {
        const itemKeys = keysFor(list.items);
        keys.questions = itemKeys;
        range = list;
        segment = {
          type: "reflections",
          heading,
          before: "",
          after: "",
          questions: list.items.map((md, i) => ({
            key: itemKeys[i]!,
            text: worksheetText(md),
            markdown: md,
          })),
        };
      }
    }

    if (!segment || !range) continue; // not in the expected shape: left as Markdown
    pushMarkdown(cursor, section.line);
    segment.before = joinLines(inner.slice(0, range.start));
    segment.after = joinLines(inner.slice(range.end));
    chunks.push([offset, offset + range.start], [offset + range.end, section.end]);
    segments.push(segment);
    anchors[section.type] = heading.id;
    cursor = section.end;
  }
  if (!segments.some((s) => s.type !== "markdown")) return null;
  pushMarkdown(cursor, lines.length);

  // Each chunk is rendered with a fresh slugger: its headings must get their page ids.
  for (const [from, to] of chunks) {
    const local = createSlugger();
    for (const h of headings) {
      if (h.line < from || h.line >= to) continue;
      if (local(inlineText(h.raw)) !== ids.get(h.line)) return null;
    }
  }
  return { segments, keys, anchors };
}
