/**
 * The engineering handbook loader: walks docs/ and builds the tree of sections and pages that
 * /handbook renders (app/handbook). Server-only; types live in lib/handbook/types.ts.
 *
 * - Sections are the folders of docs/ (numbered folders by number, Templates last) plus
 *   "start" for the pages at the root (docs/00-how-to-use-this.md). Titles come from
 *   lib/handbook/sections.ts, with a de-kebabed fallback so a new folder still appears.
 * - A page's slug is its path under docs/ without ".md"; docs/README.md is the home ("index"),
 *   a folder README is its folder's section page, and root files drop their number prefix.
 *   docs/learning-studio.md is a product document and is skipped.
 * - Pages within a section are ordered by their number prefix, then by title.
 *
 * Production builds cache the tree for the life of the process ("per build"); development
 * re-reads docs/ when the cache is more than two seconds old, because the docs change while
 * the dev server runs.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { markdownSummary } from "@/components/catalogue/summary";
import {
  countWords,
  handbookHref,
  inlineText,
  markdownLinks,
  parseDoc,
  readingMinutes,
  resolveDocLink,
  slugForFile,
  splitAtHeadings,
  createSlugger,
} from "./parse";
import {
  START_SECTION,
  compareSections,
  folderNumber,
  sectionDescription,
  sectionTitle,
} from "./sections";
import type {
  HandbookBlock,
  HandbookEntry,
  HandbookHeader,
  HandbookHome,
  HandbookKind,
  HandbookLinkRef,
  HandbookNeighbours,
  HandbookPage,
  HandbookPath,
  HandbookSection,
  HandbookTree,
} from "./types";

export type * from "./types";

export interface Handbook {
  tree: HandbookTree;
  /** Every page by slug, the home ("index") included. */
  pages: Map<string, HandbookPage>;
  /** Every handbook file (relative to docs/, forward slashes) to its slug: the link targets. */
  files: Map<string, string>;
  /** Pages in reading order (sections in order, each section's chapters in order). */
  order: HandbookEntry[];
}

/**
 * Whether a directory entry is a directory, a file or neither. Windows can report an entry as
 * neither: files under OneDrive that are cloud placeholders (reparse points) may come back from
 * `readdirSync(..., { withFileTypes: true })` with `isFile() === false`. `statSync` follows the
 * reparse point (hydrating the placeholder), so ask it whenever the Dirent is not sure. An entry
 * stat cannot read is skipped with a warning rather than failing the whole handbook.
 */
function entryKind(full: string, entry: fs.Dirent): "dir" | "file" | null {
  if (entry.isDirectory()) return "dir";
  if (entry.isFile()) return "file";
  try {
    const stat = fs.statSync(full);
    if (stat.isDirectory()) return "dir";
    if (stat.isFile()) return "file";
    return null;
  } catch (error) {
    console.warn(`[handbook] skipping ${full}: ${(error as Error).message}`);
    return null;
  }
}

/** Every Markdown file under `root`, relative to it with forward slashes, sorted. */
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
    const kind = entryKind(path.join(root, rel), entry);
    if (kind === "dir") out.push(...walk(root, rel));
    else if (kind === "file" && entry.name.endsWith(".md")) out.push(rel);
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

function linkRef(
  fromFile: string,
  text: string,
  target: string,
  files: Map<string, string>,
): HandbookLinkRef {
  const resolved = resolveDocLink(fromFile, target, files);
  if (resolved.type === "page") return { title: text, slug: resolved.slug, href: resolved.href };
  if (resolved.type === "external") return { title: text, slug: null, href: resolved.href };
  return { title: text, slug: null, href: null };
}

