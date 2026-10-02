# Decisions

Choices made where SPEC.md was silent or ambiguous, newest milestone last. Each entry says what
was chosen and why. Later milestones append their own sections.

## Milestone 1: Foundation

### Versions ("current stable" on 2026-10-01)

| Package                   | Version                                                               | Note                                                                                                |
| ------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Node                      | 24 (`.nvmrc`, `engines`)                                              | npm 11.17                                                                                           |
| next                      | 16.3.8                                                                | App Router; Turbopack is the default for `dev` and `build`                                          |
| react / react-dom         | 19.2.8                                                                |                                                                                                     |
| typescript                | 5.9.3                                                                 | the range create-next-app pins (`^5`); strict mode                                                  |
| tailwindcss               | 4.3.3                                                                 | v4, CSS-first config (`@theme inline` in `app/globals.css`); no `tailwind.config` file              |
| zod                       | 4.6.5                                                                 | v4 API (`z.input` / `z.output`, refinements stay on the object so discriminated unions accept them) |
| drizzle-orm / drizzle-kit | 0.45.3 / 0.31.11                                                      |                                                                                                     |
| better-sqlite3            | 13.0.3                                                                | see "SQLite driver"                                                                                 |
| argon2                    | 0.45.1                                                                | see "Password hashing"                                                                              |
| vitest                    | 5.0.3                                                                 | with `@vitejs/plugin-react` 6, jsdom 30, Testing Library (react 16, jest-dom 7, user-event 14)      |
| @playwright/test          | 1.63.0                                                                | Chromium only                                                                                       |
| eslint                    | 9.39.5                                                                | flat config; `eslint-config-next` 16.3.8 + `eslint-config-prettier`                                 |
| prettier                  | 3.9.9                                                                 |                                                                                                     |
| next-mdx-remote           | 6.0.0                                                                 | see "MDX"                                                                                           |
| CodeMirror                | `codemirror` 6.0.2, `@codemirror/*` 6.x, `@replit/codemirror-vim` 6.4 | installed now, used from milestone 4                                                                |

### Scaffold

- create-next-app was run in a temporary folder and its files moved to the repo root, keeping
  `SPEC.md` and merging `.gitignore`. Its Geist fonts (`next/font/google`, a build-time Google
  request) were removed in favour of `@fontsource`.
- `AGENTS.md` and `CLAUDE.md` from the scaffold are kept: Next 16's `next dev` re-adds the
  `AGENTS.md` block on every run, so deleting it only creates churn.
- `package.json` has no `"type": "module"`; config files that need ESM use `.mjs`/`.mts`, and
  scripts run through `tsx`.
- `tsconfig.json` targets ES2022 and excludes `docs/` (owned by the docs workstream, SPEC 11).
- `npm run typecheck` is plain `tsc --noEmit`. Pages type their props explicitly instead of using
  Next's generated global `PageProps`/`LayoutProps`, so a clean clone type-checks without running
  `next dev`, `next build` or `next typegen` first.
- npm 11 prints advisory warnings for dependency install scripts. `package.json#allowScripts`
  approves `argon2`, `esbuild` and `unrs-resolver` by name and denies `better-sqlite3` (see
  "SQLite driver"), so installs stay quiet and keep working once npm starts enforcing the list.
- `.gitattributes` forces LF so content hashes, line numbers and snapshots match on Windows.
- `npm audit` reports 4 moderate advisories, all in `esbuild` inside `drizzle-kit` (a dev-only CLI
  that never serves requests). Accepted; revisit when drizzle-kit updates.
- Next.js build telemetry is a development-tool call, not a runtime one. Opt out locally with
  `npx next telemetry disable`.

### SQLite driver

`better-sqlite3` 13 ships prebuilt binaries (win32-x64/arm64, linux glibc/musl, darwin) inside the
package and loads them at runtime, so it works on Node 24 with no compiler and no download. No
fallback to `node:sqlite` or libsql was needed. It is listed in `serverExternalPackages`.

Its install script is **denied** in `package.json#allowScripts` (`"better-sqlite3": false`). The
package has a `binding.gyp`, so npm infers an `install: node-gyp rebuild` step; on a clean
`npm ci` that rebuild needs Python and a C++ toolchain and failed on the Windows dev machine. The
rebuild is unnecessary because the prebuilt binary is used. Verified with `npm ci` in a clean copy.

### Password hashing

`argon2` 0.45 also ships prebuilt binaries for Node 24 (verified: an argon2id hash on Windows).
`@node-rs/argon2` was not needed. Hashing itself is wired in milestone 6.

### MDX

Prose is data loaded by the content loader, not pages, so `@next/mdx` (which turns `.mdx` files
into routes/modules) does not fit. The app will render MDX strings with `next-mdx-remote/rsc`
(`compileMDX`) in server components; `@mdx-js/mdx` is available for the validator to compile-check
prose. `@mdx-js/react` supplies the component provider. Rendering is wired in milestone 4.

### Content format (SPEC 4 layout, SPEC 7)

- **Modules, not frontmatter.** Every content item is a TypeScript module that default-exports a
  `defineX(...)` call (`defineTrack`, `defineLesson`, `defineProject`, `defineChallenge`,
  `defineTerm`, `defineCheatSheet`). Long prose and code live in sibling files pulled in with
  `mdx("sections/01-intro.mdx")`, `text("solution.js")` and `files("solution")`.
- **Lessons** are `lessons/<lesson>/lesson.ts` plus `sections/*.mdx`. SPEC 4 names
  `lesson.mdx, exercises.ts, quiz.ts`; a single entry module with per-section `.mdx` files is
  easier to keep in order and typed. Authors may still split exercises and the quiz into sibling
  modules (`defineExercise`, `defineQuiz`) and import them.
- **Glossary terms and cheat sheets** are `glossary/<slug>.ts` and `cheatsheets/<slug>.ts`
  (SPEC 4 shows `*.mdx`). Terms carry structured fields (runnable example, mistakes, lesson links)
  that frontmatter would type poorly, and the stack has no frontmatter parser. The body can still
  be a `.mdx` file via `mdx()`.
- **File references are typed placeholders.** `mdx()`/`text()` return a string and `files()` a
  `Files` object containing a NUL-prefixed marker, so the authored type equals the final type. The
  loader swaps markers for file contents (relative to the module's folder, never outside
  `content/`) before Zod validation. Line endings are normalised to `\n`; dotfiles are skipped.
- **How the app finds modules.** Next.js cannot import paths computed at runtime, so
  `npm run content:index` writes `lib/content/registry.generated.ts` with one static import per
  module. `predev`, `prebuild` and `validate:content` regenerate it; under `CI` the validator fails
  if it is stale. The file is committed so lint, typecheck and tests work on a clean clone.
  Rejected: `import.meta.glob` (Turbopack-only, unavailable to `tsx` scripts) and precompiling to
  JSON (loses hot reload of content modules).
- **Server-only boundary.** `lib/content/loader.ts` imports `server-only` and is what app code
  uses. The fs-based core (`lib/content/core.ts`) has no guard so `tsx` scripts and Vitest can use
  it. Its file reads carry `turbopackIgnore`, and `next.config.ts` adds `content/**` to output
  tracing instead.
- **Lesson references** are qualified, `"<track>/<lesson>"`, because lesson slugs are unique only
  within a track (the route is `/lessons/[track]/[lesson]`). Track `lessons` lists plain slugs.
  Project, challenge, glossary and cheat-sheet ids are unique site-wide. Terms and cheat sheets
  share `/reference/[slug]` and must not collide.
- **Slugs** are kebab-case and must match their folder or file name.

### Schema details beyond the SPEC 7 interfaces

