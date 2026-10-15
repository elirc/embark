/**
 * Content standards from SPEC section 6, checked by `npm run validate:content`.
 *
 * - Per-item standards (a lesson's sections and exercises, a project's steps and tasks, a
 *   track's lessons, projects, challenges and cheat sheet) apply to whatever exists, so an
 *   empty content tree passes.
 * - Curriculum totals (11 tracks, 91 lessons, 39 projects, 300 challenges ...) apply only with
 *   `--strict-totals`, which the final milestone turns on.
 */
import { isKnownKeyword, KEYWORD_NAMES } from "@/lib/checker/checks/structure";
import { parseValuePath } from "@/lib/checker/checks/value";
import { markdownLinks } from "@/lib/mdx/code-like-link";
import type { Content, ContentIssue, SourceMap } from "./core";
import { sourceKey } from "./core";
import { collectChecks, internalRouteResolver } from "./references";
import type { Check, ContentKind, Lesson, Project, Question } from "./schemas";

export const CURRICULUM_TOTALS = {
  tracks: 11,
  lessons: 91,
  projects: 39,
  challenges: 300,
  glossary: 150,
  cheatsheets: 10,
} as const;

/**
 * Lessons and guided projects per track, indexed by `track.order`: the SPEC section 6 table plus
 * the 2026-10-15 curriculum expansion, which gave tracks 1 to 10 one more guided project each
 * (DECISIONS.md, "Curriculum expansion: a third project and 15 more challenges per track").
 */
export const TRACK_COUNTS: Record<number, { lessons: number; projects: number }> = {
  1: { lessons: 8, projects: 3 },
  2: { lessons: 10, projects: 4 },
  3: { lessons: 9, projects: 4 },
  4: { lessons: 11, projects: 4 },
  5: { lessons: 10, projects: 5 },
  6: { lessons: 8, projects: 3 },
  7: { lessons: 8, projects: 3 },
  8: { lessons: 9, projects: 3 },
  9: { lessons: 8, projects: 3 },
  10: { lessons: 10, projects: 3 },
  11: { lessons: 0, projects: 4 },
};

/**
 * Tracks 1 to 10: 30 challenges (10 easy, 12 medium, 8 hard) and one cheat sheet. SPEC section 6
 * asked for 15 (5, 6, 4); the 2026-10-15 expansion doubled every track with the same mix.
 */
export const TRACK_CHALLENGES = { easy: 10, medium: 12, hard: 8 } as const;

export const LESSON_STANDARDS = {
  sections: { min: 5, max: 8 },
  words: { min: 600, max: 1000 },
  /** "Coding exercises" count `code` and `blanks` types. */
  codingExercises: 3,
  predict: 1,
  fix: 1,
  quiz: 5,
} as const;

export const PROJECT_STANDARDS = {
  guided: { steps: { min: 12, max: 20 }, tasks: { min: 6, max: 14 } },
  /** Capstones state 8 to 12 milestones; each milestone is a practice step. */
  capstone: { milestones: { min: 8, max: 12 } },
} as const;

/**
 * Prose words: MDX with fenced code, inline code, JSX/HTML tags and Markdown punctuation
 * removed. Counts explain bodies and exercise prompts.
 */
