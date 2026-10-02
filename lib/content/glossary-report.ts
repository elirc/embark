/**
 * `npm run glossary:check` (scripts/glossary-check.ts): a read-only glossary report for authors.
 *
 * - Missing terms: glossary slugs referenced from a lesson's `glossary` list or from a
 *   `/reference/<slug>` link in prose (MDX bodies, prompts, statements, term definitions) or
 *   inline text (hints, task text, check messages, quiz options) that have no
 *   `content/glossary/<slug>.ts` and are not a cheat sheet slug either.
 * - Dangling term lessons: terms whose `lessons` list names a lesson that does not exist.
 *
 * Items that fail their schema are not in `content`, so a lesson file that exists but does not
 * load is reported as such (`knownFiles`), not as missing.
 */
import { sourceKey, type Content, type SourceMap } from "./core";
import { stripMarkdownCode } from "./markdown-code";
import { collectMdx } from "./references";
import type { ContentKind } from "./schemas";
import { collectInlineText } from "./standards";

export interface GlossaryReference {
  /** Content path of the referencing item. */
  file: string;
  at: string;
}

export interface MissingTerm {
  slug: string;
  referencedFrom: GlossaryReference[];
}

export interface DanglingTermLesson {
  term: string;
  file: string;
  at: string;
  lesson: string;
  /** The lesson's file exists but did not load (schema or import errors). */
  fileExists: boolean;
}

export interface GlossaryReport {
  missingTerms: MissingTerm[];
  danglingLessons: DanglingTermLesson[];
}

const REFERENCE_LINK = /\/reference\/([A-Za-z0-9-]+)(?=[)"'#?\s/]|$)/g;

/**
 * @param knownFiles every content module path that exists on disk (loaded or not), relative to
 *   the content root; used to tell "missing" from "does not load".
 */
export function glossaryReport(
  content: Content,
  sources: SourceMap,
  knownFiles: readonly string[] = [],
): GlossaryReport {
  const terms = new Set(content.glossary.map((t) => t.slug));
  const sheets = new Set(content.cheatsheets.map((s) => s.slug));
  const fileOf = (kind: ContentKind, id: string) =>
    sources.get(sourceKey(kind, id)) ?? `${kind}:${id}`;

  const missing = new Map<string, GlossaryReference[]>();
  const add = (slug: string, ref: GlossaryReference) => {
    if (terms.has(slug)) return;
    const list = missing.get(slug) ?? [];
    if (!list.some((r) => r.file === ref.file && r.at === ref.at)) list.push(ref);
    missing.set(slug, list);
  };

  for (const lesson of content.lessons) {
    const file = fileOf("lesson", `${lesson.track}/${lesson.slug}`);
    lesson.glossary.forEach((slug, i) => add(slug, { file, at: `glossary.${i}` }));
  }
  const texts = [...collectMdx(content), ...collectInlineText(content)];
  for (const { kind, id, at, text } of texts) {
    for (const m of stripMarkdownCode(text).matchAll(REFERENCE_LINK)) {
      const slug = m[1]!;
      if (!sheets.has(slug)) add(slug, { file: fileOf(kind, id), at });
    }
  }

  const lessons = new Set(content.lessons.map((l) => `${l.track}/${l.slug}`));
  const known = new Set(knownFiles);
  const danglingLessons: DanglingTermLesson[] = [];
  for (const term of content.glossary) {
    term.lessons.forEach((ref, i) => {
      if (lessons.has(ref)) return;
      const [track, slug] = ref.split("/");
      danglingLessons.push({
        term: term.slug,
        file: fileOf("term", term.slug),
        at: `lessons.${i}`,
        lesson: ref,
        fileExists: known.has(`tracks/${track}/lessons/${slug}/lesson.ts`),
      });
    });
  }

  return {
    missingTerms: [...missing.entries()]
      .map(([slug, referencedFrom]) => ({ slug, referencedFrom }))
      .sort((a, b) => a.slug.localeCompare(b.slug)),
    danglingLessons: danglingLessons.sort(
      (a, b) =>
        a.term.localeCompare(b.term) || a.at.localeCompare(b.at, undefined, { numeric: true }),
    ),
  };
}

/** Plain-text rendering for the terminal. `prefix` is prepended to content paths. */
export function formatGlossaryReport(report: GlossaryReport, prefix = "content/"): string {
  const lines: string[] = [];
  const { missingTerms, danglingLessons } = report;
  if (missingTerms.length === 0) {
    lines.push("missing glossary terms: none");
  } else {
    lines.push(`missing glossary terms (${missingTerms.length}): no ${prefix}glossary/<slug>.ts`);
    for (const t of missingTerms) {
      lines.push(`  ${t.slug}  (${t.referencedFrom.length} reference(s))`);
      for (const r of t.referencedFrom) lines.push(`    ${prefix}${r.file} @ ${r.at}`);
    }
  }
  lines.push("");
  if (danglingLessons.length === 0) {
    lines.push("terms whose lessons are missing: none");
  } else {
    lines.push(`terms whose lessons are missing (${danglingLessons.length}):`);
    for (const d of danglingLessons) {
      const note = d.fileExists ? " (the lesson file exists but does not load yet)" : "";
      lines.push(`  ${prefix}${d.file} @ ${d.at}: lesson "${d.lesson}" not found${note}`);
    }
  }
  return lines.join("\n");
}