- `Challenge.access` added: SPEC 5.17 says every challenge has an access flag; the SPEC 7
  interface omits it.
- `Project.kind: "guided" | "capstone"` (default guided) so the validator applies the capstone
  standard (8 to 12 milestones) to track 11. `Project.fixtures`, `seed`, `fakeClock` and `entry`
  added for async, random and multi-file projects.
- `Step.filesAfter` may be omitted on intro, concept and recap steps; the project schema fills it
  forward from the previous step (or `initialFiles`). Practice steps must declare it. The app's
  `Step` type always has it.
- Exercises are a discriminated union on `type`. Every exercise has `id`, `prompt` and three
  `hints`. Runnable types add `mode`, `starter`, `solution`, `wrongExample?`, `fixtures?`,
  `seed?`, `fakeClock?`, `entry?`. Per type: `predict` adds `answer`, `answerMode`
  (`"type"`/`"choose"`), `options?`, `wrongAnswer?`, and its `checks` default to `[]`. `order` adds
  `lines`, `accepted: number[][]` (indices; unused lines are distractors; leading spaces are the
  expected indentation), `checkIndent`, `wrongOrder?`. `choice` adds `question` and an optional
  `example`, and has no starter or solution. `blanks` adds `blanks: {id, answer, accept?}[]` with
  `{{id}}` markers in `starter`, checked both ways. SPEC 7 lists `mode`, `starter` and `solution`
  on every exercise; they are dropped where the type has no code (`choice`) and optional for
  `order`.
- Default `entry` per mode: `main.js` for console and canvas, `index.html` for dom.
- `HelperName` includes `hoist/test`, a small test harness the test-writing lessons and the
  `tests` check need (SPEC 6, track 9). The other five are the SPEC 4 helpers.
- `Fixture` adds `headers?` and `times?` (serve N times, then fall through: lets retry lessons fail
  first and succeed later). `url` is a path pattern with `*` wildcards matched against
  `pathname + search` of the request resolved against `https://api.hoist.test/`. `method`
  defaults to GET, `status` to 200. Strings are sent as text, other bodies as JSON.
- `Question.id` is a slug and must never be renumbered: review cards key off it.

### Check shapes

- `output`: console entries are joined in order (args by a space, entries by `\n`) using the same
  text rendering as the console panel. `matches` takes a RegExp source plus `flags`. Optional
  `levels` filter.
- `value`: looks in `exports`, then `globals`, unless `from` narrows it. Optional numeric
  `tolerance`.
- `call`: `throws: {name?, messageIncludes?}` or `expected`. Omitting `expected` asserts the
  function returns `undefined` (Zod cannot tell an absent key from `undefined`). Promises are
  awaited.
- `helperCalls`: one flat object with exactly one of three forms: `sequence` (+ `order`:
  `exact` / `inOrder` (default) / `prefix`), `countOf` with `min`/`max`/`exactly`, or a named
  `predicate` with `args` registered in `lib/checker/predicates/`.
- `dom`: `text` is compared after trimming and collapsing whitespace, with `textMatch`; `style`
  compares computed values as the browser reports them; `count` checks the number of matches;
  `events` are replayed first. `DomEvent` adds `dblclick`, `submit`, `focus`, `blur`, `keyup` and a
  `wait` event that advances the (fake) clock.
- `structure`: `{ rule: "contains" | "lacks", construct }`. The construct is discriminated by `is`
  because `kind` is already a field of `declaration` and `loop`:
  `{ is: "declaration", name, kind }`, `{ is: "loop", kind }`, `{ is: "methodCall", name, object? }`,
  `{ is: "recursiveCall", name }`, `{ is: "keyword", name }`. Optional `file` and `within`
  (function name).
- `noHardcode`: checked by re-running with the source values of `mustDeriveFrom` changed and
  expecting `name` to change.
- `tests`: `implementation` and each `broken` Files set are overlaid on the learner's files.
- `custom`: names must be registered in `lib/checker/custom/index.ts`; the validator rejects
  unknown names.

### Runner protocol (`lib/runner/types.ts`)

- `PROTOCOL_VERSION = 1`; every message has `v` and `type`; receivers validate with
  `parseHostMessage` / `parseSandboxMessage` and drop anything invalid.
- Host to sandbox: `ping`, `run`, `evalRequest`. Sandbox to host: `ready`, `pong`, `console`,
  `error`, `helperCall`, `domSnapshot`, `callResult`, `evalResult`, `done`.
- `evalRequest` carries one operation: `call` (answered by `callResult`), `read` a binding
  (answered by `evalResult`), or `domEvents` (answered by `domSnapshot` with the same `callId`).
  The orchestration brief listed both `callResult` and `evalRequest`/`evalResult`; this split gives
  each name one meaning.
- `SerializedValue` is a tagged union on `type`. Containers carry ids, and repeats or cycles become
  `{ type: "ref", id }`. Non-finite numbers and `-0` are strings in `number.value`. Symbols carry
  their `toString()`. Object entries are ordered `{ key, value }` arrays.
- `RunRequest.storageKey` added for the per-project `localStorage` shim (SPEC 6).
  `ConsoleEntry.at` added (ms since start). Limits: `DEFAULT_TIMEOUT_MS` 5000, `LOOP_GUARD_MS`
  3000, `MAX_CONSOLE_ENTRIES` 1000.
- The host, not the sandbox, enforces the timeout and reports `kind: "timeout"`.
- `lib/runner/serialize.ts` (`serialize` / `deserialize`) is written now rather than in
  milestone 2: both the sandbox (milestone 2) and the checker (milestone 3) need the exact same
  conversion, and they are built in parallel. It is dependency-free so it can be bundled into the
  sandbox.

### Checker contract (`lib/checker/types.ts`)

- `CheckContext` adds `request` (the run that produced `result`), `parse(file)`, and
  `run(files, overrides)` for checks that need a second fresh run (`noHardcode`, `tests`).
- `callFn` returns `CallFnResult`, `{ ok: true, value } | { ok: false, error }` plus the console
  and helper calls of that call, instead of `SerializedValue | { threw }`. A tagged result cannot be
  confused with a serialized object.
- `CheckerRegistry` maps every check type to its checker, so a missing checker is a type error.
  `CustomCheckFn` and `HelperCallPredicate` type the two extension folders.

### Content validator

- Five passes: layout, schemas, references, standards, execution. Execution hooks are typed
  stubs in `lib/content/execution.ts` (TODO(M3)), called with a null host for now.
- Per-item standards from SPEC 6 apply by default to whatever exists (an empty tree passes).
  Curriculum totals (11 tracks, 91 lessons, ...) apply only with `--strict-totals`, for the final
  milestone. `--root <dir>` and `--skip-standards` let tests validate small fixture trees.
- "Coding exercises" (at least 3 per lesson) counts `code` and `blanks`. Prose words count explain
  bodies and exercise prompts, with fenced code, inline code and tags removed.
- Guided projects must start with an intro step and end with a recap step (SPEC 5.6 arc).
- Internal links are found in Markdown links and JSX `href`s that start with `/`.

### Design tokens and theme

- Raw tokens are `--hoist-*` variables; Tailwind reads them through `@theme inline`. The default
  Tailwind palette and font families are cleared, so only token colours exist as utilities
  (`bg-surface`, `text-muted`, `border-border`, `text-syntax-keyword`, ...).
- The SPEC palette is used exactly. Derived tokens fill the gaps the contrast test exposed:
  light accent `#E0A800` is 2.0:1 on the background, so `accent-text` (`#8A5A00`, 5.6:1) is used
  for accent-coloured text and `focus` (`#9A6B00`, 4.4:1) for focus rings; light success
  `#1F8A5B` is 4.06:1 on the background, so `success-text` (`#18744C`, 5.4:1) is used for small
  success text while `success` stays for icons and fills (3:1). `on-accent` is the text colour on
  accent fills. `control-border` (`#857A6B` / `#5F7899`) meets 3:1 for input and button borders;
  `border` stays decorative.
