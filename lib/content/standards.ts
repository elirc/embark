/**
 * Content standards from SPEC section 6, checked by `npm run validate:content`.
 *
 * - Per-item standards (a lesson's sections and exercises, a project's steps and tasks, a
 *   track's lessons, projects, challenges and cheat sheet) apply to whatever exists, so an
 *   empty content tree passes.
 * - Curriculum totals (11 tracks, 91 lessons ...) apply only with `--strict-totals`, which the
 *   final milestone turns on.
 */
import type { Content, ContentIssue, SourceMap } from "./core";
import { sourceKey } from "./core";
import type { Lesson, Project } from "./schemas";

export const CURRICULUM_TOTALS = {
  tracks: 11,
  lessons: 91,
  projects: 29,
  challenges: 150,
  glossary: 150,
  cheatsheets: 10,
} as const;

/** Lessons and guided projects per track, indexed by `track.order` (SPEC section 6 table). */
export const TRACK_COUNTS: Record<number, { lessons: number; projects: number }> = {
  1: { lessons: 8, projects: 2 },
  2: { lessons: 10, projects: 3 },
  3: { lessons: 9, projects: 3 },
  4: { lessons: 11, projects: 3 },
  5: { lessons: 10, projects: 4 },
  6: { lessons: 8, projects: 2 },
  7: { lessons: 8, projects: 2 },
  8: { lessons: 9, projects: 2 },
  9: { lessons: 8, projects: 2 },
  10: { lessons: 10, projects: 2 },
  11: { lessons: 0, projects: 4 },
};

/** Tracks 1 to 10: 15 challenges (5 easy, 6 medium, 4 hard) and one cheat sheet. */
export const TRACK_CHALLENGES = { easy: 5, medium: 6, hard: 4 } as const;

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
