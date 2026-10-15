/**
 * The slice of the curriculum that progress features need (dashboard, achievements,
 * certificates): tracks with their lessons and projects in order, and challenge difficulty.
 * Built on the server from the content loader and passed to client components as a prop, so
 * the client never loads content modules for it.
 */
import type { Content } from "@/lib/content/core";

export interface IndexedLesson {
  /** `<track>/<lesson>`. */
  id: string;
  title: string;
}

export interface IndexedProject {
  slug: string;
  title: string;
}

export interface IndexedTrack {
  slug: string;
  title: string;
  order: number;
  lessons: IndexedLesson[];
  projects: IndexedProject[];
}

export interface IndexedChallenge {
  title: string;
  difficulty: "easy" | "medium" | "hard";
  track: string;
}

export interface IndexedPracticeFamily {
  title: string;
  difficulty: "easy" | "medium" | "hard";
}

export interface ContentIndex {
  /** In track order. */
  tracks: IndexedTrack[];
  challenges: Record<string, IndexedChallenge>;
  /**
   * Practice bank families by id (titles and difficulty only), attached on the server so the
   * client never imports the practice metadata (lib/progress/practice-ids.ts).
   */
  practiceFamilies?: Record<string, IndexedPracticeFamily>;
}

export const EMPTY_CONTENT_INDEX: ContentIndex = { tracks: [], challenges: {} };

export function buildContentIndex(
  content: Pick<Content, "tracks" | "lessons" | "projects" | "challenges">,
): ContentIndex {
  const tracks = [...content.tracks]
    .filter((t) => !t.draft)
    .sort((a, b) => a.order - b.order)
    .map((track) => ({
      slug: track.slug,
      title: track.title,
      order: track.order,
      lessons: track.lessons.flatMap((slug) => {
        const lesson = content.lessons.find((l) => l.track === track.slug && l.slug === slug);
        return lesson ? [{ id: `${track.slug}/${slug}`, title: lesson.title }] : [];
      }),
      projects: track.projects.flatMap((slug) => {
        const project = content.projects.find((p) => p.slug === slug);
        return project ? [{ slug, title: project.title }] : [];
      }),
    }));
  const challenges: Record<string, IndexedChallenge> = {};
  for (const c of content.challenges) {
    challenges[c.id] = { title: c.title, difficulty: c.difficulty, track: c.track };
  }
  return { tracks, challenges };
}

/** Title lookups for the continue card. */
export function lessonTitle(index: ContentIndex, id: string): string | undefined {
  for (const track of index.tracks) {
    const lesson = track.lessons.find((l) => l.id === id);
    if (lesson) return lesson.title;
  }
  return undefined;
}

export function projectTitle(index: ContentIndex, slug: string): string | undefined {
  for (const track of index.tracks) {
    const project = track.projects.find((p) => p.slug === slug);
    if (project) return project.title;
  }
  return undefined;
}
