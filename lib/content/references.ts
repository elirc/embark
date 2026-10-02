/**
 * Cross-file reference checks for `npm run validate:content` (SPEC section 7, "Content
 * validator"): unique ids, every slug / prerequisite / glossary term / internal link
 * resolves, and every custom check or helper-call predicate is registered.
 */
import { customChecks } from "@/lib/checker/custom";
import { helperCallPredicates } from "@/lib/checker/predicates";
import { sourceKey, type Content, type ContentIssue, type SourceMap } from "./core";
import { stripMarkdownCode } from "./markdown-code";
import type { Check, ContentKind, Exercise, Lesson, Project } from "./schemas";

/** Every MDX string in the content, with where it came from. */
export interface MdxLocation {
  kind: ContentKind;
  id: string;
  at: string;
  text: string;
}

export function collectMdx(content: Content): MdxLocation[] {
  const out: MdxLocation[] = [];
  for (const lesson of content.lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    lesson.sections.forEach((s, i) => {
      if (s.kind === "explain")
        out.push({ kind: "lesson", id, at: `sections.${i}.body`, text: s.body });
      else
        out.push({
          kind: "lesson",
          id,
          at: `sections.${i}.exercise.prompt`,
          text: s.exercise.prompt,
        });
    });
    lesson.quiz.forEach((q, i) =>
      out.push({ kind: "lesson", id, at: `quiz.${i}.prompt`, text: q.prompt }),
    );
  }
  for (const project of content.projects) {
    project.steps.forEach((s, i) =>
      out.push({ kind: "project", id: project.slug, at: `steps.${i}.body`, text: s.body }),
    );
  }
  for (const c of content.challenges) {
    out.push({ kind: "challenge", id: c.id, at: "statement", text: c.statement });
    out.push({ kind: "challenge", id: c.id, at: "explanation", text: c.explanation });
  }
  for (const t of content.glossary)
    out.push({ kind: "term", id: t.slug, at: "definition", text: t.definition });
  for (const s of content.cheatsheets)
    out.push({ kind: "cheatsheet", id: s.slug, at: "body", text: s.body });
  return out;
}

/** Every check in the content, with where it came from. */
export function collectChecks(
  content: Content,
): { kind: ContentKind; id: string; at: string; check: Check }[] {
  const out: { kind: ContentKind; id: string; at: string; check: Check }[] = [];
  const fromExercise = (lesson: Lesson, ex: Exercise, at: string) => {
    if ("checks" in ex) {
      ex.checks.forEach((check, i) =>
        out.push({
          kind: "lesson",
          id: `${lesson.track}/${lesson.slug}`,
          at: `${at}.checks.${i}`,
          check,
        }),
      );
    }
  };
  for (const lesson of content.lessons) {
    lesson.sections.forEach((s, i) => {
      if (s.kind === "exercise") fromExercise(lesson, s.exercise, `sections.${i}.exercise`);
    });
  }
  const fromProject = (project: Project) =>
    project.steps.forEach((step, si) =>
      step.tasks.forEach((task, ti) =>
        task.checks.forEach((check, ci) =>
          out.push({
            kind: "project",
            id: project.slug,
            at: `steps.${si}.tasks.${ti}.checks.${ci}`,
            check,
          }),
        ),
      ),
    );
  content.projects.forEach(fromProject);
  return out;
}

