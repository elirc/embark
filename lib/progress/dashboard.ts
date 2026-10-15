/**
 * The dashboard's view model (SPEC 5.15): pure, so it is unit-tested and the page only renders.
 * Works the same for guests and signed-in learners (both read the device's store).
 */
import { recentAchievements } from "./achievements";
import type { ContentIndex } from "./content-index";
import { addDays, weekday } from "./days";
import { todaysGoal, type GoalProgress } from "./goals";
import { levelFor, type LevelInfo } from "./levels";
import { streakFromActivity, type StreakInfo } from "./streaks";
import type { ProgressData } from "./types";
import { isPracticeId, nextPracticeVariant, practiceOf, PRACTICE_VARIANTS } from "./practice-ids";

export const GRID_WEEKS = 12;

export interface GridCell {
  day: string;
  minutes: number;
  xp: number;
  items: number;
  /** 0 (nothing) to 4 (a lot). */
  level: number;
  /** After today (the end of the last week). */
  future: boolean;
}

export interface TrackProgressRow {
  slug: string;
  title: string;
  done: number;
  total: number;
  percent: number;
}

export interface ContinueTarget {
  kind: "lesson" | "project" | "challenge";
  id: string;
  title: string;
  href: string;
  /** "Continue" for unfinished work, "Start" for the next item after finished work. */
  action: "Continue" | "Start";
}

export interface DashboardModel {
  /** No progress at all yet: show the first step instead of empty widgets. */
  empty: boolean;
  xp: number;
  level: LevelInfo;
  streak: StreakInfo;
  goal: GoalProgress;
  dueReviews: number;
  tracks: TrackProgressRow[];
  /** `GRID_WEEKS` columns of 7 days (Sunday first), oldest week first. */
  grid: GridCell[][];
  continueTarget: ContinueTarget | null;
  firstStep: ContinueTarget | null;
  recent: ReturnType<typeof recentAchievements>;
}

export const lessonHref = (id: string) => `/lessons/${id}`;
export const projectHref = (slug: string) => `/projects/${slug}/build`;
export const challengeHref = (id: string) =>
  isPracticeId(id) ? `/practice/${id}` : `/challenges/${id}`;

function cellLevel(minutes: number, xp: number, items: number): number {
  if (minutes <= 0 && xp <= 0 && items <= 0) return 0;
  const score = minutes + xp / 10;
  if (score < 5) return 1;
  if (score < 15) return 2;
  if (score < 30) return 3;
  return 4;
}

/** 12 weeks of days ending with the week that holds `today`. */
export function activityGrid(data: Pick<ProgressData, "activity">, today: string): GridCell[][] {
  const byDay = new Map(data.activity.map((d) => [d.day, d]));
  const lastSunday = addDays(today, -weekday(today));
  const start = addDays(lastSunday, -7 * (GRID_WEEKS - 1));
  const weeks: GridCell[][] = [];
  for (let w = 0; w < GRID_WEEKS; w++) {
    const week: GridCell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, w * 7 + d);
      const row = byDay.get(day);
      const minutes = row?.minutes ?? 0;
      const xp = row?.xp ?? 0;
      const items = row?.items ?? (xp > 0 ? 1 : 0);
      week.push({
        day,
        minutes,
        xp,
        items,
        level: cellLevel(minutes, xp, items),
        future: day > today,
      });
    }
    weeks.push(week);
  }
  return weeks;
}

