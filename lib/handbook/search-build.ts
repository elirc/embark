/**
 * Builds the handbook search index (public/handbook-index.json, see lib/handbook/search-options.ts)
 * and the handbook rows of the global palette index (lib/search/build.ts).
 *
 * `readHandbookSources` walks docs/ with the pure parser (lib/handbook/parse.ts) the same way
 * lib/handbook/loader.ts does. The loader itself cannot run here: it is `server-only`, which
 * throws outside React Server Components (the build scripts run under plain Node). The unit test
 * (tests/unit/handbook-search.test.ts) checks that both walks agree on the real docs/.
 *
 * Everything but `readHandbookSources` is pure and takes pages from either walk.
 */
import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";
import { markdownSummary } from "@/components/catalogue/summary";
import {
  atxHeadings,
  createSlugger,
  handbookHref,
  inlineText,
  parseDoc,
  slugForFile,
} from "./parse";
import { START_SECTION, compareSections, folderNumber, sectionTitle } from "./sections";
import {
  HANDBOOK_EXCERPT_WORDS,
  HANDBOOK_INDEX_VERSION,
  HANDBOOK_SEARCH_OPTIONS,
  handbookAnchor,
  type HandbookIndexFile,
  type HandbookIndexPage,
  type HandbookSearchDoc,
} from "./search-options";
import type { HandbookKind, HandbookPage } from "./types";

/** What the index needs from a page (a `HandbookPage` from the loader satisfies it). */
export type HandbookSearchSource = Pick<
  HandbookPage,
  "slug" | "href" | "file" | "section" | "number" | "kind" | "title" | "summary" | "body"
>;

/* Walking docs/ (mirrors lib/handbook/loader.ts) ------------------------------------------- */

function walk(root: string, dir = ""): string[] {
  const out: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    let isDirectory = entry.isDirectory();
    let isFile = entry.isFile();
    // Windows reports some files under OneDrive (reparse points) as neither: ask stat instead.
    if (!isDirectory && !isFile) {
      try {
        const stat = fs.statSync(path.join(root, rel));
        isDirectory = stat.isDirectory();
        isFile = stat.isFile();
      } catch {
        continue;
      }
    }
    if (isDirectory) out.push(...walk(root, rel));
    else if (isFile && entry.name.endsWith(".md")) out.push(rel);
  }
  return out.sort();
}

function kindOf(file: string, title: string): HandbookKind {
  const parts = file.split("/");
  const name = parts[parts.length - 1]!;
  // docs/README.md is the handbook home, not a chapter (search shows its kind).
  if (parts.length === 1) return name === "README.md" ? "page" : "chapter";
  if (name === "README.md") return "section";
  if (parts[0] === "templates") return "template";
  if (/^Exercise\b/i.test(title) || (/practice/i.test(parts[0]!) && folderNumber(name) !== null)) {
    return "exercise";
  }
  return folderNumber(name) !== null ? "chapter" : "page";
}

/** Every handbook page under `docsRoot`, the home ("index") included, in file order. */
export function readHandbookSources(docsRoot: string): HandbookSearchSource[] {
  const out: HandbookSearchSource[] = [];
  for (const file of walk(docsRoot)) {
    const slug = slugForFile(file);
    if (slug === null) continue;
    let source: string;
    try {
      source = fs.readFileSync(path.join(docsRoot, file), "utf8");
    } catch {
      continue;
    }
    const doc = parseDoc(source);
    const parts = file.split("/");
    const name = parts[parts.length - 1]!;
    const base = name.replace(/\.md$/, "");
    const title =
      doc.title || sectionTitle(base === "README" ? (parts.at(-2) ?? "handbook") : base);
    const summary =
      (doc.fields["summary"] ? inlineText(doc.fields["summary"]) : null) ??
      (markdownSummary(doc.body, 200) || `${title}, from the Hoist engineering handbook.`);
    out.push({
      slug,
      href: handbookHref(slug),
      file,
      section: parts.length === 1 ? START_SECTION : parts[0]!,
      number: folderNumber(name),
      kind: kindOf(file, title),
      title,
      summary,
      body: doc.body,
    });
  }
  return out;
}

/* Sections and excerpts --------------------------------------------------------------------- */

export interface HandbookBodySection {
  /** H2 text as plain text. */
  heading: string;
  /** The id the rendered H2 carries. */
  id: string;
  /** H3 (and deeper) headings under it, as plain text. */
  subheadings: string[];
  /** The Markdown under the heading (its subsections included). */
  markdown: string;
}

/**
 * A page body split at its H2s (H1s after the title count as H2, as the renderer demotes them),
 * deeper headings grouped under the H2 before them. Ids come from the same slugger, fed every
 * heading in order, so they match the rendered anchors (lib/handbook/parse.ts `bodyHeadings`).
 * Text before the first H2 is not a section.
 */
