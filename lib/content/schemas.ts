/**
 * Content schemas: the single source of truth for every piece of authored content
 * (SPEC section 7). Every TypeScript type used by the app, the runner, the checker
 * and the validator is inferred from these Zod schemas.
 *
 * Conventions
 * - `z.input<typeof XSchema>` (exported as `XInput`) is what authors write. Fields with
 *   defaults are optional there.
 * - `z.output<typeof XSchema>` (exported as `X`) is what the loader hands to the app.
 *   Defaults are filled in and every field is present.
 * - Schemas validate *shape*. Cross-file rules (slugs resolve, solutions pass their checks,
 *   per-track counts) live in `lib/content/references.ts`, `lib/content/standards.ts` and
 *   `scripts/validate-content.ts`.
 * - This module is isomorphic: no Node APIs, safe to import from client components.
 */
import { z } from "zod";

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
export const RunModeSchema = z.enum(["console", "dom", "canvas"]);
export type RunMode = z.output<typeof RunModeSchema>;

/** Default entry file for each mode when an exercise or project does not name one. */
export const DEFAULT_ENTRY: Record<RunMode, string> = {
  console: "main.js",
  canvas: "main.js",
  dom: "index.html",
};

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

/**
 * Learner-facing helper libraries, imported by bare specifier (SPEC section 4).
 * `hoist/test` is the tiny test harness used by the test-writing lessons and the `tests`
 * check (track 9); the spec implies it but does not name it. See DECISIONS.md.
 */
export const HELPER_MODULES = [
  "hoist/pen",
  "hoist/grid",
  "hoist/card",
  "hoist/chart",
  "hoist/api",
  "hoist/test",
] as const;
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

// ---------------------------------------------------------------------------
// Checks (SPEC section 7, "Check types") — nine kinds, discriminated by `type`
// ---------------------------------------------------------------------------

/**
 * Shown to the learner when the check fails. Say what was expected and what was found,
 * without giving the answer. The checker may append the actual value it observed.
 */
const message = z.string().min(1, "every check needs a failure message");

/**
 * `output`: console output equals, contains or matches a pattern.
 * The checker joins every console entry (in order, args separated by a space, entries by
 * "\n") using the same text rendering the console panel shows, then compares.
 */
export const OutputCheckSchema = z.object({
  type: z.literal("output"),
  mode: z.enum(["equals", "contains", "matches"]),
  /** Literal text for equals/contains; a RegExp source for matches. */
  expected: z.string(),
  /** RegExp flags for `matches` (e.g. "m"). */
  flags: z
    .string()
    .regex(/^[dgimsuyv]*$/)
    .optional(),
  /** Collapse runs of whitespace and trim each line before comparing. */
  ignoreWhitespace: z.boolean().optional(),
  ignoreCase: z.boolean().optional(),
  /** Only consider these console levels. Defaults to all levels. */
  levels: z.array(z.enum(["log", "info", "warn", "error", "table"])).optional(),
  message,
});

/**
 * `value`: a named top-level binding or export deep-equals `expected`.
 * Looks in `RunResult.exports` first, then `RunResult.globals`, unless `from` says otherwise.
 */
export const ValueCheckSchema = z.object({
  type: z.literal("value"),
  name: z.string().min(1),
  expected: z.unknown(),
  from: z.enum(["any", "export", "global"]).default("any"),
  /** Absolute tolerance for number comparisons (e.g. 1e-9). Exact when omitted. */
  tolerance: z.number().min(0).optional(),
  /**
   * Content tooling pass 3 (additive, dom mode): scripted actions replayed before the value is
   * read, so `state.score` can be checked after clicks. Without events the value is read when
   * the run settles, as before.
   */
  events: z.array(DomEventSchema).optional(),
  message,
});

/** Expected error for a `call` check. Every given field must match. */
export const ThrowsSpecSchema = z.object({
  /** Error name, e.g. "TypeError" or a custom error class name. */
  name: z.string().optional(),
  /** Substring the error message must contain. */
  messageIncludes: z.string().optional(),
});

/**
 * `call`: call a learner function with `args` and compare the result.
 * - With `throws`: the call must throw a matching error.
 * - Otherwise: the return value must deep-equal `expected` (omit `expected` to assert
 *   `undefined`). Promises are awaited first.
 */
