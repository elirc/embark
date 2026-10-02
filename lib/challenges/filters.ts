/**
 * The challenge list (SPEC 5.9): what the server sends the list page, and the pure filtering the
 * client applies (track, concept, difficulty, status, and a text search within the list).
 */
import type { Challenge } from "@/lib/content/schemas";

export type Difficulty = Challenge["difficulty"];
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

export type ChallengeStatus = "not-started" | "in-progress" | "solved";
export const STATUSES: readonly ChallengeStatus[] = ["not-started", "in-progress", "solved"];

export const STATUS_LABELS: Record<ChallengeStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  solved: "Solved",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/** One row of the list: everything the list needs, nothing it does not (no tests, no solution). */
export interface ChallengeSummary {
  id: string;
  title: string;
  track: string;
  trackTitle: string;
  /** Position of the track on the skill map (sorting). */
  trackOrder: number;
  difficulty: Difficulty;
  concepts: string[];
  access: Challenge["access"];
  /** The statement as plain text, cut short (search within the list, card blurb). */
  blurb: string;
}

export interface ChallengeFilters {
  track?: string;
  concept?: string;
  difficulty?: Difficulty;
  status?: ChallengeStatus;
  query?: string;
}

/** Markdown/MDX to plain text, good enough for a blurb and for matching words. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|?\s*-{3,}.*$/gm, " ")
    .replace(/[`*_#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function toSummary(
  challenge: Challenge,
  track: { title: string; order: number } | undefined,
  blurbLength = 160,
): ChallengeSummary {
  const text = plainText(challenge.statement);
  return {
    id: challenge.id,
    title: challenge.title,
    track: challenge.track,
    trackTitle: track?.title ?? challenge.track,
    trackOrder: track?.order ?? Number.MAX_SAFE_INTEGER,
    difficulty: challenge.difficulty,
    concepts: challenge.concepts,
    access: challenge.access,
    blurb: text.length > blurbLength ? `${text.slice(0, blurbLength - 1).trimEnd()}…` : text,
  };
}

/** Track order, then difficulty, then title. */
export function sortChallenges(list: readonly ChallengeSummary[]): ChallengeSummary[] {
  return [...list].sort(
    (a, b) =>
      a.trackOrder - b.trackOrder ||
      DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty) ||
      a.title.localeCompare(b.title),
  );
}

const normalize = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** True when every word of `query` appears in the title, id, concepts or blurb. */
export function matchesQuery(challenge: ChallengeSummary, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    [challenge.title, challenge.id, challenge.concepts.join(" "), challenge.blurb].join(" "),
  ).replace(/-/g, " ");
  return words.every((w) => haystack.includes(w.replace(/-/g, " ")));
}

export function filterChallenges(
  list: readonly ChallengeSummary[],
  filters: ChallengeFilters,
  statusOf: (id: string) => ChallengeStatus = () => "not-started",
): ChallengeSummary[] {
  return list.filter(
    (c) =>
      (!filters.track || c.track === filters.track) &&
      (!filters.concept || c.concepts.includes(filters.concept)) &&
      (!filters.difficulty || c.difficulty === filters.difficulty) &&
      (!filters.status || statusOf(c.id) === filters.status) &&
      (!filters.query || matchesQuery(c, filters.query)),
  );
}

/** The choices each filter offers, from the list itself (tracks in skill-map order). */
export function filterOptions(list: readonly ChallengeSummary[]) {
  const tracks = new Map<string, { slug: string; title: string; order: number }>();
  const concepts = new Set<string>();
  for (const c of list) {
    tracks.set(c.track, { slug: c.track, title: c.trackTitle, order: c.trackOrder });
    for (const concept of c.concepts) concepts.add(concept);
  }
  return {
    tracks: [...tracks.values()].sort((a, b) => a.order - b.order),
    concepts: [...concepts].sort(),
  };
}

/** `?track=…&concept=…&difficulty=…&status=…&q=…` to filters, ignoring unknown values. */
export function parseFilterParams(params: URLSearchParams): ChallengeFilters {
  const filters: ChallengeFilters = {};
  const track = params.get("track");
  if (track) filters.track = track;
  const concept = params.get("concept");
  if (concept) filters.concept = concept;
  const difficulty = params.get("difficulty");
  if (difficulty && (DIFFICULTIES as readonly string[]).includes(difficulty)) {
    filters.difficulty = difficulty as Difficulty;
  }
  const status = params.get("status");
  if (status && (STATUSES as readonly string[]).includes(status)) {
    filters.status = status as ChallengeStatus;
  }
  const q = params.get("q");
  if (q) filters.query = q;
  return filters;
}

export function filterParams(filters: ChallengeFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.track) params.set("track", filters.track);
  if (filters.concept) params.set("concept", filters.concept);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.status) params.set("status", filters.status);
  if (filters.query) params.set("q", filters.query);
  return params;
}

/** "strings-and-numbers" -> "strings and numbers" (concept tags shown to learners). */
export const conceptLabel = (concept: string) => concept.replace(/-/g, " ");
