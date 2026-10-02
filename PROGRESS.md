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

## Milestone 5c

Landing page, skill map, track pages, project catalogue and project overview.

### Shipped

- **`/`** (`app/page.tsx`, `components/landing/`): headline and pitch rendered on the server;
  the hero island `TryIt.tsx` is a working `hoist/pen` editor (`LazyCodeEditor`, dev test hook)
  with a live canvas (`usePreviewRunner`, 400 ms debounce, Ctrl/Cmd+Enter at once, error card).
  A three-task mini tutorial (`lib/landing/tutorial.ts`: longer line, square, colour and
  width) runs real `helperCalls` checks through `runTask` on a hidden sandbox, with ticks, three
  hints per task (`HintPanel`) and quiet success. Finishing focuses "Start your first project",
  which links to the curriculum's first project (`/projects/constellation-map`). The visitor's
  place is kept in `localStorage["hoist-landing-tutorial"]`, with "Start the tutorial over".
  Below the hero: how it works, the track list with counts (from the loader, by `order`),
  up to three featured projects, the `VisualizerDemo` placeholder and a final call to action.
- **`/learn`** (`components/learn/`): tracks as a connected path with a progress ring each
  (completed lessons, projects and challenges over all of them), nothing locked. Optional
  placement quiz: 12 original questions over tracks 1 to 10 (`lib/placement/questions.ts`),
  native radios in a fieldset, "I'm not sure yet" on every question, Back / Next / Skip, focus
  moved to each question. The result, a starting track and a one-line reason
  (`lib/placement/score.ts`), is stored in `localStorage["hoist-placement"]` and marks
  "Recommended start" on the map.
- **`/tracks/[track]`** (static params, metadata, 404 for unknown slugs): title, summary,
  counts, outcomes, then lessons and projects in one path (each project after its last
  prerequisite lesson) and challenges (easy, medium, hard), each with time, completion state
  and "Up next"; a ring and a Continue button to the first item not done (or the first item).
  Challenges link to `/challenges/<id>`.
- **`/projects`** (`components/catalogue/ProjectCatalogue.tsx`): a card per project (track,
  time, steps, tasks, concept tags, status, access badge when billing is on) with track,
  concept and status filters, a polite result count and teaching empty states.
- **`/projects/[project]`** (static params, full metadata, `opengraph-image.tsx`): track label,
  badge, time, step and task counts, concept tags, pitch, a live preview of the solution files
  (animated pen unless reduced motion, Replay, starts when scrolled near), the numbered step
  list with summaries, task counts, done ticks and "Your next step", prerequisite lessons with
  ticks, Start / Continue / "Open the project again", and "Progress saves on this device. An
  account keeps it."
- **`lib/content/queries.ts`**: pure derived lookups (track path, counts, items, status,
  Continue target, ring progress, next lesson, matching project, featured and ordered projects,
  prerequisites, step infos, next project step, formatting). **`lib/access/flags.ts`**:
  `isBillingEnabled()` (`BILLING_ENABLED === "true"` only).
- `tests/e2e/routes.spec.ts`: `/tracks/first-steps` and `/projects/constellation-map` replace
  the old sample slugs, which now 404.

### Verified

- `npm run lint`: my files are clean; the run reports only M6 / M7 work in progress at the time
  (unused disable directives in `lib/auth/*`).
- `npm run typecheck`: my files are clean; the only errors are in `lib/tracer/instrument.ts`
  (M7, in progress).
- `npm test`: 42 files, 624 of 625 passing. The one failure is `progress-local-store.test.ts`
  ("adds XP and minutes to the local day"), in M6's `lib/progress` changes in progress.
  New, 48 tests: `landing-tutorial` (each task passes on its reference solution, fails on its
  starting code with its own message and still passes on later solutions, run in the `vm` test
  sandbox; FakeSandbox wording checks), `placement-score`, `queries-content` (synthetic tree,
  real track 1, `isBillingEnabled`).
- `npm run validate:content -- --no-exec`: content valid (6 glossary warnings in lesson prose).
- `npx playwright test tests/e2e/landing-*.spec.ts tests/e2e/learn-*.spec.ts
  tests/e2e/catalogue-*.spec.ts tests/e2e/routes.spec.ts`: 46 passed, 1 failed. The failure
  is `/challenges/sample-challenge` in `routes.spec.ts`: M8's real challenge route now returns
  404 for that placeholder slug, and M8 owns that line. The acceptance spec passed 3 of 3 with
  `--repeat-each=3`. No skipped tests. They cover:
  - the acceptance path: a fresh guest edits the landing editor (60 px line to 80 px line),
    gets the task's own message for a wrong answer, passes the three tasks, follows "Start your
    first project", reads the overview (pitch, live preview, 17 steps, step 1 marked), starts
    the build, passes "The first lines", returns to the overview, and sees "Continue", step 6
    marked "Your next step", step 5 ticked, and Continue reopening step 6. No console errors.
  - tutorial state kept across a reload, and hints;
  - `/learn` rings (0 of 25, then 3 of 25 from seeded completions); the placement quiz by
    keyboard only, its recommendation and reason, reload persistence, clearing, skipping
    part-way (nothing stored), and falling back to a published track;
  - `/tracks/first-steps`: 10 path items and 15 challenges, Start to the first lesson, and
    with seeded progress "Continue: Constellation map", done and started marks, then the link;
  - catalogue filters (concept, track, status with empty state, clear), an in-progress
    project, no badges with billing off;
  - overview metadata, `og:image`, and the OG route answering 200 `image/png`; 404 for an
    unknown project;
  - axe: no serious or critical violations on `/`, `/learn`, `/tracks/first-steps`,
    `/projects` and `/projects/constellation-map` in light and dark (also the quiz and a failed
    tutorial check); no horizontal scroll at 360 px on all five.

### Open

- Milestone 6: rings, ticks, catalogue status and the overview's next step read `useProgress`
  (via `components/tracks/use-progress.ts`) and `loadCode("project", slug)`; see DECISIONS.
- Milestone 7: replace the contents of `components/landing/VisualizerDemo.tsx`.
- Milestone 11: badges and the flag (see DECISIONS).

## Content tooling pass (after track 1)

Done. Details and reasons in DECISIONS.md, "Content tooling pass (after track 1)".

### Changed

- Syntax errors carry the browser's wording ("missing ) after argument list", "Invalid or
  unexpected token", "Unexpected identifier 'y'") at acorn's line and column
  (`lib/runner/sandbox/executor.ts`, one private method plus a two-line call site; sandbox
  rebuilt). `explain-error.ts` matches acorn, V8, SpiderMonkey and JavaScriptCore wordings,
  with 3 new patterns (`curly-quotes`, `unterminated-comment`, `number-before-name`).
- "Did you mean" from the AST: string/array/number/Map/object methods, well-known globals'
  members, the learner's own names and properties; never console methods for non-console
  values; misspelled properties behind "Cannot read properties of undefined".
- Output hints: line-break, blank-line, indentation, missing/extra-line hints; no more
  "punctuation differs" for line breaks.
- `value` paths: `title.length`, `name[0]`, `list[2].name`, `user["dark mode"]`, `tags.size`.
- hoist/card: predicates `cardShows`, `cardFieldMatches`, `cardRendered`; card text is
  `white-space: pre-wrap`.
- Validator: inline-Markdown check of hints, task text, check messages and quiz/choice options
  (links resolve, links start with `/`, link syntax, backticks); value-path and card-predicate
  arg checks; glossary-coverage warnings. Route rules exported from
  `lib/content/references.ts` (`internalRouteResolver`).
- Docs: lib/checker/README.md (card predicates, value paths, output hints, error
  explanations), lib/helpers/README.md (card whitespace), content/README.md (validator
  additions and a new "Patterns" section).
- Content: quoted error wording in `first-steps/reading-errors` (prompt of `slices-each`, the
  `packing-list` comments, section 2) and `glossary/syntax-error.ts`.
- Tests: `checker-tooling.test.ts` (new), `checker-explain-error.test.ts` (extended),
  `validator-authoring.test.ts` (new); fixture trees `hint-link-dangling`,
  `option-link-relative`, `glossary-unlisted`.

### Results

- `npm run lint`: clean.
- `npm run typecheck`: no errors in these files; 3 errors remain in M6's in-progress
  `tests/unit/achievements-rules.test.ts` and `tests/unit/streaks-freezes.test.ts`.
- `npm test` (with coverage): 50 files, 680 tests, all passing. `lib/checker`: 93.2%
  statements, 94.5% lines, 86.6% branches, 99.1% functions.
- `npm run build:sandbox`: `public/sandbox/runtime.js` 80.1 KiB.
- `npm run validate:content` (execution pass in headless Chromium on :3000): content valid,
  0 errors, 13 warnings, all of them the new glossary-coverage warnings (track 1 lessons
  `what-is-a-program` 6, `printing` 3, `values-and-types` 1, `variables` 1, `numbers` 1,
  `calling-functions` 1).
- `npx playwright test tests/e2e/check-*.spec.ts tests/e2e/runner-console.spec.ts`: 22 passed.

### Open

- Read-only footers: the editor re-applies authored line numbers on file switch, setting
  change and reload (finding in DECISIONS; `lib/editor` not changed). Authors lock headers only.
- The 13 glossary-coverage warnings are for the track 1 owners to triage (several are everyday
  words such as "type" and "number").

## Milestone 8: Challenges, playground, spaced review, reference, search

### Shipped