export const CallCheckSchema = z
  .object({
    type: z.literal("call"),
    /** Name of a top-level function or exported function. `obj.method` is allowed. */
    fn: z.string().min(1),
    args: z.array(z.unknown()).default([]),
    expected: z.unknown().optional(),
    throws: ThrowsSpecSchema.optional(),
    tolerance: z.number().min(0).optional(),
    message,
  })
  .superRefine((check, ctx) => {
    if (check.throws && check.expected !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "a call check takes `expected` or `throws`, not both",
      });
    }
  });

/** One expected helper call in a `helperCalls` sequence. Omitted `args` match any arguments. */
export const HelperCallMatcherSchema = z.object({
  fn: z.string().min(1),
  args: z.array(z.unknown()).optional(),
});

/**
 * `helperCalls`: the recorded calls to one helper library. Exactly one form:
 * 1. Sequence: `sequence` + `order`
 *    - "exact": the calls are exactly this list.
 *    - "inOrder": the list appears in order, other calls may sit in between (default).
 *    - "prefix": the calls start with this list.
 * 2. Count: `countOf` (a function name) with any of `min`, `max`, `exactly`.
 *    Example: `{ type: "helperCalls", helper: "hoist/pen", countOf: "move", min: 4, message }`.
 * 3. Predicate: `predicate` names a function in `lib/checker/predicates/` that receives the
 *    calls and `args` (e.g. `{ predicate: "closedShape", args: [] }`).
 */
export const HelperCallsCheckSchema = z
  .object({
    type: z.literal("helperCalls"),
    helper: HelperNameSchema,
    sequence: z.array(HelperCallMatcherSchema).min(1).optional(),
    order: z.enum(["exact", "inOrder", "prefix"]).default("inOrder"),
    countOf: z.string().min(1).optional(),
    min: z.number().int().min(0).optional(),
    max: z.number().int().min(0).optional(),
    exactly: z.number().int().min(0).optional(),
    predicate: z.string().min(1).optional(),
    args: z.array(z.unknown()).optional(),
    message,
  })
  .superRefine((check, ctx) => {
    const forms = [check.sequence, check.countOf, check.predicate].filter((f) => f !== undefined);
    if (forms.length !== 1) {
      ctx.addIssue({
        code: "custom",
        message: "helperCalls needs exactly one of `sequence`, `countOf` or `predicate`",
      });
    }
    if (
      check.countOf !== undefined &&
      check.min === undefined &&
      check.max === undefined &&
      check.exactly === undefined
    ) {
      ctx.addIssue({ code: "custom", message: "`countOf` needs `min`, `max` or `exactly`" });
    }
  });

/**
 * `dom`: assert on the page after the run (and after `events`, if given).
 * Every given assertion must hold for the first element matching `selector`
 * (or for the match count, with `count`).
 */
export const DomCheckSchema = z.object({
  type: z.literal("dom"),
  selector: z.string().min(1),
  /** Default true. `false` asserts that nothing matches. */
  exists: z.boolean().default(true),
  /** Exact number of matching elements. */
  count: z.number().int().min(0).optional(),
  /** Expected `textContent` (trimmed, whitespace collapsed). */
  text: z.string().optional(),
  textMatch: z.enum(["equals", "contains", "matches"]).default("equals"),
  /** Attribute must be present; when `value` is given it must equal it. */
  attribute: z.object({ name: z.string().min(1), value: z.string().optional() }).optional(),
  /** Element must have this class. */
  class: z.string().min(1).optional(),
  /** Computed style property (kebab-case) must equal `value` as the browser reports it. */
  style: z.object({ property: z.string().min(1), value: z.string() }).optional(),
  /**
   * Content tooling pass 3 (additive): a live DOM property of the element must deep-equal
   * `equals`, e.g. `{ name: "value", equals: "" }` or `{ name: "checked", equals: true }`.
   * Read from the page itself (`element[name]`), not from the HTML snapshot.
   */
  prop: z.object({ name: z.string().min(1), equals: z.unknown() }).optional(),
  /** Scripted actions performed, in order, before asserting. */
  events: z.array(DomEventSchema).optional(),
  message,
});

/**
 * Content tooling pass 3: `storage`: a `localStorage` key after the run (and after `events`,
 * if given). At most one of `equals` / `contains` / `exists`; none means `exists: true`.
 * - `exists`: the key is present (`false`: absent).
 * - `equals`: the stored text equals it; with `json: true` the stored text is parsed with
 *   `JSON.parse` and deep-compared with `equals` (any JSON value).
 * - `contains`: the stored text contains it; with `json: true` a parsed array must have an item
 *   that matches (objects match on the keys given), a parsed object must match on the keys given.
 */
