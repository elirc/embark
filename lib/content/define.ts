/**
 * Authoring helpers for content modules. See `content/README.md` for the full guide.
 *
 * Each `defineX` is an identity function typed with the schema's *input* type, so editors
 * autocomplete every field and flag typos as you write. Validation happens when the loader
 * reads the module (`lib/content/core.ts`), which reports every problem with its file path.
 *
 * File references keep long prose and code out of the TypeScript module:
 *   body: mdx("sections/01-intro.mdx")      // MDX file, relative to this module's folder
 *   solution: text("solution.js")           // any text file, as a string
 *   initialFiles: files("files")            // every file under a folder, as Files
 *   filesAfter: { ...files("steps/04"), "extra.js": "// inline files merge on top" }
 *
 * The helpers return placeholders typed as the final value (string / Files). The loader
 * swaps each placeholder for the file contents before validation, so app code only ever
 * sees plain strings and Files.
 */
import type {
  ChallengeInput,
  CheatSheetInput,
  CheckInput,
  ExerciseInput,
  Files,
  GlossaryTermInput,
  LessonInput,
  ProjectInput,
  QuestionInput,
  SectionInput,
  StepInput,
  TrackInput,
} from "./schemas";

/** Prefix of string placeholders. The NUL character cannot appear in authored text by accident. */
export const REF_PREFIX = "\u0000hoist-ref:";
/** Key of a Files placeholder: `{ [FILES_REF_KEY]: "relative/dir" }`. */
export const FILES_REF_KEY = "\u0000hoist-files";

export type StringRefKind = "mdx" | "text";

/** An MDX file relative to the content module's folder (`.mdx` or `.md`). */
export function mdx(relativePath: string): string {
  if (!/\.mdx?$/.test(relativePath)) {
    throw new Error(`mdx("${relativePath}"): expected a .mdx or .md file`);
  }
  return `${REF_PREFIX}mdx:${relativePath}`;
}

/** Any text file relative to the content module's folder, as a string (e.g. a solution .js). */
export function text(relativePath: string): string {
  return `${REF_PREFIX}text:${relativePath}`;
}

/** Every file under a folder (recursively) relative to the content module's folder. */
export function files(relativeDir: string): Files {
  return { [FILES_REF_KEY]: relativeDir };
}

/** Parse a string placeholder. Returns null for ordinary strings. */
export function parseStringRef(value: string): { kind: StringRefKind; path: string } | null {
  if (!value.startsWith(REF_PREFIX)) return null;
  const rest = value.slice(REF_PREFIX.length);
  const colon = rest.indexOf(":");
  const kind = rest.slice(0, colon);
  if (kind !== "mdx" && kind !== "text") return null;
  return { kind, path: rest.slice(colon + 1) };
}

export const defineTrack = (track: TrackInput): TrackInput => track;
export const defineLesson = (lesson: LessonInput): LessonInput => lesson;
export const defineProject = (project: ProjectInput): ProjectInput => project;
export const defineChallenge = (challenge: ChallengeInput): ChallengeInput => challenge;
export const defineTerm = (term: GlossaryTermInput): GlossaryTermInput => term;
export const defineCheatSheet = (sheet: CheatSheetInput): CheatSheetInput => sheet;

/** For lessons that keep exercises, sections, quiz or steps in separate files. */
export const defineExercise = (exercise: ExerciseInput): ExerciseInput => exercise;
export const defineSections = (sections: SectionInput[]): SectionInput[] => sections;
export const defineQuiz = (questions: QuestionInput[]): QuestionInput[] => questions;
export const defineSteps = (steps: StepInput[]): StepInput[] => steps;
export const defineChecks = (checks: CheckInput[]): CheckInput[] => checks;
