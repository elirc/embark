/**
 * Search documents from content (SPEC 5.14): lessons (title, summary, concepts, section
 * headings), projects (title, pitch, concepts), challenges (title, first paragraph of the
 * statement, concepts, difficulty), glossary terms (title, definition), cheat sheets (title,
 * headings) and handbook pages (title, section, summary; the handbook's own index at
 * /handbook-index.json covers their sections, lib/handbook/search-build.ts).
 *
 * Pure: used by scripts/build-search-index.ts and by the unit tests on fixture content.
 */
import MiniSearch from "minisearch";
import type { Content } from "@/lib/content/core";
import { plainText } from "@/lib/challenges/filters";
import { sectionTitle } from "@/lib/handbook/sections";
import type { HandbookEntry } from "@/lib/handbook/types";
import { EXCERPT_LENGTH, SEARCH_OPTIONS, type SearchDoc } from "./options";

/** `## Heading` lines of a Markdown/MDX body, outside code fences. */
export function markdownHeadings(markdown: string): string[] {
  const headings: string[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) headings.push(plainText(m[1]!));
  }
  return headings;
}

/**
 * The first prose paragraph of a Markdown/MDX body, as plain text (headings, code fences and
 * tables skipped). Challenge statements are indexed by this alone (milestone 12 size budget:
 * the full statements, with their examples and rules, were a third of the index).
 */
export function firstParagraph(markdown: string): string {
  const blocks = markdown.replace(/```[\s\S]*?```/g, "\n\n").split(/\n\s*\n/);
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed || /^(#|\||<|[-*]\s|\d+\.\s)/.test(trimmed)) continue;
    const text = plainText(trimmed);
    if (text) return text;
  }
  return plainText(markdown).split(". ")[0] ?? "";
}

export function excerpt(text: string, max = EXCERPT_LENGTH): string {
  const plain = plainText(text);
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

const words = (tags: readonly string[]) => tags.map((t) => t.replace(/-/g, " ")).join(" ");

const DIFFICULTY = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function buildSearchDocs(content: Content): SearchDoc[] {
  const trackTitle = new Map(content.tracks.map((t) => [t.slug, t.title]));
  const titleOf = (slug: string) => trackTitle.get(slug) ?? slug;
  const docs: SearchDoc[] = [];

  for (const lesson of content.lessons) {
    const headings = lesson.sections.flatMap((s) =>
      s.kind === "explain" ? markdownHeadings(s.body) : [],
    );
    docs.push({
      id: `lesson:${lesson.track}/${lesson.slug}`,
      type: "lesson",
      title: lesson.title,
      text: lesson.summary,
      keywords: [words(lesson.concepts), headings.join(" "), titleOf(lesson.track)].join(" "),
      excerpt: excerpt(lesson.summary),
      meta: `${titleOf(lesson.track)} · lesson`,
      href: `/lessons/${lesson.track}/${lesson.slug}`,
      access: lesson.access,
    });
  }

  for (const project of content.projects) {
    docs.push({
      id: `project:${project.slug}`,
      type: "project",
      title: project.title,
      text: project.pitch,
      keywords: [words(project.concepts), titleOf(project.track)].join(" "),
      excerpt: excerpt(project.pitch),
      meta: `${titleOf(project.track)} · project`,
      href: `/projects/${project.slug}`,
      access: project.access,
    });
  }

  for (const challenge of content.challenges) {
    docs.push({
      id: `challenge:${challenge.id}`,
      type: "challenge",
      title: challenge.title,
      text: firstParagraph(challenge.statement),
      keywords: [words(challenge.concepts), challenge.difficulty, titleOf(challenge.track)].join(
        " ",
      ),
      excerpt: excerpt(challenge.statement),
      meta: `${titleOf(challenge.track)} · ${DIFFICULTY[challenge.difficulty]}`,
      href: `/challenges/${challenge.id}`,
      access: challenge.access,
    });
  }

  for (const term of content.glossary) {
    docs.push({
      id: `term:${term.slug}`,
      type: "term",
      title: term.title,
      text: plainText(term.definition),
      keywords: term.slug.replace(/-/g, " "),
      excerpt: excerpt(term.definition),
      meta: "Glossary",
      href: `/reference/${term.slug}`,
    });
  }

  for (const sheet of content.cheatsheets) {
    const headings = markdownHeadings(sheet.body);
    docs.push({
      id: `cheatsheet:${sheet.slug}`,
      type: "cheatsheet",
      title: sheet.title,
      text: headings.join(" "),
      keywords: titleOf(sheet.track),
      excerpt: excerpt(headings.join(", ")),
      meta: `${titleOf(sheet.track)} · cheat sheet`,
      href: `/reference/${sheet.slug}`,
    });
  }

  return docs;
}

const HANDBOOK_KIND: Record<HandbookEntry["kind"], string> = {
  chapter: "chapter",
  exercise: "exercise",
  template: "template",
  section: "section",
  page: "page",
};

/**
 * One document per handbook page (the home aside), routed to /handbook/<slug>: title, section
 * and summary only, so about 200 pages cost the palette index tens of KiB, not the megabytes
 * of their text.
 */
export function buildHandbookPaletteDocs(
  pages: Iterable<Pick<HandbookEntry, "slug" | "href" | "section" | "kind" | "title" | "summary">>,
): SearchDoc[] {
  const docs: SearchDoc[] = [];
  for (const page of pages) {
    if (page.slug === "index") continue;
    const section = sectionTitle(page.section);
    docs.push({
      id: `handbook:${page.slug}`,
      type: "handbook",
      title: page.title,
      text: page.summary,
      keywords: section,
      excerpt: excerpt(page.summary),
      meta: `${section} · handbook ${HANDBOOK_KIND[page.kind]}`,
      href: page.href,
    });
  }
  return docs;
}

/** A MiniSearch index over `docs`, serialised for `MiniSearch.loadJSON`. */
export function buildSearchIndex(docs: readonly SearchDoc[]): string {
  const index = new MiniSearch<SearchDoc>(SEARCH_OPTIONS);
  index.addAll(docs as SearchDoc[]);
  return JSON.stringify(index);
}