export const StorageCheckSchema = z
  .object({
    type: z.literal("storage"),
    key: z.string().min(1),
    equals: z.unknown().optional(),
    contains: z.unknown().optional(),
    exists: z.boolean().optional(),
    json: z.boolean().optional(),
    /** Scripted actions performed, in order, before reading the storage (dom mode). */
    events: z.array(DomEventSchema).optional(),
    message,
  })
  .superRefine((check, ctx) => {
    const forms = [check.equals, check.contains, check.exists].filter((f) => f !== undefined);
    if (forms.length > 1) {
      ctx.addIssue({
        code: "custom",
        message: "a storage check takes at most one of `equals`, `contains` or `exists`",
      });
    }
    if (!check.json) {
      for (const field of ["equals", "contains"] as const) {
        if (check[field] !== undefined && typeof check[field] !== "string") {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: `\`${field}\` must be text unless \`json: true\` (localStorage stores strings)`,
          });
        }
      }
    }
  });

/**
 * Declaration kinds for structure checks. `any` accepts every kind.
 * `function` matches `function name() {}` and `const name = function () {}`; `arrow` matches
 * `const name = () => …`; `class` matches class declarations and `const Name = class {}`.
 */
export const DeclarationKindSchema = z.enum([
  "const",
  "let",
  "var",
  "function",
  "arrow",
  "class",
  "any",
]);
export const LoopKindSchema = z.enum(["for", "for-of", "for-in", "while", "do-while", "any"]);

/**
 * A syntactic construct a `structure` check looks for, discriminated by `is`.
 * - declaration:   a binding called `name` declared with `kind` (default any).
 * - loop:          a loop of `kind` (default any).
 * - methodCall:    a call `x.name(...)`, e.g. `map`, `addEventListener`; `object` narrows `x`.
 * - recursiveCall: function `name` calls itself (directly) inside its own body.
 * - functionCall:  a plain call `name(...)` (not `x.name(...)`). `minCount` (default 1) is how
 *                  many calls `contains` needs; with `lacks`, fewer than `minCount` pass.
 * - keyword:      a syntax feature by keyword, e.g. `async`, `await`, `return`, `class`,
 *                  `extends`, `new`, `this`, `try`, `throw`, `switch`, `break`, `continue`,
 *                  `yield`, `import`, `export`, `?.`, `??`, `...`, `=>`, `typeof`.
 */
export const ConstructSchema = z.discriminatedUnion("is", [
  z.object({
    is: z.literal("declaration"),
    name: z.string().min(1),
    kind: DeclarationKindSchema.default("any"),
  }),
  z.object({ is: z.literal("loop"), kind: LoopKindSchema.default("any") }),
  z.object({ is: z.literal("methodCall"), name: z.string().min(1), object: z.string().optional() }),
  z.object({ is: z.literal("recursiveCall"), name: z.string().min(1) }),
  z.object({
    is: z.literal("functionCall"),
    name: z.string().min(1),
    minCount: z.number().int().min(1).optional(),
  }),
  z.object({ is: z.literal("keyword"), name: z.string().min(1) }),
]);
export type Construct = z.output<typeof ConstructSchema>;

/**
 * `structure`: the parsed source contains (or lacks) a construct. Use only where the task is
 * about structure ("use a for loop"); prefer behaviour checks everywhere else (SPEC 5.7).
 */
export const StructureCheckSchema = z.object({
  type: z.literal("structure"),
  rule: z.enum(["contains", "lacks"]),
  construct: ConstructSchema,
  /** Only search this file. Defaults to every learner .js file. */
  file: FilePathSchema.optional(),
  /** Only search inside the function with this name. */
  within: z.string().min(1).optional(),
  message,
});

/**
 * `noHardcode`: the binding `name` must be computed from the bindings in `mustDeriveFrom`,
 * not typed as a literal. The checker re-runs the code with the source values of
 * `mustDeriveFrom` changed and expects `name` to change with them.
 */
export const NoHardcodeCheckSchema = z.object({
  type: z.literal("noHardcode"),
  name: z.string().min(1),
  mustDeriveFrom: z.array(z.string().min(1)).min(1),
  message,
});

/**
 * `tests`: the learner's tests (written with `hoist/test`) must pass against `implementation`
 * and fail against every entry in `broken`. Each Files set is overlaid on the learner's files
 * (same path replaces), so the learner's test file runs against that implementation.
 */
