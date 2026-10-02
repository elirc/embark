/**
 * `npm run validate:content -- --only <prefix,...>`: validate part of the content tree.
 *
 * The whole tree is still loaded (so references resolve against everything), but:
 *   - issues are reported only for items whose source path (relative to the content root)
 *     starts with one of the prefixes; issues that belong to no content file, such as
 *     "(execution)" or the stale-registry error, are always reported;
 *   - the execution pass runs only for in-scope items (`restrictContent`);
 *   - a "not found" reference (a missing lesson, project, track or glossary term, or an internal
 *     link that does not resolve) FROM an in-scope item TO an item whose file would live outside
 *     the scope becomes a warning labelled "(outside --only scope)": somebody else may be writing
 *     that file right now. Missing targets inside the scope stay errors.
 *
 * Matching is a plain string prefix: `glossary` matches `glossary/variable.ts`,
 * `tracks/the-dom/lessons` matches every lesson file of that track.
 */
import { sourceKey, type Content, type ContentIssue, type SourceMap } from "./core";

export const OUTSIDE_SCOPE_LABEL = "(outside --only scope)";

export interface ContentScope {
  /** Normalised prefixes, relative to the content root. */
  readonly prefixes: readonly string[];
  /** Does this content path (e.g. "tracks/the-dom/lessons/events/lesson.ts") fall in scope? */
  includes(file: string): boolean;
}

/** Turn a user-written prefix into one relative to the content root, with forward slashes. */
export function normalizePrefix(raw: string): string {
  let p = raw.trim().replace(/\\/g, "/");
  while (p.startsWith("./")) p = p.slice(2);
  if (p === "content" || p === "content/") return "";
  if (p.startsWith("content/")) p = p.slice("content/".length);
  return p.replace(/^\/+/, "");
}

/**
 * Parse the value of `--only` ("tracks/the-dom/lessons,glossary"). Throws on an empty list.
 * A prefix of "content" (or "content/") means the whole tree.
 */
export function parseScope(value: string | undefined): ContentScope {
  const parts = (value ?? "").split(",").filter((p) => p.trim() !== "");
  if (parts.length === 0) {
    throw new Error("--only needs one or more path prefixes, e.g. --only tracks/the-dom,glossary");
  }
  return createScope(parts.map(normalizePrefix));
}

export function createScope(prefixes: readonly string[]): ContentScope {
  const list = [...new Set(prefixes)];
  return {
    prefixes: list,
    includes: (file) => list.some((p) => file.startsWith(p)),
  };
}

/** Prefixes that match none of `files` (most likely a typo). */
export function unmatchedPrefixes(scope: ContentScope, files: readonly string[]): string[] {
  return scope.prefixes.filter((p) => !files.some((f) => f.startsWith(p)));
}

/** Issues that belong to no content file: "(execution)", "(curriculum)", "../lib/...". */
const isGlobalIssue = (file: string) => file.startsWith("(") || file.startsWith("../");

/**
 * Where a missing reference target would live, as candidate content paths. `null` when the
 * issue is not a "not found" reference (or the link points at no content route).
 * `tracks` lists track slugs to try when the target's track is unknown.
 */
