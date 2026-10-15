/**
 * The content primitives (slugs, run modes, files, fixtures, scripted DOM events, examples),
 * split out of lib/content/schemas.ts (milestone 12, performance): the runner's message schemas
 * (lib/runner/types.ts) need only these, so loading the runner in the browser no longer builds
 * every content schema. schemas.ts re-exports everything here; import from schemas.ts as before.
 */
import { z } from "zod";
import { HELPER_MODULES, RUN_MODES } from "./constants";

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** kebab-case identifier used in URLs: `first-steps`, `for-loops`, `fizz-buzz-2`. */
export const SlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be kebab-case: lowercase letters, digits and dashes");
export type Slug = z.output<typeof SlugSchema>;

/**
 * Qualified lesson reference, `<track>/<lesson>`. Lesson slugs are unique only within their
 * track (the route is `/lessons/[track]/[lesson]`), so every cross-reference to a lesson from
 * outside its track uses this form.
 */
export const LessonRefSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'must be a lesson reference of the form "<track>/<lesson>"',
  );
export type LessonRef = z.output<typeof LessonRefSchema>;

export const AccessSchema = z.enum(["free", "pro"]);
export type Access = z.output<typeof AccessSchema>;

/**
 * How code runs (SPEC section 4, "Code runner").
 * - `console`: Web Worker, output is console only.
 * - `dom`:     sandboxed iframe with a page built from the files (entry is usually index.html).
 * - `canvas`:  sandboxed iframe with a canvas stage for the helper libraries (hoist/pen, ...).
 */
export const RunModeSchema = z.enum(RUN_MODES);
export type RunMode = z.output<typeof RunModeSchema>;

/**
 * Path of a file inside a learner workspace: posix, relative, no `..`, no leading slash.
 * Examples: `main.js`, `index.html`, `lib/format.js`.
 */
export const FilePathSchema = z
  .string()
  .min(1)
  .regex(
    /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9_.\-/]+$/,
    "must be a relative posix path without '..'",
  );

/** A set of source files: path -> source text. */
export const FilesSchema = z.record(FilePathSchema, z.string());
export type Files = z.output<typeof FilesSchema>;

/**
 * MDX source text. Authors may write it inline or point at a `.mdx` file with the `mdx()`
 * helper from `lib/content/define.ts`; either way the loader hands the app a plain string.
 */
export const MdxSchema = z.string().min(1, "MDX body must not be empty");
export type Mdx = z.output<typeof MdxSchema>;

/** Three hints, revealed one at a time: a nudge, a concept reminder, a near-solution. */
export const HintsSchema = z.tuple([
  z.string().min(1, "hint 1 (nudge) is required"),
  z.string().min(1, "hint 2 (concept reminder) is required"),
  z.string().min(1, "hint 3 (near-solution) is required"),
]);
export type Hints = z.output<typeof HintsSchema>;

export const HelperNameSchema = z.enum(HELPER_MODULES);
export type HelperName = z.output<typeof HelperNameSchema>;

/** A runnable code sample that does not touch learner files (explain sections, concept steps, glossary). */
export const ExampleSchema = z.object({
  files: FilesSchema,
  mode: RunModeSchema,
  /** File to execute first. Defaults to `DEFAULT_ENTRY[mode]`. */
  entry: FilePathSchema.optional(),
});
export type Example = z.output<typeof ExampleSchema>;

// ---------------------------------------------------------------------------
// Mock fetch fixtures
// ---------------------------------------------------------------------------

export const HttpMethodSchema = z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]);

/**
 * One canned response for the sandbox's mock `fetch` (SPEC 4, "Replace fetch inside the sandbox").
 *
 * Matching: the request URL is resolved against `https://api.hoist.test/` and its
 * `pathname + search` is compared with `url`. `*` in `url` matches any run of characters
 * (including `/`); everything else matches literally. Fixtures are tried in order and the
 * first match with remaining uses wins. No match -> the mock answers 404 with a JSON error.
 */
export const FixtureSchema = z.object({
  method: HttpMethodSchema.default("GET"),
  /** Path pattern such as `/tides/*` or `/cities?q=*`. */
  url: z.string().min(1).startsWith("/", "fixture url patterns start with '/'"),
  status: z.number().int().min(100).max(599).default(200),
  /** Response body. Strings are sent as text/plain, anything else as JSON. */
  body: z.unknown().optional(),
  headers: z.record(z.string(), z.string()).optional(),
  /** Simulated latency in milliseconds (respects the fake clock when enabled). */
  delayMs: z.number().int().min(0).max(60_000).optional(),
  /** When true, `fetch` rejects with a TypeError as if the network failed. `status`/`body` are ignored. */
  fail: z.boolean().optional(),
  /** Serve this fixture at most N times, then fall through to the next match (for retry lessons). */
  times: z.number().int().min(1).optional(),
});
export type Fixture = z.output<typeof FixtureSchema>;
export type FixtureInput = z.input<typeof FixtureSchema>;

// ---------------------------------------------------------------------------
// Scripted DOM events (dom checks; also used by the runner protocol)
// ---------------------------------------------------------------------------

/**
 * A user action replayed in the sandbox before a `dom` check asserts.
 * - `click`, `dblclick`, `submit`, `focus`, `blur`: dispatched on the first match of `selector`.
 * - `input`, `change`: set the element's `value` to `value`, then dispatch the event.
 * - `keydown`, `keyup`: dispatched with `key` (e.g. "Enter", "a").
 * - `wait`: advance the (fake) clock by `ms` milliseconds; `selector` is ignored.
 */
export const DomEventSchema = z.object({
  type: z.enum([
    "click",
    "dblclick",
    "input",
    "change",
    "submit",
    "keydown",
    "keyup",
    "focus",
    "blur",
    "wait",
  ]),
  selector: z.string().default("body"),
  value: z.string().optional(),
  key: z.string().optional(),
  ms: z.number().int().min(0).optional(),
});
export type DomEvent = z.output<typeof DomEventSchema>;
export type DomEventInput = z.input<typeof DomEventSchema>;