export const TestsCheckSchema = z
  .object({
    type: z.literal("tests"),
    implementation: FilesSchema,
    broken: z.array(FilesSchema).min(1),
    /**
     * One short description per `broken` entry, completing "Your tests all passed against …"
     * (e.g. "a cart that never applies discounts"). Shown when that version slips through.
     */
    brokenLabels: z.array(z.string().min(1)).optional(),
    message,
  })
  .superRefine((check, ctx) => {
    if (check.brokenLabels && check.brokenLabels.length !== check.broken.length) {
      ctx.addIssue({
        code: "custom",
        path: ["brokenLabels"],
        message: "brokenLabels needs one label per entry in broken",
      });
    }
  });

/**
 * `custom`: a named checker in `lib/checker/custom/<name>.ts` (registered in its index).
 * Use sparingly; it must still be a pure function over the run result.
 */
export const CustomCheckSchema = z.object({
  type: z.literal("custom"),
  name: z.string().min(1),
  args: z.array(z.unknown()).optional(),
  message,
});

export const CheckSchema = z.discriminatedUnion("type", [
  OutputCheckSchema,
  ValueCheckSchema,
  CallCheckSchema,
  HelperCallsCheckSchema,
  DomCheckSchema,
  StructureCheckSchema,
  NoHardcodeCheckSchema,
  TestsCheckSchema,
  CustomCheckSchema,
  StorageCheckSchema,
]);
export type Check = z.output<typeof CheckSchema>;
export type CheckInput = z.input<typeof CheckSchema>;
export type CheckType = Check["type"];
export const CHECK_TYPES = [
  "output",
  "value",
  "call",
  "helperCalls",
  "dom",
  "structure",
  "noHardcode",
  "tests",
  "custom",
  "storage",
] as const satisfies readonly CheckType[];

export type OutputCheck = z.output<typeof OutputCheckSchema>;
export type ValueCheck = z.output<typeof ValueCheckSchema>;
export type CallCheck = z.output<typeof CallCheckSchema>;
export type HelperCallsCheck = z.output<typeof HelperCallsCheckSchema>;
export type DomCheck = z.output<typeof DomCheckSchema>;
export type StructureCheck = z.output<typeof StructureCheckSchema>;
export type NoHardcodeCheck = z.output<typeof NoHardcodeCheckSchema>;
export type TestsCheck = z.output<typeof TestsCheckSchema>;
export type CustomCheck = z.output<typeof CustomCheckSchema>;
export type StorageCheck = z.output<typeof StorageCheckSchema>;
/** Narrow `Check` by its `type`. */
export type CheckOf<T extends CheckType> = Extract<Check, { type: T }>;

// ---------------------------------------------------------------------------
// Questions (quizzes and multiple-choice exercises)
// ---------------------------------------------------------------------------

export const QuestionOptionSchema = z.object({
  id: z.string().min(1),
  /** Option text (inline MDX allowed: `code`, emphasis). */
  text: z.string().min(1),
  /** Why this option is right or wrong. Shown after answering (SPEC 5.10). */
  explanation: z.string().min(1),
});

/** Multiple-choice question. Passing rule: the selected ids equal `correct` exactly. */
export const QuestionSchema = z
  .object({
    /** Stable id; review cards are keyed by it, so never reuse or renumber. */
    id: SlugSchema,
    prompt: MdxSchema,
    options: z.array(QuestionOptionSchema).min(2),
    /** Ids of the correct options. */
    correct: z.array(z.string().min(1)).min(1),
    /** True when the learner may pick several options. */
    multi: z.boolean().default(false),
  })
  .superRefine((q, ctx) => {
    const ids = q.options.map((o) => o.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "option ids must be unique" });
    }
    for (const id of q.correct) {
      if (!ids.includes(id)) {
        ctx.addIssue({ code: "custom", path: ["correct"], message: `unknown option id "${id}"` });
      }
    }
    if (!q.multi && q.correct.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["correct"],
        message:
          "a single-answer question has exactly one correct option (set multi: true otherwise)",
      });
    }
  });
export type Question = z.output<typeof QuestionSchema>;
export type QuestionInput = z.input<typeof QuestionSchema>;

// ---------------------------------------------------------------------------
// Exercises (SPEC 5.10) — six types, discriminated by `type`
// ---------------------------------------------------------------------------