function headerOf(
  file: string,
  fields: Record<string, string>,
  files: Map<string, string>,
): HandbookHeader {
  const readingTime = fields["reading time"] ?? fields["time"] ?? null;
  const prereq = fields["prerequisites"] ?? fields["draws on"] ?? null;
  const prerequisites = prereq
    ? markdownLinks(prereq).map((l) => linkRef(file, l.text, l.target, files))
    : [];
  return {
    readingTime: readingTime ? inlineText(readingTime) : null,
    readingMinutes: readingMinutes(readingTime),
    level: fields["level"] ? inlineText(fields["level"]) : null,
    prerequisites,
    prerequisitesText: prereq ? inlineText(prereq) : null,
    summary: fields["summary"] ? inlineText(fields["summary"]) : null,
    fields,
  };
}

/** docs/README.md split into the home's lead, intro blocks, reading paths and other blocks. */
function homeOf(page: HandbookPage | undefined): HandbookHome {
  if (!page) {
    return {
      title: "Engineering handbook",
      lead: "",
      intro: [],
      pathsOverview: [],
      paths: [],
      more: [],
    };
  }
  const { lead, blocks } = splitAtHeadings(page.body, 2);
  const slug = createSlugger();
  const intro: HandbookBlock[] = [];
  const pathsOverview: HandbookBlock[] = [];
  const paths: HandbookPath[] = [];
  const more: HandbookBlock[] = [];
  let seenContents = false;
  for (const block of blocks) {
    const title = inlineText(block.raw);
    const id = slug(title);
    if (/^contents$/i.test(title)) {
      seenContents = true;
      continue; // replaced by the section grid
    }
    const split = splitAtHeadings(block.markdown, 3);
    const isPath = /\bpaths?\b/i.test(title);
    if (isPath && split.blocks.length > 0) {
      paths.push({
        title,
        id,
        intro: split.lead,
        steps: split.blocks.map((s) => {
          const stepTitle = inlineText(s.raw);
          return { title: stepTitle, id: slug(stepTitle), markdown: s.markdown };
        }),
      });
    } else {
      // Feed the block's own subheadings to the slugger, as the rendered README would.
      for (const s of split.blocks) slug(inlineText(s.raw));
      const plain = { title, id, markdown: block.markdown };
      if (!seenContents) intro.push(plain);
      else if (isPath && paths.length === 0) pathsOverview.push(plain);
      else more.push(plain);
    }
  }
  return { title: page.title || "Engineering handbook", lead, intro, pathsOverview, paths, more };
}

const toEntry = (page: HandbookPage): HandbookEntry => ({
  slug: page.slug,
  href: page.href,
  file: page.file,
  section: page.section,
  number: page.number,
  kind: page.kind,
  title: page.title,
  summary: page.summary,
  readingTime: page.readingTime,
  readingMinutes: page.readingMinutes,
  level: page.level,
  wordCount: page.wordCount,
});

/** Read and parse every handbook file under `docsRoot` (uncached; tests call it directly). */
export function buildHandbook(docsRoot: string): Handbook {
  const files = new Map<string, string>();
  for (const file of walk(docsRoot)) {
    const slug = slugForFile(file);
    if (slug !== null) files.set(file, slug);
  }

  const pages = new Map<string, HandbookPage>();
  for (const [file, slug] of files) {
    let source: string;
    try {
      source = fs.readFileSync(path.join(docsRoot, file), "utf8");
    } catch {
      continue; // removed while we were walking
    }
    const doc = parseDoc(source);
    const parts = file.split("/");
    const name = parts[parts.length - 1]!;
    const base = name.replace(/\.md$/, "");
    const title =
      doc.title || sectionTitle(base === "README" ? (parts.at(-2) ?? "handbook") : base);
    const header = headerOf(file, doc.fields, files);
    const summary =
      header.summary ??
      (markdownSummary(doc.body, 200) || `${title}, from the Hoist engineering handbook.`);
    pages.set(slug, {
      slug,
      href: handbookHref(slug),
      file,
      section: parts.length === 1 ? START_SECTION : parts[0]!,
      number: folderNumber(name),
      kind: kindOf(file, title),
      title,
      summary,
      readingTime: header.readingTime,
      readingMinutes: header.readingMinutes,
      level: header.level,
      wordCount: countWords(doc.body),
      header,
      headings: doc.headings,
      next: doc.next ? linkRef(file, doc.next.text, doc.next.target, files) : null,
      body: doc.body,
    });
  }

  const ids = new Set<string>();
  for (const page of pages.values()) if (page.slug !== "index") ids.add(page.section);
  const sections: HandbookSection[] = [...ids].sort(compareSections).map((id) => {
    const readme = id === START_SECTION ? undefined : pages.get(id);
    const chapters = [...pages.values()]
      .filter((p) => p.section === id && p.slug !== "index" && p.kind !== "section")
      .sort(
        (a, b) =>
          (a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY) ||
          a.title.localeCompare(b.title),
      )
      .map(toEntry);
    return {
      id,
      title: sectionTitle(id),
      number: folderNumber(id),
      description: sectionDescription(id),
      href: handbookHref(id),
      readmeSlug: readme?.kind === "section" ? readme.slug : null,
      chapters,
    };
  });

  return {
    tree: { home: homeOf(pages.get("index")), sections },
    pages,
    files,
    order: sections.flatMap((s) => s.chapters),
  };
}

