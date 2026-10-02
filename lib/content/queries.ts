/**
 * Derived lookups over loaded content (milestone 5c): counts per track, the ordered path of a
 * track, next lesson, matching project, prerequisites, step and task counts, featured
 * projects, and progress questions answered against a `ProgressLookup`.
 *
 * Pure: no `server-only`, no store, no React. Server pages pass `getContent()`; client
 * components receive the plain results as props and answer progress questions with a lookup
 * built from the guest store (`components/tracks/use-progress.ts`), so the store's key format
 * stays private to `lib/progress`.
 */
import type { Content } from "./core";
import type { Access, Challenge, Lesson, LessonRef, Project, Track } from "./schemas";

// ---------------------------------------------------------------------------
// Progress lookups
// ---------------------------------------------------------------------------

/** The completion item types this module asks about (a subset of `lib/progress` ItemType). */
export type ProgressItemType =
  "lesson" | "project" | "challenge" | "task" | "exercise" | "section" | "quiz";

/** Answers "is this done?" and "has anything under this id been started?". */
export interface ProgressLookup {
  isDone(type: ProgressItemType, id: string): boolean;
  /** True when any completion of one of `types` has an id starting with `prefix`. */
  hasAny(types: readonly ProgressItemType[], prefix: string): boolean;
}

/** A lookup over completion rows (`{ itemType, itemId }`), e.g. the guest store's. */
export function progressLookup(
  completions: Iterable<{ itemType: string; itemId: string }>,
): ProgressLookup {
  const done = new Set<string>();
  const byType = new Map<string, string[]>();
  for (const c of completions) {
    done.add(`${c.itemType}\u0000${c.itemId}`);
    const list = byType.get(c.itemType) ?? [];
    list.push(c.itemId);
    byType.set(c.itemType, list);
  }
  return {
    isDone: (type, id) => done.has(`${type}\u0000${id}`),
    hasAny: (types, prefix) =>
      types.some((t) => (byType.get(t) ?? []).some((id) => id.startsWith(prefix))),
  };
}

/** A lookup with nothing done (server rendering, before the store loads). */
export const EMPTY_PROGRESS: ProgressLookup = { isDone: () => false, hasAny: () => false };

export type ItemStatus = "done" | "started" | "new";

// ---------------------------------------------------------------------------
// Track items
// ---------------------------------------------------------------------------

export type TrackItemKind = "lesson" | "project" | "challenge";

/** One row of a track page or skill map: plain data, safe to pass to client components. */
export interface TrackItem {
  kind: TrackItemKind;
  /** Lesson ref (`<track>/<lesson>`), project slug or challenge id. */
  id: string;
  title: string;
  summary: string;
  href: string;
  minutes: number;
  access: Access;
  /** Challenges only. */
  difficulty?: Challenge["difficulty"];
  /** Projects only: step and task counts. */
  steps?: number;
  tasks?: number;
}

const DIFFICULTY_ORDER: Record<Challenge["difficulty"], number> = { easy: 0, medium: 1, hard: 2 };

/** Rough solving time for a challenge, for time estimates (challenges carry no `minutes`). */
export const CHALLENGE_MINUTES: Record<Challenge["difficulty"], number> = {
  easy: 10,
  medium: 15,
  hard: 25,
};

export const lessonRef = (lesson: Pick<Lesson, "track" | "slug">): LessonRef =>
  `${lesson.track}/${lesson.slug}`;

export function lessonHref(ref: string): string {
  const [track, lesson] = ref.split("/");
  return `/lessons/${track}/${lesson}`;
}

/** Lessons of a track in the track's order (unknown slugs are skipped). */
export function trackLessons(content: Content, track: Track): Lesson[] {
  return track.lessons.flatMap((slug) =>
    content.lessons.filter((l) => l.track === track.slug && l.slug === slug),
  );
}

/** Projects of a track in the track's order (unknown slugs are skipped). */
export function trackProjects(content: Content, track: Track): Project[] {
  return track.projects.flatMap((slug) =>
    content.projects.filter((p) => p.slug === slug && p.track === track.slug),
  );
}

/** Challenges of a track: easy, then medium, then hard; content order within a level. */
export function trackChallenges(content: Content, track: Track): Challenge[] {
  return content.challenges
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.track === track.slug)
    .sort(
      (a, b) => DIFFICULTY_ORDER[a.c.difficulty] - DIFFICULTY_ORDER[b.c.difficulty] || a.i - b.i,
    )
    .map(({ c }) => c);
}

export interface TrackCounts {
  lessons: number;
  projects: number;
  challenges: number;
  /** Estimated minutes for every lesson, project and challenge. */
  minutes: number;
}