export function countWords(mdx: string): number {
  const prose = mdx
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " x ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~|-]/g, " ");
  return prose.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export function lessonWords(lesson: Lesson): number {
  return lesson.sections.reduce(
    (sum, s) => sum + countWords(s.kind === "explain" ? s.body : s.exercise.prompt),
    0,
  );
}

function checkLesson(lesson: Lesson, report: (at: string | undefined, msg: string) => void) {
  const s = LESSON_STANDARDS;
  const n = lesson.sections.length;
  if (n < s.sections.min || n > s.sections.max) {
    report("sections", `has ${n} sections; lessons have ${s.sections.min} to ${s.sections.max}`);
  }
  const words = lessonWords(lesson);
  if (words < s.words.min || words > s.words.max) {
    report(undefined, `has ${words} words of prose; lessons have ${s.words.min} to ${s.words.max}`);
  }
  const types = lesson.sections.flatMap((x) => (x.kind === "exercise" ? [x.exercise.type] : []));
  const count = (...t: string[]) => types.filter((x) => t.includes(x)).length;
  if (count("code", "blanks") < s.codingExercises) {
    report(
      "sections",
      `has ${count("code", "blanks")} coding exercises; needs at least ${s.codingExercises}`,
    );
  }
  if (count("predict") < s.predict) report("sections", "needs a predict-the-output exercise");
  if (count("fix") < s.fix) report("sections", "needs a fix-the-bug exercise");
  if (lesson.quiz.length !== s.quiz) {
    report("quiz", `has ${lesson.quiz.length} quiz questions; lessons have exactly ${s.quiz}`);
  }
  // SPEC 6: every exercise ships with at least one plausible wrong answer that fails. A fix
  // exercise's buggy starter and a choice question's wrong options already are one.
  lesson.sections.forEach((section, i) => {
    if (section.kind !== "exercise") return;
    const ex = section.exercise;
    const missing =
      ((ex.type === "code" || ex.type === "blanks") && !ex.wrongExample && "wrongExample") ||
      (ex.type === "predict" && ex.wrongAnswer === undefined && "wrongAnswer") ||
      (ex.type === "order" && !ex.wrongOrder && "wrongOrder");
    if (missing) {
      report(
        `sections.${i}.exercise`,
        `exercise "${ex.id}" needs a ${missing}: a plausible mistake that must fail`,
      );
    }
  });
}

function checkProject(project: Project, report: (at: string | undefined, msg: string) => void) {
  const practice = project.steps.filter((s) => s.kind === "practice");
  const tasks = practice.reduce((sum, s) => sum + s.tasks.length, 0);
  if (project.kind === "capstone") {
    const { min, max } = PROJECT_STANDARDS.capstone.milestones;
    if (practice.length < min || practice.length > max) {
      report("steps", `has ${practice.length} milestones; capstones have ${min} to ${max}`);
    }
    return;
  }
  const { steps, tasks: t } = PROJECT_STANDARDS.guided;
  if (project.steps.length < steps.min || project.steps.length > steps.max) {
    report(
      "steps",
      `has ${project.steps.length} steps; guided projects have ${steps.min} to ${steps.max}`,
    );
  }
  if (tasks < t.min || tasks > t.max) {
    report("steps", `has ${tasks} tasks; guided projects have ${t.min} to ${t.max}`);
  }
  if (project.steps[0]?.kind !== "intro")
    report("steps.0", "the first step must be an intro (welcome)");
  if (project.steps.at(-1)?.kind !== "recap") {
    report(`steps.${project.steps.length - 1}`, "the last step must be a recap (next steps)");
  }
}

export function checkStandards(
  content: Content,
  sources: SourceMap,
  options: { strictTotals?: boolean } = {},
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const reporter =
    (file: string) =>
    (at: string | undefined, message: string, severity: ContentIssue["severity"] = "error") =>
      issues.push({ file, at, message, severity });

  for (const lesson of content.lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    checkLesson(lesson, reporter(sources.get(sourceKey("lesson", id)) ?? id));
  }
  for (const project of content.projects) {
    checkProject(
      project,
      reporter(sources.get(sourceKey("project", project.slug)) ?? project.slug),
    );
  }

  for (const track of content.tracks) {
    const file = sources.get(sourceKey("track", track.slug)) ?? track.slug;
    const strict = reporter(file);
    // Draft tracks report their track-level counts as warnings (see TrackSchema.draft).
    const report = (at: string | undefined, message: string) =>
      strict(at, message, track.draft ? "warning" : "error");
    if (track.draft && options.strictTotals) {
      strict(
        "draft",
        "the track is still marked draft; --strict-totals needs every track complete",
      );
    }
    const expected = TRACK_COUNTS[track.order];
    if (!expected) {
      report("order", `track order ${track.order} is outside the curriculum (1 to 11)`);
      continue;
    }
    if (track.lessons.length !== expected.lessons) {
      report(
        "lessons",
        `lists ${track.lessons.length} lessons; track ${track.order} has ${expected.lessons}`,
      );
    }
    if (track.projects.length !== expected.projects) {
      report(
        "projects",
        `lists ${track.projects.length} projects; track ${track.order} has ${expected.projects}`,
      );
    }
    if (track.order <= 10) {
      const mine = content.challenges.filter((c) => c.track === track.slug);
      for (const level of ["easy", "medium", "hard"] as const) {
        const n = mine.filter((c) => c.difficulty === level).length;
        if (n !== TRACK_CHALLENGES[level]) {
          report(
            undefined,
            `has ${n} ${level} challenges; tracks 1 to 10 have ${TRACK_CHALLENGES[level]}`,
          );
        }
      }
      const sheets = content.cheatsheets.filter((s) => s.track === track.slug).length;
      if (sheets !== 1)
        report(undefined, `has ${sheets} cheat sheets; tracks 1 to 10 have exactly 1`);
    }
  }

  if (options.strictTotals) {
    const actual = {
      tracks: content.tracks.length,
      lessons: content.lessons.length,
      projects: content.projects.length,
      challenges: content.challenges.length,
      glossary: content.glossary.length,
      cheatsheets: content.cheatsheets.length,
    };
    for (const key of Object.keys(CURRICULUM_TOTALS) as (keyof typeof CURRICULUM_TOTALS)[]) {
      const want = CURRICULUM_TOTALS[key];
      const ok = key === "glossary" ? actual[key] >= want : actual[key] === want;
      if (!ok) {
        issues.push({
          file: "(curriculum)",
          message: `${actual[key]} ${key}; the curriculum needs ${key === "glossary" ? "at least " : ""}${want}`,
          severity: "error",
        });
      }
    }
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Authoring checks added after track 1 (DECISIONS.md, "Content tooling pass")
// ---------------------------------------------------------------------------

/** A short authored string that the player renders as inline Markdown (lib/mdx/inline.tsx). */
export interface InlineText {
  kind: ContentKind;
  id: string;
  at: string;
  text: string;
  /** Hints that look like code are shown as code blocks, not Markdown. */
  hint?: boolean;
}

/** Same rule as `looksLikeCode` in lib/mdx/inline.tsx (a unit test keeps them in sync). */
export function hintLooksLikeCode(text: string): boolean {
  const t = text.trim();
  if (markdownLinks(t).length > 0) return false;
  if (t.includes("\n")) return true;
  if (/;\s*$/.test(t)) return true;
  return /^[\w$.]+\(.*\);?$/.test(t);
}

/** Every hint, task text, check message, and question option text and explanation. */
export function collectInlineText(content: Content): InlineText[] {
  const out: InlineText[] = [];
  const question = (kind: ContentKind, id: string, at: string, q: Question) =>
    q.options.forEach((o, oi) => {
      out.push({ kind, id, at: `${at}.options.${oi}.text`, text: o.text });
      out.push({ kind, id, at: `${at}.options.${oi}.explanation`, text: o.explanation });
    });
  const checks = (kind: ContentKind, id: string, at: string, list: readonly Check[]) =>
    list.forEach((c, ci) =>
      out.push({ kind, id, at: `${at}.checks.${ci}.message`, text: c.message }),
    );
  for (const lesson of content.lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    lesson.sections.forEach((s, si) => {
      if (s.kind !== "exercise") return;
      const at = `sections.${si}.exercise`;
      const ex = s.exercise;
      ex.hints.forEach((text, hi) =>
        out.push({ kind: "lesson", id, at: `${at}.hints.${hi}`, text, hint: true }),
      );
      if (ex.type === "choice") question("lesson", id, `${at}.question`, ex.question);
      if ("checks" in ex) checks("lesson", id, at, ex.checks);
    });
    lesson.quiz.forEach((q, qi) => question("lesson", id, `quiz.${qi}`, q));
  }
  for (const project of content.projects) {
    project.steps.forEach((step, si) =>
      step.tasks.forEach((task, ti) => {
        const at = `steps.${si}.tasks.${ti}`;
        out.push({ kind: "project", id: project.slug, at: `${at}.text`, text: task.text });
        task.hints.forEach((text, hi) =>
          out.push({
            kind: "project",
            id: project.slug,
            at: `${at}.hints.${hi}`,
            text,
            hint: true,
          }),
        );
        checks("project", project.slug, at, task.checks);
      }),
    );
  }
  return out;
}

/**
 * Compile hints, task text, check messages and question options with the player's inline
 * Markdown grammar (`code`, **bold**, *emphasis*, [text](href); lib/mdx/inline.tsx) and check:
 * - every internal link (`/…`) resolves to a page, like links in MDX prose;
 * - every link is internal or http(s) (anything else renders as plain text);
 * - no link is broken by a space between `]` and `(`, or by a missing `)`;
 * - every code span is closed (a lone backtick is shown literally).
 * Hints that look like code are shown as code blocks and are skipped.
 */
export function checkInlineMarkdown(content: Content, sources: SourceMap): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const exists = internalRouteResolver(content);
  for (const item of collectInlineText(content)) {
    if (item.hint && hintLooksLikeCode(item.text)) continue;
    const file = sources.get(sourceKey(item.kind, item.id)) ?? `${item.kind}:${item.id}`;
    const report = (message: string) =>
      issues.push({ file, at: item.at, message, severity: "error" });
    const prose = item.text.replace(/(`+)[\s\S]*?\1/g, " ");
    if (prose.includes("`")) {
      report("has a backtick without its partner, so the code span is shown as plain text");
    }
    // Content tooling pass 4: a code-shaped `[a.b](c)` is kept as text by the renderer, so it is
    // not a link here either (lib/mdx/code-like-link.ts).
    for (const { target: href, raw } of markdownLinks(prose)) {
      if (href.startsWith("/")) {
        if (!exists(href.replace(/[?#].*$/, ""))) {
          report(`internal link "${href}" does not resolve`);
        }
      } else if (!/^https?:\/\//.test(href)) {
        report(
          `link "${href}" renders as plain text: internal links start with "/" (e.g. /reference/variable); if ${raw} is code, wrap it in backticks`,
        );
      }
    }
    if (/\]\s+\(\//.test(prose)) report('a space between "]" and "(" breaks a link');
    if (/\]\(\/[^)\s]*(?:\s|$)/.test(prose.replace(/\]\(\/[^)\s]*\)/g, ""))) {
      report('a link is missing its closing ")"');
    }
  }
  return issues;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Content tooling pass 4: the hoist/chart predicates' args, checked up front like the card
 * predicates (lib/checker/predicates/chart.ts documents the shapes).
 */
function chartPredicateProblem(predicate: string, args: unknown[]): string | undefined {
  if (predicate === "chartShows") {
    const [data, options] = args;
    if (data !== undefined && data !== null && (typeof data !== "object" || data === null)) {
      return "chartShows needs args [data, options?]: data is the chart's data (an object or array) or null to skip it";
    }
    if (options !== undefined && options !== null && !isPlainObject(options)) {
      return 'the second argument of chartShows must be an options object such as { title: "Rain" }';
    }
    if (args.length > 2) return "chartShows takes at most two args: [data, options?]";
    return undefined;
  }
  if (predicate === "chartSeries") {
    const [kind, min] = args;
    if (kind !== "bar" && kind !== "line" && kind !== "any") {
      return 'chartSeries needs args ["bar" | "line" | "any", min?]';
    }
    if (min !== undefined && (typeof min !== "number" || !Number.isInteger(min) || min < 1)) {
      return "chartSeries takes an optional minimum series count of 1 or more";
    }
    return undefined;
  }
  return undefined;
}

/**
 * Checks whose arguments can be verified without running anything: `value` and `noHardcode`
 * names must be valid paths (lib/checker/checks/value.ts), `structure` keywords must be ones
 * the checker knows, and the hoist/card and hoist/chart predicates need the matching `helper`
 * and well-formed args.
 */
export function checkCheckDefinitions(content: Content, sources: SourceMap): ContentIssue[] {
  const issues: ContentIssue[] = [];
  for (const { kind, id, at, check } of collectChecks(content)) {
    const file = sources.get(sourceKey(kind, id)) ?? `${kind}:${id}`;
    const report = (message: string) => issues.push({ file, at, message, severity: "error" });
    if ((check.type === "value" || check.type === "noHardcode") && !parseValuePath(check.name)) {
      report(
        `"${check.name}" is not a valid value path (use name, name.prop, name[0] or name["key"])`,
      );
    }
    // Content tooling pass 4: an unknown keyword name never matches, so it is an authoring error.
    if (
      check.type === "structure" &&
      check.construct.is === "keyword" &&
      !isKnownKeyword(check.construct.name)
    ) {
      report(
        `"${check.construct.name}" is not a structure keyword the checker knows (keywords: ${KEYWORD_NAMES.join(" ")}, or an operator such as === or +=)`,
      );
    }
    if (check.type !== "helperCalls" || !check.predicate) continue;
    if (check.predicate.startsWith("chart")) {
      if (check.helper !== "hoist/chart") {
        report(`predicate "${check.predicate}" reads hoist/chart calls; set helper: "hoist/chart"`);
      }
      const problem = chartPredicateProblem(check.predicate, check.args ?? []);
      if (problem) report(problem);
      continue;
    }
    if (!check.predicate.startsWith("card")) continue;
    if (check.helper !== "hoist/card") {
      report(`predicate "${check.predicate}" reads hoist/card calls; set helper: "hoist/card"`);
    }
    const args = check.args ?? [];
    if (check.predicate === "cardShows") {
      const [fields, options] = args;
      if (typeof fields !== "object" || fields === null || Array.isArray(fields)) {
        report("cardShows needs args [{ field: value, ... }] (and optionally { any: true })");
      } else if (
        options !== undefined &&
        (typeof options !== "object" || options === null || Array.isArray(options))
      ) {
        report("the second argument of cardShows must be an options object such as { any: true }");
      }
    } else if (check.predicate === "cardFieldMatches") {
      const [field, pattern, flags] = args;
      let valid = typeof field === "string" && typeof pattern === "string";
      try {
        if (valid) new RegExp(pattern as string, typeof flags === "string" ? flags : "");
      } catch {
        valid = false;
      }
      if (!valid) report('cardFieldMatches needs args ["field", "regular expression", flags?]');
    } else if (check.predicate === "cardRendered") {
      if (args[0] !== undefined && (typeof args[0] !== "number" || args[0] < 1)) {
        report("cardRendered takes an optional minimum count of 1 or more");
      }
    }
  }
  return issues;
}

/** Titles that are ordinary English words when they are not code (`let`, `length`, `const`). */
const LOWERCASE_CODE = /^[a-z]+$/;

/** Built-in objects whose names are also everyday words ("Math" vs "maths"). */
const CODE_TITLES = new Set(["Math", "JSON", "Date", "Promise", "Map", "Set", "Object", "Array"]);

/** A glossary title as it appears in prose: "Remainder (%)" -> "Remainder". */
const titleWords = (title: string) => title.replace(/\s*\([^)]*\)\s*/g, " ").trim();

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Is the glossary title mentioned in this MDX? Word titles ("Variable", "Function call") match
 * plain prose in any case, plurals included. Code-like titles match exactly: lowercase ones
 * (`let`, `length`) only inside inline code, the others (`console.log`, `NaN`, `SyntaxError`)
 * in code or prose. Fenced code, link targets and JSX tags are ignored.
 */
export function mentionsTerm(mdx: string, title: string): boolean {
  const base = titleWords(title);
  if (base === "") return false;
  const withoutFences = mdx.replace(/```[\s\S]*?```/g, " ");
  const codeSpans = [...withoutFences.matchAll(/(`+)([\s\S]*?)\1/g)].map((m) => m[2]!);
  const prose = withoutFences
    .replace(/(`+)[\s\S]*?\1/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/<[^>]+>/g, " ");
  const codeLike =
    !/\s/.test(base) &&
    (/[.(]/.test(base) ||
      /.[A-Z]/.test(base) ||
      LOWERCASE_CODE.test(base) ||
      CODE_TITLES.has(base));
  if (codeLike) {
    const token = new RegExp(`(^|[^\\w$.])${escapeRegExp(base)}(?![\\w$])`);
    if (codeSpans.some((c) => token.test(c))) return true;
    return !LOWERCASE_CODE.test(base) && token.test(prose);
  }
  const word = new RegExp(
    `(^|[^\\p{L}\\p{N}])${escapeRegExp(base)}(?:s|es)?(?![\\p{L}\\p{N}])`,
    "iu",
  );
  return word.test(prose);
}

/**
 * Warnings, never errors: a lesson whose prose (explain sections and exercise prompts) uses a
 * glossary term's title when neither its own `glossary` list nor an earlier lesson's list (in
 * track order) includes the term. The player only links listed terms, so the learner would
 * meet the word without its definition. Fix by listing the term, or ignore the warning when the
 * word is used in its everyday sense. Terms with `commonWord: true` are never matched.
 */
export function checkGlossaryCoverage(content: Content, sources: SourceMap): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const ordered: Lesson[] = [];
  for (const track of [...content.tracks].sort((a, b) => a.order - b.order)) {
    for (const slug of track.lessons) {
      const lesson = content.lessons.find((l) => l.track === track.slug && l.slug === slug);
      if (lesson) ordered.push(lesson);
    }
  }
  for (const lesson of content.lessons) if (!ordered.includes(lesson)) ordered.push(lesson);

  const introduced = new Set<string>();
  for (const lesson of ordered) {
    const id = `${lesson.track}/${lesson.slug}`;
    const file = sources.get(sourceKey("lesson", id)) ?? id;
    const own = new Set(lesson.glossary);
    const prose = lesson.sections
      .map((s) => (s.kind === "explain" ? s.body : s.exercise.prompt))
      .join("\n\n");
    for (const term of content.glossary) {
      if (own.has(term.slug) || introduced.has(term.slug)) continue;
      // Content tooling pass 3: everyday-word titles opt out of coverage matching.
      if (term.commonWord) continue;
      if (mentionsTerm(prose, term.title)) {
        issues.push({
          file,
          at: "glossary",
          message: `the prose mentions "${titleWords(term.title)}" (glossary term "${term.slug}"), but neither this lesson's glossary list nor an earlier lesson's includes it`,
          severity: "warning",
        });
      }
    }
    lesson.glossary.forEach((slug) => introduced.add(slug));
  }
  return issues;
}
