import { authorTrack, type ConceptDraft } from "./authoring";

/** Shared shape for the independently authored deep-dive Studio tracks. */
export type DeepDraft = Pick<
  ConceptDraft,
  | "id"
  | "title"
  | "lesson"
  | "summary"
  | "tags"
  | "level"
  | "code"
  | "output"
  | "steps"
  | "question"
  | "bug"
  | "recall"
  | "interview"
  | "compare"
  | "build"
> & {
  principle: string;
  pitfall: string;
  story: string;
  mapping: string[];
  boundary: string;
};

export function deepTrack(track: string, entries: DeepDraft[]) {
  return authorTrack(
    track,
    entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      lesson: entry.lesson,
      summary: entry.summary,
      tags: entry.tags,
      level: entry.level,
      explanation: [entry.principle, entry.pitfall],
      analogy: [entry.story, entry.mapping, entry.boundary],
      code: entry.code,
      output: entry.output,
      steps: entry.steps,
      question: entry.question,
      bug: entry.bug,
      recall: entry.recall,
      teach: entry.steps.map(([title, detail]) => `${title}: ${detail}`),
      interview: entry.interview,
      compare: entry.compare,
      build: entry.build,
    })),
  );
}
