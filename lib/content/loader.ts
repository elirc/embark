/**
 * Server-only content loader for the app (route handlers, server components,
 * `generateStaticParams`, `generateMetadata`).
 *
 * Content modules are imported statically through `registry.generated.ts` (Next.js cannot
 * import paths computed at runtime); prose and file references are read from disk on load.
 * Production builds cache the result for the life of the process; development rebuilds it on
 * every call so edits to .mdx and solution files show up on refresh.
 *
 * Throws `ContentError` (listing every issue) when content fails its schemas. Cross-file
 * rules are enforced by `npm run validate:content`, not here.
 */
import "server-only";
import path from "node:path";
import { buildContent, ContentError, type Content } from "./core";
import { registry } from "./registry.generated";
import type { CheatSheet, Challenge, GlossaryTerm, Lesson, Project, Track } from "./schemas";

export type { Content } from "./core";

let cached: Content | undefined;

/** All content, validated. */
export function getContent(): Content {
  if (cached) return cached;
  const contentRoot = path.join(process.cwd(), "content");
  const { content, issues } = buildContent(registry, contentRoot);
  const errors = issues.filter((i) => i.severity === "error");
  if (errors.length > 0) throw new ContentError(errors);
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