- Syntax colours: keyword from the accent hue, string from success, comment and punctuation from
  muted, variable from text, plus a blue for numbers and a violet for functions (red is reserved
  for real errors, SPEC 8). All pass 4.5:1 on both surface and background in both themes.
- Dark values are repeated in `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }`
  and `:root[data-theme="dark"]`; a unit test keeps the two blocks identical.
- Theme preference is stored in `localStorage["hoist-theme"]` as `light` or `dark`; "system" is
  the absence of the key and of the `data-theme` attribute. An inline head script applies it
  before first paint; all storage access is in try/catch.
- Type scale: body 16px, code 14px, xs 12 to 4xl 36. Spacing is Tailwind's multiplier set to 4px
  plus named `--hoist-space-*` tokens. Radii: card 8px, control 6px. Motion tokens 120/180 ms.
- Fonts: Space Grotesk 500/700, IBM Plex Sans 400/400 italic/500/600, JetBrains Mono 400/700, all
  from `@fontsource` CSS imported in the root layout (bundled into `/_next/static/media`).

### Layout shell

- Header: wordmark, primary nav (Learn, Projects, Challenges, Playground, Reference, Dashboard),
  search button (Ctrl/Cmd+K, Radix Dialog placeholder until milestone 8), theme menu (Radix
  DropdownMenu), Log in / Sign up. Below 1024px the nav and auth links move into a Radix Dialog
  drawer. Buttons share one `Button`/`buttonClasses` with Radix Slot for `asChild`.
- `/learn` already reads tracks through the loader, which proves the registry path works under
  Turbopack (verified with the fixture tree copied into `content/` during development).

### Database

- Timestamps are integer milliseconds (`timestamp_ms`); calendar days (`due_on`, `day`) are
  `YYYY-MM-DD` strings in the learner's local time zone. JSON columns are TEXT.
- "Unique on user, type, item" and similar tuples are composite primary keys. Child rows cascade
  when a user is deleted (SPEC 5.16 "delete account with all data").
- `saved_code.name` (nullable) added for named playground snippets (SPEC 5.12).
- `sessions.id` and `password_resets.token_hash` store SHA-256 hashes of the tokens, never the
  tokens. `certificates` is unique per (user, track).
- `lib/db/client.ts` opens `./data/hoist.db` (override with `HOIST_DB_PATH`), enables WAL and
  foreign keys, and applies migrations from `./drizzle` on first use, so `npm install && npm run dev`
  needs no database step. `npm run db:migrate` does the same explicitly.

### Tooling

- ESLint runs with `--max-warnings=0`. Learner-facing files under `content/**` (`.js`, `.html`,
  `.css`) are excluded from ESLint and Prettier so fix-the-bug starters keep their bugs and
  formatting. `docs/` is excluded too.
- The search index is written to `public/search-index.json` by `npm run build:search` (run in
  `prebuild`) and git-ignored. Today it is a valid empty MiniSearch index; milestone 8 fills it.
  Options shared by the builder and the client live in `lib/search/options.ts`.
- CI (`.github/workflows/ci.yml`): Node from `.nvmrc`, `npm ci`, `npm run ci` (lint, typecheck,
  unit tests, content validation). End-to-end tests are not in CI yet because they need a
  browser download; milestone 12 adds them.

## Milestone 3: Checker and validator

### Coordination with milestone 2

Written first, while milestone 2 was in progress, then reconciled with what it shipped.

- **`hoist/pen` as the sample content uses it** (M2's `lib/helpers/pen-model.ts` is the source of
  truth): named imports `import { move, turn, penUp, penDown, goto, circle, color, width } from
"hoist/pen"`. The pen starts at `(0, 0)` in the middle of a 400 x 400 stage, **facing up**, pen
  down, black, 2 px. `move(d)` draws forward; `turn(deg)` turns clockwise (right), negative turns
  left; `goto(x, y)` is absolute (`x` right, `y` **up**) and keeps the heading; `circle(r)` draws
  around the pen's position without moving it, **only while the pen is down**; `color(name)` and
  `width(px)` apply to what is drawn next. The first draft of this note assumed the pen faced
  right; M2 chose up, and the content prose was changed to match (the checks never depended on
  it).
- **Recorded calls** are `{ helper, fn, args }` with `args` exactly as the learner passed them, in
  call order. The checker relies on nothing else.
- **`hoist/test` records** (M2 implements exactly this): one
  `{ helper: "hoist/test", fn: "testResult", args: [name, pass, message] }` per test (message `""`
  when it passed), then `{ fn: "summary", args: [passed, failed] }`.
- **Animation off.** M2 added `RunRequest.animate`; every request the checker builds
  (`buildRequest`) sets `animate: false`.
- **Computed styles for `dom` checks** (proposed by M3, implemented by M2): an `evalRequest`
  with `op: "domEvents"` carries `styles?: Record<string, string[]>` (selector -> kebab-case
  properties) and the reply carries `styles?: Record<string, Record<string, string>>` with
  `getComputedStyle` values of the first match. A `style` assertion always goes through
  `ctx.runDomEvents(events, { styles })`. When a reply has no styles (the Node test sandbox), the
  checker falls back to the inline `style` attribute, with named and hex colours normalised to
  `rgb(...)`.
- **Link errors** from the runner arrive as kind `syntax` named `ImportError` (bad specifier,
  missing file, cycle) or `SyntaxError` (missing export); `explainError` matches their wording.

### Checker design

- **One file per check type** under `lib/checker/checks/`, registered in `checkers` (`run.ts`), a
  `CheckerRegistry`, so a missing checker is a type error. `runTask` runs the files fresh, then
  evaluates **every** check in order (the Tests tab lists them all) and sets `firstFailure`. A
  checker that throws becomes a failed result ("the checker could not finish"), never an
  exception. A task with no checks never passes.
