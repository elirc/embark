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
      prompt: `Explain ${d.title.toLowerCase()} to a learner using the example, then invent a different example.`,
      rubric: d.teach,
    },
    interview: { prompt: d.interview[0], rubric: d.interview[1], followUp: d.interview[2] },
    compare: { title: d.compare[0], code: d.compare[1], explanation: d.compare[2] },
    build: { title: d.build[0], brief: d.build[1], checklist: d.build[2], extension: d.build[3] },
  }));
}
