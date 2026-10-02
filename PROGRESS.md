# Progress

Milestones from SPEC section 9. Each section records what shipped, how it was verified, and what
is still open.

## Milestone 1: Foundation (done)

### Shipped

- Next.js 16 App Router app at the repo root: React 19, TypeScript strict, Tailwind v4, ESLint
  (flat config, zero warnings), Prettier, `.editorconfig`, `.nvmrc`, `.gitattributes`.
- Full SPEC section 4 stack installed: Radix primitives, CodeMirror 6 with language packs and Vim,
  acorn / acorn-walk / astring, Zod 4, Drizzle with better-sqlite3, argon2, Zustand, idb-keyval,
  MiniSearch, MDX (next-mdx-remote, @mdx-js), @fontsource fonts, Vitest + Testing Library + jsdom,
  Playwright (Chromium), tsx.
- Design tokens (SPEC 8) in `app/globals.css`: palette, derived accessible tokens, syntax colours,
  4px spacing, radii, type scale, fonts, motion; light, system-dark and explicit-dark blocks;
  Tailwind theme limited to the tokens.
- Theme: no-flash head script, light / dark / system menu (Radix), localStorage persistence with
  try/catch.
- Layout shell: skip link, sticky header (wordmark, six nav links, Ctrl/Cmd+K search placeholder,
  theme menu, Log in / Sign up), mobile drawer below 1024px, footer (Pricing, Privacy, Terms),
  visible focus rings.
- Route stubs with title and description for every SPEC 5.1 route, plus a not-found page.
- Contracts for milestones 2 and 3:
  - `lib/content/schemas.ts`: every SPEC 7 type, the six exercise types and the nine check types.
  - `lib/runner/types.ts`: protocol v1, `RunRequest`, `RunResult`, `SerializedValue`, Zod-validated
    message unions; `lib/runner/serialize.ts` (`serialize` / `deserialize`).
  - `lib/checker/types.ts`: `CheckResult`, `TaskResult`, `CheckContext`, `Checker`,
    `CheckerRegistry`; empty `custom/` and `predicates/` registries.
- Content system: `defineX` helpers with `mdx()` / `text()` / `files()` references, layout
  discovery, generated static registry, server-only loader, reference checks, SPEC 6 standards,
  typed TODO(M3) execution hooks, `npm run validate:content`, author guide in `content/README.md`
  with a fixture tree in `tests/fixtures/content/`.
- Database: Drizzle schema for all nine SPEC 7 tables, client with auto-migration, first migration
  `drizzle/0000_init.sql`.
- Scripts: all of `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`,
  `test:coverage`, `test:e2e`, `validate:content`, `content:index`, `build:search` (empty index),
  `format`, `format:check`, `db:generate`, `db:migrate`, `db:seed-pro` (stub), `ci`; GitHub Actions
  workflow.

### Verified

- `npm run lint`: 0 problems.
- `npm run typecheck`: 0 errors.
- `npm test`: 6 files, all tests pass (contrast for every token pair in both themes, schemas,
  serializer, protocol parsing, content loader on the fixture tree, theme toggle).
- `npm run validate:content`: "0 tracks ... content valid", exit 0. The fixture tree also
  validates with `--root tests/fixtures/content --skip-standards`.
- `npm run build`: succeeds with no warnings; 22 routes.
- `npx playwright test`: smoke (title, landmarks, skip link, no console errors), theme
  persistence, 360px layout without horizontal scroll, and every SPEC 5.1 route renders with a
  title, description and h1 and no console errors; 404 page.
- Clean copy (no `node_modules`, `.next` or database): `npm ci` then `npm run ci` pass.
- During development the fixture content was copied into `content/` and `next build` rendered it
  through the registry and loader, then removed.
- No requests to third-party hosts on page load (checked with Playwright request logging).

### Open

- `npm run dev` on Windows/OneDrive compiles each route on first visit in 2 to 6 seconds; fine for
  development, not a production concern.
- `npm audit`: 4 moderate advisories inside `drizzle-kit`'s bundled esbuild (dev-only CLI).
- E2E tests are not in the CI workflow yet (browser download); planned for milestone 12.
- Execution passes of the validator, search content, MDX rendering and every feature behind the
  route stubs belong to later milestones.