const DOCS_ROOT = () => path.join(process.cwd(), "docs");
const DEV_TTL_MS = 2_000;
let cached: { at: number; handbook: Handbook } | undefined;

/** The handbook built from docs/, cached per build (and for two seconds in development). */
export function getHandbook(): Handbook {
  const now = Date.now();
  if (cached && (process.env.NODE_ENV === "production" || now - cached.at < DEV_TTL_MS)) {
    return cached.handbook;
  }
  const handbook = buildHandbook(DOCS_ROOT());
  // Timed from the end of the build: a walk slower than the TTL (a loaded machine, OneDrive
  // hydrating placeholders) would otherwise rebuild on every call.
  cached = { at: Date.now(), handbook };
  return handbook;
}

/** The home (README split into lead, intro, reading paths) and the sections with their pages. */
export function getHandbookTree(): HandbookTree {
  return getHandbook().tree;
}

/** A page by slug ("08-system-design/01-approaching-a-design", "07-practice", "index"). */
export function getChapter(slug: string): HandbookPage | undefined {
  return getHandbook().pages.get(slug);
}

/** A section by id ("08-system-design", "start", "templates"). */
export function getSection(id: string): HandbookSection | undefined {
  return getHandbook().tree.sections.find((s) => s.id === id);
}

/**
 * Every slug served under /handbook/<slug>: each page (chapters, exercises, templates, section
 * READMEs) and each section page. The home ("index", served at /handbook) is not included.
 */
export function getAllSlugs(): string[] {
  const { pages, tree } = getHandbook();
  const slugs = new Set<string>();
  for (const slug of pages.keys()) if (slug !== "index") slugs.add(slug);
  for (const section of tree.sections) slugs.add(section.id);
  return [...slugs];
}

/** A section's own page as a stop in the previous-and-next chain. */
const sectionStop = (section: HandbookSection): HandbookEntry => ({
  slug: section.id,
  href: section.href,
  file: section.readmeSlug ? `${section.readmeSlug}/README.md` : "",
  section: section.id,
  number: section.number,
  kind: "section",
  title: section.title,
  summary: section.description ?? "",
  readingTime: null,
  readingMinutes: null,
  level: null,
  wordCount: 0,
});

/**
 * The pages before and after `slug` in reading order: each section's own page, then its pages
 * by number, section after section. Section pages are stops in the chain (rather than pointing
 * into it from outside), so previous and next always agree: when A's next is B, B's previous
 * is A. The pages' own "Next:" lines (`HandbookPage.next`) are not used here: while chapters
 * are being added, older "Next:" lines skip the new ones, and following them would make
 * previous and next disagree.
 */
export function getNeighbours(slug: string): HandbookNeighbours {
  const { tree } = getHandbook();
  const chain = tree.sections.flatMap((s) => [sectionStop(s), ...s.chapters]);
  const at = chain.findIndex((e) => e.slug === slug);
  if (at === -1) return { previous: null, next: null };
  return { previous: at > 0 ? chain[at - 1]! : null, next: chain[at + 1] ?? null };
}