export function trackCounts(content: Content, track: Track): TrackCounts {
  const lessons = trackLessons(content, track);
  const projects = trackProjects(content, track);
  const challenges = trackChallenges(content, track);
  return {
    lessons: lessons.length,
    projects: projects.length,
    challenges: challenges.length,
    minutes:
      lessons.reduce((s, l) => s + l.minutes, 0) +
      projects.reduce((s, p) => s + p.minutes, 0) +
      challenges.reduce((s, c) => s + CHALLENGE_MINUTES[c.difficulty], 0),
  };
}

export const projectStepCount = (project: Pick<Project, "steps">) => project.steps.length;
export const projectTaskCount = (project: Pick<Project, "steps">) =>
  project.steps.reduce((sum, s) => sum + s.tasks.length, 0);

export function lessonItem(lesson: Lesson): TrackItem {
  const ref = lessonRef(lesson);
  return {
    kind: "lesson",
    id: ref,
    title: lesson.title,
    summary: lesson.summary,
    href: lessonHref(ref),
    minutes: lesson.minutes,
    access: lesson.access,
  };
}

export function projectItem(project: Project): TrackItem {
  return {
    kind: "project",
    id: project.slug,
    title: project.title,
    summary: project.pitch,
    href: `/projects/${project.slug}`,
    minutes: project.minutes,
    access: project.access,
    steps: projectStepCount(project),
    tasks: projectTaskCount(project),
  };
}

export function challengeItem(challenge: Challenge): TrackItem {
  return {
    kind: "challenge",
    id: challenge.id,
    title: challenge.title,
    summary: `${capitalize(challenge.difficulty)} challenge`,
    href: `/challenges/${challenge.id}`,
    minutes: CHALLENGE_MINUTES[challenge.difficulty],
    access: challenge.access,
    difficulty: challenge.difficulty,
  };
}

/**
 * The recommended path through a track: its lessons in order, with each project placed right
 * after the last of its prerequisite lessons in this track (projects without one follow the
 * lessons). Challenges are listed separately (`trackChallenges`).
 */
export function trackPath(content: Content, track: Track): TrackItem[] {
  const lessons = trackLessons(content, track);
  const refs = lessons.map(lessonRef);
  const after = new Map<number, Project[]>();
  for (const project of trackProjects(content, track)) {
    const positions = project.prerequisites.map((r) => refs.indexOf(r)).filter((i) => i >= 0);
    const at = positions.length > 0 ? Math.max(...positions) : lessons.length - 1;
    after.set(at, [...(after.get(at) ?? []), project]);
  }
  const items: TrackItem[] = [];
  for (const project of after.get(-1) ?? []) items.push(projectItem(project));
  lessons.forEach((lesson, i) => {
    items.push(lessonItem(lesson));
    for (const project of after.get(i) ?? []) items.push(projectItem(project));
  });
  return items;
}

/** Every item of a track in order: the path, then the challenges. */
export function trackItems(content: Content, track: Track): TrackItem[] {
  return [...trackPath(content, track), ...trackChallenges(content, track).map(challengeItem)];
}

/** Done, started or new, from the learner's completions. */
export function itemStatus(item: Pick<TrackItem, "kind" | "id">, progress: ProgressLookup) {
  const status = (done: boolean, started: boolean): ItemStatus =>
    done ? "done" : started ? "started" : "new";
  switch (item.kind) {
    case "lesson":
      return status(
        progress.isDone("lesson", item.id),
        progress.hasAny(["exercise", "quiz"], `${item.id}/`) ||
          progress.hasAny(["section"], `${item.id}#`),
      );
    case "project":
      return status(progress.isDone("project", item.id), progress.hasAny(["task"], `${item.id}/`));
    case "challenge":
      return status(progress.isDone("challenge", item.id), false);
  }
}

/**
 * Where "Continue" goes: the first item not done (started items count as not done), or the
 * first item when everything is done or nothing is started. `undefined` for an empty track.
 */
export function continueTarget(
  items: readonly TrackItem[],
  progress: ProgressLookup,
): { item: TrackItem; started: boolean } | undefined {
  if (items.length === 0) return undefined;
  const anyProgress = items.some((i) => itemStatus(i, progress) !== "new");
  const next = items.find((i) => itemStatus(i, progress) !== "done");
  return { item: next ?? items[0]!, started: anyProgress };
}

/** Completed items over all items, for progress rings. */
export function trackProgress(
  items: readonly Pick<TrackItem, "kind" | "id">[],
  progress: ProgressLookup,
) {
  const done = items.filter((i) => itemStatus(i, progress) === "done").length;
  return {
    done,
    total: items.length,
    percent: items.length === 0 ? 0 : Math.round((done / items.length) * 100),
  };
}

// ---------------------------------------------------------------------------
// Lessons and projects
// ---------------------------------------------------------------------------

