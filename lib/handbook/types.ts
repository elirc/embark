/**
 * The engineering handbook's data model (docs/ rendered at /handbook). Isomorphic types only, so
 * client components and other features (reading progress, search) can import them without the
 * server-only loader (lib/handbook/loader.ts).
 */

/** What a page is, from where it lives and how it starts. */
export type HandbookKind =
  /** A numbered chapter in a section folder, or a root page such as "How to use this material". */
  | "chapter"
  /** A graded exercise in the practice folder. */
  | "exercise"
  /** A file in docs/templates. */
  | "template"
  /** A section's own README (for example the practice set's introduction). */
  | "section"
  /** Anything else (the reading list). */
  | "page";

/** A link from one handbook page to another, resolved against the files that exist now. */
export interface HandbookLinkRef {
  /** The link text as plain text. */
  title: string;
  /** Target page slug, or null when the target file does not exist (rendered as plain text). */
  slug: string | null;
  /** `/handbook/<slug>#anchor`, or null when the target does not exist. */
  href: string | null;
}

/** The blockquote under a chapter's title (`> **Reading time:** 18 minutes` and so on). */
export interface HandbookHeader {
  /** "18 minutes" (chapters, "Reading time") or "6 to 8 hours" (exercises, "Time"). */
  readingTime: string | null;
  /** The first number in `readingTime`, in minutes (hours are converted), or null. */
  readingMinutes: number | null;
  /** Exercises only: "3 Advanced". */
  level: string | null;
  /** "Prerequisites" (chapters) or "Draws on" (exercises), in order. Empty for "None". */
  prerequisites: HandbookLinkRef[];
  /** The prerequisites value as plain text (shown when it holds no links, e.g. "None"). */
  prerequisitesText: string | null;
  /** The one-sentence summary as plain text. */
  summary: string | null;
  /** Every `**Field:** value` pair, keyed by the lower-cased field name, values as Markdown. */
  fields: Record<string, string>;
}

/** A heading in a page body, with the GitHub-style id the rendered heading carries. */
export interface HandbookHeading {
  depth: 2 | 3;
  text: string;
  id: string;
}

/** A page in the tree (no body), as listed in a section. */
export interface HandbookEntry {
  /** Path under docs/ without `.md`; a folder README is the folder ("07-practice"). */
  slug: string;
  /** `/handbook/<slug>`. */
  href: string;
  /** Source file relative to docs/ with forward slashes ("08-system-design/01-approaching-a-design.md"). */
  file: string;
  /** The id of the section the page belongs to. */
  section: string;
  /** The file's number prefix ("07-..." is 7), or null when it has none. */
  number: number | null;
  kind: HandbookKind;
  /** The first H1, as plain text. */
  title: string;
  /** Plain-text summary: the header's, else the first paragraph (cut to about 200 characters). */
  summary: string;
  readingTime: string | null;
  readingMinutes: number | null;
  level: string | null;
  /** Words in the body (code included), for reading-time estimates and progress. */
  wordCount: number;
}

/** A full page: the entry plus its parsed header, body and outline. */
export interface HandbookPage extends HandbookEntry {
  header: HandbookHeader;
  /** H2 and H3 headings of the body, in order (H1s after the title count as H2). */
  headings: HandbookHeading[];
  /** The page's own "Next:" link, resolved, or null. */
  next: HandbookLinkRef | null;
  /** Markdown without the title, the header blockquote and the trailing "Next:" line. */
  body: string;
}

/** A numbered folder of docs/ (plus "start" for the root pages). */
export interface HandbookSection {
  /** The folder name ("08-system-design"), or "start" for pages at the root of docs/. */
  id: string;
  /** "System design". */
  title: string;
  /** The folder's number prefix, or null. */
  number: number | null;
  /** One line about the section (from a small map; null for folders it does not know). */
  description: string | null;
  /** `/handbook/<id>`: the section page (its README, if any, plus the chapter list). */
  href: string;
  /** The folder README's slug when there is one (equal to `id`), else null. */
  readmeSlug: string | null;
  /** The section's pages in reading order (the README excluded). */
  chapters: HandbookEntry[];
}

/** One step of a reading path on the handbook home ("Week 1: ..."). */
export interface HandbookPathStep {
  title: string;
  id: string;
  /** The step's Markdown (links are rewritten when rendered). */
  markdown: string;
}

/** A reading path parsed from an H2 section of docs/README.md whose heading names a path. */
export interface HandbookPath {
  title: string;
  id: string;
  /** Markdown before the first step. */
  intro: string;
  steps: HandbookPathStep[];
}

/** A plain H2 block of the README (rendered on the home as it is). */
export interface HandbookBlock {
  title: string;
  id: string;
  markdown: string;
}

/** docs/README.md split for the handbook home. */
export interface HandbookHome {
  title: string;
  /** The opening paragraphs (before the first H2), as Markdown. */
  lead: string;
  /** H2 blocks before the contents table ("Who this is for", "How to use this handbook"). */
  intro: HandbookBlock[];
  /**
   * H2 blocks after the contents whose heading names a path and that have no H3 steps, before
   * the first path ("Reading paths": the overview table of the paths).
   */
  pathsOverview: HandbookBlock[];
  /** H2 blocks whose heading names a path and that have H3 steps ("An 18-week path"). */
  paths: HandbookPath[];
  /** Other H2 blocks after the contents ("Senior engineer skills matrix"). */
  more: HandbookBlock[];
}

export interface HandbookTree {
  home: HandbookHome;
  sections: HandbookSection[];
}

export interface HandbookNeighbours {
  previous: HandbookEntry | null;
  next: HandbookEntry | null;
}