## Milestone 2: Runner and helpers (done)

### Shipped

- `lib/runner/index.ts`: `createSandbox(mode, { container?, sandboxUrl? })` implemented behind the
  milestone 1 interface (`run`, `eval`, `dispose`), plus `createDebouncedRunner`,
  `RunCancelledError`, `describeCanvas`, `SANDBOX_CSP`/`SANDBOX_ATTRIBUTE` and an optional
  `Sandbox.replay()`. How it works: `lib/runner/README.md`.
- Sandbox: opaque-origin `<iframe sandbox="allow-scripts allow-forms" srcdoc>` with a CSP that
  blocks all network access; console mode runs in a classic Web Worker created inside that frame;
  all traffic on a private MessagePort, validated on both sides (`frame-transport.ts`,
  `srcdoc.ts`, `sandbox/runtime.ts`, `sandbox/validate.ts`).
- Host-side preparation: acorn syntax check with file/line/column; line-preserving loop guard
  (`loop-guard.ts`, every loop kind, labels, non-block bodies, `for await`); module linker
  (`linker.ts`: dependency order, cycles, export checks, friendly specifier errors, `hoist/*`,
  dynamic `import()`); top-level binding capture (`globals.ts`); dom-mode page processing
  (`html.ts`); column mapping (`edits.ts`).
- Sandbox executor (`sandbox/executor.ts`): console capture with locations and the 1,000-entry
  cap, error classification into the six kinds with learner stacks, unhandled rejections,
  fixture-backed mock `fetch` (`sandbox/fetch.ts`), real and fake clocks (`sandbox/clock.ts`),
  seeded `Math.random`, in-memory `localStorage`/`sessionStorage` round-tripped through
  `RunRequest.storage`/`RunResult.storage`, friendly stubs for network APIs and dialogs, exports
  and globals capture, eval `call` / `read` / `domEvents` (with optional computed `styles`).
- Helper libraries in `lib/helpers/`, written from scratch, each recording every call:
  `hoist/pen` (turtle with animation and replay), `hoist/grid`, `hoist/card`, `hoist/chart`,
  `hoist/api` (wrappers plus built-in practice endpoints and `simulate`), `hoist/test` (test
  harness recording `testResult`/`summary`). Learner-facing reference: `lib/helpers/README.md`.
- Canvas descriptions from recorded calls (`describe.ts`): squares, rectangles, triangles,
  regular polygons, lines, paths, circles, fills, grids, charts and cards.
- `scripts/build-sandbox.ts` (esbuild) -> `public/sandbox/runtime.js` (63 KiB, git-ignored), run by
  `predev`, `prebuild`, `pretest`, `pretest:coverage`, `pretest:e2e` and `npm run build:sandbox`.
- Dev harness `/dev/sandbox` (`window.__hoist`), 404 in production unless `HOIST_DEV_HARNESS=1`.
- Additive protocol fields and messages are listed in DECISIONS.md, "Milestone 2".

### Verified

