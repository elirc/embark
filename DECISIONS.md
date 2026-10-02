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

## Milestone 5c: landing page, skill map, track pages, catalogue, project overview

### Landing page

- **Tutorial tasks build on one file.** Task 1 starts from code that already draws a 60 px
  line, so the first edit visibly changes the canvas. Each later task starts from the previous
  reference solution. Checks are `helperCalls` only: an exact `move(100)` sequence;
  `countOf move >= 4` plus `drawsClosedShape [4]`; `color` then `move` and `width` then
  `move` in order. No new predicates were needed, and `lib/checker` belongs to another
  workstream.
- The tutorial records no XP or completions. It is a taster, not curriculum. Its place (tasks
  passed and code) is in `localStorage["hoist-landing-tutorial"]` behind try/catch.
- The editor mounts after that read (an effect, with a skeleton for one frame), because the
  editor reads `files` only when a file first opens.
- "Start your first project" goes to `firstProject(content)`: tracks by `order`, projects in
  track order. Today that is `constellation-map`. Featured projects are the first project of
  each track, then curriculum order, up to three; with two projects the grid shows two.
- Unit tests run the tutorial code in the Node `vm` test sandbox (real execution, recorded pen
  calls), not only in FakeSandbox. FakeSandbox pins the feedback wording.

### Progress reads (for milestone 6)

- `components/tracks/use-progress.ts` (`useProgressLookup`) calls `useProgress().load()` and
  builds a `ProgressLookup` from `completions`. All rings, ticks, catalogue status and Continue
  targets go through it, so an account-aware `useProgress` updates them all.
- Statuses: lesson done = `lesson:<track>/<lesson>`; started = any `exercise` or `quiz` under
  `<track>/<lesson>/` or `section` under `<track>/<lesson>#`. Project done = `project:<slug>`;
  started = any `task:<slug>/…`. Challenge done = `challenge:<id>`.
- The overview also reads `loadCode("project", slug)` for `stepId`. Next step: the saved step,
  or the step after it when it is a practice step whose tasks all pass. With no saved step, it
  is the first unfinished practice step if any task is done, else step 1. There is none when
  the project is complete. The button reads "Continue" when saved code or any task exists.
- `lib/content/queries.ts` is pure and never imports the store, so the key format stays
  private to `lib/progress`.

### Track pages and skill map

- One path per track: lessons in order, each project right after its last prerequisite lesson
  in the track, so constellation-map follows lesson 2 and recipe-card follows lesson 6. A
  project with no prerequisite in the track goes after the lessons. Challenges are listed
  separately, easy, then medium, then hard (no `order` field exists).
- Continue goes to the first item not done; started items count as not done. When nothing is
  done, or everything is done, it goes to the first item. The label is "Start: …" until
  anything is started.
- Challenge time estimates are fixed by difficulty (10, 15 and 25 minutes), because challenges
  carry no `minutes`. Track totals add lessons, projects and those estimates.
- Rings use `--hoist-success` on `--hoist-border`: success meets 3:1 for graphics, and the
  light accent would not.

### Placement quiz

- One or two questions per track 1 to 10 (two each for tracks 1 and 2). The recommendation is
  the first track with a missed question. "I'm not sure yet" and an unanswered question both
  count as a miss. A perfect score recommends track 10 and says every track is open. Lucky
  answers after the first miss do not count.
- Only track 1 is published. A recommendation for an unpublished track keeps its planned name,
  adds "That track is not published yet, so begin with <nearest earlier published track>", and
  links there.
- The quiz uses native radio inputs in a `fieldset` (arrow keys, focus moved to each question's
  heading), not Radix. Results are stored as `{track, correct, total, at, missId}`.

### Catalogue and overview

- **Access badges render only when `isBillingEnabled()`** ("Free" or "Pro"). When billing is
  off, everything is open, so no badge is shown, including "Free". Pages read the flag on the
  server and pass `billing` to components. Static pages read it at build time.
- Filters are client-side native selects (track, concept, status), not reflected in the URL.
- The overview preview runs the solution files when scrolled within 200 px of the viewport,
  with `animate: !reducedMotion` and a `preview:<slug>` storage key, so it never touches the
  learner's project shim. Replay uses the pen's replay, or re-runs when motion is reduced or
  the project is not a canvas project.
- OG image: `next/og` `ImageResponse`, 1200x630, light tokens. Fonts are Space Grotesk 700 and
  IBM Plex Sans 400, read from the `@fontsource` packages' `.woff` files, because satori cannot
  read woff2. If a file is missing, it falls back to the built-in font with a server warning.
  `generateStaticParams` prerenders one per project. The `og:image` tag comes from the file
  convention; the page adds `openGraph` (article, section, tags) and a large Twitter card.

### For milestone 11

- `lib/access/flags.ts`: `isBillingEnabled(env = process.env)`, exact `"true"` only. Usage:
  `app/page.tsx` (featured cards), `app/projects/page.tsx`, `app/projects/[project]/page.tsx`
  and `app/tracks/[track]/page.tsx`, all through `components/catalogue/AccessBadge.tsx`. The
  lock screen and entitlement are not built.

## Content tooling pass (after track 1)

Fixes for what the track 1 authors reported (M3, M5a, M5b notes above), without changing what
existing content means.

### Syntax errors in the browser's words

- The host still parses with acorn (line, column, and nothing runs). When acorn rejects a `.js`
  file, the sandbox (`Executor.engineSyntaxMessage`, `lib/runner/sandbox/executor.ts`) imports
  the learner's file as a blob module prefixed with `import "hoist-syntax-probe";` and reports
  the engine's `SyntaxError` message instead of acorn's. The engine parses a whole module before
  resolving its imports, so the parse error wins; if the code parses after all, the unresolvable
  bare specifier stops it before anything evaluates. Line and column stay acorn's. Falls back to
  acorn's wording on a non-SyntaxError, after 1.5 s, for HTML inline scripts, and for files that
  start with `#!`. No protocol change: the source comes from `request.files`.
- Verified in Chromium: `console.log("a" b)` -> "missing ) after argument list", an open quote
  -> "Invalid or unexpected token", `const x = ;` -> "Unexpected token ';'", two values side by
  side -> "Unexpected identifier 'y'", an unclosed block -> "Unexpected end of input" (console
  and dom modes). The Node test sandbox keeps acorn's wording.
- **Lesson text adjusted** (quoted strings only): `first-steps/reading-errors` (the
  `slices-each` prompt now quotes `SyntaxError: missing ) after argument list`; the
  `packing-list` comments say `Invalid or unexpected token`; section 2 says "Chrome says things
  like `missing ) after argument list` or `Invalid or unexpected token`") and
  `glossary/syntax-error.ts` (`Unterminated string constant` -> `missing ) after argument list`).
  The M5a note about "the runner's own parser" wording is superseded.
- `explain-error.ts`: patterns accept acorn's wordings too ("'return' outside of function",
  "Unsyntactic break", "Argument name clash", "Assigning to rvalue", "The keyword 'let' is
  reserved", "Unexpected keyword", "Cannot use keyword 'await' outside an async function",
  "Unexpected character", "Unterminated comment", "Identifier directly after number") and more
  engine wordings ("Unexpected EOF", "missing ] after element list", "illegal character").
  Patterns may read the highlighted source line: V8's catch-all "Invalid or unexpected token"
  becomes curly quotes, an unclosed comment, a name starting with a digit, or (default) an
  unclosed quote; "Unexpected reserved word" on a line with `await` is the async explanation.
  Three new pattern ids: `curly-quotes`, `unterminated-comment`, `number-before-name`.

### "Did you mean"

- Names come from the AST of every learner file (variables, functions, classes, parameters,
  imports, catch parameters), plus object keys, class members and assigned properties; a file
  that does not parse falls back to the old regular expressions. The kind of an obvious
  initialiser is recorded (`const name = "Ada"` is a string, `[...]` an array, `new Map()` a
  Map, `a * b` a number).
- `x.y is not a function`: well-known globals (`console`, `Math`, `JSON`, `Object`, `Array`,
  `Number`, `String`, `Promise`, `Date`, `localStorage`, `document`) offer only their own
  members; other targets offer members for their kind when known, otherwise the learner's
  properties plus string, array, number, Map and object methods. Console methods are never
  offered for other values (the reported `word()` -> "`warn`" bug). A plain call of a known
  value (`word()` where `word` is text) is explained as "holds text (a string), not a function".
- `Cannot read properties of undefined (reading 'y')` (V8, Firefox and Safari wordings): the
  undefined expression comes from the message or the highlighted line; when it is a property
  (`recipe.titel`) that the learner never wrote, the closest written property is suggested.
- Matching is case-insensitive Levenshtein with adjacent swaps counted as one edit (`lgo` ->
  `log`), at most 2 (1 for names of three letters or fewer).

### Output hints

- `closenessHint` no longer says "the punctuation differs" when only line breaks differ: "the
  text matches but the line breaks differ: expected 3 lines, found 1". It now separates
  blank lines, indentation, missing lines at the end or start and extra lines before or after
  the expected ones; punctuation is compared line by line. Expected line counts are the only
  part of the expected output it mentions (as before).

### `value` paths

- `name` grammar: `name ( .ident | .digits | [digits] | ["text"] | ['text'] )*`. Strings have
  `.length` and `[i]`, arrays `.length` and `[i]`, Maps and Sets `.size`, objects any own key,
  functions `.name`. Refs and cycles are followed across objects, arrays, Maps and Sets. A path
  that stops early says where ("`count` is 5, which has no `.length`"); an unparsable path is a
  validator error. `noHardcode` shares the lookup. No method calls in paths, by design.

