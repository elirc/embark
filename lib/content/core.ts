/**
 * Content loading core: turns content modules into validated, typed content.
 *
 * Steps for every module:
 *   1. take its default export (written with a `defineX` helper),
 *   2. replace `mdx()`, `text()` and `files()` placeholders with file contents,
 *   3. validate with the kind's Zod schema (filling defaults),
 *   4. check that slugs match the folder or file the module lives in.
 *
 * Problems never throw; they are collected as `ContentIssue`s with the module's path, so
 * one broken lesson reports clearly instead of hiding the rest.
 *
 * File reads carry `turbopackIgnore` so Next.js does not trace the whole project; the
 * content folder is added to the server output in next.config.ts instead.
 *
 * Node-only (uses `fs`) but deliberately free of `server-only` so scripts and tests can use
 * it. App code goes through `lib/content/loader.ts`.
 */
import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { FILES_REF_KEY, parseStringRef } from "./define";
import {
  CONTENT_SCHEMAS,
  type CheatSheet,
  type Challenge,
  type ContentKind,
  type Files,
  type GlossaryTerm,
  type Lesson,
  type Project,
  type Track,
} from "./schemas";

/** One content module as listed in `registry.generated.ts`. */
export interface RegistryEntry {
  kind: ContentKind;
  /** Posix path relative to the content root, e.g. "tracks/first-steps/track.ts". */
  file: string;
  /** The imported module namespace; its `default` export is the authored object. */
  module: unknown;
}

export interface ContentIssue {
  /** Path relative to the content root. */
  file: string;
  /** Dotted path inside the authored object, e.g. "sections.2.exercise.checks.0". */
  at?: string;
  message: string;
  severity: "error" | "warning";
}

export interface Content {
  tracks: Track[];
  lessons: Lesson[];
  projects: Project[];
  challenges: Challenge[];
  glossary: GlossaryTerm[];
  cheatsheets: CheatSheet[];
}

/** Where each item came from, keyed by `<kind>:<id>`, for error messages. */
export type SourceMap = Map<string, string>;

export const sourceKey = (kind: ContentKind, id: string) => `${kind}:${id}`;

export function emptyContent(): Content {
  return { tracks: [], lessons: [], projects: [], challenges: [], glossary: [], cheatsheets: [] };
}

const readText = (absolute: string) =>
  fs.readFileSync(/*turbopackIgnore: true*/ absolute, "utf8").replace(/\r\n?/g, "\n");

function readDirFiles(absoluteDir: string): Files {
  const out: Files = {};
  const walk = (dir: string, prefix: string) => {
    for (const d of fs.readdirSync(/*turbopackIgnore: true*/ dir, { withFileTypes: true })) {
      if (d.name.startsWith(".")) continue;
      const abs = path.join(dir, d.name);
      const rel = prefix ? `${prefix}/${d.name}` : d.name;
      if (d.isDirectory()) walk(abs, rel);
      else if (d.isFile()) out[rel] = readText(abs);
    }
  };
  walk(absoluteDir, "");
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Deep-copy `value`, replacing placeholders with file contents read relative to `baseDir`.
 * Reports missing files and references that escape the content root.
 */
export function resolveRefs(
  value: unknown,
  ctx: { baseDir: string; contentRoot: string; file: string; issues: ContentIssue[] },
  at: string[] = [],
): unknown {
  const locate = (relative: string): string | null => {
    const absolute = path.resolve(ctx.baseDir, relative);
    const root = path.resolve(ctx.contentRoot);
    if (absolute !== root && !absolute.startsWith(root + path.sep)) {
      ctx.issues.push({
        file: ctx.file,
        at: at.join("."),
        message: `reference "${relative}" points outside the content folder`,
        severity: "error",
      });
      return null;
    }
    if (!fs.existsSync(/*turbopackIgnore: true*/ absolute)) {
      ctx.issues.push({
        file: ctx.file,
        at: at.join("."),
        message: `referenced path "${relative}" does not exist`,
        severity: "error",
      });
      return null;
    }
    return absolute;
  };

  if (typeof value === "string") {
    const ref = parseStringRef(value);
    if (!ref) return value;
    const absolute = locate(ref.path);
    if (!absolute) return "";
    if (!fs.statSync(/*turbopackIgnore: true*/ absolute).isFile()) {
      ctx.issues.push({
        file: ctx.file,
        at: at.join("."),
        message: `"${ref.path}" is a folder; use files() for folders`,
        severity: "error",
      });
      return "";
    }
    return readText(absolute);
  }
  if (Array.isArray(value))
    return value.map((item, i) => resolveRefs(item, ctx, [...at, String(i)]));
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const record = value as Record<string, unknown>;
    let base: Record<string, unknown> = {};
    const dirRef = record[FILES_REF_KEY];
    if (typeof dirRef === "string") {
      const absolute = locate(dirRef);
      if (absolute && fs.statSync(/*turbopackIgnore: true*/ absolute).isDirectory())
        base = readDirFiles(absolute);
      else if (absolute) {
        ctx.issues.push({
          file: ctx.file,
          at: at.join("."),
          message: `files("${dirRef}") must point at a folder`,
          severity: "error",
        });
      }
    }
    for (const [key, v] of Object.entries(record)) {
      if (key === FILES_REF_KEY) continue;
      base[key] = resolveRefs(v, ctx, [...at, key]);
    }
    return base;
  }
  return value;
}