- **Challenges** (`/challenges`, `/challenges/[id]`; `components/challenges/`, `lib/challenges/`):
  list with a daily challenge (FNV-1a + murmur finaliser over `hoist-daily:YYYY-MM-DD`, modulo
  the sorted ids, learner's local date), filters for track, concept, difficulty and status
  (solved = challenge completion, in progress = saved code) plus a search within the list, all
  kept in the URL query (`/challenges?track=first-steps`). Solver: MDX statement (tables now
  render, see below), examples from the visible tests, autosaved editor (scope `challenge`),
  Run tests (visible only: table of test, input, expected, actual, pass/fail, first failure
  expanded with its message, console output and `explainError` card), Submit (visible + hidden;
  hidden tests show counts and the first failing authored label until solved), XP 20/40/80 once
  through the progress store, then the reference solution, explanation and alternative.
  Ctrl/Cmd+Enter runs, Ctrl/Cmd+Shift+Enter submits, `?` lists shortcuts, Reset with
  confirmation, Visualize (the learner's function plus a call with the first example), sticky
  action bar below `lg`. `generateStaticParams` (`dynamicParams = false`) and metadata.
- **Playground** (`/playground`; `components/playground/`, `lib/playground/`): modes Console,
  Page (index.html / style.css / main.js tabs) and Canvas (helpers, with a hand-written helper
  reference panel); Run and Ctrl/Cmd+Enter; live preview for page and canvas (400 ms debounce
  through `createDebouncedRunner`); console panel with error explanations; templates blank, pen
  drawing, DOM starter, fetch with mock data (its `fixtures.json` file is parsed on every run,
  so the mock data travels in links and snippets); Share encodes `{ mode, files, helpers }` with
  `encodeShare` into `/playground#v1.…`, copies it and shows it; opening a link decodes it (a bad
  link shows a plain message and a working editor); named snippets (device copy in IndexedDB as
  saved code scope `snippet` with `name`, plus `PUT /api/code/snippet/<id>` when signed in;
  list, open, delete); the device's working copy in localStorage; Visualize.
- **Spaced review** (`/review`; `components/review/`): finishing a lesson calls
  `addCardsForLesson` with its quiz questions and predict exercises (minimal edit in
  `LessonPlayer`'s completion effect). The session loads up to 15 due cards, renders each with
  its real content (quiz: `QuestionView` with explanations; predict: the program, the
  prediction and the real output, graded with `runExercise` like the lesson), calls
  `answerCard` per answer, and ends with correct/wrong counts, XP and links to the lessons behind
  misses. Empty states: no deck yet (link to /learn), or nothing due (next due date). Focus moves
  to each card's heading, to Next after an answer, and to the summary heading. Development-only
  `?today=YYYY-MM-DD` override.
- **Reference** (`/reference`, `/reference/[term]`; `components/reference/`): glossary A–Z grouped
  by letter with a letter index and a filter box, and the cheat sheet list. A slug resolves to a
  glossary term (definition, runnable example with Visualize, common mistakes, lessons that teach
  it, related terms sharing a lesson) or a cheat sheet (rendered MDX, Print button, print
  stylesheet: no header/footer/skip link/`data-print-hide`, light palette on white, one column,
  no breaks inside code, tables or list items, none after headings). Static params for every
  term and sheet.
- **Search** (`lib/search/`, `components/search/SearchPalette.tsx`, `SearchButton.tsx`,
  `scripts/build-search-index.ts`): MiniSearch over lessons (title, summary, concepts, section
  headings), projects (title, pitch, concepts), challenges (title, statement, concepts,
  difficulty), terms (title, definition) and cheat sheets (title, headings). Indexed fields
  `title`/`keywords`/`text`, stored only `type`, `title`, `excerpt` (110 chars), `meta`, `href`.
  Palette: Radix dialog on Ctrl/Cmd+K (also from inside the editor) or click; combobox with
  `aria-activedescendant`, results grouped Lessons / Projects / Challenges / Glossary / Cheat
  sheets, Up/Down, Ctrl+Home/End, Enter, Escape; recent searches (localStorage, try/catch); the
  index loads lazily on first open. `npm run build:search` now also runs in `predev` and
  `pretest:e2e`.
- **MDX tables**: `remark-gfm` added to `lib/mdx/render.tsx` and table/th/td components to
  `lib/mdx/components.tsx` (tables scroll inside their box). Before this, pipe tables in the
  cheat sheet and challenge statements rendered as raw text.

### Verified

- `npm run lint`: 0 problems.
- `npm run typecheck`: no errors in milestone 8 files; at the time of the run the only errors
  were in milestone 6's in-progress `tests/unit/streaks-freezes.test.ts`.
- `npm test`: `Test Files 1 failed | 58 passed (59)`, `Tests 1 failed | 809 passed (810)`; the
  failure is milestone 6's in-progress `tests/unit/auth-routes.test.ts`. Milestone 8 adds 6
  files, 35 tests, all passing: `challenges-daily` (determinism, order independence, a year
  spread over 15 ids at 10-40 each, day-to-day change), `challenges-filters`, `search-index`
  (build from the fixture content tree, stored fields only, grouping order, prefix and typo
  matching, lazy load with retry), `search-recent`, `playground-templates` (every template
  round-trips through `encodeShare`/`decodeShare`, fixtures parsing, mode switching, opening a
  link / a broken link / the draft, guest snippets with 401 and an accepting API),
  `review-ui-session` (reducer, summary, lesson cards).
- `npm run build:search`: 84 documents (8 lessons, 2 projects, 15 challenges, 58 terms, 1
  cheat sheet), 56.3 KiB.
- `npm run validate:content -- --no-exec`: content valid (warnings only, from the tooling pass).
- `npx playwright test` on `tests/e2e/challenges-*.spec.ts`, `playground-*`, `review-*`,
  `reference-*`, `search-*` and `routes.spec.ts`: `44 passed (2.4m)` on a quiet dev server, no
  skipped tests. Later runs on the dev server shared with three other agents were noisy (page
  loads over 30 s, `ECONNRESET`); the last full run was `43 passed`, the failure a 30 s
  `page.goto` timeout on `/lessons/first-steps/printing` in `routes.spec.ts`, which passed on
  rerun. M4's lesson and a11y specs (touched files: LessonPlayer, lib/mdx) still pass:
  `9 passed`. What the new specs prove:
  - `shout` solved with the editor hook: visible tests table (`"hello"` / `"HELLO!"` /
    `"hello"`), the first failure expanded, a wrong submission says
    `shout("hello") returned "HELLO".`, a hidden-only failure names "no words at all", a
    ReferenceError is explained,
    the solution earns +20 XP once, reveals the solution and alternative, survives a reload and
    shows under `?status=solved`; the list's daily challenge, difficulty/concept/search filters
    in the URL; Ctrl+Enter and `?` outside the editor; 360 px; axe.
  - **Acceptance:** a Page-mode program shared with the Share button opens in a new browser
    context with the same mode and files (and the same preview); a canvas link made with
    `encodeShare` in the test process opens in a new context too; a damaged link explains
    itself and the editor still runs; pen, DOM and fetch templates (edited fixtures and broken
    JSON); guest snippet save, reload, open and delete; 360 px; axe (page and template dialog).
  - `first-steps/printing` completed: 6 cards, nothing due today ("You have 6 cards"); with
    `?today=<tomorrow>` 6 cards with real content (one missed on purpose), focus on Next, summary
    5 / 1 / +12 XP with a link to the lesson; the missed card returns the day after and is
    answered by keyboard alone; empty deck state; 360 px; axe on card and summary.
  - Glossary filter and letter index; a term page runs its example ("We made 3 bowls of soup.")
    and links to its lesson and related terms; the cheat sheet under print media hides the
    header, footer and Print button, prints on white even in dark theme, keeps code blocks
    whole; every `/reference/...` link on two lessons and the cheat sheet answers 200; an
    unknown slug is 404; 360 px and axe on all three pages.
  - Ctrl+K opens search, "template literal" shows groups in order, arrows move
    `aria-activedescendant`, Enter opens `/reference/template-literal`, the recent search comes
    back, Escape closes; the button opens it; no-results message; Ctrl+K from inside the editor;
    axe and 360 px with the palette open.

### Open

- `next build` was not run in this shared tree (other agents' dev servers); the new dynamic
  routes use `generateStaticParams` with `dynamicParams = false`.
- Visualize still uses `components/lessons/VisualizeButton.tsx` (playground link) until
  milestone 7 replaces it in place; challenges, the playground and term examples pass
  `files`/`mode`.
- The search index is 56 KiB for 84 documents; at the full curriculum (about 430 documents)
  expect roughly 300 KiB before gzip. If that is too much for milestone 12's budget, index
  challenge statements by their first paragraph only.
- The review page renders every possible card on the server (about 50 today, about 550 with the
  full curriculum). If the page grows too heavy, split the deck content per track.
- Signed-in snippet listing comes from the device; a second device sees account snippets only
  after milestone 6's sync pulls saved code (there is no list endpoint).

## Milestone 6: Progress and accounts (done)

### Shipped

- **Accounts** (`lib/auth/`, `app/api/auth/*`, `app/api/account`): sign up (email, display
  name, password of 10+ characters checked against a bundled list of about 630 common
  passwords), log in, log out, change password, password reset by single-use one-hour token
  through a `Mailer` interface (`lib/mail`: `ConsoleMailer` in development, `NullMailer` in
  production), rename, delete account with every row (cascade). argon2id hashes; server-side
  sessions (256-bit token in an httpOnly SameSite=Lax cookie, SHA-256 stored, 30 days,
  sliding); every session ends on password change, reset and deletion. Origin check on every
  mutating route, token-bucket rate limits per IP and route (429 with Retry-After), Zod
  validation and typed JSON errors everywhere, 401 on every user route when logged out.
- **Pages**: `/login`, `/signup` (both honour same-origin `?redirect=`), `/login/forgot`,
  `/login/reset`; header user menu (Dashboard, Settings, Log out) and the same in the mobile
  drawer.
- **Guest → account merge and sync** (`lib/progress/merge.ts`, `sync.ts`, `server.ts`,
  `sync-schema.ts`, `app/api/progress`, `app/api/progress/sync`, `app/api/code/[scope]/[id]`):
  one commutative, associative, idempotent merge for completions (highest XP, reveals folded
  in), reveals, saved code (newest copy per file), activity (per-device counters, summed),
  review cards and achievements; state-based sync events through an IndexedDB offline queue,
  debounced 1 s, replayed in order, acknowledged by id; pull-and-merge on every signed-in page
  load behind a short read gate; settings merged by "newer edit wins". M4's hooks and stores
  are unchanged for the UI; `useProgress` gained `reload()`.
- **Progress features**: published level curve (`levels.ts`, level n at 50·n·(n−1) XP);
  streaks with freezes computed from activity days (`streaks.ts`, `days.ts`); daily goal
  (`goals.ts`); 25 achievements (`achievements.ts`); spaced-review data layer with the agreed
  API (`review.ts`: `addCardsForLesson`, `getDueCards`, `answerCard`, `getDueCount`,
  `getAllCards`); certificates (`certificates.ts`, `GET /api/certificates/[id]`); content index
  for client components (`content-index.ts`, `server-index.ts`); dashboard view model
  (`dashboard.ts`).
- **`/dashboard`**: continue card with deep link, streak and freezes, XP and level bar, daily
  goal ring (SVG, `role="progressbar"` with `aria-valuenow`), reviews due linking to `/review`,
  progress bars for every track, 12-week activity grid (84 labelled cells), recent
  achievements; a teaching empty state for new learners and a quiet "Create a free account to
  keep this" line for guests.
- **`/settings`**: profile, change password, theme, editor font size, tab width, key bindings
  (default/Vim), reduced motion, daily goal, JSON data export, plan status ("Free"/"Pro", link
  to `/pricing` when `isBillingEnabled()`), delete account (dialog, password).
- **Database**: additive migration `drizzle/0001_progress_sync.sql` (review card lesson, kind
  and review time; per-file code times; activity items and per-device counters; `reveals`
  table). `npm run db:seed-pro -- <email> [--free]` sets `users.plan`.

### Verified

- `npm run lint`: 0 problems. `npm run typecheck`: 0 errors.
- `npm test -- --coverage`: `Test Files 65 passed (65)`, `Tests 870 passed (870)` (whole
  repository). Milestone 6 adds `auth-helpers`, `auth-routes` (every route handler in-process
  on an in-memory database), `merge-properties` (commutativity, idempotence and associativity
  over 300 seeded random snapshots, plus each rule), `streaks-freezes` (freezes, month and year
  boundaries, leap day, DST, time-zone trust window), `levels-curve`, `achievements-rules`
  (also the content index and dashboard model), `review-scheduling`, `sync-server` (applySync,
  certificates, saved code on SQLite), `sync-client` (the device engine against an in-process
  server using the real `applySync`: merge, queue, offline replay, 401, log-out, boot, read
  gate, settings) and `progress-activity`. Line coverage of `lib/progress/**`: **97.4 %**
  (958/984); `lib/auth/**` 93-100 % per file; `lib/mail` 100 %.
- `npm run validate:content -- --no-exec`: content valid (warnings only, from content tooling).
- `npx playwright test tests/e2e/auth-*.spec.ts tests/e2e/dashboard-*.spec.ts
  tests/e2e/sync-*.spec.ts tests/e2e/routes.spec.ts`: `39 passed (3.6m)`, no skipped tests:
  - **(a)** a guest passes a printing exercise and the first practice step of
    constellation-map, edits the file again, signs up: the dashboard shows the same XP, the
    continue card and the "First task" achievement, and the workspace shows the newest code;
  - **(b) acceptance criterion**: a second browser context with no local data logs in and sees
    the same XP, continue card, track progress, step, code and passed tasks; a further test
    shows a change on one signed-in browser reaching another after a reload;
  - **(c)** password reset through the dev outbox link (`/api/dev/outbox`), single use, old
    password refused; **(d)** 429 with Retry-After from `reset-request`; **(e)** 403 for a
    foreign or missing Origin (also on signed-in sync); 401s when logged out;
  - **(f)** settings round-trip for a guest (reload) and through the account (second browser),
    Vim reaches the editor (block cursor), data export downloads valid JSON; profile rename;
    password change logs out the other device;
  - **(g)** delete account: wrong password refused, then everything gone, logged out, device
    copy cleared, log-in refused;
  - **(h)** axe: no serious or critical issues on `/login`, `/signup`, `/login/forgot`,
    `/login/reset`, `/settings` (guest and signed in, with the delete dialog), `/dashboard`
    (empty and with progress); **(i)** 360 px without horizontal scroll on the same pages.
- `npm run build`: succeeds; `/dashboard`, `/settings`, `/login`, `/signup` are static, the API
  routes dynamic.
- `db:seed-pro` checked on a scratch database (grant, revoke, unknown email, usage).

### Open

- Rate-limit buckets are per process (see DECISIONS); a multi-instance deployment needs a
  shared store, and the proxy must overwrite `X-Forwarded-For`.
- Production needs `HOIST_PUBLIC_URL` (reset links) and a real `Mailer`; until then reset emails
  are dropped in production (logged without the link).
- The Playwright `webServer.env.HOIST_DB_PATH` (`data/e2e.db`) applies only when Playwright
  starts the dev server; a reused server writes test accounts to `data/hoist.db`.
- Hint use is not recorded, so there is no hint achievement.
- The localStorage shim contents of projects stay on the device (not synced).
- Milestone 11: the printable certificate page reads `GET /api/certificates/[id]`; the
  entitlement check reads `users.plan` (shown on `/settings`).

## Milestone 7: Step-through visualizer (done)

### Shipped

- **Tracer** (`lib/tracer/`): `instrument.ts` (acorn analysis + line-preserving splices through
  the runner's `SourceEditor`), `runtime.ts` (the in-sandbox recorder, global `__hoist$tr`),
  `values.ts` (values, stable heap ids, heap versions), `event-loop.ts` (timer, microtask and
  promise logging inside the sandbox), `recording.ts` (host-side batch assembly), `schema.ts`
  (Zod), `types.ts`, `replay.ts` (heap at a step, reachable objects, event-loop state with
  explanations, values and steps in words), `examples.ts` (the five prepared examples: loop,
  closure, recursion, shared reference, promise chain with a timeout and a microtask).
- **Runner, additive only:** `RunRequest.trace` now instruments the program (`prepare.ts` passes a
  transform to `linkProgram`, new optional `LinkOptions`); the executor installs the recorder,
  posts `trace` messages and reports uncaught errors and the end of the run to it; the host folds
  the batches into `RunResult.trace`. `GLOBALS.trace`, `TraceMessageSchema` and
  `RunResultSchema.trace` added. Untraced runs are byte-for-byte unchanged.
- **Visualizer UI** (`components/visualizer/`): `Visualizer`, `VisualizerDialog` (Radix, full
  screen on phones), `VisualizeButton`, `Controls` (first, back, play/pause, forward, last,
  speed 0.5×–4×, scrubber with `aria-valuetext` "step n of N: line L"), `VariablesPanel`
  (scopes innermost first, changed values marked and flashed), `CallStackPanel`,
  `TraceConsolePanel`, `MemoryView` (deterministic SVG layout in `memory-layout.ts`, text
  description for screen readers), `EventLoopView` (call stack, microtask queue with waiting
  reactions, task queue, explained log), `player.ts` (playback reducer), `useTraceRun.ts`.
  Keyboard: Left/Right, Space, Home/End; polite live region throttled while playing.
- **Entry points:** the lesson player's Visualize button opens the dialog with the example's
  current (edited) files (`components/lessons/VisualizeButton.tsx` re-exports the new button);
  `components/visualizer/index.ts` exports `Visualizer`, `VisualizerDialog`, `VisualizeButton`
  for milestone 8; `components/landing/VisualizerDemo.tsx` is now a live, compact replay of the
  loop example that records when scrolled into view and auto-plays (waits for Play under reduced
  motion).
- **Editor (additive):** the error-line decoration takes `kind: "trace"` (accent bar, "▶"
  marker, scrolls only inside the editor); `CodeEditor`'s `errorLine` prop passes it through.
- **Dev harness** `/dev/visualizer?example=…` (`window.__hoistTrace.record/show`), 404 in
  production unless `HOIST_DEV_HARNESS=1`.

### Verified

- `npm run lint`: 0 problems. `npm run typecheck`: 0 errors.
- `npm test -- --coverage`: `Test Files 65 passed (65)`, `Tests 870 passed (870)` (whole
  repository at the time). Milestone 7 adds `tracer-instrument` (48), `tracer-pipeline` (6),
  `tracer-replay` (12), `visualizer-player` (9) and `visualizer-panels` (13). Line coverage:
  `lib/tracer` **95.18 %** (event-loop 97.9, examples 100, instrument 94.5, replay 98.9,
  runtime 97.4, values 85.4), `lib/runner` 97.75 %, `lib/runner/sandbox` 96.29 %. (Earlier runs
  of the same command saw one flaky failure each in `sync-client` and `workspace-exercises`,
  outside this milestone; with `--coverage.reportOnFailure` every test passed.)
- `npm run validate:content -- --no-exec`: "content valid".
- `npm run build:sandbox`: `public/sandbox/runtime.js` 80.3 KiB, no Zod or acorn inside.
- Playwright, `visualizer-*.spec.ts` with `runner-*.spec.ts` and `sandbox-security.spec.ts`:
  **44 passed (2.9m)** on the running dev server. Also `lesson-mouse`, `lesson-keyboard`,
  `a11y-lesson-workspace`: 9 passed; `smoke` + `routes`: 26 passed (two routes first hit the
  30 s timeout while the dev server compiled, then passed).
- What the tests prove:
  - unit, in Node `vm` realms with the real recorder: the loop's `sum` changes to 1, 3, 6, 10, 15
    on five steps after its declaration; the closure's `count` lives in `makeCounter`'s scope
    (1, 2, 3 across calls, `makeCounter` off the stack); recursion reaches five `factorial`
    frames, returns 1, 2, 6, 24, 120 and unwinds; `scores` and `sameScores` hold one heap id
    whose version changes at the step after `push` while `copy` never changes; the promise
    example prints A–F in the engine's order, and the event-loop log orders schedule, enqueue,
    start and end the same way (the second `then` is queued only after the first ran, behind
    the queued microtask; the timeout runs last);
  - 33 snippets (try/catch/finally, labelled loops, switch, classes with private fields and
    static blocks, getters with side effects, destructuring, template literals, arrows, default
    parameters, spread, generators, async/await and top-level await, timers, closures in loops,
    recursion, hoisting, Map/Set, `this`/call/apply/bind, a var/function name clash, runtime
    errors, TDZ, a thrown non-error) print and throw exactly the same traced and untraced, and
    traced errors end on the error's line;
  - the 2,000-step cap (10 batches of 200, `capped: true`, program output unchanged); every line
    keeps its number and the output parses;
  - through the real `prepareRun` → `Executor` → host pipeline, with every message validated by
    the protocol schema: `RunResult.trace` arrives complete before `done`, errors end the
    recording, the runtime's own promises are not logged, and callbacks carry their call-site
    lines (3, 8, 12, 16);
  - in Chromium: each example scrubbed to its key steps (variables panel, call-stack depth,
    memory arrow count and targets, mutated box, event-loop queues and running task, console so
    far); keyboard control and live-region text; the scrubber by keyboard and the highlighted
    line (accent, not error); axe with no serious or critical issues in light and dark; 360 px
    with stacked panels, a full-screen dialog and no sideways scroll; a real lesson's Visualize
    button (focus moves in, returns on Escape; edited code is what gets replayed); an error step
    in the error colour; the cap notice; a syntax error shown instead of a replay; the landing
    demo auto-plays, and waits for Play under reduced motion.

### Open

- Promise reactions on promises whose settling the tracer cannot observe (from async functions,
  `fetch`, `new Promise`) are shown as "waiting for its promise" until they run, then enqueue
  and start on the same step (see DECISIONS).
- In traced runs `Function.prototype.toString` of learner functions shows the instrumented
  source; lexical declarations directly inside `switch` cases are not listed as variables.
- Later tracks' lessons on closures, recursion, references and async should embed the prepared
  examples (`traceExample(id)` from `lib/tracer/examples.ts`) with `visualize: true`.
- `tests/e2e/lesson-mouse.spec.ts` (milestone 4) now opens and closes the visualizer dialog
  instead of checking the old playground link.

## Milestone 9 — track 2 challenges and cheat sheet

- 15 challenges in `content/tracks/decisions-and-loops/challenges/`, all `access: "pro"`:
  easy (5) `sign-word`, `step-badge`, `in-range`, `count-label`, `day-kind`; medium (6)
  `leap-year`, `digit-count`, `multiples-sum`, `reverse-text`, `vowel-count`, `tick-tock`; hard (4)
  `prime-check`, `digital-root`, `squeeze-runs`, `times-grid`. 3 visible + 4–6 labelled hidden
  tests each; solution and a different-approach alternative pass; every starter fails ≥1 test.
- Only track 1–2 concepts: no arrays, `for...of` or helper functions. Code strings are template
  literals with real line breaks (easier to read than `\n` strings). `in-range` ships the
  tempting `low <= value <= high` as its failing starter; `prime-check` has a 2,147,483,647 hidden
  test so trial division up to `n` hits the loop guard and the square-root bound is needed.
- Cheat sheet `content/cheatsheets/decisions-and-loops.{ts,mdx}` (slug `decisions-and-loops`),
  wired like first-steps: comparisons, booleans, if/else, logical operators and short-circuiting,
  the six falsy values, switch, the conditional operator, while/do...while, for, break/continue,
  nested loops (with a hoist/grid snippet), a trace table, and common loop mistakes with the loop
  guard's exact message. Links only to glossary terms that exist.

## Milestone 9 — track 3 challenges and cheat sheet

- 15 challenges in `content/tracks/functions/challenges/`, all `access: "pro"`: easy
  `welcome-default`, `sum-all`, `count-down-text`, `tidy-name`, `pure-spend`; medium
  `multiplier-factory`, `power-by-recursion`, `digit-sum`, `counter-factory`, `widest-gap`,
  `apply-times`; hard `fast-fibonacci`, `nesting-depth`, `branching-sentences`,
  `letter-palindrome`. Each has 2-3 visible and 4-6 labelled hidden tests, a starter that fails
  at least one test, a solution, an alternative and an explanation. Track 1-3 concepts only (no
  arrays beyond a rest parameter's `.length` and indexes, no array methods, no objects).
- Challenge tests can pass and return only data, never functions. Closure and callback
  challenges therefore ship a small driver in the starter ("The tests call X. Leave it as it
  is.") that makes the closure or passes the callback and returns a primitive; `functionName`
  is the driver (`scale`, `countTimes`, `nestAndDouble`, `twoEndings`). Tests that repeat an
  earlier call catch state kept outside the function (`pure-spend`, `counter-factory`).
- Cheat sheet `content/cheatsheets/functions.{ts,mdx}` (slug `functions`), wired like
  first-steps: three ways to write a function, parameters/arguments/return and early return,
  default and rest parameters, scope and the scope chain, callbacks and higher-order functions
  (`fn` vs `fn()`), closures, recursion and the call stack, pure functions and side effects,
  common mistakes (missing `return`, arrow braces, "Maximum call stack size exceeded", TDZ).
  Every code block runs as written; links only to glossary terms that exist.

## Milestone 9 — track 3 lessons 6–9

- Four lessons in `content/tracks/functions/lessons/`, all `access: "pro"`, 8 sections and a
  5-question quiz each: `callbacks` (697 words; 3 code, 1 blanks, 1 predict, 1 fix),
  `closures` (720; 2 code, 1 blanks, 1 order with `checkIndent`, 1 predict, 1 fix), `recursion`
  (931; 2 code, 1 blanks, 1 predict, 1 fix) and `pure-functions` (694; 2 code, 1 blanks, 1
  `choice` with `multi: true`, 1 predict, 1 fix). Visualizer examples: the closure counter
  (`count` persisting under `makeCounter`) and `factorial(4)` (stack growing and unwinding),
  plus four other explain examples with `visualize: true`.
- Returned functions are checked with `call` on the top-level binding the program makes
  (`addTen`, `hello`, `ticket`, `wallet`). `call` checks in one task share one run, so a sequence
  of calls checks state kept in a closure (wallet: 15, "Not enough money", 0, then a second
  wallet). Callbacks cannot be passed as `call` arguments, so callback tasks check output or a
  value built by the learner's own call. Recursion tasks add `structure` `recursiveCall`; pen
  tasks use `helperCalls` (`drawsClosedShape`, `countOf`, `sequence`).
- 11 glossary terms created: `callback`, `higher-order-function`, `closure`, `state`,
  `recursion`, `base-case`, `recursive-case`, `call-stack`, `stack-overflow`, `pure-function`,
  `side-effect`.

## Milestone 9 — track 2 lessons 6–10

- 5 lessons in `content/tracks/decisions-and-loops/lessons/`, all `access: "pro"`, each with a
  5-question quiz: `while-loops` (7 sections, 746 words; 2 code, 1 blanks, 1 predict, 1 fix),
  `for-loops` (8, 721; 2 code, 1 blanks, 1 predict, 1 fix), `break-and-continue` (8, 651; 3
  code, 1 predict, 1 `choice` with `multi: true`, 1 fix), `nested-loops` (8, 735; 3 code, 1
  predict, 1 `order` with `checkIndent: true`, 1 fix) and `tracing-loops` (8, 645; 2 code, 1
  blanks, 3 predict including one `answerMode: "choose"`, 1 fix).
- `hoist/grid` in canvas mode in three lessons (for-loops, break-and-continue, nested-loops),
  checked with `gridHasPattern` plus `countOf: "setCell"`; `getCell` drives a `break`.
  Visualizer: `tracing-loops` steps through the trace-table example; six other loop examples
  also set `visualize: true` (all under ~40 statements).
- Two fix starters (`stuck-loop`, `skipped-update`) are infinite loops: they fail through the
  loop guard (`LoopGuardError` after 3 s), which the validator accepts; their `wrongExample`s
  finish quickly. Neither logs inside the endless part, so the console is not flooded.
- 14 glossary terms created: `loop`, `while-loop`, `iteration`, `increment`, `decrement`,
  `infinite-loop`, `for-loop`, `accumulator`, `off-by-one-error`, `break` (written to cover
  `switch` too; the lessons-A agent added its lesson), `continue`, `nested-loop`, `tracing`,
  `trace-table`.

## Milestone 9 — track 2 lessons 1–5

- 5 lessons in `content/tracks/decisions-and-loops/lessons/`, all `access: "pro"`, 8 sections and
  a 5-question quiz each: `booleans-and-comparisons` (821 words; 2 code, 1 blanks, 1 predict with
  `answerMode: "choose"`, 1 fix), `if-else` (716; 2 code, 1 blanks, 1 `order`, 1 predict, 1 fix),
  `logical-operators` (808; 2 code, 1 blanks, 1 predict, 1 fix), `truthy-and-falsy` (693; 2
  code, 1 blanks, 1 `choice`, 1 predict, 1 fix) and `switch-and-conditional` (803; 2 code, 1
  blanks, 1 predict, 1 fix). Every console explain example sets `visualize: true`.
- Visible payoffs: `if-else/fuel-gauge` picks the pen colour with an `else if` chain (canvas);
  `switch-and-conditional/locker-card` sets a `hoist/card` field with the conditional operator
  (canvas, checked with `cardShows`). Conditional logic is checked with `noHardcode` on the
  inputs, with starting values chosen so the mutated input lands in another branch.
- 13 glossary terms created: `comparison-operator`, `strict-equality`, `if-statement`,
  `condition`, `block`, `branch`, `logical-operator`, `short-circuit-evaluation`, `truthy`,
  `falsy`, `switch-statement`, `fall-through`, `conditional-operator`. Extended: `boolean`,
  `operator-precedence`, `type-conversion`, `break` (lesson 5 meets `break` first, in `switch`).
- `npm run validate:content`: zero errors and zero warnings for these lessons and terms; every
  wrong example, fix starter, wrong answer and wrong order was run and its message read.

## Milestone 9 — track 3 lessons 1–5

- 5 lessons in `content/tracks/functions/lessons/`, all `access: "pro"`, 8 sections and a
  5-question quiz each: `declaring-and-calling` (677 words; 3 code, 1 `order`, 1 predict, 1 fix),
  `parameters-and-return` (800; 3 code, 1 predict with `answerMode: "choose"`, 1 fix), `scope`
  (882; 3 code, 1 predict, 1 fix), `function-expressions-and-arrows` (742; 3 code, 1 `choice`,
  1 predict, 1 fix) and `default-and-rest-parameters` (680; 3 code, 1 blanks, 1 predict, 1 fix).
- Behaviour checks are mostly `call` checks on the learner's function (including boundary
  arguments); `structure` only where the task is the form itself (declare with `function`, use
  an arrow, use a rest parameter, a loop inside `printRow`). `noHardcode` proves `levelScore`
  reads the global `bonus`. Pen payoffs: `drawTriangle`, `drawPolygon(sides, length)` and
  `drawSquare(size = 50, shade = "black")`, checked with `countOf`, `drawsClosedShape` and
  `helperCalls` sequences.
- Visualizer: `scope` section 5 steps through a shadowing + call-stack example (`playRound` ->
  `addPoints`); `declaring-and-calling` and `parameters-and-return` explain examples also set
  `visualize: true`. `var` is mentioned once, in `function-expressions-and-arrows` (hoisting).
- Arrays (rest parameters) are introduced only as "a list of values" with `.length`, `[i]` and
  an index `for` loop; no array is printed.
- 16 glossary terms created: `function-declaration`, `function-body`, `return-statement`,
  `early-return`, `scope`, `global-scope`, `local-variable`, `block-scope`, `scope-chain`,
  `shadowing`, `function-expression`, `arrow-function`, `hoisting`, `default-parameter`,
  `rest-parameter`, `array` (minimal; track 4 should extend it). Extended: `function`,
  `function-call`, `parameter`, `argument`, `return-value`, `call-stack`.
- `npm run validate:content`: zero errors and zero warnings for these lessons and terms.

## Milestone 9 — track 2 projects

- 3 guided projects in `content/tracks/decisions-and-loops/projects/`, all canvas mode with
  `hoist/grid`, 150 minutes, three extensions, three hints per task (hint 2 links a glossary
  term), header-only `readOnly`:
  - `pixel-quilt` (free): 19 steps, 8 tasks (one row with `for`, nested loops, stripes with
    `%`, checkerboard, border with `||`/`else if`, two diagonals, a gold-cell counter). Checks:
    8 `gridHasPattern`, 1 `structure` (for loop), 1 `value`, 1 `output`.
  - `crossing-signal` (pro): 15 steps, 8 tasks (a `while` clock over 16 ticks, a `switch` state
    machine go -> ready -> stop + walk sign -> flashing amber -> go, a `? :` walk label).
    Checks: 7 `gridHasPattern`, 4 `structure` (while, switch, break, `?:`), 2 `output`.
  - `dice-race` (pro, `seed: 8`): 15 steps, 7 tasks (one roll, `while` until the finish,
    round counter, Blue with `&&`, `break` when Red crosses, `if`/`else` winner, gold crown).
    Checks: 5 `gridHasPattern`, 1 `structure` (while), 6 `value`, 5 `output`.
- `npm run validate:content`: zero errors and zero warnings for the three projects (every task
  fails on its starting files and passes on `filesAfter`; last `filesAfter` = solution).

## Milestone 9 — track 3 projects

- 3 guided projects in `content/tracks/functions/projects/`, each 150 minutes, with the track 1
  arc (2 intro, "what you are building" running the solution, alternating concept/practice,
  2 recaps), `filesAfter` per practice step, three extensions and three hints per task:
  - `bill-splitter` (free, canvas + `hoist/card`): 19 steps, 9 tasks, 30 checks: 14 `call`,
    8 `cardShows`, 5 `noHardcode`, 2 `output`, 1 `structure` (loop).
  - `password-strength` (pro, dom mode): 17 steps, 8 tasks, 44 checks: 35 `call`, 8 `dom` (each
    after an `input` event on `#password`), 1 `structure` (loop within `hasDigit`).
  - `fractal-tree` (pro, canvas + `hoist/pen`): 19 steps, 10 tasks, 27 checks: 10 pen
    predicates (6 `linesConnect`, 2 `travelsWithPenUp`, 2 `usesAtLeastNColors`), 6 `countOf`,
    4 `sequence`, 3 `structure` (1 declaration, 2 `recursiveCall`), 2 `call`, 1 `value`,
    1 `output`. Tree fits x -121..121, y -180..59; bush x 113..187.
- No arrays, objects or DOM code for learners: the card's `render({...})` and the page wiring
  are scaffold. Hint links use existing glossary terms only; no glossary terms created.
- `npm run validate:content`: zero errors and zero warnings for the three projects (every task
  fails on its step's starting files and passes on `filesAfter`; last `filesAfter` equals
  `solutionFiles`). `typecheck`, `eslint` and `prettier --check` clean.

## Milestone 9 — track 5 challenges and cheat sheet

- 15 challenges in `content/tracks/the-dom/challenges/`, all `access: "pro"`, console mode (the
  challenge runner has no DOM), so each one is the pure logic behind a DOM task:
  - easy (5): `class-names`, `escape-html`, `countdown-text`, `rgb-to-hex`, `readable-text`;
  - medium (6): `toggle-class`, `parse-pairs`, `list-html`, `hex-to-rgb`, `signup-errors`,
    `select-all` (querySelectorAll over a `{ tag, id, classes, children }` tree);
  - hard (4): `selector-path` (root-to-node path, backtracking), `dispatch-order` (capture,
    target and bubble visits with `stopPropagation`), `todo-reducer` (driver `replay` reports
    `untouched` by comparing `JSON.stringify` before and after each `next` call), and
    `debounce-runs` (trailing, leading and both).
  - 2–3 visible and 5–6 labelled hidden tests each; every starter fails at least one test. No
    regular expressions, `??`, `?.` or try/catch (later tracks).
- Cheat sheet `content/cheatsheets/the-dom.{ts,mdx}` (slug `the-dom`): one practice page for
  page mode, then tree, selecting, text/attributes/dataset/classes/styles, creating and
  removing, events, bubbling and delegation, forms, timers and animation frames, localStorage
  with JSON, rendering from state, an innerHTML security note and a common-mistakes table.
  Links only to glossary terms that exist.
- `npm run validate:content`: zero errors and zero warnings for these items.

## Milestone 9 — track 4 challenges and cheat sheet

- 15 challenges in `content/tracks/arrays-and-objects/challenges/`, all `access: "pro"`:
  - easy (5): `sum-of-evens`, `drop-falsy`, `first-of-each`, `swap-keys-values`, `cart-total`;
  - medium (6): `tally-items`, `group-by-field`, `zip-pairs`, `top-scorers`, `common-items`,
    `chunk-list`;
  - hard (4): `path-lookup`, `settings-from-json`, `top-words`, `tag-a-note`.
  Each has 2–3 visible and 4–6 labelled hidden tests; args and expected values are arrays and
  plain objects (deep-equal, key order ignored). Every starter fails at least one test; every
  alternative takes a different route (loop vs `filter`/`reduce`, Set vs `includes`, recursion
  vs loop, selection vs `sort`, JSON round trip vs copy-on-write).
- `tag-a-note` checks "do not mutate the input" through a driver (`tryAddTag`) that returns
  `{ result, newArray, inputUnchanged }`; its starter is the classic shallow-copy bug.
  `settings-from-json` introduces `try`/`catch` and `Array.isArray` in its statement;
  `top-words` introduces `localeCompare`.
- Cheat sheet `content/cheatsheets/arrays-and-objects.{ts,mdx}` (slug `arrays-and-objects`):
  13 sections from indexing to common mistakes, including a mutating-vs-copying table and the
  JSON round-trip limits. Every code block was run; links only to existing glossary terms.
- `npm run validate:content`: zero errors and zero warnings for these items. `typecheck`,
  `eslint` and `prettier --check` clean.

## Milestone 9 — track 5 projects (colour-mixer, todo-list)

- 2 guided projects in `content/tracks/the-dom/projects/`, dom mode (`index.html` locked whole,
  learners write `main.js` below a header-only `readOnly`), the track 1 arc (2 intro, "what you
  are building" running the solution, alternating concept/practice, 2 recaps), `filesAfter` per
  practice step, three extensions, three hints per task (hint 2 links a lesson or term):
  - `colour-mixer` (free, 150 min): 17 steps (6 practice), 11 tasks, 39 checks: 28 `dom` (22
    with `input`/`click`/`keydown` events, 4 on computed `background-color`), 11 `call`
    (`toHex`, `hexColour`, `isLight`). Sliders -> labels, `rgb()` swatch, hex code, `light` class
    by a brightness threshold, palette array of `{ r, g, b }` drawn as `<li>`s with no repeats,
    click and Enter restore (tabIndex/role).
  - `todo-list` (pro, 180 min): 17 steps (6 practice), 12 tasks, 44 checks: 33 `dom` (24 with
    `input`/`submit`/`click` events), 9 `call`, 2 `structure` (`preventDefault`;
    `list.addEventListener` for delegation). State + `render`, form with blank guard, done
    class + `countText`, delegated tick/delete via `data-index`, filters with `visibleItems`,
    active button, clear completed, `loadItems`/`start`/`saveItems` with JSON in localStorage.
- `npm run validate:content`: zero errors on both projects except the expected
  `the-dom/rendering-from-state` "not found" (prerequisite + 2 links) while that lesson is being
  written. `typecheck`, `eslint` and `prettier --check` clean. No glossary terms created.

## Milestone 9 — track 4 lessons 1–6

- 6 lessons in `content/tracks/arrays-and-objects/lessons/`, all `access: "pro"`, 8 sections and a
  5-question quiz each: `creating-arrays` (923 words; 2 code, 1 blanks, 1 predict, 1 fix),
  `changing-arrays` (898; 2 code, 1 blanks, 1 predict, 1 fix), `for-of` (697; 2 code, 1 blanks,
  1 `order`, 1 predict, 1 fix), `map-filter-find` (665; 3 code, 1 blanks, 1 predict with
  `answerMode: "choose"`, 1 fix), `reduce` (721; 3 code, 1 blanks, 1 predict, 1 fix) and
  `sorting-and-searching` (707; 2 code, 1 blanks, 1 `choice`, 1 predict, 1 fix).
- Visualizer: `changing-arrays` steps through two names for one array, then a `slice()` copy
  (memory view shows two arrows to one box, then two boxes); `reduce` steps through a
  block-body callback so `sum` grows 0 -> 4 -> 14 -> 20. Four other explain examples also set
  `visualize: true`. Visible payoffs: `hoist/grid` rows from a colour array (forward and
  reversed) and a bar chart drawn cell by cell with `for...of`; `hoist/chart` `bar` of mapped,
  filtered and sorted arrays (checked with `value` plus a `helperCalls` `bar` sequence);
  `console.table` in an example. No objects in learner code (track 4 lesson 7 introduces them).
- Checks: `value` (incl. paths `top.length`), `call` (`lastOf`, `withExtra`, `totalCost`,
  `longestWord`), `output`, `gridHasPattern`; `structure` only where the task names the tool
  (`for...of`, `map`, `filter`, `reduce`, `push`, `indexOf`, `for`).
- Glossary: created `array-literal`, `for-of-loop`, `array-map`, `array-filter`, `array-find`,
  `array-reduce`, `array-sort`, `compare-function`; extended `array`, `index`, `accumulator`,
  and `mutation` (written concurrently by the lessons-B agent; its version kept).
- `npm run validate:content`: zero errors and zero warnings for these lessons and terms; every
  wrong example, fix starter and wrong order was run and its message read. `typecheck`,
  `eslint` and `prettier --check` clean.

## Content tooling pass 2

- `npm run validate:content -- --only <prefix,...>` (`lib/content/scope.ts`, wired into
  `scripts/validate-content.ts` and `runExecutionChecks`): in-scope issues only, execution only
  for in-scope items, missing targets outside the scope downgraded to warnings
  "(outside --only scope)", full summary table, exit code from in-scope errors. 11 tests in
  `tests/unit/validator-scope.test.ts`.
- `structure` construct `{ is: "functionCall", name, minCount? }` (schema, checker, both
  READMEs); 4 new tests in `tests/unit/checker-structure.test.ts`.
- `npm run glossary:check` (`scripts/glossary-check.ts`, `lib/content/glossary-report.ts`): a
  read-only report of missing glossary terms and terms pointing at missing lessons; 4 tests in
  `tests/unit/glossary-report.test.ts`.
- content/README.md: `--only` / `glossary:check` docs and an "Order puzzles" pattern.
- Verified: `lint`, `typecheck` clean; `validate:content -- --no-exec --only tracks/first-steps`
  and `-- --only tracks/first-steps` (execution on the running :3000 server, 38 s) report
  content valid; the unscoped `--no-exec` output is byte-identical to the previous script's
  when run at the same time. `npm test`: the new and touched suites pass; the failures left
  are timeouts under load (they pass on a re-run with fewer workers) and
  `validator-content.test.ts`, which asserts that the real tree is clean while tracks 4 and 5
  are still being written.

## Milestone 9 — track 5 lessons 1–5

- 5 lessons in `content/tracks/the-dom/lessons/`, all `access: "pro"`, dom mode (`index.html`
  entry + `main.js`), 8 sections and a 5-question quiz each: `page-as-a-tree` (813 words;
  2 code, 1 blanks, 1 predict, 1 fix), `selecting-elements` (684; 3 code, 1 predict, 1 fix),
  `text-attributes-classes` (673; 3 code, 1 `choice`, 1 predict, 1 fix), `creating-and-removing`
  (662; 3 code, 1 `order`, 1 predict, 1 fix) and `events` (685; 3 code, 1 predict with
  `answerMode: "choose"`, 1 fix).
- Checks are mostly `dom` (text, count, class, attribute, computed `background-color`,
  `exists: false`), with `click`, `input` and `keydown` events for the widgets (counter, live
  character count, Enter-to-add); `output`/`value` where the task prints or stores a number;
  `structure` only where the task names the form (`querySelector`, a `for...of` loop, a loop).
- Page scaffolds are built in each `lesson.ts` by a small `page(title, ...)` helper so every
  page has the same shape (script tag last in the body). Hoist removes executable `<script>`
  tags from the page, so no exercise depends on `document.body.children.length` or the body's
  last child. The order puzzle has no checks: an order exercise's assembled program becomes the
  whole `index.html` in dom mode.
- 19 glossary terms created: `html`, `html-element`, `attribute`, `dom`, `dom-node`, `document`,
  `text-content`, `css-selector`, `query-selector`, `node-list`, `inner-html`, `dataset`,
  `class-list`, `inline-style`, `create-element`, `append`, `event`, `event-listener`,
  `event-object` (slugs `html-element`/`dom-node` avoid clashing with array elements and list
  nodes in other tracks).
- `npm run validate:content`: zero errors and zero warnings for these lessons and terms.

## Milestone 9 — track 4 projects

- 3 projects in `content/tracks/arrays-and-objects/projects/`, each following the track-1 arc
  (welcome, what you will learn, "what you are building" running `solution/`, alternating
  concept/practice, what you learned, next steps), three hints per task, three extensions,
  `filesAfter` per practice step (generated from one cumulative stage list, so the last equals
  `solution/`):
  - `playlist-manager` (free, canvas + `hoist/card`, 180 min): 19 steps, 13 tasks. Checks:
    15 `call`, 12 `cardShows`, 4 `value`, 2 `structure` (`map`, `reduce` where the task names
    them). Functions are tested on made-up three-track lists (`removeTrack` with a missing title,
    `moveUp(…, 0)`, `moveDown` on the last index, `totalSeconds([])`), and the longest-track
    task checks that `playlist` was not sorted in place.
  - `stock-room-report` (pro, dom + `hoist/card` + `hoist/chart`, 150 min): 17 steps, 8 tasks.
    Checks: 9 `value`, 1 `noHardcode` (low stock follows `lowStockLimit`), 1 `call`,
    1 `structure`, 5 `cardShows`, 2 `helperCalls` on hoist/chart (`countOf bar`, exact
    `sequence`). Ends with a titled bar chart of category totals next to the report card.
  - `rainfall-chart` (pro, canvas + `hoist/chart`, 180 min): 17 steps, 12 tasks. Checks:
    18 `value` (paths such as `byCity[0].name`, `byCity[2].monthly`, `totals.length`,
    `difference[4]`, `grouped[1]`), 9 `call`, 6 `output`, 5 `helperCalls` exact `sequence`s
    on `bar`/`line`. Ends with a labelled grouped bar chart (two series interleaved).
- Glossary: none created (projects agent). Hints link existing terms, including the new track-4
  ones (`array-map`, `array-filter`, `array-reduce`, `array-sort`, `compare-function`,
  `destructuring`, `spread-syntax`, `nested-data`, `for-of-loop`).
- `npm run validate:content`: zero errors and zero warnings for the three projects; typecheck,
  eslint and prettier clean.

## Milestone 9 — track 4 lessons 7–11

- 5 lessons in `content/tracks/arrays-and-objects/lessons/`, all `access: "pro"`, 8 sections and
  a 5-question quiz each: `objects` (831 words; 2 code, 1 blanks, 1 predict, 1 fix),
  `nested-data` (769; 2 code, 1 blanks, 1 predict, 1 fix), `destructuring-and-spread` (783; 2
  code, 1 blanks, 1 predict, 1 fix), `map-and-set` (726; 2 code, 1 blanks, 1 `order` with
  `checkIndent: true`, 1 predict, 1 fix) and `json` (659; 2 code, 1 blanks, 1 `choice` with
  `multi: true`, 1 predict with `answerMode: "choose"`, 1 fix). Every explain example sets
  `visualize: true`; `nested-data` section 2 is the required memory-view example (two names,
  one object, a mutation seen through both, then an independent `structuredClone` copy).
- Visible payoffs: `hoist/card` in four lessons (`fern-card`, `guest-card`, `share-account`,
  `product-card`, all `cardShows`), `hoist/chart` from Map entries (`vote-chart`). Checks used:
  `call` (incl. `laps.report` and object arguments/results), `value` paths (`before.handle`,
  `product.stock.warehouse`, `tally.size`, `inventory.size`, `account.pin`), `output`,
  `noHardcode`, and `structure` only where the task names the form (rest `...`, a loop,
  `map`, `JSON.stringify`/`JSON.parse`).
- `json/parse-error` quotes Chromium's `SyntaxError: Expected property name or '}' in JSON at
  position 1 (line 1 column 2)`, confirmed by the validator's predict check.
- 16 glossary terms created: `object`, `key` ("Object key"), `dot-notation`,
  `bracket-notation`, `this` ("this keyword"), `nested-data`, `reference`, `deep-copy`,
  `destructuring`, `spread-syntax`, `shallow-copy`, `map-collection` ("Map"),
  `set-collection` ("Set"), `json`, `serialization`; `mutation` was created here and the
  lessons-A agent added `changing-arrays` to it. Extended: `property`, `method` (definition
  and lessons).
- `npm run validate:content -- --only <these lessons and terms>`: zero errors, zero warnings.
  `typecheck`, `eslint` and `prettier --check` clean.

## Milestone 9 — track 5 lessons 6–10

- 5 lessons in `content/tracks/the-dom/lessons/`, all `access: "pro"`, 8 sections and a
  5-question quiz each: `forms-and-validation` (905 words; 2 code, 1 blanks, 1 predict, 1 fix),
  `bubbling-and-delegation` (768; 2 code, 1 blanks, 1 predict, 1 fix), `timers-and-animation`
  (768; 2 code, 1 blanks, 1 predict, 1 fix), `local-storage` (619; 2 code, 1 blanks, 1 predict,
  1 fix, 1 `choice` with `multi: true`) and `rendering-from-state` (627; 2 code, 1 blanks,
  1 predict, 1 fix, 1 `order` with `checkIndent: true`).
- Checks are `dom` with scripted `input`/`change`/`submit`/`click`/`wait` events (text, count,
  class, `attribute`, `exists: false`, computed `left`); `value`/`output` for the JSON round
  trip; `structure` only for `preventDefault` and reading from `localStorage`. Every timer
  exercise sets `fakeClock: true` and advances time with `wait`.
- Visualizer: `timers-and-animation` section 1 is a console `setTimeout`/`clearTimeout`
  example with `visualize: true` (event loop and task queue).
- 15 glossary terms created: `form` ("HTML form"), `prevent-default`, `validation`,
  `event-bubbling`, `capture-phase`, `event-delegation`, `timer`, `event-loop`, `task-queue`,
  `interval`, `animation-frame`, `local-storage`, `persistence`, `render`,
  `single-source-of-truth`. Extended: `state`.
- `npm run validate:content`: zero errors and zero warnings for these lessons and terms.
  `typecheck`, `eslint` and `prettier --check` clean.

## Milestone 9 — track 5 projects (flashcard-quiz, memory-match)

- 2 guided projects in `content/tracks/the-dom/projects/`, both `access: "pro"`, dom mode
  (`entry: "index.html"`, scaffold HTML/CSS given, learners write all of `main.js` below a
  locked header of title comments and given data), 180 minutes, track-1 arc (2 intro, "what
  you are building" runs the solution, alternating concept/practice, 2 recaps), `filesAfter`
  per practice step, three extensions, three hints per task. Concept examples live in
  `examples/<step>/` and use other small pages (plant shelf, lamp, tea timer, seat picker...).
  - `flashcard-quiz` (`seed: 5`, `fakeClock: true`): 19 steps, 13 tasks, 45 checks: 38 `dom`
    (29 with `click` / `keydown` / `wait` events) and 7 `value` (`state.index`, `state.score`,
    `state.secondsLeft`, `deck.length`, `cards[0].front`, ...). State `{ index, flipped, score,
    secondsLeft, finished }`, render(), flip on click/Space, answer buttons disabled until
    flipped, finish screen via `hidden`, Fisher-Yates `shuffle` of a copy, 60 s countdown with
    `finish()` + `clearInterval`, `startGame()` for Play again.
  - `memory-match` (`seed: 1`, `fakeClock: true`): 15 steps, 10 tasks, 42 checks: 36 `dom`
    (24 with events, clicks on `#grid .card:nth-child(n)` and `wait`), 5 `value`
    (`state.deck.length`, `state.deck[0]`, `state.flipped.length`, `state.matched.length`,
    `state.moves`), 1 `structure` (no `addEventListener` inside `render`, the delegation task).
- Checks rely on the shuffle taught in the steps (back-to-front swap loop): the seeded deal is
  documented in each project.ts. `value` checks read state after the initial run only, so
  behaviour after clicks is checked with `dom` events; the fake clock fires a pending
  `setTimeout` while settling, so memory-match's "third click is ignored" check clicks three
  cards with no `wait` in between.
- `npm run validate:content`: zero errors and zero warnings for both projects (every task fails
  on its step's starting files and passes on `filesAfter`; last `filesAfter` = solution;
  verified by a deliberate sabotage run). `typecheck`, `eslint`, `prettier --check` clean.
- Tooling finding: `projectRequest` passes `fakeClock` to the workspace live preview and the
  overview preview too, so with `fakeClock: true` timers never fire there (see report).

## Milestone 10 — track 7 challenges and cheat sheet

- 15 challenges in `content/tracks/objects-and-classes/challenges/`, all `access: "pro"`, each
  with 2–3 visible and 4–6 labelled hidden tests, a starter that fails, solution, alternative
  and explanation.
  - Easy (5): `click-counter`, `rectangle-measure`, `stack-class`, `bound-tally`, `chain-length`.
  - Medium (6): `temperature-units`, `ticket-numbers`, `shape-descriptions`, `prototype-lookup`,
    `mixin-abilities`, `bank-account`.
  - Hard (4): `deep-freeze`, `update-in`, `call-logger`, `event-emitter`.
- Class and instance challenges follow the driver pattern: the starter ends with a function
  marked "The tests call X. Leave it as it is." that builds instances, calls methods and returns
  plain data (`functionName` is the driver). Drivers return booleans and key lists for things
  that are not data: `same` (returned the same reference), `shared` (untouched branches are
  still `===`), `blocked` (frozen writes refused), `publicFields` (`Object.keys` of an
  instance with private state). Static state survives between test cases (the code runs once),
  so `ticket-numbers` has the driver call `Ticket.reset()` first. Errors a driver expects are
  caught in the driver and recorded as `error.name` or `error.message`, never compared as
  browser-specific text. `bound-tally` and `prototype-lookup` need no driver (plain data in and
  out).
- Cheat sheet `content/cheatsheets/objects-and-classes.{ts,mdx}`: the four `this` rules,
  call/apply/bind, prototypes and `Object.create`, class syntax, extends/super/instanceof,
  mixins/delegation/strategy, `Object.freeze` and copying, common mistakes. Every snippet runs
  and prints what its comments say; 35 distinct glossary links, all to existing terms.
- Validator (`--only tracks/objects-and-classes/challenges,cheatsheets/objects-and-classes`
  and the full run): zero errors and zero warnings on these files. `typecheck`, `eslint`,
  `prettier --check` clean.

## Milestone 10 — track 7 lessons 5–8

- 4 lessons in `content/tracks/objects-and-classes/lessons/`, all `access: "pro"`, 25 minutes,
  8 sections, 5-question quiz each:
  - `inheritance` (921 words): 3 explain, 2 code, 1 blanks, 1 fix, 1 predict. Payoff: a
    `Shape`/`Square`/`Dot` hierarchy drawing itself with hoist/pen; the learner adds a
    `Triangle` subclass. The fix quotes `ReferenceError: Must call super constructor in derived
    class before accessing 'this' or returning from derived constructor`.
  - `private-and-static` (648 words): 2 explain, 2 code, 1 blanks, 1 fix, 1 predict, 1
    **order with `checkIndent`** (24 accepted orders generated in lesson.ts). Static factory
    `Temperature.fromF` checked with `call` on the class plus a hoist/card `cardShows`; the fix
    quotes `SyntaxError: Private field '#amount' must be declared in an enclosing class`.
  - `composition` (647 words): 2 explain, 2 code, 1 blanks, 1 fix, 1 predict, 1 **choice
    `multi: true`**. Delegation (thermostat/sensor, torch/battery), `Object.assign` mixins,
    strategy objects passed to a `Stamp` constructor and drawn with hoist/pen.
  - `immutability` (850 words): 3 explain (one `visualize: true`: mutation vs spread copy in
    the memory view), 2 code (one with hoist/card), 1 blanks, 1 fix, 1 predict (shallow
    freeze, then `TypeError: Cannot assign to read only property ...`). Links to
    `the-dom/rendering-from-state`.
- Glossary: 14 new terms (`inheritance`, `subclass`, `super-keyword`, `method-overriding`,
  `instanceof`, `private-field`, `static-method`, `factory-method`, `composition`,
  `delegation` titled "Object delegation" so track 5's "event delegation" prose does not match,
  `mixin`, `strategy-object`, `immutability`, `object-freeze`); `mutation`, `reference`,
  `shallow-copy`, `deep-copy` extended with `objects-and-classes/immutability`.
- "Use #private" and "use a static method" are checked by behaviour, not `structure`: the
  `keyword` construct has no `static` or private-name (`#x`) case (`matchesKeyword` falls
  through to operators), so `private-jar` checks that `Object.keys(jar)` is empty and the
  outside write has no effect, and `from-fahrenheit` calls `Temperature.fromF` on the class.
  The `extends` keyword is used (`contains` in `student-ticket`, `lacks` in
  `thermostat-has-sensor`).
- Validator (`--only tracks/objects-and-classes/lessons,glossary` and the full run): zero errors
  and zero warnings on these files. `typecheck`, `eslint`, `prettier --check` clean.

## Milestone 10 — track 7 lessons 1–4

- 4 lessons in `content/tracks/objects-and-classes/lessons/` (`this`, `prototypes`, `classes`,
  `methods-getters-setters`), all `access: "pro"`, 8 sections each, 25–30 minutes, 5 quiz
  questions each, prose 683–866 words.
  - `this` (866 words): 3 explain (set by the call, visualize; callbacks and arrows; call/apply/
    bind), code `shared-label` (`call shirt.label`/`hat.label`), predict-choose
    `copied-method` (lost `this` TypeError line), fix `lost-score` (`forEach(board.score)`),
    code `planet-summary` (`summary.call`), blanks `bound-tick` (`bind`).
  - `prototypes` (683): 2 explain, code `plant-family` (`Object.create`; `value` of own
    properties only), predict `shared-sound`, choice `own-or-in` (with example), fix
    `changed-settings` (`in` -> `Object.hasOwn`), code `chain-length`, blanks `guide-ana`.
  - `classes` (746): 2 explain (class syntax, visualize; fields and `new`), code `book-card`
    (hoist/card `cardShows` on an instance + `structure` class), fix `ticket-new` (missing
    `new`), order `order-bulb` (two accepted method orders, one distractor), predict `two-jars`,
    code `shape-draws` (hoist/pen `Shape` class that draws itself), blanks `egg-timer`.
  - `methods-getters-setters` (793): 3 explain, code `trip-speed` (getter), fix `volume-loop`
    (setter recursion -> `_level`), predict `basket-getters`, code `badge-chain` (chained
    methods, card + `call badge.addSkill` returning the instance), blanks `temperature-text`
    (`get`, `toString`).
- Coverage (A half): 1 `order`, 1 `choice`, 1 predict `answerMode: "choose"`; 2 explain
  examples with `visualize: true` (`this`, `classes`).
- Glossary: 13 terms created (`strict-mode`, `call-apply-bind`, `prototype`, `prototype-chain`,
  `own-property`, `class` ("JavaScript class"), `constructor`, `instance`, `new-operator`,
  `class-field`, `getter`, `setter`, `method-chaining`); extended `this` (definition, mistake,
  lessons), `instanceof` and `range-error` (lessons).
- Validator: zero errors and zero warnings on these lessons and terms (scoped and full run).
  `typecheck`, `eslint`, `prettier --check` clean.

## Milestone 10 — track 6 challenges and cheat sheet

- 15 challenges in `content/tracks/async/challenges/`, all `access: "pro"`, console mode:
  - easy (5): `promise-from-outcome`, `price-label`, `load-all-names`, `settled-summary`,
    `run-order`;
  - medium (6): `run-in-order`, `first-settled`, `retry-flaky`, `with-timeout`,
    `safe-json-fetch`, `promisify`;
  - hard (4): `event-loop-order` (nested microtask/chain/timer program as data; the model was
    checked against real JavaScript on 11 programs), `map-limit` (worker-pool concurrency limit),
    `cache-async` (cache the promise, forget failures), `cancel-stale-search` (AbortController).
  - 2–3 visible and 4–6 labelled hidden tests each; every starter fails at least one test and
    shows a classic mistake (missing `return`, `forEach` + async, `return task()` inside `try`,
    `Promise.all` where `allSettled`/a loop/a limit is needed, caching values not promises).
- Challenge runs have no fake clock and no fixtures (`challengeRequest` sets only the mode), but
  returned promises are awaited (5 s cap). So no challenge uses timers or the mock `fetch`:
  "time" is turns of the microtask queue (`job(spec)`/`wait(turns)` helpers in the starters,
  deterministic by spec), `fakeFetch` is a stub in the starter, and drivers ("The tests call X.
  Leave it as it is.") return plain data such as `{ results, log }` or `{ value, calls }`.
- Cheat sheet `content/cheatsheets/async.{ts,mdx}` (slug `async`): stack/queues/event loop,
  timers and error-first callbacks, promise states and methods, chaining and catch placement,
  async/await with try/catch/finally, sequential vs parallel, combinators table, fetch with an
  `ok` check, loading/retry/timeout/cancel/debounce patterns, common mistakes. Snippets were run
  (Node for plain ones, the real sandbox for the three `hoist/api` fetch ones); links only to
  existing glossary terms.

## Milestone 10 — track 8 lessons 6–9

- Four lessons in `content/tracks/modern-javascript/lessons/`, all `access: "pro"`, 8 sections
  each, 600–1,000 words, 5 quiz questions with per-option explanations:
  - `dates-numbers-intl` (25 min): 3 explain, code ×2, blanks, fix, predict.
  - `error-types` (30 min): 2 explain (one `visualize: true`: a TypeError thrown two calls deep
    unwinds to a `catch` in a loop), code ×2, blanks, order (`checkIndent`), fix, predict.
  - `tagged-templates` (25 min): 3 explain, code ×2, blanks, fix, predict.
  - `structuring-programs` (30 min): 2 explain, choice (`multi`), code ×2 (multi-file), blanks
    (barrel in a `tasks/` folder), fix, predict. Multi-file exercises live in `code/<id>/` and
    are loaded with `files()`.
- Format choices: dates are built from fixed ISO strings with UTC getters and
  `timeZone: "UTC"`; checks that must catch a missing `timeZone` use one time just after and
  one just before midnight UTC, so any zone at least 30 minutes off UTC fails. Intl strings with
  a no-break space are checked with `call` (exact ` `) or `output` + `ignoreWhitespace`.
  Functions in non-entry modules cannot be reached by `call`/`value`, so multi-file exercises
  check output, a `value` in `main.js`, and `structure` with `file` for where each function lives.
  Custom-error exercises use a driver (`describe`, `explain`) that returns plain data.
- Glossary: 14 new terms (`date-object`, `timestamp`, `utc`, `locale`, `intl`, `range-error`,
  `custom-error`, `error-cause`, `tagged-template`, `tag-function`, `html-escaping`,
  `separation-of-concerns`, `live-binding`, `barrel-file`); extended `error`, `type-error`,
  `reference-error`, `syntax-error`, `throw-statement`, `try-catch`, `template-literal`.

## Milestone 10 — track 6 lessons 5–8

- 4 lessons in `content/tracks/async/lessons/`, all `access: "pro"`, 8 sections, 5-question
  quiz each:
  - `async-await` (25 min, ~850 words): 3 explain (one `visualize: true`: `brew()` leaves the
    stack at `await` and resumes as a microtask), 1 predict, 2 code, 1 blanks, 1 fix (quotes
    Chrome's `SyntaxError: Unexpected reserved word` for `await` in a non-async function).
    try...catch with await; sequential vs started-together awaits checked with a fake-clock
    `elapsed` value.
  - `fetching-data` (30 min, ~720 words): 2 explain, 1 predict (a 404 still fulfils), 2 code,
    1 blanks (dom mode: render fetched tides into a list), 1 fix (`response.ok` → throw,
    `call` + `throws`), 1 **order with `checkIndent`** (getTides from hoist/api, try/catch).
  - `promise-combinators` (30 min, ~690 words): 2 explain, 1 predict (arrival order vs
    `Promise.all` order), 2 code (`Promise.all` + map with a parallel-timing `value` check;
    `allSettled` counts), 1 blanks (`race` time limit), 1 fix (all → allSettled dashboard),
    1 **choice `multi: true`**.
  - `loading-retries-cancellation` (30 min, ~780 words): 3 explain (dom loading-state example),
    2 code (loading state sequence; `fetchWithRetry` counted with `helperCalls` `countOf:
    "fetch"` and a `times` fixture), 1 predict (backoff loop), 1 fix (dom stale response;
    counter or AbortController both pass), 1 blanks (AbortController type-ahead).
- Glossary: 18 new terms (`async-function`, `await`, `try-catch`, `http-request`, `endpoint`,
  `fetch`, `response-object`, `http-status`, `promise-all`, `promise-all-settled`,
  `promise-race`, `promise-any`, `loading-state`, `finally-block`, `retry`,
  `exponential-backoff`, `race-condition`, `abort-controller`).
- Validator: zero errors and zero warnings on these lessons and terms (scoped and full run).
  `typecheck`, `eslint`, `prettier --check` clean.

## Milestone 10 — track 6 lessons 1–4

- 4 lessons in `content/tracks/async/lessons/` (`call-stack-and-event-loop`,
  `timers-and-callbacks`, `promises`, `chaining-and-errors`), all `access: "pro"`, 8 sections
  each, 25–30 minutes, 5 quiz questions each, prose 672–854 words.
  - `call-stack-and-event-loop` (693 words): 2 explain (one thing at a time / task queue;
    microtask queue), both `visualize: true`; predict-choose `kettle-order`, code
    `tidy-up-last` (output + `structure` functionCall setTimeout), blanks `fill-the-queues`,
    code `log-later-log-soon`, fix `forecast-too-early`, choice `busy-loop`.
  - `timers-and-callbacks` (672): 2 explain (passing data to timer callbacks; callback-style
    functions and nesting, visualize); predict `nested-timer-order`, code `remind-later`, fix
    `roll-die` (`return` -> `callback(roll)`), code `get-score`, blanks `tea-steps`, order
    `robot-steps` (two accepted orders; hoisting lets the calls come first).
  - `promises` (815): 3 explain (a promise, visualize; resolve and reject; creating vs
    consuming); predict `executor-order`, code `write-delay`, code `check-ticket` (`call` +
    `call throws` on the rejected promise), fix `kettle-too-soon` (`.then(console.log(...))`),
    blanks `wrap-get-score`.
  - `chaining-and-errors` (854): 3 explain (chains and flattening, visualize; failures, throw,
    `.catch` placement; `.finally` and unhandled rejections); predict `chain-values`, code
    `city-of` (`call`), fix `catch-in-the-middle`, code `score-text` (`call` on recovery),
    blanks `spinner-off`.
- Coverage (A half): 1 `order`, 1 `choice`, 1 predict `answerMode: "choose"`; 5 explain
  examples with `visualize: true` (all replay in the event-loop view).
- Glossary: 12 terms created (`synchronous`, `asynchronous`, `microtask-queue`,
  `nested-callbacks`, `promise`, `promise-state`, `promise-then`, `promise-catch`,
  `promise-chain`, `promise-finally`, `unhandled-rejection`, `throw-statement`); `lessons`
  extended on `call-stack`, `event-loop`, `task-queue`, `timer`, `callback`.
- Validator: zero errors and zero warnings on these lessons and terms (scoped and full run).
  `typecheck`, `eslint`, `prettier --check` clean.

## Milestone 10 — track 7 projects

- `objects-and-classes/library-desk` (free, canvas + `hoist/card`, 180 min): 17 steps (2 intro,
  7 concept incl. "what you are building", 6 practice, 2 recap), 11 tasks, 47 checks
  (18 helperCalls card predicates, 13 value, 9 call, 7 structure). Classes `Book` (getter
  `available`, `toString`), `Member`, `Loan` (due day = start + `LOAN_DAYS`), `Library`
  (`addBook`/`addMember`, `findBook`/`findMember`, `lend` with the copies and `MAX_LOANS` rules,
  `returnBook`, getter `overdue`, static `FINE_PER_DAY`/`MAX_FINE`/`fineFor`, private `#today`
  behind a getter/setter that refuses to go back). Days are plain numbers (no `Date`); the
  diary replays days 100–120.
- `objects-and-classes/particle-fountain` (pro, dom, `seed: 7`, `fakeClock: true`, 180 min):
  15 steps (2 intro, 6 concept, 5 practice, 2 recap), 10 tasks, 46 checks (29 dom, 8 value,
  7 structure, 2 call). `Particle` (update with gravity, getters `alive`/`kind`), `Fountain`
  (spawn/update/cull, `toggle`), `Spark extends Particle` (super constructor, overridden
  `kind` and `update` via `super.update()`), `render` of absolutely positioned
  `div.particle`s, `instanceof` spark count, pause/resume.
- Both: three extensions, three hints per task (hint 2 links glossary terms, track 7 ones included, and a
  lesson or concept step), every task fails on its step's starting files and passes on `filesAfter`; last
  `filesAfter` equals `solutionFiles`.
- Validator: zero errors and zero warnings on `tracks/objects-and-classes/projects` (scoped and
  full run); `typecheck`, `eslint`, `prettier --check` clean.

## Milestone 10 — track 8 projects

- 2 guided projects in `content/tracks/modern-javascript/projects/`, dom mode with
  `entry: "index.html"` (page given whole and locked; each module keeps a locked title comment),
  track-1 arc (2 intro, "what you are building" runs the solution, alternating concept/practice,
  2 recaps), `filesAfter` per practice step as multi-file `after/<step>/` folders, three
  extensions, three hints per task (hint 2 links a glossary term, a lesson or a concept step):
  - `markdown-renderer` (free, 180 min): 17 steps (6 practice), 12 tasks, 53 checks: 31 `call`
    (`escapeHtml`, `parseBlocks`, `renderBlock`, `inline`), 18 `dom` (7 after `input` events),
    4 `structure` (`export` in `escape.js`/`blocks.js`/`inline.js` via `file`, `import` in
    `main.js`). Modules `escape.js`, `blocks.js`, `inline.js`, `render.js`, `main.js`.
  - `expense-tracker` (pro, 210 min): 17 steps (6 practice), 11 tasks, 64 checks: 35 `call`
    (`formatMoney`, `formatDate`, `nextId`, `addExpense`, `removeExpense`, `visibleExpenses`,
    `categoryTotals`, `totalCents`, `parseExpenses` with `throws: StorageError`, `saveExpenses`,
    `loadExpenses`, `start`, `shownExpenses`), 25 `dom` (20 with `input`/`change`/`submit`/
    `click` events), 4 `structure` (no `push`/`splice` in `state.js`, `preventDefault`,
    `extends`). Modules `sample.js` (given), `format.js`, `state.js`, `storage.js`, `render.js`,
    `main.js`.
- `npm run validate:content` (full run): zero errors and zero warnings on both projects; a
  sabotage run (push in `addExpense`, no
  `Number()` on `data-id`, no `timeZone`, escaping after formatting, `&` not escaped) failed with
  the intended messages. `typecheck`, `eslint`, `prettier --check` clean. No glossary terms
  created.

## Milestone 10 — track 6 projects

- 2 guided projects in `content/tracks/async/projects/`, dom mode, `helpers: ["hoist/api"]`,
  `fakeClock: true`, project-level `fixtures`, 180 minutes, track-1 arc (2 intro, "what you
  are building" runs the solution, alternating concept/practice, 2 recaps), `filesAfter` per
  practice step, three extensions, three hints per task. index.html given whole; main.js has a
  locked header (title comments, `import { BASE_URL } from "hoist/api"`, element constants)
  and a given `state` object. Concept examples live in `examples/<step>/`.
  - `tide-table` (`access: "free"`): 17 steps, 11 tasks, 49 checks: 40 `dom` (28 with
    `change`/`click`/`wait` events), 5 `call` (`getJSON`, `statusText` x3, `loadPair`, awaited),
    2 `helperCalls` (fetch sequence `/stations` then `/tides?station=harbor` on page open),
    1 `value` (`state.table.name`), 1 `structure` (`Promise.all`). Fixtures: `/stations`, three
    stations' tides with different delays, `river-mouth` fails once (`fail`, `times: 1`) then
    answers, `east-jetty` always 503.
  - `city-type-ahead` (`access: "pro"`): 17 steps, 10 tasks, 47 checks: 40 `dom` (39 with
    `input`/`keydown`/`click`/`wait` events, one with `prop` for the box value), 6 `call`
    (`searchCities`, `statusText`), 1 `helperCalls` (no request on page open). Eight
    `/cities?q=...` fixtures with delays from 100 to 700 ms; other queries fall through to the
    hoist/api built-in city list.
- Sabotage runs (no disabled button, sequential awaits instead of `Promise.all`, Retry reading
  the list, no `clearTimeout`, no latest-wins guard, counting cancels on `abort()`, no
  `searchBox.value` in `pick`) each failed with the intended message.
- `npm run validate:content` (full run): zero errors and zero warnings on both projects (the
  remaining errors are tracks 8–10 items owned by others). `typecheck`, `eslint`, `prettier
  --check` clean. No glossary terms created.

## Milestone 10 — track 8 challenges and cheat sheet

- 15 challenges in `content/tracks/modern-javascript/challenges/`, all `access: "pro"`:
  - easy (5): `safe-city` (`?.`/`??`), `format-money` (`Intl.NumberFormat`), `is-weekend`
    (`getUTCDay`), `fibonacci-generator` (driver `firstFibonacci`), `upper-tag` (driver
    `welcome`);
  - medium (6): `settings-lines` (named groups, `\r\n`), `title-case` (`replace` with a
    callback), `take-lazily` (driver `takeReport` counts pulls), `iterable-playlist` (driver
    `listTwice` spreads twice), `money-primitive` (`Symbol.toPrimitive`, driver `useMoney`),
    `parse-config` (`ConfigError` with `cause`, driver `tryConfig` returns name/message/
    `instanceof`/cause name);
  - hard (4): `unicode-word-counts` (`\p{L}`/`u` flag, `normalize("NFC")`), `zip-iterables`
    (driver `zipReport` logs `finished`/`closed` per source; `return()` on early stop),
    `sql-placeholders` (`{ text, values }`, arrays expand, nested queries renumber),
    `import-order` (DFS topological order, `{ order, cycle }`).
  - 2–3 visible and 4–6 labelled hidden tests each; every starter fails at least one test.
  Tests compare plain data only: generators and classes go through a driver; Intl uses fixed
  locales (expected strings carry the real ` `); dates are ISO strings read with UTC
  methods. Menu items left out to keep exactly 15: `withDefaults`, hashtags, time validation,
  `range`, `chunked`, `currency` tag, `daysBetween`, `assertPositive` (their ideas are covered
  by the chosen ones).
- Cheat sheet `content/cheatsheets/modern-javascript.{ts,mdx}` (slug `modern-javascript`):
  import/export forms, `?.`/`??`/`??=` vs `||`, iterator protocol and generators, symbols and
  well-known symbols, regex syntax/flags/methods tables, Date pitfalls and Intl formatters,
  error types and custom errors with `cause`, tagged templates, a module layout pattern, and a
  common-mistakes table. Every non-module code block was run; links only to existing glossary
  terms (47 distinct terms, re-checked at the end).
- `npm run validate:content` (full run): zero errors and zero warnings on these items.
  `typecheck`, `eslint`, `prettier --check` and `glossary:check` clean.

## Milestone 10 — track 8 lessons 1–5

- Five lessons in `content/tracks/modern-javascript/lessons/`, all `access: "pro"`, 8 sections
  each, 5 quiz questions with per-option explanations, three hints per exercise:
  - `import-and-export` (25 min, 920 words): 3 explain (multi-file examples, one with a
    `hoist/card`), code ×2 (multi-file; `badge-module` renders a card), blanks (default import
    and `as`), predict (module scope and run order across two files), fix (break a circular
    import by moving `CURRENCY` into `settings.js`).
  - `optional-chaining-and-nullish` (25 min, 786 words): 3 explain, code ×2 (`cityOf`,
    `toCard` card), blanks (`??=`, `?.()`), predict with `answerMode: "choose"` (`||` vs `??`),
    fix (`shipTo`).
  - `iterators-and-generators` (30 min, 728 words): 2 explain (one `visualize: true`: a
    countdown generator pausing at each `yield`), code ×3 (hand-written `next()`, a `hoist/grid`
    chessboard from a `cells()` generator, `take()` over an endless generator), order, predict
    (lazy interleaving), fix (reusing a spent generator).
  - `symbols-and-protocols` (25 min, 725 words): 2 explain, choice (toPrimitive hints), code ×3
    (symbol-keyed id, `price()` with `Symbol.toPrimitive` on a card, iterable shelf with
    `Symbol.toStringTag`), predict, fix (`Symbol("iterator")` vs `Symbol.iterator`).
  - `regular-expressions` (30 min, 917 words): 3 explain, code ×2 (`isTicketCode`,
    `parseLogLine` with named groups on a card), blanks (`g` + `$<name>` replacement), predict,
    fix (unescaped `.`).
- Coverage contributed: 1 `order`, 1 `choice`, 1 predict `choose`, 1 `visualize`.
- Glossary: 23 new terms (`module` "JavaScript module", `export`, `named-export`,
  `default-export`, `module-scope`, `circular-import`, `optional-chaining`,
  `nullish-coalescing`, `nullish-assignment`, `iterable`, `iterator`, `protocol`, `generator`,
  `yield`, `lazy-evaluation`, `symbol` "Symbol value", `well-known-symbol`,
  `regular-expression`, `character-class`, `quantifier`, `regex-anchor`, `regex-flag`,
  `capture-group`); extended `import`. Track summary and outcomes polished.
- `npm run validate:content` (full run): zero errors and zero warnings on these lessons and
  terms. `eslint`, `prettier --check` and `glossary:check` clean; `typecheck` clean for these
  files.

## Content tooling pass 3

- **Previews on the real clock**: `forPreview` (lib/checker/request.ts), applied by
  `usePreviewRunner` to every visible run; dom/canvas previews drop `fakeClock`, keep `seed`;
  console runs keep the fake clock. flashcard-quiz counts down in its overview preview and in
  the workspace (`tests/e2e/preview-clock.spec.ts`).
- **Workspace storage**: `useStorageShim` keeps the preview's localStorage current between runs
  and waits for the saved copy before the first run (no more stale re-Run, no `{}` overwrite).
- **dom checks**: snapshots reflect `value`/`checked`/`selected`/`disabled`/`open`; new
  `prop: { name, equals }` assertion read live through `domEvents.props`.
- **New `storage` check** (`key`, `equals`/`contains`/`exists`, `json`, `events`) and `storage` /
  `storageKey` on exercises and projects; domEvents replies carry the storage.
- **`value` checks with `events`** (read after the replay with `evalRequest read`).
- **Order exercises** `file` / `files` (dom-mode puzzles of script lines can carry checks).
- **Link checker** ignores links in inline code and fenced code (MDX and `glossary:check`).
- **hoist/chart**: `chartShows`, `chartSeries` predicates; `series` option (grouped bars,
  several lines, legend).
- **Dev loader** skips content files with load errors (console.error names them); production
  and the validator still fail. TypeScript syntax errors remain Next build errors.
- **Glossary** `commonWord: true` opts a term out of coverage warnings.
- Docs: lib/checker/README.md (check table, chart predicates, "dom live properties, storage,
  and checks after events"), content/README.md (checks, order `file`, storage, time, glossary),
  lib/helpers/README.md (`series`).
- Tests: unit `runner-live-state`, `checker-tooling3`, `validator-tooling3`,
  `workspace-storage-shim`, `content-loader-resilience`, `checker-chart-predicates`,
  `helpers-chart-series`, additions to `runner-executor` and `schemas`; e2e
  `preview-clock.spec.ts`, new tests in `runner-dom.spec.ts` and `check-harness.spec.ts`.
- Verification: `lint`, `typecheck` clean; `npm test` passes except
  `validator-content.test.ts` (live tree, tracks 6–10 still being written: expected), with
  timed-out suites re-run on fewer workers; `build:sandbox` ok;
  `validate:content -- --only tracks/first-steps,tracks/the-dom`: content valid, 0 errors (15
  pre-existing glossary warnings); Playwright `runner-dom`, `check-harness`, `workspace-mouse`,
  `preview-clock` (21 tests) and `lesson-mouse`, `workspace-resume`, `workspace-keyboard`,
  `playground-share`, `runner-console`, `runner-canvas` (29 tests) pass.
- For content owners: `the-dom/projects/todo-list/steps/15-save-and-restore.mdx` still says
  "reload the browser tab" (pressing Run again now shows the saved list).