- **Messages.** Failure = authored `message` + ` Found: …` describing what the run produced, never
  the expected value: quoted console output (with neutral hints such as "the letters match but
  some capitals differ"), the variable's value with a type hint ("(text, not a number)"), the
  call and what it returned or threw, the learner's own helper calls, the element and its text or
  attribute. Runtime errors are appended in plain words ("the program stopped on line 2 with
  ReferenceError: …"). The clause is cut at 220 characters.
- **Sandbox state** (`context.ts`): a sandbox keeps only its last run. `callFn` re-runs the base
  files if `ctx.run` replaced them; every `runDomEvents` starts from a clean run (it re-runs when
  earlier events, calls or runs touched the sandbox), so `dom` checks with events are
  independent of each other.
- **Equality** (`equal.ts`) walks the `SerializedValue` graph: refs and cycles are followed, `NaN`
  equals `NaN`, `0` equals `-0` unless `-0` is expected, keys with `undefined` values are ignored
  (as `toEqual` does), Map/Set compare by content, a class instance equals a plain object unless
  the expected value names a class, truncated containers compare what was captured. Helper-call
  arguments use a 1e-9 tolerance; challenges too (floating-point noise).
- **`output`** compares after `normalizeOutput`: CRLF to LF, trailing spaces and trailing blank
  lines dropped always; `ignoreWhitespace` also collapses runs and drops blank lines;
  `ignoreCase` folds case; `matches` adds the `i` flag for `ignoreCase`.
- **`value`** accepts dotted paths (`settings.theme`, `list.0`, `list.length`).
- **`call`**: a missing function is reported as "there is no function called `x`" and never
  counts as the expected error of a `throws` check.
- **`helperCalls` predicates** shipped: `drawsClosedShape [minLines]`, `usesAtLeastNColors [n]`,
  `circlesAt [points, radius?]`, `linesConnect [points]`, `travelsWithPenUp [x, y]` (hoist/pen,
  replayed through M2's pen model so checks and canvas agree) and `gridHasPattern [rows, legend?]`
  (hoist/grid, `setCell(column, row, color)`, `clear()`, `size()` empties). A closed shape is any
  path that returns to a point it passed with at least `minLines` lines in between, so a stray
  line before the shape does not hide it.
- **`structure`**: declarations by name and kind, with a new kind **`arrow`** (`const f = () =>`);
  `function` also matches `const f = function () {}`; `class` matches `const C = class {}`.
  Keywords are matched on the AST (operators, `?.`, `??`, `...`, `=>`, `async`, `await`, `else`,
  `case`, ...), so text in strings and comments never matches. HTML inline scripts are searched
  too. `within` searches the body of every function with that name (declarations, `const`
  functions, methods, `obj.x = function`).
- **`noHardcode`** changes each `mustDeriveFrom` initialiser in the AST (numbers `n -> 2n + 1`,
  `0 -> 7`, strings get `"Q"` appended, booleans flip, arrays element-wise, simple template
  literals), regenerates only the changed files with astring, re-runs fresh, and expects `name`
  to differ. A source that is not a plain value fails with an explanation.
- **`tests`**: a test run "catches" a broken implementation when any test fails, the summary
  reports failures, or the run itself errors. **Additive schema field `brokenLabels`** (one per
  `broken` entry) completes "Your tests all passed against …"; without it the message says
  "broken version 2 of 3".
- **Custom checks**: `logsTypes [types]` ships as the first one (the console received values of
  each listed type, as values not text), used by the printing lesson.
- **Exercises** (`exercise.ts`): `runExercise(sandbox, exercise, submission)` takes a plain `Files`
  object or `{ kind: "files" | "blanks" | "predict" | "order" | "choice", ... }`. Predict compares
  the answer with the real output of `starter` (console text plus a `Name: message` line per
  uncaught error), whitespace collapsed per line and blank lines ignored, case-sensitive.
  Order matches an accepted arrangement exactly; with `checkIndent` the submitted indents (spaces)
  must equal each line's leading spaces; when the exercise has checks, the assembled program must
  also pass them. Choice needs the exact id set and explains the first wrong pick with its
  option explanation.
- **Challenges** (`challenge.ts`) run the code once, then call `functionName` per case; each case
  reports label (or the call), args, expected, actual or error, and one sentence.
- **Error explanations** (`explain-error.ts`): 41 patterns over kind + name + message, covering
  V8, SpiderMonkey and JavaScriptCore wordings, each with title, explanation, likely cause and fix
  hint in second-person plain language, plus a fallback by error name. "Did you mean" suggestions
  compare the unknown name with names declared in the learner's files and common globals (edit
  distance up to 2, or the same letters in other capitals). `explainOutputHints` adds
  **heuristic** hints (clearly worded "This might be a mistake") for `NaN`, `Infinity`,
  `undefined` and `"[object Object]"` in console output; these are guesses, not errors.
- `lib/runner/format.ts` (shared with the console panel): top-level strings print raw, nested
  strings double-quoted; `Map(1) { "a" => 1 }`, `Set(2) { 1, 2 }`, `Book { title: "Dune" }`,
  ISO dates, `[Function: f]`, `[Circular]`; `%s %d %i %f %o %O %c` substitutions; `console.table`
  as a text table.

### Validator execution pass

- `ExecutionHost` gained `exercise(exercise, submission)`, `challenge(challenge, code)` and
  `concurrency` (additive). `lib/content/host.ts` builds a host from any sandbox factory (a fresh
  sandbox per operation, disposed afterwards); the harness page uses it with the real
  `createSandbox`, and unit tests use it with a Node `vm` test sandbox.
- `lib/content/playwright-host.ts` drives `/dev/check` in headless Chromium with 4 pages
  (`HOIST_VALIDATE_CONCURRENCY`). It looks for the app in this order: `HOIST_VALIDATE_URL`; the
  dev server Next.js records for this folder in `.next/dev/lock` (Next 16 refuses to start a second
  `next dev` in the same folder, so spawning one while another runs fails); a server on :3000 or
  :3977 that serves the harness; otherwise it spawns `npx next dev -p 3977` (HOIST_DEV_HARNESS=1)
  and kills it on close. Arguments and results cross `page.evaluate` encoded with the runner's
  serializer (`lib/content/transport.ts`) so `undefined`, `NaN`, `-0`, Map and Set survive.
  Everything starts lazily: validating content with nothing runnable never launches a browser.
  Each operation times out after 60 s (the timer is cleared so the CLI exits promptly).
- If the host cannot start at all the pass reports **one** issue ("the execution pass could not
  run: …. Use --no-exec to skip it."), not one per item. `--no-exec` skips the pass entirely.
- Checks beyond SPEC 7 that the pass also enforces, because each one catches a real authoring
  mistake: a fix exercise's buggy `starter` must fail its checks; a project task must **fail**
  against its step's starting files (otherwise the task cannot tell whether the learner did
  anything); a challenge `starter` must fail at least one test; blanks filled with each `answer`
  must equal `solution`, and every `accept` spelling must pass; every non-answer `option` of a
  predict exercise must not match the real output; a `wrongExample` that only fails because a
  checker crashed is reported.
- Execution runs even when other passes found errors (items that failed their schema are already
  left out), so one run reports everything.
- **`/dev/check`** is a server page that renders `notFound()` in production unless
  `HOIST_DEV_HARNESS=1`, around a client component that installs `window.__hoistCheck`
  (`probe`, `call`, the checker functions, `host`, and `parse.{exercise, checks, challenge}` for
  tests).

### Content and standards

- **`Track.draft`** (additive, optional): track-level counts (lessons, projects, challenges, cheat
  sheet) become warnings while a track is being written; every item in it is still held to its
  own standards; `--strict-totals` rejects draft tracks. `first-steps` is `draft: true` until
  milestone 5 adds the rest of the track.
- The sample lesson is SPEC track 1 lesson 2 (`printing`); its prose is 3 explain sections plus 5
  exercise prompts. The sample project's "what you are building" step is a **concept** step,
  because only concept steps may carry an example (SPEC 5.6 asks for the finished version to be
  runnable there). "What you learned" and "next steps" are two recap steps.
- Glossary adds `function` beyond the suggested terms: the lesson uses the word on first contact
  with `console.log`, and SPEC 6 asks for every term to be defined and listed.

## Milestone 2: Runner and helpers

### Architecture and security

- **Where code runs.** dom and canvas modes run in a sandboxed `srcdoc` iframe with
  `sandbox="allow-scripts allow-forms"` (never `allow-same-origin`, so the frame has an opaque
  origin). Console mode runs in a
  Web Worker that the **frame** creates from a blob of the runtime, never the host page: a worker
  created by the host would share the app's origin and could read guest progress in IndexedDB
  or make cookie-bearing same-origin requests. The host still owns the timeout and tears the
  whole frame down (which ends the worker).
- **Classic worker, not `{ type: "module" }`.** Chromium refuses to start a module worker from a
  `blob:null/...` URL created in an opaque-origin frame (verified). A classic worker works and
  still loads learner modules with dynamic `import()` of blob URLs it creates itself.
- **CSP** (first element of the frame document, inherited by the worker; verified that eval,
  fetch, XHR, WebSocket and script imports are blocked inside the worker too), as exported by
  `SANDBOX_CSP` in `lib/runner/srcdoc.ts`:

  ```
  default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline';
  img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none';
  worker-src blob:; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'
  ```

  No `'unsafe-eval'`, so learner `eval` and `new Function` fail too.

- **`allow-forms`.** Without it Chromium drops a form submission before the `submit` event fires,
  so learners' `addEventListener("submit", ...)` handlers would never run (a core DOM lesson).
  `form-action 'none'` still blocks every real submission, and the runtime cancels submits that
  were not prevented (with a console hint). The security e2e test submits a form to the app and
  proves nothing is sent.
- **Private channel.** After the frame loads, the host posts `{ hoist: "connect" }` with a
  `MessagePort`; all protocol traffic uses that port (console mode hands it to the worker).
  Learner code can call `parent.postMessage`, but the host ignores window messages. The host
  validates every message with Zod; the sandbox validates host messages with a hand-written
  checker (`lib/runner/sandbox/validate.ts`) so the bundle needs no Zod.
- **Defence in depth.** Inside the sandbox `fetch` is the mock; XHR, WebSocket, EventSource,
  WebTransport, RTCPeerConnection, Worker, SharedWorker, `navigator.sendBeacon`, `alert`,
  `confirm`, `prompt`, `print`, `open` and (worker) `importScripts`, `postMessage`, `close` are
  replaced by functions that throw a friendly error; `indexedDB`, `caches` and `cookieStore` read
  as `undefined`. The CSP is the real boundary: a pristine `fetch` from a child about:blank frame
  is still blocked (tested).
- **Residual risk: self-navigation.** Learner code can still set `location.href`; that is a GET
  whose response it cannot read. The host detects the second `load`, tears the frame down and
  reports an error; links and unprevented submits are intercepted. Serving the sandbox from its
  own origin would close this; noted for the milestone 12 security review.

### Bundling

- `scripts/build-sandbox.ts` bundles `lib/runner/sandbox/runtime.ts` and all helpers with esbuild
  (added as an explicit devDependency at the version npm already had) into one IIFE,
  `public/sandbox/runtime.js` (about 63 KiB, git-ignored, starts with `/* eslint-disable */` so
  `npm run lint` skips it). It runs in `predev`, `prebuild`, `pretest`, `pretest:coverage` and
  `pretest:e2e`, or by hand with `npm run build:sandbox`. The build fails if Zod, acorn, astring
  or `lib/content` end up in it.
- One bundle instead of one file per helper: the frame can load nothing, so the host would inline
  every file anyway. Helpers are created inside the bundle; the module a learner imports as
  `hoist/pen` is a generated wrapper (`export const move = h.move; ...`) linked as a blob URL.
- The host fetches `/sandbox/runtime.js` once per page and inlines it into each frame's srcdoc
  (`</script` escaped). The frame passes its own script text to the worker.
- Sandbox code imports only types from `lib/runner/types.ts`; the numbers it needs are duplicated
  in `lib/runner/constants.ts` (a unit test keeps them equal).

### Transforms (host side)

- **Parsing, loop guard, linking and binding capture happen on the host**, which already has
  acorn; the sandbox only creates blob URLs and imports. The prepared program travels in the
  `run` message (`RunMessage.program`, additive).
- **Splice, not regenerate.** The loop guard and the linker use acorn for analysis and splice
  short snippets into the original text (`lib/runner/edits.ts`) instead of printing the AST with
  astring. No snippet contains a newline, so every line number is exactly the learner's, and
  every splice is recorded so columns map back. astring is not used by the runner.
- **Loop guard shape:** `{const __hoist$tN=__hoist$lg.s();LOOP}` with
  `if(__hoist$lg.n()-__hoist$tN>3000)__hoist$lg.t(file,line);` at the top of the body. The start
  time is per loop entry, so nested and recursive loops each get their own. The guard measures
  real time even under the fake clock. It reports when it trips (so catching the error does not
  hide it) and stays tripped for the rest of the run (reset before each eval request). Loops that
  `await` are guarded the same way.
- **Linking:** relative specifiers must name the file exactly (`./utils` gets "Did you mean
  ./utils.js?"); `/x.js` is relative to the project root; only `.js`/`.mjs` files can be
  imported. Named imports are checked against exports (following `export *`) before running.
  Import cycles are an error (blob URLs cannot point at each other), reported as the circle of
  files. Link errors use kind `syntax` with name `ImportError` (bad specifier, missing file,
  cycle) or `SyntaxError` (missing export, as browsers name it).
- **Dynamic `import()`** is rewritten to `__hoist$imp("<importer>")(spec)`, which resolves files
  and helpers at run time. Literal targets are linked ahead of time; computed ones must name a
  file that was linked.
- **Globals:** `__hoist$bind(id, { name: () => name, ... })` is inserted at the very start of
  line 1 of each entry module, so bindings stay reachable even if the body throws later (a
  binding still in its temporal dead zone is skipped). dom mode captures the bindings of every
  page script.
- **dom mode scripts** (spec silent): every executable `<script>` (inline or `src`, classic or
  module) runs as an ES module, in document order, after the page has parsed. Modules are strict
  and deferred, a small difference from classic scripts that matches the modern-JS curriculum.
  Top-level bindings of page scripts are mirrored onto `window` (when the name is free) so inline
  handlers such as `onclick="start()"` keep working. `<link rel="stylesheet">` to a workspace file
  becomes an inline `<style>`; external ones are skipped with a console warning.

### Run semantics

- **Done.** After the entries are imported (top-level `await` included) and after-main hooks
  (hoist/test) have run, the run settles. Real clock: until no `setTimeout` is pending and no
  mock request is in flight, checked twice in a row, at most 3 s. Intervals and animation frames
  never hold a run open. The sandbox always reports before `timeoutMs`: it caps its own waiting
  at `timeoutMs - 400 ms` and reports a `timeout` error itself if a top-level `await` is still
  pending. The host's timer (`timeoutMs + 250 ms`) only fires when the sandbox's thread is
  blocked (for example an endless promise loop), and it tears the frame down.
- **Fake clock** (`fakeClock: true`): starts at Monday 6 January 2025 09:00:00 UTC
  (`FAKE_CLOCK_EPOCH`). Replaces `setTimeout`, `setInterval`, `requestAnimationFrame` (16 ms
  frames), their clear/cancel partners, `Date` (`Date.now()`, `new Date()`, `Date()`; dates with
  arguments are real; subclassing works) and `performance.now` (ms since the run started).
  While the program awaits something (the module body, a called function) time passes: timers
  of every kind fire in order, with real macrotask yields between them so promise chains and
  response bodies resolve. When settling, timers fire only while one-shot work is pending, so a
  bare `setInterval` does not spin forever; a `wait` DOM event advances the clock and fires
  everything due. At most 10,000 firings per settle. Mock fetch delays use the same clock.
- **Seed:** `Math.random` becomes mulberry32 seeded with `seed`.
- **Console:** 1,000 entries per run, then `truncated: true`, and further calls return at once
  (a 1,000,000-line flood finishes in well under a second). Each entry carries `at` and, from the
  call site's stack, `file`/`line`. `debug`, `dir`, `dirxml`, `trace`, `count`, `time*` and
  `group*` map to `log`; a failed `assert` to `error`; `clear` and `groupEnd` do nothing. Helper
  calls are capped at 10,000 (`MAX_HELPER_CALLS`).
- **Errors in timers and event handlers** are reported with learner positions and do not stop
  the run. A thrown non-Error becomes `Error: Uncaught <value>`. Stack overflow gets a hint about
  base cases (V8 may place it on the function's first line rather than the recursive call).
- **Eval:** `call` and `domEvents` capture console output, helper calls and errors in their reply
  instead of streaming them; `read` and `call` look in exports first, then top-level bindings.
  After `domEvents` the run settles as after a run (pending timers and requests finish).
  `submit` is a synthetic `SubmitEvent` (no constraint validation); `focus`/`blur` fall back to
  dispatched events in hidden frames; `keypress` is accepted from the protocol although content
  cannot author it.
- **One frame per run.** Each `run()` replaces the previous frame; a replaced run's promise
  rejects with `RunCancelledError`. A hidden (checker) frame is 400 x 400 px, off-screen, `inert`
  and `aria-hidden`.

### Mock fetch and storage

- Fixture matching follows milestone 1's decision; the decoded `pathname + search` also matches
  (so `/cities?q=new york` matches a request for `new%20york`). Requests to other hosts reject
  with a `TypeError`; aborted requests reject with an `AbortError`; `204`/`304` responses have no
  body; every response carries `x-hoist-mock: 1`. Every request is recorded as the helper call
  `hoist/api` `fetch` `[method, pathAndSearch]`, so checks can count retries.
- `localStorage`/`sessionStorage` are in-memory Storage-like proxies (property access, `key()`,
  `length`, a 5,000,000-character quota). `RunRequest.storage` seeds `localStorage`;
  `RunResult.storage` returns it; changes after `done` are sent as `storage` messages
  (`RunHandlers.onStorage`). Persisting per `storageKey` is milestone 6's job.

### Helper API choices

- **hoist/pen:** origin at the centre, `y` up, starts facing **up** (the brief's choice; the M3
  coordination note above assumed east, so M3 content should say "up"), positive `turn` is
  clockwise, `circle` is centred on the pen, `fill()` fills the path traced since the pen last
  went down. Extra functions: `home`, `hide`, `show`, `speed`, `position`, `heading`, `replay`.
  Animation runs at 0.36 px/ms at speed 6, compressed to at most 3 s; `RunRequest.animate: false`
  and `animationSpeed` control it.
- **Stage size:** stage pixels are CSS pixels, but a preview smaller than 400 x 400 is scaled so a
  400 x 400 square always fits (the pen's -200..200 is always visible).
- **hoist/grid:** `(x, y)` = column, row from the top-left; default 10 x 10; `size()` clears and
  returns `{ columns, rows }`; `getCell` returns `null` for an empty cell.
- **hoist/chart:** one chart at a time; data as numbers, `{ label, value }` objects or a label
  map; the bar axis includes 0; nice ticks.
- **hoist/card:** title from `title` or `name`; `image` only as a data URL; rows from the other
  keys; DOM in dom mode, overlay in canvas mode, record-only in console mode.
- **hoist/api:** typed wrappers over the mock fetch plus built-in endpoints (`/stations`,
  `/tides`, `/cities`, `/items` CRUD) served after the lesson's fixtures and only when the
  program imports `hoist/api`, so "no fixtures -> 404" still holds for plain `fetch`. 120 ms
  latency; `simulate({ delayMs, fail, status, times })` for loading and error states; `ApiError`
  with `status`.
- **hoist/test:** records exactly `testResult [name, pass, message]` per test and
  `summary [passed, failed]` (registration and `expect` are not recorded); names inside
  `describe` are joined with `" > "`; tests run one at a time after the module body; 2 s timeout
  per async test; results also print to the console.
- Full reference: `lib/helpers/README.md`.

### Additive protocol changes (`lib/runner/types.ts`, `lib/runner/index.ts`)

- `RunRequest`: `storage?`, `animate?`, `animationSpeed?`. `RunResult`: `storage?`.
- `RunMessage.program?` (`PreparedProgramSchema`); host message `replay`; sandbox message
  `storage`.
- `EvalOperation` `domEvents.styles?` (selector -> property names), and
  `DomSnapshotMessage.styles?` / `EvalReply` `domEvents.styles?` with computed values, as M3
  proposed (`TODO(M2-styles)` can now use it).
- `RunHandlers.onStorage?`, `RunHandlers.onDomSnapshot?`, `Sandbox.replay?()`.
- New exports from `lib/runner`: `createDebouncedRunner`, `RunCancelledError`, `SANDBOX_CSP`,
  `SANDBOX_ATTRIBUTE`, `describeCanvas`.

### Testing

- E2E tests drive the real runner through `/dev/sandbox` (`window.__hoist`), which returns
  `notFound()` in production unless `HOIST_DEV_HARNESS=1`.
- The security test counts a request as having reached the server if Playwright's network layer
  routed it (a catch-all `page.route` on the attack marker) or it completed. Chromium reports
  CSP-blocked loads as `request` events that fail with `csp` before the network; the test
  requires exactly that for every attack request and that nothing else was requested from the
  app while the attacks ran.

## Milestone 5b: track 1 project, challenges, cheat sheet

- **Checking a `hoist/card` card.** A `helperCalls` sequence compares `render`'s argument
  exactly (whole object), and a step's `filesAfter` must pass every task of that step. So each
  recipe-card task checks its own field with `value` (one idea per check), and only the last
  task of each practice step adds a `helperCalls` check of the whole card as it stands at the
  end of that step. A predicate such as `cardShows [{ field: value }]` (partial match) would
  let every task check the card; it was not added because `lib/` belongs to another
  workstream.
- **Two tasks on one variable in one step** cannot both check it with `value` (the first
  task's expected value no longer holds at the step's end). The ingredient step therefore has
  the first task produce an intermediate `list` variable, and the second build
  `ingredients` from it.
- **Whitespace is invisible on a card** (`textContent` with normal white-space), so trimming
  would not change what the learner sees. The scaffold prints the title between quotes with
  `console.log`, and the trim task has an `output` check on that line.
- **The `render({...})` call is scaffold.** Objects are track 4, so the starting file already
  contains the call with every field wired to a tidy variable that starts as a copy of its
  rough note; learners only edit right-hand sides and add `const` lines. Only lines 1-12 (title
  comment, import, rough notes) are read-only: `readOnly` ranges are line numbers, and a
  locked footer would move as learners add lines above it.
- **`noHardcode` on derived values** (title, tip, ingredients, serves, time, portion, cost):
  "work it out from the notes" is the point of the project, so typing the tidy text in quotes
  fails with its own message.
- **Track 1 challenges** use `function` declarations with `return` (as `greet-name` does) and no
  conditionals, loops, arrays or objects. "Hard" means several string/number steps chained.
  Statements introduce any method a solution needs beyond the strings lesson (`lastIndexOf`,
  `padStart`, `padEnd`, `repeat`). Inputs are chosen so floating-point rounding has one
  obvious answer (no `x.xx5` amounts for `toFixed`).
- **Cheat sheet** covers `function ... return` because the track's challenges require it, and
  links only to glossary terms that exist.

## Milestone 5a: track 1 lessons

### Slugs and structure

- Lesson slugs are short nouns for the topic: `what-is-a-program`, `printing`,
  `values-and-types`, `variables`, `numbers`, `strings`, `calling-functions`, `reading-errors`.
  `variables`, `numbers` and `strings` match the recipe-card project's prerequisites.
- Every lesson has 8 sections. The minimum is 3 coding exercises, 1 predict and 1 fix, which
  leaves room for 3 explain sections, each with a runnable example. That is the shape of
  `printing`. `reading-errors` uses 2 explain sections and 6 exercises so that it can carry two
  fix exercises.
- Section files are `sections/NN-<topic>.mdx`. Exercises and the quiz stay inline in
  `lesson.ts`, as in `printing`.
- Concept tags reuse the vocabulary already used across track 1, so that filters group lessons,
  projects and challenges together. Examples: `numbers`, `arithmetic`, `operator-precedence`,
  `remainder`, `rounding`, `template-literals`, `string-methods`, `string-length`, `indexes`,
  `slicing`, `function-calls`, `return-values`, `math-helpers`, `imports`, `types`.

### Hints

- Hint 2, the concept reminder, names the lesson section in words ("see the section on let and
  reassignment"). It also links one glossary term as inline Markdown, for example
  `[reassignment](/reference/reassignment)`. The lesson player should render hints as inline
  Markdown. The validator does not scan hints for links, so authors must check by hand that
  every hint link points to a `/reference/<term>` slug that exists.
- Hint 3 is the near-solution with `_` blanks, as in `printing`.

### Teaching order and helpers

- Lessons only use what earlier lessons taught. Before lesson 7, `Math.round` and string
  methods appear as "ready-made functions you call by writing the name and brackets, like
  `console.log`", with a pointer to lesson 7.
- `hoist/card` is not used, because it renders an object and objects are not taught until
  track 4. The visual payoff in the track 1 lessons is `hoist/pen` in lesson 7. It has a canvas
  explain example, a canvas fix exercise checked with `drawsClosedShape`, and a canvas code
  exercise checked with a `helperCalls` sequence. Every other exercise runs in console mode.
- `var` is not mentioned anywhere in track 1.

### Error-message lesson (`reading-errors`)

- Explain examples must run without errors, so the lesson shows errors in three other ways:
  - error messages quoted in the prose;
  - explain examples that run without errors, with comments asking the learner to add a typo
    and run again;
  - exercises: a predict whose answer includes the `Name: message` line, two fix exercises,
    and two code exercises whose starters stop with an error.
- The messages quoted in the prose are the ones the Hoist runner really produces in Chromium:
  `ReferenceError: <name> is not defined`, `TypeError: <x> is not a function`,
  `TypeError: Assignment to constant variable.`, and the syntax-error wordings of the runner's
  own parser, `SyntaxError: Unexpected token` and `SyntaxError: Unterminated string constant`.
  The lesson says that other browsers word syntax errors differently. For example, Chrome's own
  console reports a missing comma as `missing ) after argument list`.

### Blanks `accept`

- The validator checks each `accept` spelling with every other blank filled with its answer.
  So an alternative that only works when another blank also changes cannot be listed (for
  example, swapping `trim` and `toUpperCase` in a chain). The player still accepts it, because
  blanks are graded by running the checks on the filled-in code.

### Checker wording issues noticed (not changed, because `lib/` was out of scope)

- The "Found" hint for output says "(the words match but the punctuation differs)" even when
  the only difference is line breaks. Example: three expected lines `Ready`, `Set`, `Go!` against
  the single line `Ready Set Go!`. Wording such as "the words match but they are on one line"
  would be clearer.
- The `explainError` pattern "not-a-function" offers `log`, `warn`, `error` and `table` as
  suggestions for any call. So `const word = "hi"; word();` gets "A typo: did you mean `warn`?",
  which is wrong for a string called like a function. For `name.toUppercase()` it suggests
  nothing, because string method names are not among the candidates. Lesson 8 would be better
  served by these changes:
  - offer common string methods as candidates for method calls;
  - offer the console method names only when the object is `console`.

## Milestone 4: Lesson player and workspace

### Layout and primitives

- **One pane tree for both layouts** (`components/workspace/PaneLayout.tsx`). The lesson (Read /
  Try) and the workspace (Instructions / Code / Result) render the same pane elements at every
  width; CSS (`max-[899px]` / `min-[900px]`) decides what shows, so the page is right before
  hydration and the editor never remounts (it keeps its undo history) when the window crosses
  900 px. JavaScript only swaps ARIA: regions with resizable separators when wide, a WAI-ARIA
  tablist (roving tabindex, arrows, Home/End) with tab panels when narrow. Radix Tabs is used
  where tabs are always tabs (the workspace's Preview / Console / Tests); it is not used for the
  adaptive panes because its panels are always `tabpanel`s.
- **Separators** are `role="separator"` with `aria-valuenow` (percent from the left), arrows (2 %,
  Shift 10 %), Home/End and pointer drag; every pane keeps at least 18 % (workspace). Sizes live
  in `localStorage["hoist-pane-sizes:workspace"]`, read through `useSyncExternalStore` (no
  hydration mismatch); malformed values fall back to the defaults.
- **Dialogs** are Radix (`components/ui/Dialog.tsx`, `ConfirmDialog`). Because they are
  controlled without a Radix trigger, the component remembers the element focused when it opened
  and returns focus there on close (the step drawer instead focuses the new step's heading).
- Primitives added: `Dialog`/`ConfirmDialog` (centre or side sheet), `Tabs`, `Tooltip`, `Notice`
  (quiet polite status that clears itself), `VisuallyHidden`, `Kbd`.

### Editor (`lib/editor/`)

- **Uncontrolled, one `EditorState` per file**, swapped with `view.setState` on file change, so
  undo history is per file. `files` is read when a file is first opened; programmatic
  replacements (reset, solution, format, the test hook) go through the handle's `setDoc`, are
  undoable and carry the `bypassReadOnly` annotation.
- Extensions: language by extension (JS / HTML / CSS), the token theme, line numbers, active
  line, bracket matching, history, `indentOnInput`, Tab indents (`indentWithTab`), Mod-/ comment,
  Mod-Enter run and Mod-Shift-Enter check at highest precedence. **Autocompletion and
  auto-closing brackets are off**: both change what a beginner's keystrokes produce.
- **Escape then Tab** uses CodeMirror's built-in tab-focus mode; a visible note under every
  editor says so and is the content's `aria-describedby`.
- **Syntax theme**: one CodeMirror theme from CSS variables (`--hoist-syntax-*` and the surface
  tokens), so it follows both themes without reconfiguring. The tag-to-role map
  (`syntax-tags.ts`) is shared with the static highlighter (`lib/mdx/highlight.tsx`, Lezer
  parsers + `highlightCode`) used for prose code blocks and read-only code views.
- **Read-only regions** are whole-line ranges held as document spans in a `StateField`, mapped
  through edits; a `changeFilter` rejects any transaction touching a span (including deleting the
  span's final newline and typing at its first column) and allows Enter at the end of its last
  line, so learners can always write "below this line". Programmatic full-file replacements keep
  the same line numbers. Lines are tinted and the last carries a "scaffold — read only" label.
- **Error line**: a line decoration plus a gutter marker (`!`, titled with the message), cleared
  by the next edit; the first error with a line in a learner file is highlighted after each run.
- Vim (`@replit/codemirror-vim`) is imported only when the setting asks for it. Font size, tab
  width, Vim, read-only flag and labels live in compartments and apply live.
- **Test hook**: development builds expose `window.__hoistEditor = { setDoc, getDoc, activeFile }`
  for the editor that asked for it (`testHook`); production builds never install it.
- CodeMirror is loaded with `next/dynamic` (`ssr: false`) behind a skeleton shaped like the
  editor; prose renders on the server and is visible at once.
- Format uses `prettier/standalone` loaded on demand (babel + estree for JS; html with babel and
  postcss; postcss for CSS). It refuses (with a message) when the result would change locked
  scaffold lines.

### Settings (`lib/settings/`)

- Zod schema with per-field `.catch` defaults, so one bad value never resets the rest:
  `theme` system/light/dark, `editorFontSize` 12-20 (14), `tabWidth` 2|4 (2), `keymap`
  default|vim, `reducedMotion` system/on/off, `dailyGoalMinutes` 10|20|40 (20). Stored as JSON in
  `localStorage["hoist-settings"]`; `theme` mirrors the milestone 1 key `hoist-theme`, which the
  no-flash head script still reads. `useSettings()` is a `useSyncExternalStore` hook (defaults on
  the server).
- Reduced motion = the setting, or `prefers-reduced-motion` under "system"
  (`useReducedMotion`). Previews then run with `animate: false`; `<html data-reduced-motion="on">`
  plus a rule in `app/globals.css` switches transitions off even when the OS does not ask.

### Guest progress (`lib/progress/`)

- IndexedDB through idb-keyval, database `hoist-guest`, store `progress`, keys
  `meta:user-id`, `completion:<type>:<id>`, `code:<scope>:<scopeId>`, `activity:<day>`,
  `reveal:<type>:<id>`, `storage:<storageKey>`. Falls back to memory when IndexedDB is missing.
- Item ids: task `<project>/<task>`, exercise `<track>/<lesson>/<exercise>`, explain section
  `<track>/<lesson>#<index>` (type `section`, 0 XP), quiz answer `<track>/<lesson>/<question>`,
  lesson `<track>/<lesson>`, project `<slug>`.
- `markComplete` is idempotent: a repeat awards nothing; a higher XP replaces a lower one and only
  the difference is added to the day (the merge rule "highest XP per item"). A recorded reveal
  marks the completion `solutionRevealed`. `saveCode` gives a new `fileUpdatedAt` only to files
  whose text changed. `exportSnapshot()` returns every row for the milestone 6 merge.
- **Reveals before completion** (`reveal:` rows): the SPEC 7 table only has
  `completions.solution_revealed`, but a learner may reveal long before passing. Milestone 6
  should fold these into `solution_revealed` when merging.
- XP (`lib/progress/xp.ts`): task 10, lesson exercise 10 (exercises are a lesson's tasks), lesson
  50, project 200, challenge 20/40/80, quiz answer 5, review card 2; a revealed solution halves a
  task's or exercise's XP (rounded down).
- Quiz answers are recorded when answered (0 XP when wrong) so a lesson knows the quiz is done.
- A **wrong prediction** completes the predict section with 0 XP and `solutionRevealed` (the
  learner has now seen the real output); otherwise the section could never be passed honestly.
- Active minutes: while a lesson or the workspace is visible, each minute with keyboard or
  pointer input adds one minute to the local day (`useActivityMinutes`).

### Share links (`lib/share/`)

- Format `v1.<base64url(deflate-raw(utf8(JSON)))>`, JSON `{ mode, files, helpers? }` (empty
  `helpers` omitted), used as the fragment of `/playground#v1.…` so nothing reaches a server.
  Decoding validates with Zod, caps the fragment at 1,000,000 characters and throws
  `ShareDecodeError` with a plain reason.
- `encodeShare` / `decodeShare` are **async** (the brief sketched them synchronous):
  CompressionStream is a stream API. Without it, a pure-JS fallback writes stored (uncompressed)
  DEFLATE blocks and decodes any raw DEFLATE (`lib/share/inflate.ts`, puff-style), so every link
  opens everywhere. Tests cross-check both directions against Node's zlib.

### MDX (`lib/mdx/`)

- `createMdxRenderer({ glossary, autoLink })` compiles content MDX with `next-mdx-remote/rsc`
  `compileMDX` in server components; a compile error renders a short notice instead of breaking
  the page. Components for authors: `<Term slug>`, `<Callout kind title>`, `<Kbd>`; code fences
  are highlighted with the syntax tokens (no language = plain).
- **Glossary terms**: a Markdown link to `/reference/<slug>` of a known term becomes a term link
  with a Radix tooltip (definition on hover and focus) to `/reference/<slug>`; a remark plugin
  also wraps the **first mention per page** of each term in the lesson's `glossary` list. Only
  the definitions a page needs are compiled (the lesson's terms plus linked ones).
- **Hints, task text, option text and check messages** are inline Markdown rendered on the client
  (`renderInline`: code, bold, emphasis, links; nothing else becomes markup). Hints are not MDX:
  near-solution snippets such as `import { ____ } from "hoist/pen";` are not valid MDX (braces are
  expressions). A hint that spans lines, ends with `;` or is a single call renders as code; a
  hint with a Markdown link is always prose.

### Lesson player

- One section at a time, sections unlock in order; completed ones stay reachable from the
  section list. Opening a lesson resumes at the first unfinished part. Explain sections complete
  on Continue; exercise sections when passed (predict: when answered). The progress bar counts
  sections plus the quiz.
- Checks use `runExercise` on hidden sandboxes (one per mode, every check a fresh run, SPEC 5.7);
  Check also runs the visible preview so the learner sees output and errors for the same code.
  Canvas and dom exercises show the live preview (debounced) with its description.
- Code (code, fix) and the filled-in blanks program autosave per exercise (scope `exercise`);
  blank values are recovered from the saved program by matching the starter's template.
- Ordering: a single "Your program" list plus a "Set aside" list for distractors; indentation is
  set per line when `checkIndent` (Tab / Shift+Tab while a line is picked up, Alt+Left/Right, or
  buttons). The initial order is a seeded shuffle that is never an accepted arrangement.
- Choice exercises may be retried (each wrong pick shows its explanation); quiz questions are
  answered once, one at a time.
- Recap links: next lesson in track order; the matching project is the first project (tracks in
  order, projects in track order) whose prerequisites include the lesson, linked at
  `/projects/<slug>` (the overview page, milestone 5c).
- **Prominent hints after three failed attempts**: the hint button gets an accent ring and a
  polite "Stuck? Hints are free" line. Focus is not moved automatically (WCAG 3.2.2: no change of
  context the learner did not ask for).

### Workspace

- Step unlocking: a step is reachable when every practice step before it passes; Next (and
  Alt+Right) needs the current step's tasks to pass. Check runs the current (first unpassed) task
  with `runTask` on a hidden sandbox with `animate: false`, and also re-runs the preview.
- Passing the last task of a step moves focus to Next step and announces it. Finish (last step)
  needs every task passed, awards 200 XP and opens the finish screen (the learner's result,
  re-run large; XP for the project; concepts; three extensions; share link; back to the track).
- Reveal solution records a reveal for every unpassed task of the step (each then earns 5 XP),
  then opens Compare. Compare is the active file against the step's `filesAfter`, side by side
  with `@codemirror/merge`, and offers "Use the solution code" (undoable).
- Reset step restores the previous step's `filesAfter` (or `initialFiles`) after a confirmation,
  as an undoable edit. Saved code carries the current `stepId`; reopening restores both.
- Live preview: dom and canvas run 400 ms after the last change (`createDebouncedRunner`) and
  once when the saved code loads; Run / Ctrl+Enter run at once; Replay replays the pen. Projects
  persist the localStorage shim per `project:<slug>` through `RunHandlers.onStorage`.
- Shortcuts are handled on `window` unless the editor already handled the key; Alt+Left/Right is
  ignored in text inputs and, on macOS, inside the editor (Option+Arrow moves by word there).

### Deviations from the brief

- `app/dev/exercises` (outside the owned folders): a dev-only harness (404 in production unless
  `HOIST_DEV_HARNESS=1`) that plays a fixture lesson with order and choice exercises, because no
  real lesson uses them yet. Component tests cover them too.
- `tests/e2e/routes.spec.ts` now visits `/lessons/first-steps/printing` and
  `/projects/constellation-map/build`: the old sample slugs are 404s now that the pages are real.
- `app/globals.css` gained the reduced-motion rule and the `hoist-pass` animation (180 ms).
- `lib/settings/use-settings.ts` and `lib/progress/{store,activity}.ts` sit next to the owned files.
- The `?` shortcut list is bound in the workspace only; the lesson player has no steps to move
  between, and its editor shortcuts work as in the workspace.