const exerciseBase = {
  /** Unique within the lesson; progress and review cards key off `<track>/<lesson>/<id>`. */
  id: SlugSchema,
  prompt: MdxSchema,
  hints: HintsSchema,
};

/**
 * Content tooling pass 3 (additive): `localStorage` for exercises and projects.
 * - `storage`: what `localStorage` holds when every check run starts (and the first preview run),
 *   as if an earlier visit had saved it, so restore-on-load can be checked. Default: empty.
 * - `storageKey`: the visible preview keeps `localStorage` between runs under this key (per
 *   learner, on this device), so pressing Run again shows what the code saved. Projects always
 *   persist (default key `project:<slug>`); exercises only when a key is given. Checks never
 *   persist: they always start from `storage`.
 */
const storageFields = {
  storage: z.record(z.string(), z.string()).optional(),
  storageKey: z.string().min(1).optional(),
};

/** Fields shared by every exercise that runs learner code. */
const runnable = {
  mode: RunModeSchema,
  /** File to execute first. Defaults to `DEFAULT_ENTRY[mode]`. */
  entry: FilePathSchema.optional(),
  starter: FilesSchema,
  solution: FilesSchema,
  /** A plausible wrong answer. The validator requires it to fail with a useful message. */
  wrongExample: FilesSchema.optional(),
  fixtures: z.array(FixtureSchema).optional(),
  /** Seed for `Math.random` during checks. */
  seed: z.number().int().optional(),
  /** Replace timers and `Date` with a controllable fake clock during checks. */
  fakeClock: z.boolean().optional(),
  ...storageFields,
};

/** Write or complete code. Passes when every check passes. */
export const CodeExerciseSchema = z.object({
  type: z.literal("code"),
  ...exerciseBase,
  ...runnable,
  checks: z.array(CheckSchema).min(1),
});

/** Repair broken code; `starter` holds the bug. Passes when every check passes. */
export const FixExerciseSchema = z.object({
  type: z.literal("fix"),
  ...exerciseBase,
  ...runnable,
  checks: z.array(CheckSchema).min(1),
});

/**
 * Predict the output: the learner reads `starter`, types or picks what it logs, then runs it.
 * Passes when the answer matches the real console output (compared after trimming each line
 * and the whole). `answer` is the authored expected output; the validator checks it equals
 * what the code really prints. `solution` is normally identical to `starter`.
 */
export const PredictExerciseSchema = z
  .object({
    type: z.literal("predict"),
    ...exerciseBase,
    ...runnable,
    answer: z.string(),
    /** "type": free text box. "choose": pick from `options` (one of which equals `answer`). */
    answerMode: z.enum(["type", "choose"]).default("type"),
    options: z.array(z.string()).min(2).optional(),
    /** A plausible wrong prediction, for the validator's wrong-answer requirement. */
    wrongAnswer: z.string().optional(),
    checks: z.array(CheckSchema).default([]),
  })
  .superRefine((ex, ctx) => {
    if (ex.answerMode === "choose") {
      if (!ex.options) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: 'answerMode "choose" needs options',
        });
      } else if (!ex.options.includes(ex.answer)) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "options must include the answer",
        });
      }
    }
  });

/**
 * Code ordering: the learner arranges shuffled `lines`.
 * `accepted` lists every accepted arrangement as indices into `lines`; lines not used by an
 * arrangement are distractors. Leading spaces in `lines` are the expected indentation; when
 * `checkIndent` is true the learner must also set it (keyboard: Tab / Shift+Tab).
 */
export const OrderExerciseSchema = z
  .object({
    type: z.literal("order"),
    ...exerciseBase,
    mode: RunModeSchema.default("console"),
    lines: z.array(z.string()).min(2),
    accepted: z.array(z.array(z.number().int().min(0))).min(1),
    checkIndent: z.boolean().default(false),
    /** A plausible wrong arrangement, for the validator's wrong-answer requirement. */
    wrongOrder: z.array(z.number().int().min(0)).optional(),
    /** Optional checks run against the assembled program (file `file`, default `entry`). */
    entry: FilePathSchema.optional(),
    /**
     * Content tooling pass 3 (additive): the file the arranged lines are written to. Defaults to
     * the entry (`index.html` in dom mode), so a dom-mode puzzle of script lines sets
     * `file: "main.js"` and gives the page in `files`.
     */
    file: FilePathSchema.optional(),
    /**
     * Content tooling pass 3 (additive): other files the assembled program runs with, such as
     * the page (`index.html`) that loads `main.js`. In dom mode, when `file` is not the entry and
     * `files` has no entry page, a minimal page that loads `file` as a module is used.
     */
    files: FilesSchema.optional(),
    checks: z.array(CheckSchema).default([]),
    ...storageFields,
  })
  .superRefine((ex, ctx) => {
    ex.accepted.forEach((arrangement, i) => {
      if (new Set(arrangement).size !== arrangement.length) {
        ctx.addIssue({ code: "custom", path: ["accepted", i], message: "indices must be unique" });
      }
      if (arrangement.some((n) => n >= ex.lines.length)) {
        ctx.addIssue({
          code: "custom",
          path: ["accepted", i],
          message: "index out of range of `lines`",
        });
      }
    });
  });