export function trackProgress(data: ProgressData, index: ContentIndex): TrackProgressRow[] {
  const lessons = new Set(
    data.completions.filter((c) => c.itemType === "lesson").map((c) => c.itemId),
  );
  const projects = new Set(
    data.completions.filter((c) => c.itemType === "project").map((c) => c.itemId),
  );
  return index.tracks.map((t) => {
    const total = t.lessons.length + t.projects.length;
    const done =
      t.lessons.filter((l) => lessons.has(l.id)).length +
      t.projects.filter((p) => projects.has(p.slug)).length;
    return {
      slug: t.slug,
      title: t.title,
      done,
      total,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });
}

type Touch = { kind: ContinueTarget["kind"]; id: string; at: number };

/** What a completion or saved-code row is part of: a lesson, project or challenge. */
function contextOf(type: string, id: string): Omit<Touch, "at"> | null {
  switch (type) {
    case "task":
      return { kind: "project", id: id.split("/")[0]! };
    case "project":
      return { kind: "project", id };
    case "lesson":
      return { kind: "lesson", id };
    case "exercise":
    case "quiz":
      return { kind: "lesson", id: id.split("/").slice(0, 2).join("/") };
    case "section":
      return { kind: "lesson", id: id.split("#")[0]! };
    case "challenge":
      return { kind: "challenge", id };
    default:
      return null;
  }
}

/** The lesson, project or challenge touched last (by completion or saved code). */
export function lastTouched(data: ProgressData): Touch | null {
  let best: Touch | null = null;
  const consider = (ctx: Omit<Touch, "at"> | null, at: number) => {
    if (!ctx) return;
    if (!best || at > best.at) best = { ...ctx, at };
  };
  for (const c of data.completions) consider(contextOf(c.itemType, c.itemId), c.completedAt);
  for (const code of data.savedCode) {
    const type =
      code.scope === "exercise"
        ? "exercise"
        : code.scope === "project"
          ? "project"
          : code.scope === "challenge"
            ? "challenge"
            : "";
    consider(contextOf(type, code.scopeId), code.updatedAt);
  }
  return best;
}

function targetFor(
  index: ContentIndex,
  kind: ContinueTarget["kind"],
  id: string,
  action: ContinueTarget["action"],
): ContinueTarget {
  if (kind === "lesson") {
    const title =
      index.tracks.flatMap((t) => t.lessons).find((l) => l.id === id)?.title ?? "Your lesson";
    return { kind, id, title, href: lessonHref(id), action };
  }
  if (kind === "project") {
    const title =
      index.tracks.flatMap((t) => t.projects).find((p) => p.slug === id)?.title ?? "Your project";
    return { kind, id, title, href: projectHref(id), action };
  }
  const practice = practiceOf(index, id);
  return {
    kind,
    id,
    title:
      index.challenges[id]?.title ??
      (practice ? `${practice.family.title} · variant ${practice.variant}` : "Your challenge"),
    href: challengeHref(id),
    action,
  };
}

/** The first unfinished lesson or project of a track (lessons first, in order). */
function nextInTrack(data: ProgressData, index: ContentIndex, trackSlug: string) {
  const track = index.tracks.find((t) => t.slug === trackSlug);
  if (!track) return null;
  const isDone = (type: string, id: string) =>
    data.completions.some((c) => c.itemType === type && c.itemId === id);
  const lesson = track.lessons.find((l) => !isDone("lesson", l.id));
  if (lesson) return targetFor(index, "lesson", lesson.id, "Start");
  const project = track.projects.find((p) => !isDone("project", p.slug));
  if (project) return targetFor(index, "project", project.slug, "Start");
  return null;
}

function trackOf(index: ContentIndex, kind: ContinueTarget["kind"], id: string): string | null {
  if (kind === "lesson") return id.split("/")[0] ?? null;
  if (kind === "project")
    return index.tracks.find((t) => t.projects.some((p) => p.slug === id))?.slug ?? null;
  return index.challenges[id]?.track ?? null;
}

/** Where "Continue" should go: the last unfinished thing, or the next thing after it. */
export function continueTarget(data: ProgressData, index: ContentIndex): ContinueTarget | null {
  const touched = lastTouched(data);
  if (!touched) return null;
  const finished = data.completions.some(
    (c) => c.itemType === touched.kind && c.itemId === touched.id,
  );
  if (!finished) return targetFor(index, touched.kind, touched.id, "Continue");
  if (touched.kind === "challenge" && practiceOf(index, touched.id)) {
    const solved = new Set(
      data.completions.filter((item) => item.itemType === "challenge").map((item) => item.itemId),
    );
    let candidate = touched.id;
    for (let offset = 0; offset < PRACTICE_VARIANTS; offset++) {
      candidate = nextPracticeVariant(index, candidate)!;
      if (!solved.has(candidate)) return targetFor(index, "challenge", candidate, "Start");
    }
  }
  const track = trackOf(index, touched.kind, touched.id);
  const next = track ? nextInTrack(data, index, track) : null;
  if (next) return next;
  // That track is finished: the first unfinished item of any later track.
  for (const t of index.tracks) {
    const candidate = nextInTrack(data, index, t.slug);
    if (candidate) return candidate;
  }
  return null;
}

/** The very first step for a new learner: the first lesson of the first track. */
export function firstStep(index: ContentIndex): ContinueTarget | null {
  const lesson = index.tracks[0]?.lessons[0];
  return lesson ? targetFor(index, "lesson", lesson.id, "Start") : null;
}

export function dashboardModel(
  data: ProgressData,
  index: ContentIndex,
  options: { today: string; dailyGoalMinutes: number; dueReviews: number },
): DashboardModel {
  const xp = data.completions.reduce((sum, c) => sum + c.xp, 0);
  const meaningful =
    data.completions.some((c) => c.itemType !== "section") || data.savedCode.length > 0;
  return {
    empty: !meaningful,
    xp,
    level: levelFor(xp),
    streak: streakFromActivity(data.activity, options.today),
    goal: todaysGoal(data.activity, options.today, options.dailyGoalMinutes),
    dueReviews: options.dueReviews,
    tracks: trackProgress(data, index),
    grid: activityGrid(data, options.today),
    continueTarget: continueTarget(data, index),
    firstStep: firstStep(index),
    recent: recentAchievements(data.achievements),
  };
}