### hoist/card

- Predicates `cardShows [fields, { any }?]` (last render, partial deep-equal, 1e-9 number
  tolerance, "(text, not a number)" and "(check the spaces at the start and end)" notes),
  `cardFieldMatches [field, pattern, flags?]` (against the text the card shows, using the
  helper's own `textFor`) and `cardRendered [min?]`. This replaces the M5b workaround of one
  whole-card `helperCalls` sequence per step; existing content was left as it is.
- Card heading and values use `white-space: pre-wrap`, so leading spaces and `\n` show. Trailing
  spaces still hang invisibly (CSS), which the docs say. Recorded calls are unchanged.

### Validator

- `checkInlineMarkdown` (lib/content/standards.ts, run with the reference pass): hints, task
  text, check messages and quiz/choice options are parsed with the player's inline Markdown
  grammar (`lib/mdx/inline.tsx`), not MDX: these strings are never compiled as MDX, and MDX
  would reject harmless text such as `a < b` or `{`. Code-like hints (the hint panel's
  `looksLikeCode`, mirrored as `hintLooksLikeCode` and kept in sync by a test) are skipped.
  Errors: unresolved internal links, links that are neither `/…` nor `http(s)` (they render as
  plain text), `] (` and unclosed `(`, unpaired backticks. The route rules moved into
  `internalRouteResolver` in `lib/content/references.ts` (exported, same rules) so MDX links
  and inline links agree.
- `checkCheckDefinitions`: `value`/`noHardcode` paths parse; card predicates have
  `helper: "hoist/card"` and well-formed args.
- `checkGlossaryCoverage` (standards pass, warnings only): prose (explain bodies and exercise
  prompts) that uses a glossary title when neither the lesson's list nor an earlier lesson's
  list (track order) has the term. Word titles match case-insensitively with plurals; lowercase
  code titles (`let`, `length`) only inside inline code; other code titles (`console.log`,
  `NaN`, `SyntaxError`, `Math`) exactly. Track 1 currently has 13 such warnings, several of them
  everyday uses ("type the value", "the number of"); they are left for the content owners.
- Fixture trees: `hint-link-dangling`, `option-link-relative`, `glossary-unlisted`.

### Read-only ranges (finding, `lib/editor` not changed)

- `readOnlyField` maps spans through the learner's edits, so a locked range moves while they
  type. But `CodeEditor.syncEffects` dispatches `setReadOnlyLines` with the authored line
  numbers whenever the view is created, the active file changes, or a setting, the read-only
  flag or the label changes, and a reload builds states from saved files with the authored
  numbers too. After a learner adds lines above a locked footer and switches files, changes a
  setting or reloads, the lock lands on the wrong lines (and project Format compares authored
  line numbers as well). So only headers can be locked; content/README.md says so. A fix would
  keep the mapped spans per file across `syncEffects` (re-applying authored lines only when the
  step changes) and store them with the saved files.

## Milestone 8: Challenges, playground, spaced review, reference, search

### Challenges

- **Daily pick**: `sortedIds[hash("hoist-daily:" + YYYY-MM-DD) mod n]`, hash = FNV-1a 32-bit
  followed by murmur3's `fmix32` (plain FNV leaves consecutive dates too close). Sorting makes
  the pick independent of load order; the learner's local date comes from
  `useSyncExternalStore` (null on the server, so the daily card is a skeleton until hydration).
  Adding challenges reshuffles future picks, which is acceptable.
- **Status**: solved = a `challenge` completion; in progress = a saved-code row for the
  challenge (the solver saves only after an edit); not started otherwise.
- **Filters live in the URL query** through a tiny `useSyncExternalStore` over
  `location.search` (`lib/challenges/url-query.ts`), so filtered lists can be linked (track pages
  can link `/challenges?track=<slug>`), survive reloads and need no setState-in-effect.
- **Run tests vs Submit**: Run calls `runChallenge` with `hiddenTests: []`; Submit runs all.
  Until solved, hidden tests show counts only, plus the first failing hidden test's _authored_
  label as a hint ("A hidden test failed: no words at all."), never its input. Unlabelled hidden
  tests get a generic edge-case nudge. After solving, hidden labels are listed.
- **XP** is `XP.challenge[difficulty]` through `useProgress.complete` (idempotent: a second
  submit awards nothing). The solution appears only after solving (SPEC 5.9), and on every
  later visit; there is no reveal-before-solving for challenges.
- **Visualize** gets the learner's code plus `console.log(<fn>(<first example args>))`, so the
  tracer has something to step through.

### Playground

- **Modes** shown as Console / Page / Canvas (runner `console` / `dom` / `canvas`). Switching
  mode keeps every file and adds the files the new mode needs (blank `index.html` linking
  `style.css` and `main.js`). Entry: `DEFAULT_ENTRY[mode]`, else the first `.html` / `.js`.
- **Mock data**: the fetch template keeps its fixtures in a `fixtures.json` file (an array of
  `FixtureSchema`), parsed on every run, because the share payload (`{ mode, files, helpers }`,
  lib/share, milestone 4) has no fixtures field. Invalid JSON or schema errors are shown as a
  sentence and the run proceeds with no fixtures. The runner ignores files nothing imports.
- **What opens**: a `#v1.…` fragment, else the device's working copy (`localStorage`
  `hoist-playground-draft`, try/catch), else the blank template. After the first edit of a
  shared program the fragment is removed (`replaceState`) so a reload keeps the edits instead of
  reopening the link. Share builds a fresh link from the current files and shows it in a
  read-only field as well as copying it (clipboard can be denied).
- **Snippets** are saved code rows with scope `snippet` and a `name`, so milestone 6's merge and
  sync carry them like other code. The mode is not a column, so it rides along as a reserved
  file `.playground.json` (`{"mode":"canvas"}`), never shown as a tab. Saving writes the device
  copy first (the dialog closes at once), then `PUT /api/code/snippet/<id>` with
  `{ files, name }` and a 10 s timeout; 401 (guest), 404/405 or a network error simply mean
  "on this device". Opening prefers the device copy, then `GET`. Delete removes the device copy
  and sends `DELETE` best-effort. The list reads the device (no list endpoint exists).

### Spaced review

- `lib/progress/review.ts` is milestone 6's. Milestone 8 briefly created a stand-in with the
  agreed signatures while it was missing; milestone 6's implementation replaced it before any
  milestone 8 code depended on details beyond the contract.
- **Cards join the deck** in `LessonPlayer`'s lesson-completion effect, right after the lesson
  completion is stored (quiz questions first, then predict exercises; `lessonCards()` in
  `components/review/session.ts`). Lessons completed before milestone 8 add no cards.
- **The page renders every possible card on the server** (quiz prompts and predict prompts as
  MDX) and the client picks the due ones; cards whose content no longer exists are skipped,
  not deleted.
- **Predict cards** reuse the lesson's grading (`runExercise` with a predict submission) but not
  `PredictExercise`, which records lesson progress (a right answer in review must not raise the
  lesson exercise's XP). Each answer goes to `answerCard`, which awards 2 XP per answered card
  (right or wrong) and streak credit; the summary shows answered × 2.
- **`?today=YYYY-MM-DD`** overrides the date on /review in development builds and when
  `HOIST_DEV_HARNESS=1` (the server page passes `allowTodayOverride`; production ignores the
  parameter). It only changes which cards are due and the scheduling base; XP and activity still
  land on the real day. The e2e test uses it to make tomorrow's cards due.

### Reference

- `/reference/[term]` resolves a glossary slug first, then a cheat sheet slug
  (`dynamicParams = false`, so anything else is a 404). A clash would hide the sheet; none
  exists, and the validator is the place to forbid it later.
- **Related terms** are terms that share a teaching lesson, most shared first, at most six.
- **Print stylesheet** (appended to `app/globals.css`): hides `body > header`, `body > footer`,
  the skip link and `[data-print-hide]`; resets the colour tokens to a light palette on white
  under `:root:not(#hoist-print)` (an id selector outranks both dark-theme blocks without
  touching the token blocks the contrast test parses); `[data-print-root]` pages print in one
  column without breaks inside code, tables and list items or after headings.

### Search

- Index fields `title`, `keywords` (concepts, headings, difficulty, track title, slug words) and
  `text` (summary, statement, pitch, definition, headings); boosts title 4, keywords 2; prefix
  search; fuzzy 0.2 only for terms longer than 4 characters ("let" must not match "net");
  `combineWith: "AND"`; a tokenizer that splits on hyphens and punctuation so
  "template-literal", "console.log" and "template literal" meet.
- Only `type`, `title`, `excerpt`, `meta`, `href` are stored. The index is fetched from
  `/search-index.json` on the first open and cached for the page; a failed load can be retried.
- The palette is a WAI-ARIA combobox: focus stays in the input, the active option is
  `aria-activedescendant`, options sit in labelled groups. Enter on a recent search fills the
  query instead of navigating. A query is stored as recent only when a result is opened.
- `build:search` also runs in `predev` and `pretest:e2e` so development servers and e2e runs
  have an index (the file is git-ignored).

### Shared files touched (targeted edits)

- `package.json`: `remark-gfm` dependency; `build:search` in `predev` and `pretest:e2e`.
- `lib/mdx/render.tsx` (adds `remarkGfm` before the glossary plugin) and
  `lib/mdx/components.tsx` (table, th, td). Needed because the cheat sheet and challenge
  statements use pipe tables, which rendered as raw text.
- `components/lessons/LessonPlayer.tsx`: the completion effect also calls `addCardsForLesson`.
- `tests/e2e/routes.spec.ts`: `/challenges/sample-challenge` (now a 404 by design) became
  `/challenges/shout`, and `/reference/first-steps` was added.
- `app/globals.css`: print block appended.

## Milestone 6: Progress and accounts

### Sessions and passwords

- **Server-side sessions.** A random 256-bit token (base64url) lives only in the `hoist_session`
  cookie (httpOnly, SameSite=Lax, Path=/, Secure when `NODE_ENV=production`; Chrome accepts
  Secure cookies on `http://localhost`, so `next start` still works locally). The `sessions` row
  is keyed by the token's SHA-256. Sessions last 30 days and slide: a request in the second half
  of a session's life extends it to 30 days from that request and re-sends the cookie (every
  authenticated route handler does this through `withSession`). Expired rows are deleted when
  seen and when the same user logs in again.