- `npm run lint`: `eslint . --max-warnings=0`, no output (0 problems).
- `npm run typecheck`: `tsc --noEmit`, no output (0 errors).
- `npm test -- --coverage`: `Test Files 31 passed (31)`, `Tests 473 passed (473)` (the whole
  repository, milestone 3's tests included). Milestone 2 adds 15 unit files
  (`tests/unit/runner-*.test.ts`, `tests/unit/helpers-*.test.ts`). Coverage, lines:
  `lib/runner/**` 97.13% (1966/2024), of which `lib/runner/sandbox/**` 96.40%;
  `lib/helpers/**` 97.85%. Every `lib/runner` file is at least 94% except `serialize.ts`
  (84%, milestone 1's file).
- `npx playwright test tests/e2e/runner-*.spec.ts tests/e2e/sandbox-security.spec.ts`:
  `27 passed (35.7s)` with the default config (Playwright started and stopped `npm run dev`).
  Repeated three times on a running server (`--repeat-each=3`): `81 passed`.
- What the end-to-end tests prove, in the real sandbox:
  - infinite loop -> `loopGuard` at the loop's line after 3.0-4.5 s, and the app page answers
    within 1 s while it runs;
  - syntax error -> `syntax` with line and column, nothing runs;
  - runtime `ReferenceError` in an imported file -> `greet.js:3:15`, stack mapped through
    `main.js`;
  - two-file import -> right console output, exports and globals;
  - pen square -> exact recorded calls, blue pixels on the canvas, and "Pen drew 4 lines forming
    a square, 100 px per side, in blue.";
  - mocked request -> fixture JSON with delay; a `fail` fixture rejects with `TypeError`; no
    match -> 404; every request recorded;
  - 1,000,000 `console.log` calls -> 1,000 entries, `truncated: true`, page answers within 1 s;
  - deep recursion -> `stackOverflow`;
  - eval `call` (with `obj.method` and async), `read`, `domEvents` (click, input, submit,
    keydown, missing selector, computed styles);
  - fake clock: 30 s of `setTimeout` plus a 5 s fixture delay finish instantly with the right
    fake `Date`; seeded `Math.random` repeats;
  - storage round-trip, and `storage` messages after a click in the live preview;
  - a worker blocked by an endless promise loop -> `timeout` after `timeoutMs`, frame torn
    down, next run works;
  - grid, chart, card, hoist/test (exact `testResult`/`summary` records) and hoist/api built-ins.
- Security (`tests/e2e/sandbox-security.spec.ts`): with a cookie and a localStorage item set on
  the app page, learner code in console mode (worker) and dom mode (frame) tries `document.cookie`,
  `window.parent.document` (and its cookie), the parent's `localStorage`, `indexedDB`,
  `fetch("/api/...")`, `fetch` of the app's absolute URL, `fetch("https://example.com")`,
  `new WebSocket`, `navigator.sendBeacon`, XHR, `new Image().src`, `importScripts`, dynamic
  `import("https://...")` and of the app origin, `eval`, `new Function`, `new Worker`, and in the
  frame also a child frame's pristine `fetch`, injected `<script src>`, an injected inline module
  importing from the app, a CSS background URL, a `<link>` stylesheet and a form POST. Every
  attempt fails or reaches only the sandbox's fakes, no attack request is routed to or completed
  by the network (CSP-blocked ones fail with `csp`), nothing else is requested from the app, and
  the host's secrets are untouched. Forged `parent.postMessage` protocol messages are ignored.

### Open

- Frame self-navigation (`location.href = ...`) is a residual risk: a GET the learner cannot read;
  the host tears the frame down and reports it. A separate sandbox origin would remove it
  (milestone 12 security review).
- The workspace UI (milestone 4) wires `createDebouncedRunner`, the console panel (`onConsole`),
  `replay()`, `animate: false` for reduced motion and the canvas description; milestone 6
  persists `RunResult.storage` / `onStorage` per `storageKey`.
- `RunRequest.trace` is accepted and ignored until the visualizer (milestone 7).
- E2E tests still need a browser download, so CI runs only unit tests (milestone 12).

## Milestone 3: Checker and validator (done)

### Shipped

- **Checker** (`lib/checker/`, see its README): one pure async checker per check type (`output`,
  `value`, `call`, `helperCalls`, `dom`, `structure`, `noHardcode`, `tests`, `custom`) in a typed
  `CheckerRegistry`; `runTask` (fresh run, every check evaluated in order, `firstFailure`);
  `runExercise` for all six exercise types; `runChallenge` with per-case results; deep equality
  over the `SerializedValue` graph; every failure = authored message + a "Found: …" clause from
  the learner's own run. Predicates `drawsClosedShape`, `usesAtLeastNColors`, `circlesAt`,
  `linesConnect`, `travelsWithPenUp`, `gridHasPattern` (pen geometry replayed through M2's pen
  model); custom check `logsTypes`.
- **Error explanations** (`lib/checker/explain-error.ts`): 41 patterns (V8, SpiderMonkey and JSC
  wordings plus the runner's own link errors), "did you mean" suggestions, a fallback by error
  name, and heuristic output hints (NaN, Infinity, undefined, "[object Object]").
- **Shared formatter** `lib/runner/format.ts` (console text for the checker and the console panel).
- **Validator execution pass**: `lib/content/execution.ts` (solutions, wrong examples, buggy fix
  starters, blanks, predictions, order puzzles, project steps and task starting states,
  challenges incl. alternatives and starters, every runnable example), `lib/content/host.ts`,
  `lib/content/playwright-host.ts` (headless Chromium, 4 pages, reuses the running dev server or
  starts one on :3977), `lib/content/transport.ts`, dev harness `app/dev/check`. Flags:
  `--no-exec` (new), `--root`, `--skip-standards`, `--strict-totals`.
- **Schema/standards additions** (additive): `Track.draft`, `tests.brokenLabels`, declaration
  kind `arrow`; a missing `wrongExample` / `wrongAnswer` / `wrongOrder` is a standards error.
- **Sample content** (`content/`): track `first-steps` (draft), lesson `printing` (8 sections,
  835 words, 2 code + 1 blanks + 1 predict + 1 fix, 5 quiz questions), project
  `constellation-map` (17 steps, 9 tasks, 15 helperCalls checks + 1 output check, canvas,
  `hoist/pen`), challenge `greet-name`, cheat sheet `first-steps`, 7 glossary terms (`console`,
  `console-log`, `function`, `argument`, `string-literal`, `statement`, `comment`).
- **Broken fixtures** (`tests/fixtures/content-broken/`, 8 trees) and tests that each is rejected
  with a clear reason; a Node `vm` test sandbox and a canned-result `FakeSandbox`.
- Docs: `lib/checker/README.md`; `content/README.md` gained exercise-type examples, check details,
  "Writing checks that give good feedback" and "What the validator runs". CI installs Chromium
  before `npm run ci`.

### Verified (against M2's real runner)

- `npm run ci` (lint, typecheck, 481 unit tests, `validate:content` with the browser execution
  pass): exit 0. `lib/checker` line coverage 96.5%.
- `npm run validate:content`: "content valid" with 5 draft warnings; the execution pass runs in
  headless Chromium in about 7 to 12 s. `--no-exec` needs no browser; an empty tree prints
  "0 tracks" and passes.
- Each broken fixture fails through the real CLI and browser with the expected message.
- `npx playwright test tests/e2e/check-*.spec.ts`: 9 passed (code, predict, canvas predicates,
  dom events with computed styles, call/value/structure/noHardcode, hoist/test `tests` check,
  challenges and error explanations; validator CLI on broken and sample content).

### Open

- Milestone 5 completes track 1 (remove `draft: true`), and must keep each task failing on its
  step's starting files.
- The lesson player (milestone 4) should render `explainError` output and `explainOutputHints`
  (worded as guesses), and use `runExercise` submissions (`files`, `blanks`, `predict`, `order`,
  `choice`).

## Milestone 5b — track 1 project, challenges, cheat sheet

### Shipped

- **Project `recipe-card`** (`content/tracks/first-steps/projects/recipe-card/`, free, canvas,
  `hoist/card`, 150 minutes): rough notes for a red lentil soup tidied into a card with string
  methods, slicing, template literals and rounding. **17 steps** (2 intro, 7 concept including
  "what you are building" with the solution runnable, 6 practice, 2 recap) and **11 tasks**.
  Checks by type: 13 `value`, 7 `noHardcode`, 6 `helperCalls` (the whole `render` call, on the
  last task of every practice step), 1 `output`, 1 `structure` (`indexOf`, for the task that is
  about finding a position) — 28 in all. Lines 1-12 (title, import, rough notes) are read-only
  in every practice step; `after/<step>/` per practice step; the last equals `solution/`.
  Three extensions; three hints per task. Prerequisites: `first-steps/printing`,
  `first-steps/variables`, `first-steps/numbers`, `first-steps/strings`.
- **14 challenges** (track 1 now has 15, all free): easy `greet-name`, `shout`,
  `rectangle-area`, `last-character`, `celsius-to-fahrenheit`; medium `capitalize-word`,
  `mask-code`, `round-to-tenth`, `file-extension`, `make-slug`, `ticket-number`; hard
  `format-duration`, `initials`, `center-title`, `tip-and-total`. Each has 2-3 visible and 4-5
  labelled hidden tests, a TODO starter that fails at least one test, a reference solution,
  an explanation and an alternative that passes. Only track 1 concepts (no conditionals,
  loops, arrays or objects).
- **Cheat sheet `first-steps`** extended to 11 sections: programs and the console; values and
  types (`typeof`); variables (`const`/`let`); arithmetic and precedence; Math helpers and
  `toFixed`; strings and positions; string methods (15-row table and chaining); template
  literals; calling functions and `return`; helper libraries (pen and card); common error
  messages (10 rows). Every code block runs as written; links only to existing glossary terms.
- `track.ts` `projects` is `["constellation-map", "recipe-card"]` (still `draft: true`).

### Verified

- `npm run validate:content`: every recipe-card step's `filesAfter` passes its tasks and every
  task fails on its step's starting files; all 15 challenges' solutions and alternatives pass
  every test and every starter fails one; the cheat sheet compiles. The only recipe-card
  errors are the two prerequisites `first-steps/numbers` and `first-steps/strings`, whose
  lessons are still being written (`variables` has landed and resolves).
- Plausible wrong answers run through the checker give specific messages, for example
  `rawCost / rawBowls.toFixed(2)` -> "`costPerBowl` should be the cost of one bowl, rounded to
  two decimal places. Found: `costPerBowl` is 2.3333333333333335 (a number, not text)."
- `npm run typecheck` passes. `npm run lint` reports 2 errors, both in
  `components/workspace/Preview.tsx` (milestone 4 work in progress, not content); `npx eslint
content` and `npx prettier --check` on the new files are clean.

### Open

- The two remaining prerequisite references resolve once the lesson author lands those lessons.
- A `hoist/card` predicate that checks some fields of the rendered card (see DECISIONS) would
  let every task, not only the last of each step, check the card itself.

## Milestone 5a — track 1 lessons

### Shipped

The seven remaining lessons of track 1 (SPEC 6), all `access: "free"`, in track order, and the
glossary terms they introduce. `content/tracks/first-steps/track.ts` lists all eight lessons
(`draft: true` is left for the lead to remove).

| #   | Slug                  | Sections (explain + exercises) | Prose words | code / blanks / predict / fix | Quiz | Minutes | Terms added       |
| --- | --------------------- | ------------------------------ | ----------- | ----------------------------- | ---- | ------- | ----------------- |
| 1   | `what-is-a-program`   | 8 (3 + 5)                      | 722         | 2 / 1 / 1 / 1                 | 5    | 20      | 6                 |
| 2   | `printing` (existing) | 8 (3 + 5)                      | 835         | 2 / 1 / 1 / 1                 | 5    | 25      | `string` (shared) |
| 3   | `values-and-types`    | 8 (3 + 5)                      | 729         | 2 / 1 / 1 / 1                 | 5    | 25      | 8                 |
| 4   | `variables`           | 8 (3 + 5)                      | 715         | 2 / 1 / 1 / 1                 | 5    | 25      | 8                 |
| 5   | `numbers`             | 8 (3 + 5)                      | 722         | 2 / 1 / 1 / 1                 | 5    | 25      | 8                 |
| 6   | `strings`             | 8 (3 + 5)                      | 762         | 2 / 1 / 1 / 1                 | 5    | 30      | 8                 |
| 7   | `calling-functions`   | 8 (3 + 5)                      | 776         | 2 / 1 / 1 / 1 (two on canvas) | 5    | 30      | 7                 |
| 8   | `reading-errors`      | 8 (2 + 6)                      | 733         | 2 / 1 / 1 / 2                 | 5    | 30      | 6                 |

Glossary: 51 new terms (58 in total).

- Lesson 1: `program`, `javascript`, `javascript-engine`, `output`, `syntax`, `bug`.
- Lesson 3: `value`, `type`, `number`, `string`, `boolean`, `undefined`, `null`, `typeof`.
- Lesson 4: `variable`, `declaration`, `keyword`, `const`, `let`, `assignment`,
  `reassignment`, `camel-case`.
- Lesson 5: `operator`, `arithmetic-operator`, `expression`, `operator-precedence`,
  `remainder`, `compound-assignment`, `math`, `nan`.
- Lesson 6: `concatenation`, `template-literal`, `interpolation`, `length`, `property`,
  `index`, `method`, `escape-sequence`.
- Lesson 7: `function-call`, `built-in-function`, `return-value`, `parameter`,
  `type-conversion`, `library`, `import`.
- Lesson 8: `error`, `line-number`, `syntax-error`, `reference-error`, `type-error`,
  `debugging`.
- The existing terms `function`, `argument` and `string-literal` now also list the later lessons
  that teach them again.

Small consistency edits to `printing`: `string` is added to its `glossary` list, and the first
use of "string" in section 2 links to the term.

### Verified

- `npm run validate:content` (full execution pass in headless Chromium): 8 lessons, 2 projects,
  15 challenges, 58 glossary terms, 1 cheat sheet. Result: **content valid**, with no errors or
  warnings.
- Every wrong example, fix starter and wrong answer was run in the real sandbox (a scratch probe
  over `createPlaywrightHost`), and its first failing message was read. Each one says what should
  be true, and the "Found" clause names the learner's actual output, value, pen calls or error.
- Every prompt, explain body, hint, quiz prompt, option, explanation, term definition and term
  mistake compiles with `@mdx-js/mdx`. Every internal link in them resolves, including links in
  hints, which the validator does not scan.
- `npm run typecheck` passes. `npx eslint content` passes. `npm run lint` currently fails only in
  `components/workspace/ProjectWorkspace.tsx` (react-hooks/refs), which is outside this work.
  Prettier reports no changes needed for any file written here.

### Open

- The lesson player should render hints as inline Markdown, because hint 2 of every exercise
  links to a glossary term (see DECISIONS).
- Reading the messages turned up two checker wording issues. They are not fixed here, because
  `lib/` was out of scope; DECISIONS lists them under "Milestone 5a".

## Milestone 4: Lesson player and workspace (done)

### Shipped

- **Editor** (`lib/editor/`): CodeMirror 6 for JS / HTML / CSS with a syntax theme made only of
  the `--hoist-syntax-*` tokens (both themes), line numbers, bracket matching, no
  autocompletion, Ctrl/Cmd+/ comments, Ctrl/Cmd+Enter run, Ctrl/Cmd+Shift+Enter check, optional
  Vim keys, font size and tab width from settings, read-only scaffold regions (decorations,
  "scaffold — read only" label, change filter), per-file undo history, error-line highlight with a
  gutter marker, Escape-then-Tab escape with a visible note, lazy loading behind a skeleton,
  Format (Prettier standalone), side-by-side diff (`@codemirror/merge`), and the dev-only
  `window.__hoistEditor` test hook.
- **Settings** schema and hook (`lib/settings/`), honouring `prefers-reduced-motion` and the
  in-app setting (pen animation off, transitions off).
- **Guest progress** (`lib/progress/`): IndexedDB store under a stable local user id with
  completions, saved code (per-file timestamps), activity per local day, reveals and
  localStorage-shim contents; idempotent writes; `exportSnapshot()`; XP constants; a zustand view
  for reactive reads; active-minute tracking.
- **Share links** (`lib/share/`): `v1.<base64url(deflate-raw(JSON))>` with CompressionStream and
  a tested pure-JS fallback.
- **MDX** (`lib/mdx/`): server rendering with `compileMDX`, highlighted code blocks, glossary
  term links with definition tooltips (explicit links and first mentions), `Callout`, `Kbd`,
  `Term`; inline Markdown for hints, task text, options and messages.
- **AI-tutor extension point** (`lib/workspace/assistant.ts`): `AssistantProvider`, no-op default,
  renders nothing until a provider is registered.
- **Lesson player** (`/lessons/[track]/[lesson]`, static params and metadata): prose left,
  interactive right, Read / Try tabs below 900 px; sections unlock in order and stay reachable;
  progress bar; explain sections with editable runnable examples, Reset and Visualize (playground
  link until milestone 7); all six exercise types, each keyboard operable (code, fix, blanks,
  predict, order with indentation, choice single and multi), console, canvas and dom previews;
  three hints, solution reveal at half XP, prominent hints after three failures; error
  explanations with the line highlighted; 5-question quiz with explanations; recap card with
  concepts, terms, next lesson and matching project; lesson completion (50 XP); autosaved code
  per exercise; resume at the first unfinished section.
- **Project workspace** (`/projects/[project]/build`, static params and metadata): resizable
  instructions | editor | result panes (drag and keyboard, remembered per device), step drawer,
  Previous/Next and Alt+Left/Right, task checklist with Check (button and Ctrl/Cmd+Shift+Enter)
  on a fresh hidden sandbox, Tests tab, hints, reveal solution (half XP), compare with solution,
  reset step with confirmation, file tabs, Format, live preview (400 ms debounce), Run, Replay,
  console with error explanations, concept-step examples, autosave per file with the current
  step, quiet pass animation and XP notice, finish screen (result, XP, concepts, extensions,
  share in the playground, back to track), Instructions / Code / Result tabs with a sticky
  Check below 900 px, `?` shortcut list.
- UI primitives: Dialog / ConfirmDialog, Tabs, Tooltip, Notice, VisuallyHidden, Kbd.
- Dev harness `/dev/exercises` (fixture lesson with order and choice exercises).

### Verified

- `npm run lint`: 0 problems. `npm run typecheck`: 0 errors.
- `npm test`: `Test Files 38 passed (38)`, `Tests 535 passed (535)`. Milestone 4 adds 7 files:
  `settings-schema`, `progress-local-store` (fake-indexeddb), `share-encode` (native and
  fallback, cross-checked with zlib), `editor-read-only` (filter, mapping, error line),
  `workspace-order` (keyboard reducer), `workspace-store` (assistant, pane sizes, inline
  Markdown, highlighting, glossary plugin, blanks helpers) and `workspace-exercises` (order and
  choice components solved by keyboard, hint panel). Line coverage: `lib/progress/local.ts`
  95.3 %, `store.ts` 95 %, `lib/share` 97-99 %, `lib/workspace/order.ts` 98.8 %,
  `lib/editor/read-only.ts` 87.9 %.
- `npm run validate:content -- --no-exec`: "content valid" (track 1: 8 lessons, 2 projects,
  15 challenges, 58 glossary terms, 1 cheat sheet).
- `npx playwright test tests/e2e/lesson-*.spec.ts tests/e2e/workspace-*.spec.ts
  tests/e2e/a11y-*.spec.ts`: `16 passed`. With `routes.spec.ts`: `38 passed`. Whole suite once:
  `77 passed (1.8m)`. No skipped tests. What they prove:
  - the sample lesson `first-steps/printing` end to end by mouse (code, blanks, predict, fix
    exercises, quiz, recap links, reload keeps progress) and by keyboard only (Tab navigation,
    one exercise typed key by key, Escape then Tab out of the editor, quiz by arrow keys);
  - the canvas exercises of `first-steps/calling-functions` with their drawing descriptions;
  - ordering (drag, buttons, Space/arrows/Tab) and multiple choice on `/dev/exercises`;
  - `constellation-map` from step 1 to the finish screen by mouse (290 XP: 9 tasks + project) and
    by keyboard only (Alt+Right/Left, Ctrl+Shift+Enter, hints, drawer, `?`, separator resize);
  - reopening in a new browser context resumes the same step with the same code;
  - hints one at a time, reveal and compare, half XP; Tests tab; ReferenceError explained with
    line 6 highlighted; read-only scaffold; Format; Reset step;
  - 360 px: tabs, sticky Check, no horizontal scroll (workspace and lesson);
  - axe: no serious or critical violations on the lesson and build pages in light and dark.
- `next build` succeeds and prerenders the 8 lessons and 2 project workspaces.

### Open

- Order and choice exercises are not used by real content yet (later tracks); they are covered
  by component tests and the `/dev/exercises` e2e tests.
- Milestone 5c: `/projects/[project]` (the recap's project link and the drawer's "back" target
  for a project) and `/tracks/[track]` are still stubs.
- Milestone 6: account sync and merge of the guest store (shapes and rules in DECISIONS.md),
  `/settings` UI for the settings schema, dashboard reads of XP and activity.
- Milestone 7: replace `components/lessons/VisualizeButton.tsx`'s playground link with the
  tracer; milestone 8: the playground must decode `/playground#v1.…` (`decodeShare`).
- The `?` shortcut list is bound in the workspace only.