export function missingTargetPaths(
  issue: ContentIssue,
  tracks: readonly string[],
): string[] | null {
  const m = issue.message;
  let match: RegExpMatchArray | null;
  if ((match = m.match(/^lesson "([^"/]+)" not found in tracks\/([^/]+)\/lessons\/$/))) {
    return [`tracks/${match[2]}/lessons/${match[1]}/lesson.ts`];
  }
  if ((match = m.match(/^lesson "([^"/]+)\/([^"/]+)" not found$/))) {
    return [`tracks/${match[1]}/lessons/${match[2]}/lesson.ts`];
  }
  if ((match = m.match(/^project "([^"]+)" not found$/))) {
    const own = issue.file.match(/^tracks\/([^/]+)\//)?.[1];
    const candidates = own ? [own] : tracks;
    return candidates.map((t) => `tracks/${t}/projects/${match![1]}/project.ts`);
  }
  if ((match = m.match(/^track "([^"]+)" not found$/))) {
    return [`tracks/${match[1]}/track.ts`];
  }
  if ((match = m.match(/^glossary term "([^"]+)" not found$/))) {
    return [`glossary/${match[1]}.ts`];
  }
  if ((match = m.match(/^internal link "([^"]+)" does not resolve$/))) {
    return linkTargetPaths(match[1]!, tracks);
  }
  return null;
}

/** Content paths that would make an internal link resolve (see `internalRouteResolver`). */
function linkTargetPaths(href: string, tracks: readonly string[]): string[] | null {
  const parts = href
    .replace(/[?#].*$/, "")
    .replace(/\/$/, "")
    .split("/")
    .slice(1);
  const [route, a, b] = parts;
  if (!a) return null;
  switch (route) {
    case "tracks":
      return parts.length === 2 ? [`tracks/${a}/track.ts`] : null;
    case "lessons":
      return parts.length === 3 ? [`tracks/${a}/lessons/${b}/lesson.ts`] : null;
    case "projects":
      return parts.length === 2 || (parts.length === 3 && b === "build")
        ? tracks.map((t) => `tracks/${t}/projects/${a}/project.ts`)
        : null;
    case "challenges":
      return parts.length === 2 ? tracks.map((t) => `tracks/${t}/challenges/${a}.ts`) : null;
    case "reference":
      return parts.length === 2 ? [`glossary/${a}.ts`, `cheatsheets/${a}.ts`] : null;
    default:
      return null;
  }
}

/**
 * Track slugs worth trying for a target whose track is unknown: the content's tracks plus any
 * track named in a prefix (a track folder that does not load yet).
 */
function candidateTracks(scope: ContentScope, content: Content): string[] {
  const named = scope.prefixes.flatMap((p) => p.match(/^tracks\/([^/]+)/)?.[1] ?? []);
  return [...new Set([...content.tracks.map((t) => t.slug), ...named])];
}

/**
 * Keep the issues in scope, downgrading "not found" errors that point outside the scope.
 * Returns the kept issues and how many were hidden.
 */
export function scopeIssues(
  issues: readonly ContentIssue[],
  scope: ContentScope,
  content: Content,
): { issues: ContentIssue[]; hidden: number } {
  const tracks = candidateTracks(scope, content);
  const kept: ContentIssue[] = [];
  let hidden = 0;
  for (const issue of issues) {
    if (isGlobalIssue(issue.file)) {
      kept.push(issue);
      continue;
    }
    if (!scope.includes(issue.file)) {
      hidden += 1;
      continue;
    }
    if (issue.severity === "error") {
      const targets = missingTargetPaths(issue, tracks);
      if (targets && targets.length > 0 && !targets.some((t) => scope.includes(t))) {
        kept.push({
          ...issue,
          message: `${issue.message} ${OUTSIDE_SCOPE_LABEL}`,
          severity: "warning",
        });
        continue;
      }
    }
    kept.push(issue);
  }
  return { issues: kept, hidden };
}

/**
 * The content the execution pass should run for this scope: lessons, projects, challenges and
 * glossary terms whose source file is in scope. Tracks and cheat sheets are kept as they are
 * (nothing in them runs).
 */
export function restrictContent(
  content: Content,
  sources: SourceMap,
  includes: (file: string) => boolean,
): Content {
  const inScope = (key: string) => {
    const file = sources.get(key);
    return file !== undefined && includes(file);
  };
  return {
    ...content,
    lessons: content.lessons.filter((l) => inScope(sourceKey("lesson", `${l.track}/${l.slug}`))),
    projects: content.projects.filter((p) => inScope(sourceKey("project", p.slug))),
    challenges: content.challenges.filter((c) => inScope(sourceKey("challenge", c.id))),
    glossary: content.glossary.filter((t) => inScope(sourceKey("term", t.slug))),
  };
}
