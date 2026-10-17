/**
 * Pure parsing for the engineering handbook (docs/*.md): titles, header blockquotes, headings
 * with GitHub-style ids, the trailing "Next:" link, and relative link resolution. No file
 * system access, so it is unit-tested directly (tests/unit/handbook-loader.test.ts); the
 * server-only loader (lib/handbook/loader.ts) feeds it the files.
 *
 * Heading ids follow github-slugger, the algorithm GitHub uses, because the docs link to
 * anchors written against GitHub (`README.md#an-18-week-path`). The remark plugin that renders
 * the ids (lib/handbook/remark-handbook.ts) uses the same `createSlugger`, so the table of
 * contents and the rendered headings agree.
 */
import posix from "node:path/posix";
import type { HandbookHeading } from "./types";

/* Slugs and plain text --------------------------------------------------------------------- */

/** github-slugger's slug for one heading text (no de-duplication). */
export function githubSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

/** A slugger that de-duplicates like github-slugger: "a", "a-1", "a-2". */
export function createSlugger() {
  const occurrences = new Map<string, number>();
  return (text: string): string => {
    const original = githubSlug(text);
    let result = original;
    while (occurrences.has(result)) {
      const count = occurrences.get(original)! + 1;
      occurrences.set(original, count);
      result = `${original}-${count}`;
    }
    occurrences.set(result, 0);
    return result;
  };
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const CODE = "\u0000";
const ESCAPED = "\u0001";

/**
 * Inline Markdown to the text a reader sees (what mdast-util-to-string returns for the parsed
 * inline content): code spans keep their content, links and images keep their text, emphasis
 * markers and backslash escapes go, and a few named entities are decoded.
 */
export function inlineText(markdown: string): string {
  const code: string[] = [];
  let text = markdown.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_m, _ticks: string, inner: string) => {
    code.push(/^ .*\S.* $/.test(inner) ? inner.slice(1, -1) : inner);
    return `${CODE}${code.length - 1}${CODE}`;
  });
  // Links and images, innermost first, so `[**bold** text](x)` keeps its text.
  for (let i = 0; i < 3; i++) {
    text = text
      .replace(/!?\[([^[\]]*)\]\([^)]*\)/g, "$1")
      .replace(/!?\[([^[\]]*)\]\[[^\]]*\]/g, "$1");
  }
  text = text
    .replace(/\\([!-/:-@[-`{-~])/g, (_m, ch: string) => `${ESCAPED}${ch.charCodeAt(0)}${ESCAPED}`)
    .replace(/(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/\*(?=\S)([^*]*?\S)\*/g, "$1")
    .replace(/(^|[^\p{L}\p{N}_])_(?=\S)([^_]*?\S)_(?![\p{L}\p{N}_])/gu, "$1$2")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, name: string) => {
      if (name.startsWith("#")) {
        const hex = name[1] === "x" || name[1] === "X";
        const n = hex ? parseInt(name.slice(2), 16) : Number(name.slice(1));
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[name.toLowerCase()] ?? m;
    })
    .replace(new RegExp(`${ESCAPED}(\\d+)${ESCAPED}`, "g"), (_m, n: string) =>
      String.fromCharCode(Number(n)),
    )
    .replace(new RegExp(`${CODE}(\\d+)${CODE}`, "g"), (_m, n: string) => code[Number(n)]!);
  return text.replace(/\s+/g, " ").trim();
}

/* Links ------------------------------------------------------------------------------------ */

/** Inline Markdown links `[text](target)` in a string, in order (text as plain text). */
export function markdownLinks(markdown: string): { text: string; target: string }[] {
  const out: { text: string; target: string }[] = [];
  const link = /\[((?:[^[\]]|\[[^\]]*\])+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  for (const m of markdown.matchAll(link)) {
    out.push({ text: inlineText(m[1]!), target: m[2]! });
  }
  return out;
}

/** The page URL of a slug: the README ("index") is the handbook home. */
export function handbookHref(slug: string): string {
  return slug === "index" ? "/handbook" : `/handbook/${slug}`;
}

/**
 * Slug for a Markdown file under docs/ (forward slashes, relative to docs/), or null when the
 * file is not a handbook page. `README.md` is "index", a folder README is its folder, root
 * files drop their number prefix ("00-how-to-use-this.md" is "how-to-use-this"), and every
 * other file is its path without ".md". docs/learning-studio.md is a product document.
 */
export function slugForFile(file: string): string | null {
  if (!file.endsWith(".md")) return null;
  const parts = file.slice(0, -3).split("/");
  if (parts.some((p) => p === "")) return null;
  if (parts.length === 1) {
    if (parts[0] === "README") return "index";
    if (parts[0] === "learning-studio") return null;
    return parts[0]!.replace(/^\d+-/, "");
  }
  if (parts[parts.length - 1] === "README") return parts.slice(0, -1).join("/");
  return parts.join("/");
}

export type ResolvedLink =
  /** Another handbook page (or an anchor on one). */
  | { type: "page"; href: string; slug: string; anchor: string | null }
  /** An anchor on the same page (`#try-it`). */
  | { type: "anchor"; href: string }
  /** An absolute URL or path: left alone. */
  | { type: "external"; href: string }
  /** A relative link to a file that is not a handbook page (yet): rendered as plain text. */
  | { type: "missing"; target: string };

/**
 * Resolve a link written in `fromFile` (relative to docs/) against the files that exist,
 * `files` mapping each file path (relative to docs/) to its slug. Relative links become
 * `/handbook/<slug>#anchor` (with `../` resolved); absolute links and URLs are left alone;
 * links to anything else, including outside docs/, are "missing".
 */
export function resolveDocLink(
  fromFile: string,
  target: string,
  files: ReadonlyMap<string, string>,
): ResolvedLink {
  if (target.startsWith("#")) return { type: "anchor", href: target };
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("/")) {
    return { type: "external", href: target };
  }
  const hashAt = target.indexOf("#");
  const rawPath = hashAt === -1 ? target : target.slice(0, hashAt);
  const anchor = hashAt === -1 ? null : target.slice(hashAt + 1) || null;
  let decoded = rawPath;
  try {
    decoded = decodeURI(rawPath);
  } catch {
    // keep the raw path
  }
  const joined = posix.normalize(posix.join(posix.dirname(fromFile), decoded));
  if (joined === ".." || joined.startsWith("../") || posix.isAbsolute(joined)) {
    return { type: "missing", target };
  }
  const bare = joined.replace(/\/+$/, "");
  const candidates =
    bare === "." || bare === ""
      ? ["README.md"]
      : bare.endsWith(".md")
        ? [bare]
        : [`${bare}.md`, `${bare}/README.md`];
  for (const file of candidates) {
    const slug = files.get(file);
    if (slug !== undefined) {
      const base = handbookHref(slug);
      return { type: "page", slug, anchor, href: anchor ? `${base}#${anchor}` : base };
    }
  }
  return { type: "missing", target };
}

/* Documents -------------------------------------------------------------------------------- */

export interface ParsedDoc {
  /** The first H1 as plain text ("" when the file has none). */
  title: string;
  /** Header blockquote fields keyed by lower-cased name, values as Markdown. */
  fields: Record<string, string>;
  /** The "Next:" line's link, unresolved. */
  next: { text: string; target: string } | null;
  /** Markdown without the title, the header blockquote and the "Next:" line. */
  body: string;
  /** Body headings at depth 2 and 3 with their rendered ids. */
  headings: HandbookHeading[];
}

const ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const FIELD = /^\*\*([^*]+?):\*\*\s*(.*)$/;
const RULE = /^ {0,3}([-*_])( *\1){2,} *$/;

/** Indexes of lines inside fenced code blocks (fence lines included). */
function fencedLines(lines: string[]): Set<number> {
  const inside = new Set<number>();
  let open: { char: string; length: number } | null = null;
  lines.forEach((line, i) => {
    const m = FENCE.exec(line);
    if (open) {
      inside.add(i);
      if (m && m[1]![0] === open.char && m[1]!.length >= open.length && line.trim() === m[1]) {
        open = null;
      }
    } else if (m) {
      const fence = m[1]!;
      // An opening backtick fence's info string cannot contain backticks.
      if (fence.startsWith("`") && line.slice(line.indexOf(fence) + fence.length).includes("`")) {
        return;
      }
      inside.add(i);
      open = { char: fence[0]!, length: fence.length };
    }
  });
  return inside;
}

/** ATX headings of `markdown` outside code fences, in order. */
export function atxHeadings(markdown: string): { depth: number; raw: string; line: number }[] {
  const lines = markdown.split("\n");
  const fenced = fencedLines(lines);
  const out: { depth: number; raw: string; line: number }[] = [];
  lines.forEach((line, i) => {
    if (fenced.has(i)) return;
    const m = ATX.exec(line);
    if (m) out.push({ depth: m[1]!.length, raw: m[2] ?? "", line: i });
  });
  return out;
}

/**
 * Body headings with their ids. Every heading feeds the slugger in document order (as the
 * renderer does), H1s count as H2 (the renderer demotes them), and depths 2 and 3 are kept.
 */
export function bodyHeadings(body: string): HandbookHeading[] {
  const slug = createSlugger();
  const out: HandbookHeading[] = [];
  for (const h of atxHeadings(body)) {
    const text = inlineText(h.raw);
    const id = slug(text);
    const depth = h.depth === 1 ? 2 : h.depth;
    if (depth === 2 || depth === 3) out.push({ depth, text, id });
  }
  return out;
}

/** Split a handbook file into its title, header fields, body, headings and "Next:" link. */
export function parseDoc(source: string): ParsedDoc {
  const lines = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  const fenced = fencedLines(lines);
  const drop = new Set<number>();

  // Title: the first H1 outside code.
  let title = "";
  let titleLine = -1;
  for (let i = 0; i < lines.length; i++) {
    if (fenced.has(i)) continue;
    const m = ATX.exec(lines[i]!);
    if (m && m[1] === "#") {
      title = inlineText(m[2] ?? "");
      titleLine = i;
      break;
    }
  }
  if (titleLine >= 0) drop.add(titleLine);

  // Header: the blockquote right under the title, when it holds `**Field:** value` lines.
  const fields: Record<string, string> = {};
  let i = titleLine + 1;
  while (i < lines.length && lines[i]!.trim() === "") i++;
  if (titleLine >= 0 && lines[i]?.startsWith(">")) {
    const start = i;
    const quote: string[] = [];
    while (i < lines.length && lines[i]!.startsWith(">")) {
      quote.push(lines[i]!.replace(/^>\s?/, ""));
      i++;
    }
    let last: string | null = null;
    for (const line of quote) {
      const m = FIELD.exec(line.trim());
      if (m) {
        last = m[1]!.trim().toLowerCase();
        fields[last] = m[2]!.trim();
      } else if (last && line.trim()) {
        fields[last] = `${fields[last]} ${line.trim()}`.trim();
      }
    }
    if (Object.keys(fields).length > 0) for (let j = start; j < i; j++) drop.add(j);
  }

  // Next: the last non-blank line, when it is "Next: [title](target)", and a rule above it.
  let next: ParsedDoc["next"] = null;
  let end = lines.length - 1;
  while (end >= 0 && lines[end]!.trim() === "") end--;
  if (end > titleLine && !fenced.has(end)) {
    const m = /^\s*(?:\*\*)?Next:?(?:\*\*)?:?\s*(.+)$/i.exec(lines[end]!);
    const link = m ? markdownLinks(m[1]!)[0] : undefined;
    if (link) {
      next = link;
      drop.add(end);
      let k = end - 1;
      while (k >= 0 && lines[k]!.trim() === "") k--;
      if (k > titleLine && RULE.test(lines[k]!)) drop.add(k);
    }
  }

  const body = lines
    .filter((_, n) => !drop.has(n))
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\n*$/, "\n");
  return { title, fields, next, body, headings: bodyHeadings(body) };
}

/** Minutes in a reading time such as "18 minutes", "1 hour" or "6 to 8 hours" (first number). */
export function readingMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = /(\d+(?:\.\d+)?)/.exec(value);
  if (!m) return null;
  const n = Number(m[1]);
  return Math.round(/hour/i.test(value) ? n * 60 : n);
}

/**
 * Split Markdown at its headings of `depth` (outside code): the text before the first one, then
 * each heading's raw text and the Markdown under it.
 */
export function splitAtHeadings(
  markdown: string,
  depth: number,
): { lead: string; blocks: { raw: string; markdown: string }[] } {
  const lines = markdown.split("\n");
  const marks = atxHeadings(markdown).filter((h) => h.depth === depth);
  const lead = lines
    .slice(0, marks[0]?.line ?? lines.length)
    .join("\n")
    .trim();
  const blocks = marks.map((h, n) => ({
    raw: h.raw,
    markdown: lines
      .slice(h.line + 1, marks[n + 1]?.line ?? lines.length)
      .join("\n")
      .trim(),
  }));
  return { lead, blocks };
}

/** Words in Markdown (whitespace-separated runs that contain a letter or a digit). */
export function countWords(markdown: string): number {
  return markdown.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