- **Ending sessions.** Changing the password ends every session of the user and gives the
  current device a fresh one; a password reset and deleting the account end all of them.
- **Constant time.** Session and reset tokens are looked up by the SHA-256 of the presented
  value, so the secret is never compared character by character with attacker input (timing
  only reveals hash prefixes, which are useless without a preimage). `safeEqual`
  (`timingSafeEqual`) is available for any future direct comparison. Unknown emails at log-in
  still run an argon2 verification against a dummy hash, so log-in time does not reveal
  whether an account exists.
- **argon2id** with OWASP's baseline (19 MiB, 2 passes, 1 lane) through `argon2`.
- **Password rules.** At least 10 and at most 200 characters, not on the bundled list
  (`lib/auth/common-passwords.ts`, about 630 entries compared case-insensitively, plus "one
  character repeated"), not the email, its local part or the display name. Passwords are never
  trimmed, logged or returned.
- **Sign-up reveals taken emails** (409 `email_taken`): unavoidable for a useful sign-up form
  and accepted; the password-reset request never reveals anything (always 200, same body).

### Request checks

- **CSRF**: every POST/PUT/PATCH/DELETE route requires an `Origin` header whose scheme and host
  equal the site's (`HOIST_PUBLIC_URL` when set, else the request's own scheme + Host). A
  missing or `null` Origin is refused (403 `forbidden_origin`); every current browser sends
  Origin on these methods. Together with SameSite=Lax this blocks cross-site form posts and
  fetches.
- **Rate limiting**: an in-memory token bucket per (route, client IP) in `lib/auth/rate-limit.ts`.
  Rules: log-in 10 then one per 30 s; sign-up 5 then one per 2 min; reset request 5 then one
  per 5 min; reset confirm, password change and account deletion 10 then one per 30 s. Empty
  bucket: 429 `rate_limited` with `Retry-After`. **Multi-instance limit**: buckets live in one
  process's memory, so N instances allow N times the rate and a restart forgets them; a
  multi-instance deployment needs a shared store (Redis or the database) behind the same
  `RateLimiter` interface. The client IP is the first `X-Forwarded-For` entry, then
  `X-Real-IP`; a deployment must sit behind a proxy that overwrites these headers, otherwise
  clients choose their own bucket. End-to-end tests rely on this to give each browser context
  its own bucket.
- **Errors** are always `{ error: { code, message, fields? } }`; codes: `bad_request`,
  `validation`, `unauthorized`, `forbidden_origin`, `rate_limited`, `not_found`, `email_taken`,
  `invalid_credentials`, `weak_password`, `invalid_token`, `payload_too_large`. Bodies are read
  as text with a size cap (16 KiB, 4 MiB for code, 8 MiB for sync) before JSON parsing.
- **Redirects**: `?redirect=` must be a same-origin relative path (`/x`, not `//x`, `/\x`,
  control characters or an absolute URL) and never `/login` or `/signup`; otherwise
  `/dashboard`.

### Password reset and mail

- `POST /api/auth/reset-request` creates a token (SHA-256 stored, one hour, single use) and
  sends `${origin}/login/reset?token=…` through `getMailer()`. The origin is
  `HOIST_PUBLIC_URL` when set; **production must set it**, or the link would follow the
  request's Host header (host-header poisoning).
- `ConsoleMailer` prints the message in development and test. Production uses `NullMailer`
  (logs that a message was dropped, never the link) unless `HOIST_MAILER=console`; a real
  provider implements `Mailer` and is installed with `setMailer`.
- The Playwright `webServer` output is not readable from tests (and a reused server's never
  is), so development keeps the last message per recipient in memory and
  `GET /api/dev/outbox?to=` returns it. It is a 404 in production unless
  `HOIST_DEV_HARNESS=1`, like the `/dev/*` harnesses. **Never set `HOIST_DEV_HARNESS=1` on a
  public deployment**: the outbox would hand out reset links.
- Reset confirm checks the new password before using up the token, then marks every other
  unused token of the user as used.

### Data model (additive migration `drizzle/0001_progress_sync.sql`)

- `review_cards` + `lesson_id`, `kind`, `last_reviewed_at`; `saved_code` + `file_updated_at`
  (JSON per-file times); `activity_days` + `items` (completions that count for the streak) and
  `sources` (per-device counters, JSON); new table `reveals` (M4's guest `reveal:` rows, which a
  completion on another device must still see). `completions.item_type` also allows `section`
  and `review` (TypeScript enum only; SQLite has no CHECK). `users.settings` holds the
  `lib/settings` shape plus `updatedAt`.
- Guest store keys added: `meta:owner` (account id the data belongs to), `review:<cardId>`,
  `achievement:<id>`. The sync queue is a separate IndexedDB database, `hoist-sync`/`queue`.

### Merge rules (`lib/progress/merge.ts`)

The same function merges a guest snapshot into an account, every sync batch on the server and a
device's pull. It is commutative, associative and idempotent (property tests over 300 seeded
random snapshots), so retries, replays and the order devices sync in never change the result.

- Completions: union; highest XP; `solutionRevealed` = OR of both copies and of any reveal row
  for the item (M4's `reveal:` rows folded in); earliest `completedAt`.
- Reveals: union, earliest time.
- Saved code: per file, the newer `fileUpdatedAt` (a file without one uses the row's
  `updatedAt`); ties go to the longer text, then the lexicographically greater text. Files are
  never deleted by a merge. `stepId` and `name` come from the copy with the newer `updatedAt`
  (ties: the greater value). The "newer copy even if it has none" rule is what keeps it
  associative (the property test caught the first version, which fell back to the older
  copy's value). `PUT /api/code` treats a missing `stepId`/`name` as "unchanged".
- Activity: "summed per day, capped" and idempotent at once needs per-device counters: each row
  keeps `sources[deviceId] = { minutes, xp, items }`; a merge takes the larger counter per
  device and the totals are the sums (minutes capped at 1,440 a day). The device id is the
  guest store's local user id. A row from before milestone 6 counts as one device, `_`, or
  as this device when the device itself reads it.
- Review cards: **deviation from the brief** ("keep the higher box with later due date"): the
  copy answered most recently (`lastReviewedAt`) wins; only copies answered at the same time
  (or never) compare by higher box, then later due day. With "higher box wins", a wrong
  answer (box 1) on one device would be undone by an older box 4 on the server, and pulls
  during a pending upload would resurrect it.
- Achievements: union, earliest `earnedAt`.

### Sync protocol

- Events are state-based, not deltas: a completion, a reveal, a whole saved-code row with
  per-file times, a delete with its time (drops the row unless it was saved again later), a
  device's absolute counters for a day, a whole review card, an achievement, the settings
  with their edit time. Applying one twice, or out of order, changes nothing, so the queue
  needs no server-side table of processed ids; event ids exist so the client deletes exactly
  what the server acknowledged. Before sending, a batch drops events superseded by a later one
  for the same key (activity per day and device, code per row, settings).
- Client (`lib/progress/sync.ts`): the IndexedDB store stays what the UI reads, for guests and
  signed-in learners alike, so M4's hooks are unchanged. `subscribeLocalChanges` (new in
  `local.ts`) announces every write that changed something; while signed in each becomes a
  queued event, flushed one second after the last change (batches of 200, in order), on
  `online`, and with `keepalive` when the tab is hidden. Failures back off from 1 s to 60 s;
  a 400 drops the batch (it can never succeed); a 401 stops sync.
- **Log-in / sign-up / page load while signed in** (`signInMerge`): a guest store (no owner) is
  sent as a snapshot; the same account's store sends only its queue; another account's
  leftovers are wiped first, never merged. The server's merged state is merged once more with
  whatever the device wrote meanwhile and replaces the device rows. Changes made while the
  request is out are queued by a temporary listener.
- **Read gate**: on a signed-in page load the header boots the account and pulls; reads from
  the store wait for that (at most 4 s) so a page never shows, and then autosaves over, code
  older than the account's. Guests are released after one IndexedDB read.
- **Log-out and deletion** clear the device copy (progress, code, shim storage, queue, owner
  and the device id), so the next person starts as a fresh guest. A guest page load that finds
  an owner but no session does the same. Settings stay on the device.
- **Server trust of local days** (SPEC 5.15): an activity event's day must be within one day
  of the UTC day of the event's own time, and that time no more than 10 minutes in the future;
  snapshot days may not be later than tomorrow (UTC). Other rows are dropped. The client's
  clock is otherwise trusted: it can only flatter its own streak.

### Streaks, levels, goals, achievements

- **Streak day**: at least one new completion of a task, exercise, quiz answer, challenge,
  review card, lesson or project on the learner's local day (`ActivityDay.items > 0`; M4 rows
  without `items` count when they earned XP). Explain sections and minutes alone do not count.
