/**
 * Placement scoring (SPEC 5.3). The rule is simple enough to explain in one line:
 *
 * - questions are grouped by track; the recommended starting track is the first track with a
 *   missed question ("I'm not sure yet" and unanswered count as missed);
 * - when every answer is right, the recommendation is the last track the quiz tests.
 *
 * Nothing is locked by the result: it is advice, stored on the device (`PLACEMENT_STORAGE_KEY`).
 */
import { PLACEMENT_QUESTIONS, PLANNED_TRACKS, type PlacementQuestion } from "./questions";

export type PlacementAnswers = Readonly<Record<string, string | undefined>>;

export interface PlacementScore {
  /** Recommended track `order`. */
  track: number;
  correct: number;
  total: number;
  /** The first missed question (absent when everything was right). */
  firstMiss?: PlacementQuestion;
}

export function scorePlacement(
  answers: PlacementAnswers,
  questions: readonly PlacementQuestion[] = PLACEMENT_QUESTIONS,
): PlacementScore {
  const ordered = [...questions].sort((a, b) => a.track - b.track);
  const isRight = (q: PlacementQuestion) => answers[q.id] === q.correct;
  const correct = ordered.filter(isRight).length;
  const firstMiss = ordered.find((q) => !isRight(q));
  const lastTrack = ordered.at(-1)?.track ?? 1;
  return {
    track: firstMiss ? firstMiss.track : lastTrack,
    correct,
    total: ordered.length,
    ...(firstMiss ? { firstMiss } : {}),
  };
}

export interface PublishedTrack {
  order: number;
  slug: string;
  title: string;
}

export interface PlacementRecommendation {
  /** The recommended track `order`. */
  track: number;
  /** Its title (the published one, or the planned name). */
  title: string;
  /** Where to start now: the recommended track, or the nearest earlier published track. */
  start?: PublishedTrack;
  /** One-line reason. */
  reason: string;
  correct: number;
  total: number;
}

/** Turn a score into a recommendation over the tracks that exist. */
export function recommend(
  score: PlacementScore,
  tracks: readonly PublishedTrack[],
): PlacementRecommendation {
  const sorted = [...tracks].sort((a, b) => a.order - b.order);
  const exact = sorted.find((t) => t.order === score.track);
  const start = exact ?? [...sorted].reverse().find((t) => t.order < score.track) ?? sorted[0];
  const title = exact?.title ?? PLANNED_TRACKS[score.track] ?? `Track ${score.track}`;

  let reason: string;
  if (!score.firstMiss) {
    reason = `You answered all ${score.total} questions correctly, so you can start at ${title} or jump to any track.`;
  } else if (score.firstMiss.track === sorted[0]?.order || score.track === 1) {
    reason = `The question on ${score.firstMiss.topic} is new ground, so start at the beginning with ${title}.`;
  } else {
    reason = `You answered every question before ${score.firstMiss.topic} correctly, so ${title} is where new ground starts.`;
  }
  if (!exact && start) {
    reason += ` That track is not published yet, so begin with ${start.title}.`;
  }
  return { track: score.track, title, start, reason, correct: score.correct, total: score.total };
}

export const PLACEMENT_STORAGE_KEY = "hoist-placement";

export function toStored(score: PlacementScore, at = Date.now()): StoredPlacement {
  return {
    track: score.track,
    correct: score.correct,
    total: score.total,
    at,
    ...(score.firstMiss ? { missId: score.firstMiss.id } : {}),
  };
}

export interface StoredPlacement {
  track: number;
  correct: number;
  total: number;
  at: number;
  /** Id of the first missed question. */
  missId?: string;
}

export function parseStoredPlacement(raw: string | null): StoredPlacement | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<StoredPlacement>;
    if (
      typeof v.track !== "number" ||
      typeof v.correct !== "number" ||
      typeof v.total !== "number" ||
      typeof v.at !== "number"
    ) {
      return null;
    }
    return {
      track: v.track,
      correct: v.correct,
      total: v.total,
      at: v.at,
      ...(typeof v.missId === "string" ? { missId: v.missId } : {}),
    };
  } catch {
    return null;
  }
}

/** Rebuild a score from a stored result. */
export function storedToScore(stored: StoredPlacement): PlacementScore {
  const firstMiss =
    stored.correct < stored.total
      ? (PLACEMENT_QUESTIONS.find((q) => q.id === stored.missId) ??
        PLACEMENT_QUESTIONS.find((q) => q.track === stored.track))
      : undefined;
  return {
    track: stored.track,
    correct: stored.correct,
    total: stored.total,
    ...(firstMiss ? { firstMiss } : {}),
  };
}
