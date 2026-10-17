import type { StudioConcept, StudioLevel } from "@/lib/studio/types";

/** Compact authoring notation; the public catalog always uses StudioConcept. */
export interface ConceptDraft {
  id: string;
  title: string;
  level?: StudioLevel;
  lesson: string;
  summary: string;
  tags: string[];
  explanation: [string, string, ...string[]];
  analogy: [story: string, mapping: string[], boundary: string];
  code: string;
  output: string;
  steps: [title: string, detail: string][];
  question: [prompt: string, options: string[], answer: number, explanation: string];
  bug: [code: string, prompt: string, options: string[], answer: number, explanation: string];
  recall: [prompt: string, answer: string];
  teach: string[];
  interview: [prompt: string, rubric: string[], followUp: string];
  compare: [title: string, code: string, explanation: string];
  build: [title: string, brief: string, checklist: string[], extension: string];
}

/**
 * A concept title inside a generated prompt. Titles are imperatives ("Gate a transition"), noun
 * phrases ("Bottom up tabulation") or whole sentences ("Buffer slice copies bytes"), and some
 * carry capitals that matter (UI, URL, lastIndex, BigInt). Quoted as a name, with its case kept,
 * any of them reads as part of a sentence; lowercased into the sentence, many did not
 * ("What rule does name ui actions by intent add to an implementation?").
 */
export const named = (title: string) => `“${title}”`;

/** Authored text that must stand as a sentence of its own: capital first letter, end punctuation. */
export function asSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const sentence = trimmed[0]!.toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

export function authorTrack(track: string, drafts: ConceptDraft[]): StudioConcept[] {
  return drafts.map((d) => ({
    id: d.id,
    title: d.title,
    track,
    level: d.level ?? "beginner",
    summary: d.summary,
    tags: d.tags,
    lessonHref: `/lessons/${d.lesson}`,
    explanation: d.explanation,
    analogy: { story: d.analogy[0], mapping: d.analogy[1], boundary: d.analogy[2] },
    code: d.code,
    output: d.output,
    steps: d.steps.map(([title, detail]) => ({ title, detail })),
    question: {
      prompt: d.question[0],
      options: d.question[1],
      answer: d.question[2],
      explanation: d.question[3],
    },
    bug: {
      code: d.bug[0],
      prompt: d.bug[1],
      options: d.bug[2],
      answer: d.bug[3],
      explanation: d.bug[4],
    },
    recall: { prompt: d.recall[0], answer: d.recall[1] },
    teach: {
      prompt: `Explain ${named(d.title)} to a learner using the example, then invent a different example.`,
      rubric: d.teach,
    },
    interview: { prompt: d.interview[0], rubric: d.interview[1], followUp: d.interview[2] },
    compare: { title: d.compare[0], code: d.compare[1], explanation: d.compare[2] },
    build: { title: d.build[0], brief: d.build[1], checklist: d.build[2], extension: d.build[3] },
  }));
}