- **Freezes** are derived, not stored: walking the counted days, every 7th day of a running
  streak earns one (max 2); a missed day before today uses one (the streak survives without
  growing) or resets the streak; today never breaks it. Every device and the server compute
  the same streak from the same days, so there is no streak state to sync.
- **Level curve**: level n needs `50·n·(n−1)` XP in total (100, 300, 600, 1,000 ... each level
  100 XP more than the last); `levelFor(xp)` returns level and progress. Table in
  `lib/progress/levels.ts`.
- **Daily goal** uses M4's active minutes unchanged.
- **Achievements**: 25 pure predicates over the progress rows and a content index (tracks,
  lessons, projects, challenge difficulty). Evaluated by the dashboard (recorded locally,
  synced) and by the server on every sync (returned as `earned`). "Used a hint 10 times without
  revealing" is not included: hint use is not recorded anywhere; "Clean sheet" and "Built it
  yourself" use reveals instead. No time-of-day achievements.
- **Review XP**: every answer, right or wrong, is a `review` completion `<cardId>@<day>` worth
  2 XP (a card is due at most once a day), which also counts the day for the streak.

### Settings sync

- Whole-object "newer edit wins". The device keeps the time of its last edit in
  `localStorage["hoist-settings-updated-at"]` (set by any `writeSettings` or theme change while
  the sync engine listens); the account keeps `users.settings.updatedAt`. On log-in the device
  sends its settings and time; the server keeps the newer copy and returns it; the device
  applies it when it is newer than its own edit. Later edits sync as `settings` events. A
  device that never edited (time 0) always takes the account's settings; a new account takes
  the guest device's.

### Certificates

- Issued after each sync for every track (non-draft, at least one item) whose lessons and
  projects are all complete; one per (user, track). Public id: 10 characters of lower-case
  RFC 4648 base32 from `crypto.randomBytes` (50 bits). `GET /api/certificates/[id]` returns
  `{ id, displayName, trackTitle, issuedAt }` or 404; ids that do not match the format are 404
  before any query.

### UI

- `/dashboard` and `/settings` are static pages; the curriculum outline (titles, order,
  challenge difficulty) is passed as a prop from the server, and progress is read in the
  browser, for guests and users alike.
- The header's account area (`components/auth/AuthLinks.tsx`) is invisible (not removed) until
  the session is known, so a signed-in learner never sees "Log in" flash; it also boots sync.
- Server errors are shown next to their fields when they name one, otherwise above the form.
- Auth forms expose `data-hydrated` so end-to-end tests never type before React attaches.

### Deviations and notes

- Review-card merge rule (above).
- `lib/progress/review.ts` replaced M8's stand-in with the same signatures.
- `tests/unit/progress-local-store.test.ts` (M4): the activity row assertion now expects the
  milestone 6 fields (`items`, `sources`).
- Header: only the auth region of `SiteHeader.tsx` and `MobileMenu.tsx` changed (now
  `AuthLinks` / `MobileAuthLinks`); `playwright.config.ts` gained `webServer.env.HOIST_DB_PATH`
  (`data/e2e.db`), which only applies when Playwright starts the server itself.
- The localStorage shim contents (`storage:` rows) stay on the device; they are not synced.

## Milestone 7: Step-through visualizer

### Instrumentation (`lib/tracer/instrument.ts`)

- **Splice, never regenerate**, like the loop guard: acorn finds the positions, short snippets
  without newlines are inserted through the runner's `SourceEditor`, so line numbers are the
  learner's and error columns still map back. Instrumentation is a `LinkOptions.transform` that
  the linker runs before the loop guard, only when `RunRequest.trace` is true.
- **One step per statement**, inserted as `__hoist$tr.s(F,line,col);` before each statement
  (function declarations, imports and bare blocks excluded). Statements in non-list positions
  (`if (x) y();`, loop bodies) get braces. Loop bodies also get a step at the loop's own line on
  every iteration, so the loop variable's new value shows before the body runs. No step is put
  between a label and its loop.
- **Scopes as live getter frames.** Each module, function call and block that declares
  `let`/`const`/`class`/`function` names (plus `for (let …)` heads and `catch` parameters)
  creates a frame object holding `[()=>a, ()=>b]` getters and a pointer to the frame variable of
  its _lexical_ parent. Reading the getters at each step gives current values; a binding in its
  temporal dead zone throws and is left out until declared. Because parents are lexical, a
  closure's captured variables appear under the function that created them (the counter's
  `count` under `makeCounter`), as SPEC 5.11 asks. Imports from `hoist/*` are not listed.
- **Call stack** from function bodies wrapped as
  `const F=T.fn(...);try{T.c(F,names,getters); BODY ;T.e(F)}finally{T.x(F)}`: `fn` pushes, `c`
  records the "call" step (after parameters are bound), `return x` becomes
  `return T.r(F,line, x)` (the "return" step with its value), `e` marks falling off the end and
  `x` records that implicit return and pops (also when an exception leaves). The getters are
  created inside the `try` so they see the body's block-scoped names. Concise arrows become
  blocks that `return` through the recorder. Wrapping a body in `try` would make
  `function g(){} var g` (or two declarations of one function) a syntax error, so such functions
  are instrumented without `try`; the recorder then repairs the stack at the next step (an
  activation found lower in the stack pops everything above it).
- Anonymous callbacks are named after their receiver ("then callback", "setTimeout callback",
  "forEach callback"); methods are `Class.method`, constructors `Class (constructor)`.
- Known differences in traced runs only: `Function.prototype.toString` shows instrumented
  source; lexical declarations directly in `switch` cases are not listed (no frame is created
  there). Program output, values and errors are unchanged (33-snippet equivalence test).

### Async approach (event loop view)

- **`await` is instrumented, promises are patched.** `await x` becomes
  `T.ar(F, await T.aw(F,line, x))`: `aw` schedules "rest of f() after await" as a microtask,
  pops the frame and ends the running continuation; `ar` starts the continuation on an empty
  stack. Instrumenting is more robust than wrapping `Promise`: `await` on a native promise never
  calls `then`, and replacing the global `Promise` would change `await`'s timing (it checks the
  intrinsic constructor). `yield` uses `yd`/`yr` (pop, then push back onto the caller's stack).
- Inside the sandbox (traced runs only) `setTimeout`/`setInterval`/`clear*`, `queueMicrotask`,
  `Promise.prototype.then` (so `catch`), `finally`, `Promise.resolve` and `Promise.reject` are
  wrapped. Callbacks are wrapped in functions that log start/end and call through; missing
  `then` handlers become the identity/thrower functions the specification defines, so behaviour
  is unchanged. Calls are logged only when the learner's code made them: the executor parses the
  stack (the first module frame must be a learner module) and also returns the call-site line,
  so the runtime's and the helpers' own promise plumbing never appears.
- **Enqueue timing.** A reaction is enqueued when its promise is known to settle: at once for
  `Promise.resolve`/`reject` results and other settled promises, and for promises returned by
  `then` when the callback before them returns a non-thenable (checked through property
  descriptors, never calling a getter). The settling of promises the tracer cannot observe
  (async function results, `fetch`, `new Promise`) is unknown: those reactions show as "waiting
  for its promise" and are enqueued as they start. A timer is enqueued when it fires; the view
  lists 0 ms timers as "ready" in the task queue and longer ones as counting down, in due order.
- **"Call stack empty" ticks** are steps too (`event: "idle"`), recorded when a task or microtask
  ends with nothing on the stack, so the replay can stop between tasks and the log can say what
  the event loop does next (run the next microtask, move on to the task queue, or nothing left).
  A synchronous program ends with one idle step showing the final globals.
- The visualizer records with `fakeClock: true`: timers fire instantly in the same order, so
  async examples record in a moment.

### Heap identity and size caps

- Objects get ids from a `WeakMap<object, id>` that lives for the run, so one object keeps one
  id at every step (two variables, same id, two arrows to one box). After each step the heap
  reachable from that step's variables (and return value) is walked breadth first, and an object
  gets a new **version** only when its shallow contents changed (JSON signature). The memory
  view asks for `heapAt(step)`, the latest version per id; `mutatedAtStep` is that version's
  step, so a mutated box pulses once.
- Nothing runs learner code while recording: properties are read through descriptors (getters
  are shown as "getter"), maps and sets through built-ins captured before the program ran.
- Caps: 2,000 steps (then `capped: true`, a notice, and every hook only passes values through),
  strings 120 characters, 40 items or entries per object, 60 variables per scope, 120 heap
  objects walked per step, 40,000 heap versions, 40 call-stack frames per step (innermost kept,
  the rest counted), 6,000 event-loop events; batches of 200 steps. Full scopes are stored per
  step (they are small: the lexical chain, not every frame); the heap is stored as diffs.
- An uncaught error records a final "throw" step on the error's line (the executor reports it
  to the recorder) and stops recording; the recording's `error` says where.

### Protocol (additive, `lib/runner`)

- `GLOBALS.trace = "__hoist$tr"`; `LinkOptions.transform` on `linkProgram`; `prepareRun` accepts
  `trace`.