/** Multiple choice. Passing rule: exact match of the selected option ids. */
export const ChoiceExerciseSchema = z.object({
  type: z.literal("choice"),
  ...exerciseBase,
  question: QuestionSchema,
  /** Optional runnable code shown with the question. */
  example: ExampleSchema.optional(),
});

export const BlankSchema = z.object({
  /** Matches a `{{id}}` marker in a starter file. */
  id: z.string().regex(/^[A-Za-z0-9_-]+$/),
  /** The reference answer. */
  answer: z.string().min(1),
  /** Other accepted spellings. The resulting code must still pass the checks. */
  accept: z.array(z.string()).optional(),
});

/**
 * Fill the blanks: `starter` contains `{{id}}` markers, one per entry in `blanks`.
 * The learner's text replaces each marker, then `checks` run on the result.
 * `solution` is the starter with every marker replaced by its `answer`.
 */
export const BlanksExerciseSchema = z
  .object({
    type: z.literal("blanks"),
    ...exerciseBase,
    ...runnable,
    blanks: z.array(BlankSchema).min(1),
    checks: z.array(CheckSchema).min(1),
  })
  .superRefine((ex, ctx) => {
    const source = Object.values(ex.starter).join("\n");
    const markers = new Set([...source.matchAll(/\{\{([A-Za-z0-9_-]+)\}\}/g)].map((m) => m[1]));
    for (const blank of ex.blanks) {
      if (!markers.has(blank.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["blanks"],
          message: `no {{${blank.id}}} marker in starter`,
        });
      }
    }
    for (const marker of markers) {
      if (!ex.blanks.some((b) => b.id === marker)) {
        ctx.addIssue({
          code: "custom",
          path: ["starter"],
          message: `marker {{${marker}}} has no blank`,
        });
      }
    }
  });

export const ExerciseSchema = z.discriminatedUnion("type", [
  CodeExerciseSchema,
  PredictExerciseSchema,
  FixExerciseSchema,
  OrderExerciseSchema,
  ChoiceExerciseSchema,
  BlanksExerciseSchema,
]);
export type Exercise = z.output<typeof ExerciseSchema>;
export type ExerciseInput = z.input<typeof ExerciseSchema>;
export type ExerciseType = Exercise["type"];
export type ExerciseOf<T extends ExerciseType> = Extract<Exercise, { type: T }>;
export const EXERCISE_TYPES = [
  "code",
  "predict",
  "fix",
  "order",
  "choice",
  "blanks",
] as const satisfies readonly ExerciseType[];

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

/** A lesson section: prose with an optional runnable example, or one exercise. (Spec union, unchanged.) */
export const SectionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("explain"),
    body: MdxSchema,
    example: z
      .object({ files: FilesSchema, mode: RunModeSchema, visualize: z.boolean().optional() })
      .optional(),
  }),
  z.object({ kind: z.literal("exercise"), exercise: ExerciseSchema }),
]);
export type Section = z.output<typeof SectionSchema>;
export type SectionInput = z.input<typeof SectionSchema>;

export const LessonSchema = z
  .object({
    slug: SlugSchema,
    /** Slug of the owning track; must match the folder the lesson lives in. */
    track: SlugSchema,
    title: z.string().min(1),
    summary: z.string().min(1),
    minutes: z.number().int().positive(),
    access: AccessSchema,
    /** Concept tags, e.g. "variables", "template-literals". Free-form kebab-case. */
    concepts: z.array(SlugSchema),
    /** Glossary term slugs this lesson introduces. */
    glossary: z.array(SlugSchema),
    sections: z.array(SectionSchema).min(1),
    quiz: z.array(QuestionSchema),
  })
  .superRefine((lesson, ctx) => {
    const ids = lesson.sections.flatMap((s) => (s.kind === "exercise" ? [s.exercise.id] : []));
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    for (const id of new Set(dupes)) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: `duplicate exercise id "${id}"`,
      });
    }
    const qids = lesson.quiz.map((q) => q.id);
    if (new Set(qids).size !== qids.length) {
      ctx.addIssue({ code: "custom", path: ["quiz"], message: "quiz question ids must be unique" });
    }
  });