/** The lesson after `ref` in its track, if any. */
export function nextLesson(content: Content, ref: string): Lesson | undefined {
  const [trackSlug] = ref.split("/");
  const track = content.tracks.find((t) => t.slug === trackSlug);
  if (!track) return undefined;
  const lessons = trackLessons(content, track);
  const index = lessons.findIndex((l) => lessonRef(l) === ref);
  return index >= 0 ? lessons[index + 1] : undefined;
}

const byOrder = (tracks: readonly Track[]) => [...tracks].sort((a, b) => a.order - b.order);

/** The first project (tracks in order, projects in track order) that lists `ref` as a prerequisite. */
export function matchingProject(content: Content, ref: string): Project | undefined {
  for (const track of byOrder(content.tracks)) {
    for (const project of trackProjects(content, track)) {
      if (project.prerequisites.includes(ref)) return project;
    }
  }
  return undefined;
}

/** All projects in curriculum order: tracks by `order`, projects in track order, then strays. */
export function orderedProjects(content: Content): Project[] {
  const listed = byOrder(content.tracks).flatMap((t) => trackProjects(content, t));
  const seen = new Set(listed.map((p) => p.slug));
  return [...listed, ...content.projects.filter((p) => !seen.has(p.slug))];
}

/** The first project of the curriculum (where the landing tutorial sends learners). */
export const firstProject = (content: Content): Project | undefined => orderedProjects(content)[0];

/**
 * Up to `count` projects to feature: the first project of each track in order, then the next
 * ones in curriculum order until `count` is reached. Fewer when fewer exist.
 */
export function featuredProjects(content: Content, count = 3): Project[] {
  const tracks = byOrder(content.tracks);
  const firsts = tracks
    .map((t) => trackProjects(content, t)[0])
    .filter((p): p is Project => p !== undefined);
  const picked = firsts.slice(0, count);
  for (const project of orderedProjects(content)) {
    if (picked.length >= count) break;
    if (!picked.includes(project)) picked.push(project);
  }
  return picked;
}

export interface PrerequisiteInfo {
  ref: string;
  title: string;
  href: string;
  /** False when the lesson is not written yet (the reference does not resolve). */
  exists: boolean;
}

export function prerequisitesOf(content: Content, project: Pick<Project, "prerequisites">) {
  return project.prerequisites.map((ref): PrerequisiteInfo => {
    const lesson = content.lessons.find((l) => lessonRef(l) === ref);
    return {
      ref,
      title: lesson?.title ?? ref,
      href: lessonHref(ref),
      exists: !!lesson,
    };
  });
}

/** Every concept tag used by projects, sorted. */
export function projectConcepts(projects: readonly Pick<Project, "concepts">[]): string[] {
  return [...new Set(projects.flatMap((p) => p.concepts))].sort();
}

/** Step summary for the overview list (plain data for client components). */
export interface StepInfo {
  id: string;
  title: string;
  summary: string;
  kind: Project["steps"][number]["kind"];
  taskIds: string[];
}

export const stepInfos = (project: Pick<Project, "steps">): StepInfo[] =>
  project.steps.map((s) => ({
    id: s.id,
    title: s.title,
    summary: s.summary,
    kind: s.kind,
    taskIds: s.tasks.map((t) => t.id),
  }));

/**
 * The learner's next step in a project (index into `steps`), or `null` when the project is
 * complete. Mirrors the workspace's resume rule:
 *
 * - with a saved step: that step, unless it is a practice step whose tasks all pass, in which
 *   case the step after it;
 * - without one: the first practice step with an unfinished task if any task is done (progress
 *   from elsewhere), else the first step.
 */
export function nextStepIndex(
  project: { slug: string; steps: readonly Pick<StepInfo, "id" | "taskIds">[] },
  progress: ProgressLookup,
  savedStepId?: string,
): number | null {
  const { slug, steps } = project;
  if (steps.length === 0 || progress.isDone("project", slug)) return null;
  const passed = (i: number) =>
    steps[i]!.taskIds.every((t) => progress.isDone("task", `${slug}/${t}`));
  const saved = savedStepId ? steps.findIndex((s) => s.id === savedStepId) : -1;
  if (saved >= 0) {
    const practiceDone = steps[saved]!.taskIds.length > 0 && passed(saved);
    return practiceDone ? Math.min(saved + 1, steps.length - 1) : saved;
  }
  if (progress.hasAny(["task"], `${slug}/`)) {
    const open = steps.findIndex((s, i) => s.taskIds.length > 0 && !passed(i));
    return open >= 0 ? open : steps.length - 1;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "25 min", "2 h", "2 h 30 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "imports" -> "imports", "statement-order" -> "statement order". */
export const conceptLabel = (slug: string) => slug.replace(/-/g, " ");

/** "1 lesson", "8 lessons". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