function zodIssues(error: z.ZodError, file: string): ContentIssue[] {
  return error.issues.map((issue) => ({
    file,
    at: issue.path.map(String).join("."),
    message: issue.message,
    severity: "error" as const,
  }));
}

/** Expected identity of a module from its location, used to catch copy-paste slug mistakes. */
function locationIdentity(entry: RegistryEntry): { slug: string; track?: string } {
  const parts = entry.file.split("/");
  switch (entry.kind) {
    case "track":
      return { slug: parts[1]! };
    case "lesson":
    case "project":
      return { track: parts[1]!, slug: parts[3]! };
    case "challenge":
      return { track: parts[1]!, slug: parts[3]!.replace(/\.ts$/, "") };
    case "term":
    case "cheatsheet":
      return { slug: parts[1]!.replace(/\.ts$/, "") };
  }
}

/**
 * Validate every registry entry and assemble typed content.
 * @param contentRoot absolute path of the `content/` folder the entry paths are relative to.
 */
export function buildContent(
  entries: readonly RegistryEntry[],
  contentRoot: string,
): { content: Content; issues: ContentIssue[]; sources: SourceMap } {
  const content = emptyContent();
  const issues: ContentIssue[] = [];
  const sources: SourceMap = new Map();

  for (const entry of entries) {
    const mod = entry.module as { default?: unknown } | null;
    if (!mod || typeof mod !== "object" || !("default" in mod) || mod.default === undefined) {
      issues.push({
        file: entry.file,
        message: "module has no default export (export default define…({ … }))",
        severity: "error",
      });
      continue;
    }
    const baseDir = path.dirname(path.join(contentRoot, entry.file));
    const resolved = resolveRefs(mod.default, { baseDir, contentRoot, file: entry.file, issues });
    const parsed = CONTENT_SCHEMAS[entry.kind].safeParse(resolved);
    if (!parsed.success) {
      issues.push(...zodIssues(parsed.error, entry.file));
      continue;
    }

    const expected = locationIdentity(entry);
    const item = parsed.data as { slug?: string; id?: string; track?: string };
    const id = entry.kind === "challenge" ? item.id : item.slug;
    if (id !== expected.slug) {
      issues.push({
        file: entry.file,
        at: entry.kind === "challenge" ? "id" : "slug",
        message: `"${id}" must match its ${entry.kind === "track" || entry.kind === "lesson" || entry.kind === "project" ? "folder" : "file"} name "${expected.slug}"`,
        severity: "error",
      });
    }
    if (expected.track !== undefined && item.track !== expected.track) {
      issues.push({
        file: entry.file,
        at: "track",
        message: `"${item.track}" must match the track folder "${expected.track}"`,
        severity: "error",
      });
    }

    const key = entry.kind === "lesson" ? `${item.track}/${item.slug}` : (id ?? entry.file);
    sources.set(sourceKey(entry.kind, key), entry.file);
    switch (entry.kind) {
      case "track":
        content.tracks.push(parsed.data as Track);
        break;
      case "lesson":
        content.lessons.push(parsed.data as Lesson);
        break;
      case "project":
        content.projects.push(parsed.data as Project);
        break;
      case "challenge":
        content.challenges.push(parsed.data as Challenge);
        break;
      case "term":
        content.glossary.push(parsed.data as GlossaryTerm);
        break;
      case "cheatsheet":
        content.cheatsheets.push(parsed.data as CheatSheet);
        break;
    }
  }

  content.tracks.sort((a, b) => a.order - b.order);
  content.glossary.sort((a, b) => a.title.localeCompare(b.title));
  return { content, issues, sources };
}

/**
 * Content tooling pass 3: `content` without the items whose source file has an error (a missing
 * `.mdx`, a schema error, a slug that does not match its folder). The development loader uses it
 * so one author's broken file does not take every page down for the others; production and the
 * validator still fail on the errors.
 */
export function withoutBrokenFiles(
  content: Content,
  sources: SourceMap,
  brokenFiles: ReadonlySet<string>,
): Content {
  const keep = (kind: ContentKind, id: string) => {
    const file = sources.get(sourceKey(kind, id));
    return file === undefined || !brokenFiles.has(file);
  };
  return {
    tracks: content.tracks.filter((t) => keep("track", t.slug)),
    lessons: content.lessons.filter((l) => keep("lesson", `${l.track}/${l.slug}`)),
    projects: content.projects.filter((p) => keep("project", p.slug)),
    challenges: content.challenges.filter((c) => keep("challenge", c.id)),
    glossary: content.glossary.filter((t) => keep("term", t.slug)),
    cheatsheets: content.cheatsheets.filter((c) => keep("cheatsheet", c.slug)),
  };
}

/** Thrown by the app loader when content has errors. The message lists every issue. */
export class ContentError extends Error {
  constructor(public readonly issues: ContentIssue[]) {
    super(`Content failed validation:\n${formatIssues(issues)}`);
    this.name = "ContentError";
  }
}

export function formatIssues(issues: readonly ContentIssue[], prefix = "content/"): string {
  return issues
    .map(
      (i) =>
        `  ${i.severity === "error" ? "✗" : "!"} ${prefix}${i.file}${i.at ? ` @ ${i.at}` : ""}: ${i.message}`,
    )
    .join("\n");
}