/** Internal links in Markdown (`](/path)`) and JSX (`href="/path"`). */
const LINK_PATTERN = /\]\((\/[^)\s#?]*)[^)]*\)|href=["'](\/[^"'#?]*)[^"']*["']/g;

/** Static routes that exist regardless of content (SPEC 5.1). */
const STATIC_ROUTES = new Set([
  "/",
  "/learn",
  "/projects",
  "/challenges",
  "/playground",
  "/review",
  "/reference",
  "/dashboard",
  "/login",
  "/signup",
  "/settings",
  "/pricing",
  "/privacy",
  "/terms",
]);

export function checkReferences(content: Content, sources: SourceMap): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const fileOf = (kind: ContentKind, id: string) =>
    sources.get(sourceKey(kind, id)) ?? `${kind}:${id}`;
  const error = (kind: ContentKind, id: string, at: string | undefined, message: string) =>
    issues.push({ file: fileOf(kind, id), at, message, severity: "error" });

  const duplicates = (kind: ContentKind, ids: string[], label: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) error(kind, id, undefined, `duplicate ${label} "${id}"`);
      seen.add(id);
    }
  };
  duplicates(
    "track",
    content.tracks.map((t) => t.slug),
    "track slug",
  );
  duplicates(
    "lesson",
    content.lessons.map((l) => `${l.track}/${l.slug}`),
    "lesson",
  );
  duplicates(
    "project",
    content.projects.map((p) => p.slug),
    "project slug",
  );
  duplicates(
    "challenge",
    content.challenges.map((c) => c.id),
    "challenge id",
  );
  duplicates(
    "term",
    content.glossary.map((t) => t.slug),
    "glossary term",
  );
  duplicates(
    "cheatsheet",
    content.cheatsheets.map((c) => c.slug),
    "cheat sheet",
  );
  // Terms and cheat sheets share the /reference/[term] route.
  for (const sheet of content.cheatsheets) {
    if (content.glossary.some((t) => t.slug === sheet.slug)) {
      error("cheatsheet", sheet.slug, "slug", `"${sheet.slug}" is also a glossary term slug`);
    }
  }

  const orders = content.tracks.map((t) => t.order);
  for (const t of content.tracks) {
    if (orders.filter((o) => o === t.order).length > 1) {
      error("track", t.slug, "order", `track order ${t.order} is used more than once`);
    }
  }

  const tracks = new Set(content.tracks.map((t) => t.slug));
  const lessons = new Set(content.lessons.map((l) => `${l.track}/${l.slug}`));
  const terms = new Set(content.glossary.map((t) => t.slug));

  for (const track of content.tracks) {
    track.lessons.forEach((slug, i) => {
      if (!lessons.has(`${track.slug}/${slug}`)) {
        error(
          "track",
          track.slug,
          `lessons.${i}`,
          `lesson "${slug}" not found in tracks/${track.slug}/lessons/`,
        );
      }
    });
    track.projects.forEach((slug, i) => {
      const project = content.projects.find((p) => p.slug === slug);
      if (!project) error("track", track.slug, `projects.${i}`, `project "${slug}" not found`);
      else if (project.track !== track.slug) {
        error(
          "track",
          track.slug,
          `projects.${i}`,
          `project "${slug}" belongs to track "${project.track}"`,
        );
      }
    });
  }

  for (const lesson of content.lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    const track = content.tracks.find((t) => t.slug === lesson.track);
    if (!track) error("lesson", id, "track", `track "${lesson.track}" not found`);
    else if (!track.lessons.includes(lesson.slug)) {
      error("lesson", id, undefined, `lesson is not listed in tracks/${lesson.track}/track.ts`);
    }
    lesson.glossary.forEach((slug, i) => {
      if (!terms.has(slug))
        error("lesson", id, `glossary.${i}`, `glossary term "${slug}" not found`);
    });
  }

  for (const project of content.projects) {
    const track = content.tracks.find((t) => t.slug === project.track);
    if (!track) error("project", project.slug, "track", `track "${project.track}" not found`);
    else if (!track.projects.includes(project.slug)) {
      error(
        "project",
        project.slug,
        undefined,
        `project is not listed in tracks/${project.track}/track.ts`,
      );
    }
    project.prerequisites.forEach((ref, i) => {
      if (!lessons.has(ref))
        error("project", project.slug, `prerequisites.${i}`, `lesson "${ref}" not found`);
    });
  }

  for (const c of content.challenges) {
    if (!tracks.has(c.track)) error("challenge", c.id, "track", `track "${c.track}" not found`);
  }
  for (const t of content.glossary) {
    t.lessons.forEach((ref, i) => {
      if (!lessons.has(ref)) error("term", t.slug, `lessons.${i}`, `lesson "${ref}" not found`);
    });
  }
  for (const s of content.cheatsheets) {
    if (!tracks.has(s.track)) error("cheatsheet", s.slug, "track", `track "${s.track}" not found`);
  }

  for (const { kind, id, at, check } of collectChecks(content)) {
    if (check.type === "custom" && !(check.name in customChecks)) {
      error(
        kind,
        id,
        at,
        `custom check "${check.name}" is not registered in lib/checker/custom/index.ts`,
      );
    }
    if (
      check.type === "helperCalls" &&
      check.predicate &&
      !(check.predicate in helperCallPredicates)
    ) {
      error(
        kind,
        id,
        at,
        `predicate "${check.predicate}" is not registered in lib/checker/predicates/index.ts`,
      );
    }
  }

  const routeExists = internalRouteResolver(content);
  for (const { kind, id, at, text } of collectMdx(content)) {
    // Content tooling pass 3: links inside code spans and fenced code are examples, not links.
    for (const match of stripMarkdownCode(text).matchAll(LINK_PATTERN)) {
      const href = match[1] ?? match[2];
      if (href && !routeExists(href))
        error(kind, id, at, `internal link "${href}" does not resolve`);
    }
  }

  return issues;
}

/**
 * Does an internal link (`/lessons/first-steps/printing`, `/reference/variable`) point at a page
 * that exists for this content? Shared by the MDX link check above and the inline-Markdown checks
 * for hints and quiz explanations (lib/content/standards.ts).
 */
export function internalRouteResolver(content: Content): (href: string) => boolean {
  const tracks = new Set(content.tracks.map((t) => t.slug));
  const lessons = new Set(content.lessons.map((l) => `${l.track}/${l.slug}`));
  const projects = new Set(content.projects.map((p) => p.slug));
  const challenges = new Set(content.challenges.map((c) => c.id));
  const terms = new Set(content.glossary.map((t) => t.slug));
  return (href: string): boolean => {
    const clean = href.length > 1 ? href.replace(/\/$/, "") : href;
    if (STATIC_ROUTES.has(clean)) return true;
    const parts = clean.split("/").slice(1);
    switch (parts[0]) {
      case "tracks":
        return parts.length === 2 && tracks.has(parts[1]!);
      case "lessons":
        return parts.length === 3 && lessons.has(`${parts[1]}/${parts[2]}`);
      case "projects":
        return (
          (parts.length === 2 || (parts.length === 3 && parts[2] === "build")) &&
          projects.has(parts[1]!)
        );
      case "challenges":
        return parts.length === 2 && challenges.has(parts[1]!);
      case "reference":
        return (
          parts.length === 2 &&
          (terms.has(parts[1]!) || content.cheatsheets.some((s) => s.slug === parts[1]))
        );
      default:
        return false;
    }
  };
}
