/**
 * Server-only content loader for the app (route handlers, server components,
 * `generateStaticParams`, `generateMetadata`).
 *
 * Content modules are imported statically through `registry.generated.ts` (Next.js cannot
 * import paths computed at runtime); prose and file references are read from disk on load.
 * Production builds cache the result for the life of the process; development rebuilds it on
 * every call so edits to .mdx and solution files show up on refresh.
 *
 * Throws `ContentError` (listing every issue) when content fails its schemas in production (see
 * `getContent` for development). Cross-file
 * rules are enforced by `npm run validate:content`, not here.
 */
import "server-only";
import path from "node:path";
import { buildContent, ContentError, formatIssues, withoutBrokenFiles, type Content } from "./core";
import { registry } from "./registry.generated";
import type { CheatSheet, Challenge, GlossaryTerm, Lesson, Project, Track } from "./schemas";

export type { Content } from "./core";

let cached: Content | undefined;
let lastReport = "";

/**
 * All content, validated.
 *
 * Content tooling pass 3: outside production a file that fails to load (a missing step `.mdx`,
 * a schema error) is skipped with a `console.error` naming it, so the other authors' pages keep
 * working while it is fixed. Production still throws, and `npm run validate:content` (CI, build
 * checks) still fails on it. A TypeScript syntax error in a content module is a compile error
 * of the registry import, which Next reports in its own overlay; it cannot be skipped here.
 */
export function getContent(): Content {
  if (cached) return cached;
  const contentRoot = path.join(process.cwd(), "content");
  const { content, issues, sources } = buildContent(registry, contentRoot);
  const errors = issues.filter((i) => i.severity === "error");
  if (errors.length > 0) {
    if (process.env.NODE_ENV === "production") throw new ContentError(errors);
    const broken = new Set(errors.map((e) => e.file));
    const report = formatIssues(errors);
    if (report !== lastReport) {
      lastReport = report;
      console.error(
        `Hoist content: skipping ${broken.size} file${broken.size === 1 ? "" : "s"} that failed to load (development only; npm run validate:content still fails on them):\n${report}`,
      );
    }
    return withoutBrokenFiles(content, sources, broken);
  }
  lastReport = "";
  if (process.env.NODE_ENV === "production") cached = content;
  return content;
}

export const getTracks = (): Track[] => getContent().tracks;
export const getTrack = (slug: string): Track | undefined =>
  getContent().tracks.find((t) => t.slug === slug);

/** Lessons of one track, in the track's order. */
export function getTrackLessons(track: string): Lesson[] {
  const t = getTrack(track);
  if (!t) return [];
  const lessons = getContent().lessons.filter((l) => l.track === track);
  return t.lessons.flatMap((slug) => lessons.filter((l) => l.slug === slug));
}
export const getLesson = (track: string, slug: string): Lesson | undefined =>
  getContent().lessons.find((l) => l.track === track && l.slug === slug);

export const getProjects = (): Project[] => getContent().projects;
export const getProject = (slug: string): Project | undefined =>
  getContent().projects.find((p) => p.slug === slug);

export const getChallenges = (): Challenge[] => getContent().challenges;
export const getChallenge = (id: string): Challenge | undefined =>
  getContent().challenges.find((c) => c.id === id);

export const getGlossary = (): GlossaryTerm[] => getContent().glossary;
export const getTerm = (slug: string): GlossaryTerm | undefined =>
  getContent().glossary.find((t) => t.slug === slug);

export const getCheatSheets = (): CheatSheet[] => getContent().cheatsheets;
export const getCheatSheet = (slug: string): CheatSheet | undefined =>
  getContent().cheatsheets.find((c) => c.slug === slug);