- Sandbox to host message `trace { runId, batch: { steps, heap, tasks, loop, final? } }`,
  validated by `TraceBatchSchema` (`lib/tracer/schema.ts`). The last batch carries `final` and
  is posted before `done`. `RunResult.trace?: TraceRecording` is added by the host (also on
  timeouts, with `complete: false`).
- Executor: `installTracer` when `request.trace`, `tracer.error()` from `addError`,
  `tracer.finish()` before `done`, and `learnerCaller()` (stack-based call-site lookup).

### Visualizer UI

- **Current line** reuses the error-line decoration with `kind: "trace"` (additive in
  `lib/editor/error-line.ts`, `CodeEditor`, `theme.ts`): a neutral tint with an accent bar and a
  "▶" marker. An accent-tinted background failed axe contrast for accent-hued syntax colours in
  dark mode. The error step uses the real error style (the only red). Trace highlights scroll
  only inside the editor, never the page, because playback moves them several times a second.
- Layout: controls, a one-line description of the step, then code and console on the left and
  variables, call stack and tabs (Memory, Event loop) on the right; one column below `lg`
  (everything stacks at 360 px). The event-loop tab is shown (and selected) only when the
  recording has async work.
- Changed values get a static accent mark plus "(changed)" for screen readers; the flash and the
  box pulse last `--hoist-duration-base` (180 ms, SPEC 8) and are off under reduced motion. The
  keyframes live in a React-hoisted `<style>` owned by the component.
- Keyboard handling sits on the visualizer group and leaves the code editor, selects, tabs and
  the slider their own arrow keys; Space on a button activates the button. The dialog moves
  focus into the visualizer (so the keys work at once) and back to the opener on close.
- Live region: announced 300 ms after a manual move; while playing, at most every 3 s.
- `VisualizeButton` snapshots the files when clicked (the learner's edited example).
- **Landing demo**: the real compact visualizer on the loop example, recorded only when it
  scrolls into view (no sandbox during page load); static code is rendered until then.

### Deviations from the brief

- `tests/e2e/lesson-mouse.spec.ts` (milestone 4) asserted the old Visualize link to the
  playground; it now opens and closes the visualizer dialog instead.
- `lib/editor/{error-line.ts,CodeEditor.tsx,theme.ts}` gained the additive `kind: "trace"`
  option (outside the owned folders, as "reuse the error-line decoration API generically"
  implies).
- The executor's `learnerCaller` treats non-`blob:` frames as runtime frames (the runtime is one
  bundle in the browser; in unit tests its files are separate).

## Milestone 9 — track 2 lessons 1–5

- `hoist/card` appears once before track 4 (`switch-and-conditional/locker-card`): the
  `render({ title: ..., status: lockerStatus })` line is scaffold, and the prompt says the curly
  brackets list the card's fields. The learner only writes the `const`. The variable is not
  called `status` or `name`, which are also properties of `window`.
- Lessons on decisions cannot use `call` checks (learners write no functions yet), so each
  code exercise pairs a `value` or `output` check with `noHardcode` on the input variable. The
  input's starting value is picked so that the checker's mutation (`n -> 2n + 1`,
  `"x" -> "xQ"`, flipped booleans) moves it into a different branch; `structure` checks (`if`,
  `else`, `switch`, `?:`, `===`, `!==`) are used only where the task names the construct.

## Milestone 9 — track 2 projects

- **Crossing signal mode: canvas + `hoist/grid` as a timetable, driven by a counter, no fake
  clock.** Timers need callbacks (functions, track 3) and would show only the final frame
  anyway, so a `while` loop over `tick` is the clock and the grid draws one column per tick
  (rows: red, amber, green lamp, walk sign; unlit = `dimgray`). Every task then changes a
  visible pattern that `gridHasPattern` can check exactly; dom mode and `hoist/pen` lamps would
  have shown only the last state. `fakeClock` is not set because nothing reads time.
- **Two tasks in one step on one grid**: a task whose picture changes again later in the same
  step checks a prefix of the timetable (`gridHasPattern` only compares the columns given) or
  uses `#` (any colour) for cells the next task recolours, so the step's `filesAfter` passes
  both (pixel-quilt diagonals, crossing-signal go/ready and stop/flashing).
- **Dice race**: `seed: 8` with the die taught as `Math.floor(Math.random() * 6) + 1`, rolled
  Red then Blue. The seed was picked (mulberry32, `lib/runner/sandbox/random.ts`) so that Blue
  leads until Red lands exactly on the finish, and without `break` Blue still moves in the last
  round without crossing: the `break` task and a wrong `||` loop condition both change the
  lanes visibly. Positions stay inside the 22-column grid for any rolls, so the unseeded
  "what you are building" example never throws. Two runners, not three: without arrays or
  functions each runner is copied code, and the recap points at functions (track 3).
- Pattern rows are built in `project.ts` with small TypeScript helpers (`quilt(rule)`) or
  written out as strings; learner code uses no arrays or functions.

## Milestone 9 — track 3 projects

- **Password strength: dom mode, with stubs.** A real input, meter and rule list make the
  project feel like the thing it models, and the brief's `input`-event `dom` check proves the
  page reacts. Learners have not met the DOM, so `index.html` is locked whole and `main.js`
  lines 1–34 (constants `MIN_LENGTH`, `DIGITS`, `CAPITALS`, `SYMBOLS`, `mark`, `show`, the
  listener) are a locked header. `show` calls the learner's functions, so the starting file
  declares each one as a **placeholder** (`return false;`, `return 0;`, `return "";`): the page
  runs from the first step, function hoisting lets the header call functions declared below it,
  and every task fails on its starting files. The only footer is an unlocked `show();` call.
  The input starts as `Sunflower7` (3 of 4 rules) so ticks, meter and tip change on Run as well
  as while typing. The input is `type="text"` on purpose, said in the prose. Learners also add
  their own `containsAny` and `hasBannedWord`.
- **Bill splitter: amounts and rows apart.** The card's `render({...})` is scaffold (objects are
  track 4). The middle has number variables (`food`, `withTax`, ...) and separate row variables
  (`foodRow = food`); `formatMoney` is applied only to rows, so later sums never see text. The
  default-parameter task is made visible with a console line (`Each of 4 pays $10.12`), since
  a default that reproduces an existing row would change nothing on screen.
- **Fractal tree: length base case first, then depth.** "Make branch call itself" cannot ship
  without a base case (a stack overflow fails every check), so that task adds `length < 10`
  together with the recursive calls; the next task swaps it for a `depth` counter (6 levels
  become 7, an exact `countOf move 254`). Returns to the start use `penUp(); move(-length);
  penDown();` so a thin twig never repaints the thick branch below it. The angle parameter is
  proved by a second call with a different angle (a bush at (150, -180), angle 40), checked by
  `turn(-40)`/`turn(80)` sequences.

## Milestone 9 — track 5 projects (colour-mixer, todo-list)

