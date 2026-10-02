/**
 * Building `RunRequest`s for checks from content: exercises, project steps, examples and
 * challenges. Shared by the lesson player, the workspace, the validator and the dev harness so
 * every caller runs content the same way (seed, fake clock, fixtures, helpers, entry).
 */
import {
  DEFAULT_ENTRY,
  HELPER_MODULES,
  type Challenge,
  type Example,
  type Files,
  type Fixture,
  type Project,
  type RunMode,
} from "@/lib/content/schemas";
import type { RunRequest } from "@/lib/runner/types";

let counter = 0;

/** A run id unique within this page or process. */
export function newRunId(prefix = "check"): string {
  counter += 1;
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${counter}-${random}`;
}

/** Helper modules a set of files imports (`from "hoist/pen"`, `import("hoist/api")`). */
export function inferHelpers(files: Files): string[] {
  const found = new Set<string>();
  for (const source of Object.values(files)) {
    for (const m of source.matchAll(/["'](hoist\/[a-z]+)["']/g)) {
      if ((HELPER_MODULES as readonly string[]).includes(m[1]!)) found.add(m[1]!);
    }
  }
  return [...found].sort();
}

export interface RunSettings {
  mode: RunMode;
  entry?: string;
  helpers?: readonly string[];
  fixtures?: Fixture[];
  seed?: number;
  fakeClock?: boolean;
  timeoutMs?: number;
  storageKey?: string;
  /** Animate helper drawings. Checks never show a preview, so this defaults to false. */
  animate?: boolean;
}

/** A fresh request for `files` with `settings`; helpers default to what the files import. */
export function buildRequest(files: Files, settings: RunSettings, idPrefix = "check"): RunRequest {
  const helpers = new Set([...(settings.helpers ?? []), ...inferHelpers(files)]);
  const request: RunRequest = {
    id: newRunId(idPrefix),
    mode: settings.mode,
    files,
    entry: settings.entry ?? DEFAULT_ENTRY[settings.mode],
    helpers: [...helpers].sort(),
    animate: settings.animate ?? false,
  };
  if (settings.fixtures) request.fixtures = settings.fixtures;
  if (settings.seed !== undefined) request.seed = settings.seed;
  if (settings.fakeClock !== undefined) request.fakeClock = settings.fakeClock;
  if (settings.timeoutMs !== undefined) request.timeoutMs = settings.timeoutMs;
  if (settings.storageKey !== undefined) request.storageKey = settings.storageKey;
  return request;
}

/** A request for a runnable example (explain sections, concept steps, glossary terms). */
export function exampleRequest(example: Example | { files: Files; mode: RunMode }): RunRequest {
  return buildRequest(
    example.files,
    { mode: example.mode, entry: "entry" in example ? example.entry : undefined },
    "example",
  );
}

/** A request for a project's files (any step), with the project's helpers and settings. */
export function projectRequest(
  project: Pick<Project, "slug" | "mode" | "entry" | "helpers" | "fixtures" | "seed" | "fakeClock">,
  files: Files,
): RunRequest {
  return buildRequest(
    files,
    {
      mode: project.mode,
      entry: project.entry,
      helpers: project.helpers,
      fixtures: project.fixtures,
      seed: project.seed,
      fakeClock: project.fakeClock,
    },
    `project-${project.slug}`,
  );
}

/** The file a challenge's code lives in. */
export const CHALLENGE_FILE = "main.js";

/** A request that runs challenge code so its function can be called. */
export function challengeRequest(_challenge: Challenge, code: string): RunRequest {
  return buildRequest({ [CHALLENGE_FILE]: code }, { mode: "console" }, "challenge");
}
