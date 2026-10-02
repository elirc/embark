/**
 * The prepared program: what the host sends to the sandbox alongside a RunRequest.
 *
 * The host does all parsing and transforming (syntax check, loop guard, binding capture,
 * import rewriting) so the sandbox runtime needs no parser. The sandbox only swaps each link
 * placeholder for a blob URL it creates itself, then imports the modules.
 *
 * Dependency-free types, shared by `linker.ts` (host) and `sandbox/` (runtime).
 */
import type { LineEdit } from "./edits";

export interface ModuleLink {
  /** Offsets of the placeholder string literal in `PreparedModule.code`. */
  start: number;
  end: number;
  /** Index into `PreparedModule.edits` of this replacement (its added length changes). */
  edit: number;
  kind: "module" | "helper";
  /** Module id (for "module") or helper name such as "hoist/pen". */
  target: string;
}

export interface PreparedModule {
  /** Unique id: the file path, or `index.html#1` for the first inline script. */
  id: string;
  /** Learner file that errors in this module are reported against. */
  file: string;
  code: string;
  links: ModuleLink[];
  /** Line-preserving edits from the original source, for column mapping. */
  edits: LineEdit[];
}

export interface ProgramIssue {
  kind: "syntax" | "runtime";
  name: string;
  message: string;
  file?: string;
  line?: number;
  column?: number;
}

export interface PreparedProgram {
  /** Every module to link, dependencies before dependants. */
  modules: PreparedModule[];
  /** Module ids executed in order (the entry file; or each page script in dom mode). */
  entries: string[];
  /** Syntax and link errors found before running. When non-empty nothing is executed. */
  errors: ProgramIssue[];
  /** Messages shown as console warnings when the run starts (e.g. a missing stylesheet). */
  warnings: { message: string; file?: string; line?: number }[];
}