export type Lesson = z.output<typeof LessonSchema>;
export type LessonInput = z.input<typeof LessonSchema>;

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const TaskSchema = z.object({
  /** Unique within the project. */
  id: SlugSchema,
  /** One-line instruction shown in the checklist (inline MDX allowed). */
  text: z.string().min(1),
  checks: z.array(CheckSchema).min(1),
  hints: HintsSchema,
});
export type Task = z.output<typeof TaskSchema>;

export const ReadOnlyRangeSchema = z
  .object({
    file: FilePathSchema,
    fromLine: z.number().int().min(1),
    toLine: z.number().int().min(1),
  })
  .refine((r) => r.toLine >= r.fromLine, { message: "toLine must be >= fromLine" });

export const StepSchema = z
  .object({
    /** Unique within the project, e.g. "01-welcome". */
    id: SlugSchema,
    title: z.string().min(1),
    /** One line for the overview page's numbered list. */
    summary: z.string().min(1),
    kind: z.enum(["intro", "concept", "practice", "recap"]),
    body: MdxSchema,
    /** Concept steps only: a runnable example that does not touch the learner's files. */
    example: ExampleSchema.optional(),
    /** Empty unless `kind` is "practice". */
    tasks: z.array(TaskSchema).default([]),
    /**
     * The solution state of the learner's files after this step. Optional for authors on
     * non-practice steps: the loader copies the previous step's state (or `initialFiles`).
     */
    filesAfter: FilesSchema.optional(),
    readOnly: z.array(ReadOnlyRangeSchema).optional(),
  })
  .superRefine((step, ctx) => {
    if (step.kind === "practice" && step.tasks.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["tasks"],
        message: "a practice step needs at least one task",
      });
    }
    if (step.kind !== "practice" && step.tasks.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["tasks"],
        message: `a ${step.kind} step has no tasks`,
      });
    }
    if (step.example && step.kind !== "concept") {
      ctx.addIssue({
        code: "custom",
        path: ["example"],
        message: "only concept steps carry an example",
      });
    }
    if (step.kind === "practice" && step.filesAfter === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["filesAfter"],
        message: "a practice step must declare filesAfter",
      });
    }
  });
/** A step as the app sees it: `filesAfter` is always filled in by the project schema. */
export type Step = Omit<z.output<typeof StepSchema>, "filesAfter"> & { filesAfter: Files };
export type StepInput = z.input<typeof StepSchema>;

export const ProjectSchema = z
  .object({
    slug: SlugSchema,
    track: SlugSchema,
    title: z.string().min(1),
    /** One paragraph for the overview page. */
    pitch: z.string().min(1),
    minutes: z.number().int().positive(),
    access: AccessSchema,
    concepts: z.array(SlugSchema),
    /** Lessons to finish first, as "<track>/<lesson>". */
    prerequisites: z.array(LessonRefSchema),
    /** "guided" projects follow the step arc; "capstone" projects state milestones (track 11). */
    kind: z.enum(["guided", "capstone"]).default("guided"),
    mode: RunModeSchema,
    entry: FilePathSchema.optional(),
    helpers: z.array(HelperNameSchema),
    fixtures: z.array(FixtureSchema).optional(),
    seed: z.number().int().optional(),
    fakeClock: z.boolean().optional(),
    ...storageFields,
    initialFiles: FilesSchema,
    solutionFiles: FilesSchema,
    steps: z.array(StepSchema).min(1),
    /** Three extension ideas for the finish screen. */
    extensions: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
  })
  .superRefine((project, ctx) => {
    const stepIds = project.steps.map((s) => s.id);
    if (new Set(stepIds).size !== stepIds.length) {
      ctx.addIssue({ code: "custom", path: ["steps"], message: "step ids must be unique" });
    }
    const taskIds = project.steps.flatMap((s) => s.tasks.map((t) => t.id));
    const dupes = taskIds.filter((id, i) => taskIds.indexOf(id) !== i);
    for (const id of new Set(dupes)) {
      ctx.addIssue({ code: "custom", path: ["steps"], message: `duplicate task id "${id}"` });
    }
  })
  .transform((project) => {
    // Fill `filesAfter` forward so every step carries the full solution state.
    let current: Files = project.initialFiles;
    const steps: Step[] = project.steps.map((step) => {
      current = step.filesAfter ?? current;
      return { ...step, filesAfter: current };
    });
    return { ...project, steps };
  });