- **Persistence is checked with `call` checks that follow a `dom` check.** No check reads
  `RunResult.storage`, and project checks run with empty storage, so a reload cannot be
  replayed. `runDomEvents` re-runs only when the base run is dirty, and `callFn` reuses a dirty
  base, so within one task a `dom` check with events (add, tick) followed by
  `call loadItems` reads what the page saved during those events. Restore-on-load is proved by
  `call saveItems([...])`, `call start`, then `call visibleItems` (the learner's own functions;
  `start()` loads `state.items` and renders, and is the file's last line). Check order inside
  `save-on-change` matters and is commented by its messages.
- **`readOnly`**: `index.html` whole plus a `main.js` header (title comment; for todo-list also
  `STORAGE_KEY` and the element constants). The colour mixer's first task has learners select
  elements themselves; the to-do list hands them over so the project is about state.
- **Properties vs attributes**: dom checks read a snapshot of attributes, so setting
  `input.value` or `checkbox.checked` is not observable. Checks use what those changes cause
  (labels, swatch style, the `done` class, `#error` text) instead.

## Content tooling pass 2

Additive tooling for authors writing tracks 4 and 5 in parallel. Developed in new modules with
unit tests first; existing files got small final edits, and the validator stayed usable
throughout (the new script was built as a copy, tested, then moved into place in one step).

### `validate:content --only <prefix,...>` (`lib/content/scope.ts`)

- The whole tree still loads, so references resolve against everyone's work. Issues are kept
  only when their file (relative to `content/`) starts with a prefix; matching is a plain string
  prefix (`tracks/the-dom` also covers its track file, lessons, projects and challenges). A
  leading `content/` or `./` and backslashes are accepted. `--only=a,b` works too.
- Issues that belong to no content file (`(execution)`, `(curriculum)`, the stale-registry
  error) are always reported: they are about the run, not about someone else's item.
- "Not found" downgrade: an error whose message is a missing lesson, project, track or glossary
  term, or an internal link that does not resolve (references and inline Markdown), is mapped to
  the content path(s) where its target would live (`/reference/x` -> `glossary/x.ts` or
  `cheatsheets/x.ts`; a project or challenge of unknown track -> one candidate per track, plus
  tracks named in the prefixes). If no candidate is in scope it becomes a warning ending in
  "(outside --only scope)". Links are included although the brief said "not found", because a
  hint linking `/reference/<term>` that another author is writing is the commonest case.
  Messages are matched by regular expression rather than adding a structured target to
  `ContentIssue`, to leave `references.ts`/`standards.ts` untouched; `validator-scope.test.ts`
  runs the real reference checks on fixtures, so a reworded message fails a test.
- Execution: `runExecutionChecks` takes an optional `{ only }` predicate and runs only lessons,
  projects, challenges and terms whose source file it accepts (`restrictContent`). The script
  uses the same restriction to decide whether to start a browser at all.
- The summary table still covers the whole tree; the exit code counts in-scope errors only. The
  script prints the prefixes, any prefix that matches no file (likely a typo), and how many
  issues were hidden.

### `structure` construct `functionCall`

- `{ is: "functionCall", name, minCount? }` matches a `CallExpression` whose callee is the
  Identifier `name` (so `name?.()` too), never member calls (`methodCall` covers those).
  `minCount` (integer >= 1, default 1): `contains` passes with at least that many calls, `lacks`
  with fewer. The walker no longer stops at the first hit when more are needed. With
  `minCount > 1` the Found clause states the count ("1 call to `greet()` inside `shout`");
  with the default the messages match the other constructs. Schema change is additive.

### `npm run glossary:check` (`lib/content/glossary-report.ts`, `scripts/glossary-check.ts`)

- Read-only: never writes the registry, always exits 0 (unless it crashes). Lists glossary slugs
  referenced from lesson `glossary` lists or `/reference/<slug>` links in MDX and inline text
  (hints, task text, check messages, quiz options) with no term file (cheat sheet slugs are not
  reported), and terms whose `lessons` name a missing lesson, noting when the lesson file exists
  but does not load yet.

### Docs

- content/README.md: `--only` and `glossary:check` under "What the validator runs";
  `functionCall` in the check table and details; "Order puzzles" pattern (unique lines,
  sparing distractors, `checkIndent` indentation). lib/checker/README.md: a "`structure`
  constructs" section.

## Milestone 9 — track 5 lessons 1–5

- **Order puzzles in dom mode carry no checks.** `runExercise` writes the assembled lines to the
  entry file, which is `index.html` in dom mode, so a puzzle of `main.js` lines cannot run
  against a page. `creating-and-removing/add-a-guest` is graded by its five accepted orders
  alone; its `wrongOrder` uses `list` before it is declared.
- **No exercise relies on the script tag being in the page.** The runner removes executable
  `<script>` tags from the snapshot, while a real browser keeps them as the body's last child.
  Exercises navigate from `document.body.children[i]` with small `i`, or inside a list, and
  never use the body's `children.length` or `lastElementChild`.
- **Glossary slugs** `html-element` (title "HTML element") and `dom-node` ("DOM node") keep the
  plain words free for array elements (track 4) and list nodes (track 10). Code-like titles
  (`document`, `textContent`, `dataset`, `append`) only match inline code in the coverage check.
- `href="/..."` anywhere in prose or a glossary definition is read as an internal link by the
  link checker, even inside inline code, so examples in prose use relative file names
  (`href="map.html"`).

## Milestone 9 — track 4 projects

- **hoist/chart has no predicates and draws one series.** `helperCalls` `sequence` args are
  compared exactly (data and options), so chart tasks check the reshaped data with `value`
  (paths into it first, then the whole array) and the chart call with an exact `sequence` only
  when the task text spells out the call and its options; a task that only says "draw it" uses
  `countOf` or no chart check. The "multi-series" finale of `rainfall-chart` is one bar series
  that interleaves two cities (`Q1 N`, `Q1 S`, …; 8 bars so every label fits a 400 px stage),
  with the legend in `xLabel`; "compare two cities" is a line of their monthly difference.
  Candidates for `lib/`: a `chartShows [data?, options?]` predicate with partial option match,
  and a `series` option for several lines or grouped bars.
- **Card and chart together use dom mode.** In canvas mode the card overlay covers the chart,
  so `stock-room-report` is a dom project whose locked `index.html` only lays the body out as a
  wrapping flex row; the card (`render`) and the helper's own 400 x 400 canvas (first `bar`)
  sit side by side, or stacked in a narrow preview. Learners never edit the page.
- **Rainfall draws a chart per section.** Each section adds a chart call below the last, and
  only the last chart shows (the "what you are building" step says so and how to see earlier
  ones). Section comments `// 1.` to `// 6.` are scaffold, so learners know where code goes.
- **Mutation is part of the playlist checks.** Changing functions take the list and return it,
  so `call` checks can test them on fresh lists; reading functions are checked for not
  reordering `playlist` (sorting in place is the plausible wrong answer).
- After files are generated from cumulative stages by a throwaway script (not committed), so
  every `after/<step>/` and `solution/` stay consistent.

## Milestone 9 — track 4 lessons 7–11

- **Deep copy before spread.** `nested-data` needs an independent copy for the references
  example before spread is taught, so it introduces `structuredClone` as the deep copy;
  `destructuring-and-spread` then teaches spread as a shallow copy and points back to it, and
  `json` compares the JSON round trip with it (Dates, Maps and Sets survive only
  `structuredClone`).
- **`this` kept light**: one sentence ("the object the method was called on"), methods in
  shorthand only, "not as arrow functions"; track 7 should extend glossary term `this`.
- **Glossary titles chosen for the coverage check**: `key` is titled "Object key" and `this`
  "this keyword", because "key" and a code-span `this` occur in earlier lessons in their
  everyday sense. Map and Set use slugs `map-collection` / `set-collection` (titles "Map" and
  "Set") so `/reference/map` stays free and never collides with the array `map` method. The
  "Set" title still matches the code span `Set` in `first-steps/what-is-a-program`
  ("Ready, Set, Go!"): one warning in that lesson, everyday sense, left as it is.
- No `try`/`catch` (not taught before track 4): JSON parse errors are shown in prose, a
  predict-choose exercise whose answer includes the `SyntaxError` line, and a fix exercise.

## Milestone 9 — track 5 lessons 6–10

- **dom checks read a snapshot of the HTML**, so properties that do not reflect to attributes
  (`input.value`, `checkbox.checked`) are invisible to them. Form exercises check what the code
  shows (text, list items) and `disabled` (which does reflect: `#join[disabled]` with
  `exists: false` means "enabled"). Clearing a box after submit is taught but not checked.
- **"Not yet at the end" for animations**: `#box[style*="200px"]` with `exists: false` after
  `wait 32` catches a jump, and a computed `style` check on `left` after `wait 3000` catches
  a missing stop condition. Fake-clock frames fall every 16 ms, so exact mid-animation
  positions depend on whether the learner moves on the click or on the first frame; they are
  not checked.
- **Storage in lessons**: exercises have no `storageKey`/`storage` and checks cannot read
  `RunResult.storage`, so every lesson run starts empty. Restore-on-load exercises start with
  a commented `localStorage.setItem(...)` line that "plays an earlier visit" (the lesson says
  so); saving is proven by displaying what `getItem` reads back (`best-score`) or by a `value`
  check on the parsed result plus a `structure` check for `localStorage.getItem`.
- The glossary term `form` is titled "HTML form": the title "Form" matched the everyday word in
  8 earlier lessons and raised coverage warnings there.

## Milestone 10 — track 7 lessons 1–4

- **Getters are checked by behaviour.** `value` paths read the serialized instance (own
  enumerable properties only), so a getter on the prototype is invisible to `value` and to
  `cardShows`; there is no `get`/`set` structure keyword. "Use a getter" is checked with an
  `output` check that reads the property without brackets before and after a change
  (`trip-speed`: a value stored in the constructor gives `20, 20` and fails; a method prints
  `[Function: speed]`). Setters are checked through `output` and `value` on the backing
  property (`radio._level`).
- **`call` on `obj.method` paths** (`shirt.label`, `badge.addSkill`) runs with `this` bound to
  the object, and an instance returned by a chained method deep-equals a plain expected object
  (the class name is only compared when the expected value has one).
- The tracer draws no prototypes and no `this`, so `prototypes` has no visualize example and
  the `this` example stores `this` in a local `who` so it shows in the variables panel.
- Glossary slug `class` is titled "JavaScript class" so the CSS sense of "class" in track 5
  raises no coverage warnings.

## Milestone 10 — track 6 lessons 5–8

- **Top-level await is legal in Hoist** (learner files are modules), so the "await only in
  async functions" fix exercise puts `await` inside a plain function. Chromium reports
  `SyntaxError: Unexpected reserved word`; the lesson quotes it and says other browsers word it
  differently.
- **Loading states are checked through the console, not the DOM.** After the run and after
  each dom check's events the sandbox settles until no mock request is in flight (and the fake
  clock fires every pending timer), so a dom snapshot never shows "Loading...". The loading
  exercise renders to the console and checks the whole sequence with `output`; dom checks
  only assert the final page (stale-response fix).
- **Fixture `times` is shared by the run and its `call` checks** (one mock fetch per run).
  Retry counting therefore happens in the main run (`helperCalls` `countOf: "fetch"`), and the
  `call` check uses a different path (`/closed-line`) so it does not depend on what the main
  run used up.
- AbortController is honoured by the mock fetch, so lesson 8 has an AbortController exercise;
  the stale-response fix accepts both the request counter and AbortController (both verified).
- Explain examples and glossary examples cannot declare fixtures, so they use the hoist/api
  built-in endpoints via `import "hoist/api";` (stated in the lesson prose) or `simulate()`.

## Milestone 10 — track 6 lessons 1–4

- **Timer exercises run in console mode with `fakeClock: true`.** The fake clock jumps through
  one-shot timers while the run settles, so output order is the check and nothing waits in real
  time. Intervals alone never hold a run open (real or fake clock), so no console exercise
  depends on `setInterval` ticks; repeated steps use chained `setTimeout`s. Predict exercises
  that only use 0 ms timers or promises run on the real clock.