export function bodySections(body: string): HandbookBodySection[] {
  const lines = body.split("\n");
  const slug = createSlugger();
  const out: (HandbookBodySection & { line: number })[] = [];
  for (const h of atxHeadings(body)) {
    const text = inlineText(h.raw);
    const id = slug(text);
    if (h.depth <= 2) {
      out.push({ heading: text, id, subheadings: [], markdown: "", line: h.line });
    } else if (out.length > 0 && text) {
      out[out.length - 1]!.subheadings.push(text);
    }
  }
  return out.map(({ line, ...section }, n) => ({
    ...section,
    markdown: lines.slice(line + 1, out[n + 1]?.line ?? lines.length).join("\n"),
  }));
}

/**
 * Markdown blocks as the words a reader sees: code fences, headings, table rules and HTML tags
 * dropped; list, quote and table markers removed; inline Markdown flattened (code spans keep
 * their text).
 */
export function readableText(markdown: string): string {
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of markdown.split("\n")) {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (m && m[1]![0] === fence[0] && m[1]!.length >= fence.length) fence = null;
      continue;
    }
    if (m) {
      fence = m[1]!;
      continue;
    }
    if (/^\s*#{1,6}\s/.test(line)) continue;
    if (/^\s*\|?\s*:?-{3,}/.test(line)) continue;
    kept.push(
      line
        .replace(/<\/?[A-Za-z][^>]*>/g, " ")
        .replace(/^\s*(?:>\s*)+/, "")
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "")
        .replace(/\s*\|\s*/g, " "),
    );
  }
  return inlineText(kept.join("\n"));
}

/** The first `max` words of `text`, with "…" when it was cut. */
export function firstWords(text: string, max = HANDBOOK_EXCERPT_WORDS): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= max) return words.join(" ");
  return `${words
    .slice(0, max)
    .join(" ")
    .replace(/[\s,;:([{\-–—]+$/, "")}…`;
}

const TAKEAWAYS = /^key takeaways?$/i;

/* The handbook index ------------------------------------------------------------------------ */

export interface HandbookIndexBuild {
  file: HandbookIndexFile;
  docs: HandbookSearchDoc[];
}

/** Pages in reading order: sections in order, then number, then title; the home first. */
function inOrder(pages: readonly HandbookSearchSource[]): HandbookSearchSource[] {
  return [...pages].sort(
    (a, b) =>
      (a.slug === "index" ? -1 : 0) - (b.slug === "index" ? -1 : 0) ||
      compareSections(a.section, b.section) ||
      (a.kind === "section" ? -1 : 0) - (b.kind === "section" ? -1 : 0) ||
      (a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY) ||
      a.title.localeCompare(b.title),
  );
}

/**
 * One page document (title, summary, key takeaways) and one document per H2 section of every
 * page (heading, H3s, the first `excerptWords` words of its text). Empty stored fields are left
 * out, and so is an anchor the client can derive from the heading (`handbookAnchor`).
 */
export function buildHandbookSearchDocs(
  sources: readonly HandbookSearchSource[],
  excerptWords = HANDBOOK_EXCERPT_WORDS,
): HandbookIndexBuild {
  const pages: HandbookIndexPage[] = [];
  const docs: HandbookSearchDoc[] = [];
  const sectionIds = new Set<string>();
  for (const source of inOrder(sources)) {
    const p = pages.length;
    pages.push({
      slug: source.slug,
      href: source.href,
      title: source.title,
      section: source.section,
      kind: source.kind,
      summary: source.summary,
    });
    if (source.slug !== "index") sectionIds.add(source.section);
    const sections = bodySections(source.body);
    const takeaways = sections.find((s) => TAKEAWAYS.test(s.heading));
    docs.push({
      id: docs.length,
      p,
      title: source.title,
      summary: source.summary,
      ...(takeaways ? { takeaways: readableText(takeaways.markdown) } : {}),
    });
    for (const section of sections) {
      if (!section.heading) continue;
      const excerpt = firstWords(readableText(section.markdown), excerptWords);
      docs.push({
        id: docs.length,
        p,
        h: section.heading,
        ...(section.id === handbookAnchor(section.heading) ? {} : { a: section.id }),
        ...(excerpt ? { e: excerpt } : {}),
        ...(section.subheadings.length > 0 ? { sub: section.subheadings.join(" ") } : {}),
      });
    }
  }
  const sections = [...sectionIds]
    .sort(compareSections)
    .map((id) => ({ id, title: sectionTitle(id) }));
  const index = new MiniSearch<HandbookSearchDoc>(HANDBOOK_SEARCH_OPTIONS);
  index.addAll(docs);
  return {
    docs,
    file: { version: HANDBOOK_INDEX_VERSION, sections, pages, index: index.toJSON() },
  };
}

/** The serialised index file. */
export function serializeHandbookIndex(file: HandbookIndexFile): string {
  return JSON.stringify(file);
}