export type Project = z.output<typeof ProjectSchema>;
export type ProjectInput = z.input<typeof ProjectSchema>;

// ---------------------------------------------------------------------------
// Challenges
// ---------------------------------------------------------------------------

/** One test case: the function is called with `args` and must return `expected` (deep-equal). */
export const CaseSchema = z.object({
  args: z.array(z.unknown()),
  expected: z.unknown(),
  label: z.string().optional(),
});
export type Case = z.output<typeof CaseSchema>;

export const ChallengeSchema = z.object({
  /** Globally unique; also the URL segment `/challenges/[id]`. */
  id: SlugSchema,
  track: SlugSchema,
  title: z.string().min(1),
  difficulty: z.enum(["easy", "medium", "hard"]),
  /** Not in the SPEC 7 interface but required by SPEC 5.17 (every challenge has access). */
  access: AccessSchema,
  concepts: z.array(SlugSchema),
  statement: MdxSchema,
  /** The function learners implement; `starter` and `solution` must define it. */
  functionName: z.string().regex(/^[A-Za-z_$][\w$]*$/),
  starter: z.string().min(1),
  visibleTests: z.array(CaseSchema).min(1),
  hiddenTests: z.array(CaseSchema).min(1),
  solution: z.string().min(1),
  explanation: MdxSchema,
  alternative: z.object({ code: z.string().min(1), note: z.string().min(1) }),
});
export type Challenge = z.output<typeof ChallengeSchema>;
export type ChallengeInput = z.input<typeof ChallengeSchema>;

// ---------------------------------------------------------------------------
// Tracks, glossary, cheat sheets
// ---------------------------------------------------------------------------

export const TrackSchema = z.object({
  slug: SlugSchema,
  title: z.string().min(1),
  /** Position on the skill map, starting at 1. */
  order: z.number().int().min(1),
  summary: z.string().min(1),
  outcomes: z.array(z.string().min(1)).min(1),
  /** Ordered lesson slugs within this track. */
  lessons: z.array(SlugSchema),
  /** Ordered project slugs. */
  projects: z.array(SlugSchema),
  /**
   * Work in progress: the track-level counts (lessons, projects, challenges, cheat sheet) are
   * reported as warnings instead of errors. Every item in the track is still held to its own
   * standards. `--strict-totals` rejects draft tracks. Remove the flag when the track is done.
   */
  draft: z.boolean().optional(),
});
export type Track = z.output<typeof TrackSchema>;
export type TrackInput = z.input<typeof TrackSchema>;

export const GlossaryTermSchema = z.object({
  slug: SlugSchema,
  title: z.string().min(1),
  definition: MdxSchema,
  example: ExampleSchema,
  mistakes: z.array(z.string().min(1)).min(1),
  /** Lessons that teach this term, as "<track>/<lesson>". */
  lessons: z.array(LessonRefSchema),
  /**
   * Content tooling pass 3 (additive): the title is an everyday word ("Set", "Key", "Value"), so
   * the glossary coverage check does not look for it in prose. Listing the term in a lesson's
   * `glossary` still links it as usual.
   */
  commonWord: z.boolean().optional(),
});
export type GlossaryTerm = z.output<typeof GlossaryTermSchema>;
export type GlossaryTermInput = z.input<typeof GlossaryTermSchema>;

export const CheatSheetSchema = z.object({
  slug: SlugSchema,
  track: SlugSchema,
  title: z.string().min(1),
  body: MdxSchema,
});
export type CheatSheet = z.output<typeof CheatSheetSchema>;
export type CheatSheetInput = z.input<typeof CheatSheetSchema>;

/** Every content kind the loader knows, mapped to its schema. */
export const CONTENT_SCHEMAS = {
  track: TrackSchema,
  lesson: LessonSchema,
  project: ProjectSchema,
  challenge: ChallengeSchema,
  term: GlossaryTermSchema,
  cheatsheet: CheatSheetSchema,
} as const;
export type ContentKind = keyof typeof CONTENT_SCHEMAS;