- **Promise functions are checked with `call`.** The sandbox awaits a returned promise, so a
  fulfilled value is compared with `expected` and a rejection counts as a throw
  (`throws: { name: "Error", messageIncludes }`). Each such exercise also has an `output` check
  on the starter's own `.then`/`.catch` calls, which fails when a learner returns a plain value
  or throws synchronously instead of returning a promise.
- **Unhandled rejections are shown in prose and wrong examples only** (explain examples must run
  clean). The lessons quote the error-panel title "A promise failed and nothing caught it"
  (`explain-error.ts`) and the browser wording `Uncaught (in promise)`.
- `throw new Error(...)` is introduced in `chaining-and-errors` (glossary `throw-statement`);
  `try`/`catch` is left to `async-await`. Lesson 1 introduces `Promise.resolve().then` and
  `queueMicrotask` only as ways to queue a microtask, and lists `promise`/`promise-then` in its
  `glossary` so the coverage check stays quiet.

## Milestone 10 — track 7 projects

- **Particle fountain is a dom project with `div.particle` elements, not raw canvas.** Learners
  have no documented canvas API (the stage canvas belongs to the helpers, and the 2D context
  was never taught), and drawn pixels are invisible to checks. Absolutely positioned divs
  placed by `left`/`top` reuse track 5 (createElement, render from state, animation frames)
  and every frame is checkable with `dom` counts, classes and styles. `index.html` is locked
  whole; `main.js` locks its rules and element constants.
- **Time in checks:** `value` checks read the base run, where no animation frame has fired
  (frames never advance a settling fake clock), so they assert starting state
  (`fountain.particles.length` 0, `fountain.running`). Counts "after N frames" are `dom` checks
  with `wait` events (`wait(160)` = 10 frames at 16 ms). No check depends on a random value:
  drop counts follow from `DROPS_PER_FRAME`/`DROP_LIFE`, sparks start with a fixed `vy`, and
  `GRAVITY = 0.25` keeps positions exact binary fractions (`top: 363.875px`). The order
  spawn → update → cull is prescribed; the cull check uses a range (`:nth-child(100)` exists,
  `:nth-child(121)` does not) so the other plausible order also passes.
- **Library desk `call` checks use method paths** (`library.lend`, `library.returnBook`,
  `Library.fineFor`, `books.1.toString`, `fountain.toggle`): the sandbox resolves the dotted
  path and calls with `this` bound to the owner. Calls in one task share the run's objects, so
  refusals are checked before the call that changes state. Getters and private fields are not
  serialized, so they are checked through the card (`cardShows`/`cardFieldMatches`) plus a
  `structure` check that the getter/setter of that name uses `this`; exact-object `value`
  checks on a book or member prove the getter's result is not stored.
- Replies from `lend`/`returnBook` are strings rather than thrown errors (`throw` is a track 6
  topic and refusals are normal desk events), and days are numbers rather than `Date`s.
- A step-level console `example` in a dom project needs `entry: "main.js"`: the validator
  falls back to the project's entry (`index.html`), while the workspace uses the mode default.

## Milestone 10 — track 8 projects

- **`call` only reaches exports of the page's own scripts.** The executor records namespaces
  and bindings for entry modules only (dom mode: the scripts in `index.html`), not for modules
  they import, so `call inline` failed with `main.js` as the only page script. Both projects'
  locked `index.html` therefore ends with a second module script, commented as being for
  Hoist's checks: `export * from "./escape.js";` and so on. `export *` names nothing, so it
  links while a module is still an empty title comment, which lets modules start empty and
  learners write each export themselves. Candidate for `lib/runner`: record the namespace of
  every linked module (or a `call` `file` option) so the extra script can go.
- **Multi-file stages**: each `after/<step>/` folder holds every file; generated from versioned
  sources by a throwaway script (not committed) so stages stay consistent.
- **Persistence (expense tracker)** follows todo-list: no `storage` check exists yet, so saving
  is a `dom` check with events followed by `call loadExpenses`; restoring is
  `call saveExpenses`, `call start`, `call shownExpenses` (a zero-argument reader in `main.js`,
  given in the starter). A damaged save is `call saveExpenses("broken")` then `call start`
  (must not throw) and `call shownExpenses` (the sample). `#message` after `start()` is not
  observable (dom checks re-run the page), so it is taught but not checked.
- **Visible tasks**: each pure-function task also wires its result into the page in the same
  task, so every task changes the preview; checks run pure `call`s first, then `dom`.
- **Immutability** is checked with `structure lacks` (`push` within `addExpense`, `splice` in
  `state.js`) because in-place changes are not observable through `call` (arguments are fresh
  copies) or the page. Sorting in place inside `visibleExpenses` is taught, not checked.
- **Deterministic Intl**: amounts in cents, `en-US`/`USD`, dates parsed from `YYYY-MM-DD` and
  formatted with `timeZone: "UTC"` (no `fakeClock` needed: nothing reads the current time).
  Without `timeZone` the validator's machine (UTC-5) shows the day before, so the date checks
  catch a missing time zone there, but not on machines east of UTC.
- **Escaping order** in markdown-renderer: blocks are parsed from raw text, each block's text
  is escaped and then formatted (`formatText = inline(escapeHtml(text))`), links are limited to
  `http(s)://` (allow list), and code spans are protected with `split` on a capturing pattern.

## Milestone 10 — track 6 projects (tide-table, city-type-ahead)

- **Cancellation: latest-wins guard first, then AbortController on top, and the guard stays.**
  The mock fetch honours `signal` (an abort before delivery cancels the scheduled answer and
  rejects with `AbortError`; an abort after delivery does nothing), so both are taught. Step
  "latest-answer-wins" numbers every search (`latestSearch` shared, `searchNumber` per call)
  and drops stale answers; step "cancel-stale-requests" aborts the previous controller at the
  start of each search (before the empty-box check, so emptying the box cancels too), makes a
  new controller per request, counts `AbortError` in `state.cancelled` and rethrows any other
  error. The guard is kept as defence in depth (an answer whose body is already being read).
- **Observing requests made during scripted events.** `helperCalls` only sees the first run, so
  the city page shows `Requests sent` / `Cancelled` counters (`#sent`, `#cancelled`) that the
  learner maintains and `dom` checks read; they double as a teaching aid for debouncing and
  cancelling. `helperCalls` is used only for what happens on page open.
- **Loading states are checked by behaviour, not by catching "Loading..." on screen.** After a
  check's events the fake clock answers every pending request before the snapshot, so a
  mid-request page is never seen. `statusText(current)` is a pure function checked with `call`,
  and "disabled while loading" is checked by changing station and clicking Load twice with no
  `wait`: a disabled button ignores the second `click()`, otherwise the slower second station
  ends up on show.
- **Promise.all is checked by time.** Under the fake clock, `Date.now()` differences are exact:
  the page shows `Loaded both stations in 400 ms.` (harbor 400 ms, north-point 250 ms); awaiting
  one after the other shows 650 ms. A `structure` check for `Promise.all` backs it up.
- **Failures**: `getJSON` turns a rejected `fetch` (only the `fetch` line is in its own `try`)
  and a non-OK status into Errors with messages for people; `loadTides` catches, clears the
  table and always ends the loading state. Retry repeats `state.station`, not the list's value
  (a check changes the list between failure and Retry).
- **`import { BASE_URL } from "hoist/api"`** in the locked header: learners use plain `fetch`,
  and the import switches on the built-in endpoints, so (a) the city preview answers any query
  and (b) concept examples still run in the workspace, whose `ExampleRunner` does not pass
  project fixtures (the validator does, via `projectRequest`). Fixture data matches the
  built-in stations, tides and cities.
- Generated `files/`, `after/<step>/` and `solution/` from cumulative stages with a throwaway
  script (not committed), as in the track 4 projects.

## Milestone 10 — track 8 lessons 1–5

- **Multi-file exercises** keep their files in `code/<exercise>/{starter,solution,wrong}/`,
  loaded with `files()`. `call` and `value` only reach the entry file, so a function that lives
  in a non-entry module is checked through what `main.js` does with it (a `value` in
  `main.js`, output) plus `structure` with `file` (`export` in `temperature.js`,
  `settings.js`); learner functions under test live in `main.js` and are exported there.
- **Drivers for non-JSON results**: iterators, generators, symbol keys and toPrimitive objects
  are checked through small given functions in the starter ("The checks use this function.
  Leave it as it is.") that return plain arrays and objects (`stepsBetween`, `listCells`,
  `firstOf`, `inspect`, `convert`, `titlesOf`).
- **Endless generators** are taught with a `take()` that stops; no starter or wrong example
  spreads an endless generator, so nothing waits for the 3-second loop guard (the message is
  quoted in prose).
- **Glossary titles**: `module` is titled "JavaScript module" and `symbol` "Symbol value",
  because "module" and "symbol(s)" appear in their everyday sense in tracks 2–7.
