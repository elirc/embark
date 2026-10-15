import type { StudioWorkspace } from "./workspace-data";

/** Authored teaching material is independent of the mode used to study it. */
export type StudioLevel = "beginner" | "intermediate" | "advanced";

export type StudioModeId =
  | "walkthrough"
  | "analogy"
  | "visual"
  | "predict"
  | "quiz"
  | "debug"
  | "order"
  | "recall"
  | "teach"
  | "interview"
  | "compare"
  | "build"
  | "cloze"
  | "socratic"
  | "connections"
  | "transfer"
  | "stepmatch"
  | "reasonorder"
  | "summary"
  | "annotate"
  | "counterexample"
  | "testcase"
  | "debugjournal"
  | "decision"
  | "elimination"
  | "quizdebugrelay"
  | "outputrebuild"
  | "confidencecheck"
  | "questionduel"
  | "hintladder"
  | "readaloud"
  | "codespotlight"
  | "spacedrecall"
  | "spokenrehearsal"
  | "peerreview"
  | "rubricscore"
  | "requirements"
  | "tradeoffmatrix"
  | "decisionmemo"
  | "invariants"
  | "contracts"
  | "changeexplain"
  | "storyboard"
  | "pseudocode"
  | "fading"
  | "teachyounger"
  | "postmortem"
  | "mutationplan";

export interface StudioConcept {
  id: string;
  title: string;
  track: string;
  level: StudioLevel;
  summary: string;
  tags: string[];
  lessonHref: string;
  explanation: string[];
  analogy: { story: string; mapping: string[]; boundary: string };
  /** A small self-contained, synchronous console program with deterministic output. */
  code: string;
  output: string;
  steps: { title: string; detail: string }[];
  question: {
    prompt: string;
    options: string[];
    answer: number;
    explanation: string;
    code?: string;
  };
  bug: { code: string; prompt: string; options: string[]; answer: number; explanation: string };
  recall: { prompt: string; answer: string };
  teach: { prompt: string; rubric: string[] };
  interview: { prompt: string; rubric: string[]; followUp: string };
  compare: { title: string; code: string; explanation: string };
  build: { title: string; brief: string; checklist: string[]; extension: string };
}

export interface StudioMode {
  id: StudioModeId;
  title: string;
  description: string;
  category: "Understand" | "Practice" | "Apply";
  minutes: number;
  symbol: string;
}

export interface StudioAttempt {
  conceptId: string;
  modeId: StudioModeId;
  outcome: "completed" | "correct" | "incorrect" | "revisit";
  at: string;
}

export interface StudioCollection {
  id: string;
  name: string;
  conceptIds: string[];
}

export interface StudioDraft {
  text: string;
  checks: number[];
}

export interface StudioPreset {
  id: string;
  name: string;
  items: { conceptId: string; modeId: StudioModeId }[];
}

export type ModeRating = "keep" | "tune" | "hide";

export interface StudioData {
  version: 1;
  bookmarks: string[];
  notes: Record<string, string>;
  collections: StudioCollection[];
  drafts: Record<string, StudioDraft>;
  weeklyGoal: number;
  confidence: Record<string, 1 | 2 | 3>;
  presets: StudioPreset[];
  workspace: StudioWorkspace;
  attempts: StudioAttempt[];
  ratings: Partial<Record<StudioModeId, ModeRating>>;
  feedback: Partial<Record<StudioModeId, string>>;
  preferredMode: StudioModeId;
  lastVisited: { conceptId: string; modeId: StudioModeId } | null;
}