- **Visualizer and generators**: checked by recording the countdown example in the real
  sandbox (`/dev/visualizer`'s `record`): 19 steps, complete, the generator frame leaves the
  stack at each `yield` and returns at each `next()`.
- Hints whose code contains `[x](y)` (such as `[Symbol.toPrimitive](hint)`) are read as prose
  with a broken link by the hint renderer, so near-solution hints avoid that shape.

## Content tooling pass 3

Fixes for what the track 4 and 5 authors reported (the "Milestone 9" notes above), built while
tracks 6 to 8 were being written in the same tree. New code went into new modules with tests
first; existing files got small, additive edits. Every schema and protocol change is optional,
so existing content means what it meant.

### Visible previews run on the real clock

- **`forPreview(request)`** (lib/checker/request.ts) is the one rule for visible runs: a dom or
  canvas request with `fakeClock: true` gets `fakeClock: false`; `seed` (and everything else)
  is kept, so the preview shows the shuffle the checks use. `usePreviewRunner` applies it to
  every `run` and `schedule`, so it covers the workspace result pane, the finish screen, the
  project overview preview, exercise previews (code, fix, blanks, predict, review cards),
  examples, the playground and the landing page. Checks and the validator never go through it.
- **Console runs keep the fake clock** (a deviation from "always real"): console output is
  shown only once the run has finished and must equal what the checks saw (a predict exercise's
  answer is the fake-clock output; a 5 s `setTimeout` would be cut by the 3 s settle cap on the
  real clock). Nothing in a console run is live, so nothing freezes.
- The visualizer's recordings (`useTraceRun`, `/dev/visualizer`) are not previews and keep
  `fakeClock: true` (milestone 7).
- Exercise previews are now built with `exerciseRequest(exercise, files)` plus `animate`, so a
  preview has exactly the check's settings (and the new `storage` seed).
- Verified in Chromium by `tests/e2e/preview-clock.spec.ts`: the flashcard-quiz solution's
  `#timer` counts down by itself on `/projects/flashcard-quiz` (overview preview) and in
  `/projects/flashcard-quiz/build` after entering the solution and pressing Run.

### Workspace storage stays current between runs

- `useStorageShim(key, seed)` (lib/workspace/use-storage-shim.ts) keeps the preview's
  `localStorage` in a ref: loaded once per key from IndexedDB (`storage:<key>`), or the content's
  `storage` seed when nothing was saved; `save()` (wired to `RunHandlers.onStorage` and
  `RunResult.storage`) updates the ref at once and persists; `current()` is the next run's
  `RunRequest.storage`. The old code read the shim into state once at page open and never
  updated it, so a re-Run started from stale contents.
- **Latent bug fixed on the way**: the first preview run could start before IndexedDB had
  answered, start empty, and then save `{}` over what an earlier visit had saved. The first run
  now waits for `ready`, and saves that arrive before the load are ignored.
- Projects persist under `project:<storageKey ?? slug>` (unchanged default key). Code and fix
  exercises persist only when they set `storageKey` (`exercise:<storageKey>`); otherwise every
  preview run starts from the exercise's `storage` seed (or empty), as before.
- Tests: `tests/unit/workspace-storage-shim.test.tsx` (hook) and the third test of
  `tests/e2e/preview-clock.spec.ts` (todo-list: add an item, press Run again, it is still there).

### dom snapshots show live form state; `dom` `prop`

- `snapshotHtml` (lib/runner/sandbox/dom-events.ts) now walks the live elements and a deep clone
  in step (`reflectLiveState`) and copies, onto the clone only: `value` of inputs (not files)
  when it differs from the `value` attribute; a textarea's `value` when it differs from its text
  (the text, its default value, is left alone); a select's `value`; `checked` (checkboxes,
  radios), `selected` (options), `open` (details, dialog) and `disabled` as boolean attributes.
  Controls nobody touched serialize exactly as before; the live page is never changed. Used for
  `RunResult.dom`, run snapshots and domEvents replies alike.
- **`prop: { name, equals }`** on `dom` checks is implemented with an additive protocol field
  (not just the reflection): `domEvents.props` (selector -> property names) asks the sandbox for
  `element[name]` of the first match after the events; the reply's `props` carries serialized
  values and the checker deep-compares (`serializedEqual`, 1e-9). A `prop` check always replays
  (like `style`). A reply without `props` falls back to the reflected attributes for `value`,
  `checked`, `selected`, `disabled`, `open`, `hidden`, `id`, `className`.
- This supersedes "dom checks read a snapshot of attributes, so `input.value` / `checked` are not
  observable" (Milestone 9, track 5 projects and lessons 6–10). No existing check relied on
  those attributes being absent (searched); the-dom validates clean after the change.

### `storage` check and storage seeds

- New check type `storage` (`StorageCheckSchema`, `checks/storage.ts`, registered in
  `checkers`): `{ key, equals? | contains? | exists?, json?, events?, message }`, at most one of
  the three (none means `exists: true`); without `json`, `equals`/`contains` must be strings.
  `json: true` parses first: `equals` deep-compares, `contains` matches an array item (objects
  match on the keys given) or an object's given keys.
- Without `events` it reads `RunResult.storage` of the fresh base run. With `events` it replays
  them through `ctx.runDomEvents` (the dom check path, a clean run each time) and reads the
  storage the replay's `domSnapshot` now carries (`DomSnapshotMessage.storage`,
  `EvalReply.domEvents.storage`, additive). The context sets `storage` to the reply's value even
  when it is missing, so an old runtime is reported ("did not report its localStorage after the
  events") instead of silently reading the storage from before the events.
- Exercises (runnable and order) and projects take `storage` (initial `localStorage` of every
  check run, and of the first preview run) and `storageKey` (preview persistence, above).
  `buildRequest` gained a `storage` setting; `exerciseRequest` / `projectRequest` pass both.
  This replaces the "commented `setItem` line plays an earlier visit" workaround and the
  `call saveItems / call start` restore-on-load pattern (both still work).
- The Node `vm` test sandbox gained a plain `localStorage` seeded from `request.storage`.

### `value` checks after events

- `value` takes optional `events`. The checker calls `ctx.runDomEvents(events, { reads: [root] })`;
  the context replays, then sends `evalRequest {op: "read", name: root}` on the same run and
  returns found values in `DomRunResult.values`; the path is followed on the host as before.
  `from: "export"` vs `"global"` cannot be told apart by `read` (exports first), so the value is
  filed under the source the check asks for. No protocol change was needed for this.

### Order exercises: `file` and `files`

- `file` (default: the entry) is where the arranged lines go; `files` are the other files the
  program runs with. In dom mode, when `file` is not the entry and `files` has no entry page,
  `orderPage(file)` (a minimal page that loads `file` as a module) is used. `orderFiles` in
  lib/checker/exercise.ts builds the files; the validator goes through `runExercise`, so it is
  covered too. Supersedes "Order puzzles in dom mode carry no checks" (track 5 lessons 1–5).

### Links inside code are not links

- `stripMarkdownCode` (lib/content/markdown-code.ts) blanks fenced blocks (``` and ~~~, CommonMark
  closing rules, an unclosed fence runs to the end) and inline code spans (matching backtick run
  lengths, not across a blank line), keeping offsets. The MDX link check in `references.ts` and
  `glossary:check`'s `/reference/<slug>` scan run on the stripped text. Supersedes the track 5
  note that `href="/..."` in inline code is read as a link.

### hoist/chart: `chartShows`, `chartSeries`, `series`

- `predicates/chart.ts`: both read the chart on screen (the last `bar`/`line` call; a later
  `clear()` means none). `chartShows [data?, options?]`: data deep-equal when given (`null`
  skips it), options matched partially (only the keys given). `chartSeries [kind, min?]`:
  `"bar" | "line" | "any"`, at least `min` series (a call without `series` is 1).
- `series` option: `bar(labels, { series: [{ label, values, color? }, …] })`. With `series`,
  `data` only supplies labels (an array of strings/numbers, or any old data form whose values
  are ignored); each series needs one finite number per label; at most 8 series; default
  palette by position; `options.color` is ignored. Grouped bars / one line per series and a
  legend (wrapping rows) under the title. Single-series calls draw and describe exactly as
  before, and recorded calls are still `{ helper, fn, args }` with args as passed.
  `ChartState.series?` is optional; `describeChart` has a multi-series sentence.
  Code: `lib/helpers/chart-series.ts`, `lib/helpers/chart-draw-series.ts`, small edits to
  `chart-model.ts`, `chart.ts`, `lib/runner/describe.ts`. Chart predicate args are validated
  when the check runs, not by `checkCheckDefinitions` (a possible follow-up).

### Content loader resilience (development)

- `getContent()` outside production: when `buildContent` reports errors (a missing `.mdx`, a
  schema error, a slug that does not match its folder), the items of those files are dropped
  (`withoutBrokenFiles` in core.ts) and one `console.error` names them (repeated only when the
  set changes). Production still throws `ContentError`, and the validator still fails.
- **TypeScript syntax errors cannot be skipped**: verified in a scratch Next 16 app that a parse
  error in any module reachable from the registry is a Turbopack build error and the route 500s,
  even when the module is `require`d lazily inside `try`/`catch`. Next's overlay names the file
  and line. Loading content outside the bundler (e.g. through tsx at runtime) was rejected as
  too risky to change while authors use the registry.

### Glossary `commonWord`

- `commonWord?: boolean` on glossary terms: the coverage warning skips the term entirely.
  Linking (lesson `glossary` lists, `/reference/` links) is unaffected.

### Additive protocol changes (`lib/runner/types.ts`, `lib/runner/index.ts`)

- `EvalOperation` `domEvents.props?`; `DomSnapshotMessage.props?` and `.storage?`;
  `EvalReply` `domEvents.props?` / `.storage?`. The sandbox validator accepts `props`. The
  runtime bundle was rebuilt (`npm run build:sandbox`).
