# Progress

Milestones from SPEC section 9. Each section records what shipped, how it was verified, and what
is still open.

<!-- toc:start -->

Contents, in milestone order (the sections themselves are in the order they were written):

- [Milestone 1: Foundation (done)](#milestone-1-foundation-done)
- [Milestone 2: Runner and helpers (done)](#milestone-2-runner-and-helpers-done)
- [Milestone 3: Checker and validator (done)](#milestone-3-checker-and-validator-done)
- [Milestone 4: Lesson player and workspace (done)](#milestone-4-lesson-player-and-workspace-done)
- [Milestone 5a — track 1 lessons](#milestone-5a--track-1-lessons)
- [Milestone 5b — track 1 project, challenges, cheat sheet](#milestone-5b--track-1-project-challenges-cheat-sheet)
- [Milestone 5c](#milestone-5c)
- [Milestone 6: Progress and accounts (done)](#milestone-6-progress-and-accounts-done)
- [Milestone 7: Step-through visualizer (done)](#milestone-7-step-through-visualizer-done)
- [Milestone 8: Challenges, playground, spaced review, reference, search](#milestone-8-challenges-playground-spaced-review-reference-search)
- Content tooling passes
  - [Content tooling pass (after track 1)](#content-tooling-pass-after-track-1)
  - [Content tooling pass 2](#content-tooling-pass-2)
  - [Content tooling pass 3](#content-tooling-pass-3)
  - [Content tooling pass 4](#content-tooling-pass-4)
- Milestone 9: tracks 2 to 5
  - [Milestone 9 — track 2 lessons 1–5](#milestone-9--track-2-lessons-15)
  - [Milestone 9 — track 2 lessons 6–10](#milestone-9--track-2-lessons-610)
  - [Milestone 9 — track 2 projects](#milestone-9--track-2-projects)
  - [Milestone 9 — track 2 challenges and cheat sheet](#milestone-9--track-2-challenges-and-cheat-sheet)
  - [Milestone 9 — track 3 lessons 1–5](#milestone-9--track-3-lessons-15)
  - [Milestone 9 — track 3 lessons 6–9](#milestone-9--track-3-lessons-69)
  - [Milestone 9 — track 3 projects](#milestone-9--track-3-projects)
  - [Milestone 9 — track 3 challenges and cheat sheet](#milestone-9--track-3-challenges-and-cheat-sheet)
  - [Milestone 9 — track 4 lessons 1–6](#milestone-9--track-4-lessons-16)
  - [Milestone 9 — track 4 lessons 7–11](#milestone-9--track-4-lessons-711)
  - [Milestone 9 — track 4 projects](#milestone-9--track-4-projects)
  - [Milestone 9 — track 4 challenges and cheat sheet](#milestone-9--track-4-challenges-and-cheat-sheet)
  - [Milestone 9 — track 5 lessons 1–5](#milestone-9--track-5-lessons-15)
  - [Milestone 9 — track 5 lessons 6–10](#milestone-9--track-5-lessons-610)
  - [Milestone 9 — track 5 projects (colour-mixer, todo-list)](#milestone-9--track-5-projects-colour-mixer-todo-list)
  - [Milestone 9 — track 5 projects (flashcard-quiz, memory-match)](#milestone-9--track-5-projects-flashcard-quiz-memory-match)
  - [Milestone 9 — track 5 challenges and cheat sheet](#milestone-9--track-5-challenges-and-cheat-sheet)
- Milestone 10: tracks 6 to 10
  - [Milestone 10 — track 6 lessons 1–4](#milestone-10--track-6-lessons-14)
  - [Milestone 10 — track 6 lessons 5–8](#milestone-10--track-6-lessons-58)
  - [Milestone 10 — track 6 projects](#milestone-10--track-6-projects)
  - [Milestone 10 — track 6 challenges and cheat sheet](#milestone-10--track-6-challenges-and-cheat-sheet)
  - [Milestone 10 — track 7 lessons 1–4](#milestone-10--track-7-lessons-14)
  - [Milestone 10 — track 7 lessons 5–8](#milestone-10--track-7-lessons-58)
  - [Milestone 10 — track 7 projects](#milestone-10--track-7-projects)
  - [Milestone 10 — track 7 challenges and cheat sheet](#milestone-10--track-7-challenges-and-cheat-sheet)
  - [Milestone 10 — track 8 lessons 1–5](#milestone-10--track-8-lessons-15)
  - [Milestone 10 — track 8 lessons 6–9](#milestone-10--track-8-lessons-69)
  - [Milestone 10 — track 8 projects](#milestone-10--track-8-projects)
  - [Milestone 10 — track 8 challenges and cheat sheet](#milestone-10--track-8-challenges-and-cheat-sheet)
  - [Milestone 10 — track 9 lessons 1–4](#milestone-10--track-9-lessons-14)
  - [Milestone 10 — track 9 lessons 5–8](#milestone-10--track-9-lessons-58)
  - [Milestone 10 — track 9 projects](#milestone-10--track-9-projects)
  - [Milestone 10 — track 9 challenges and cheat sheet](#milestone-10--track-9-challenges-and-cheat-sheet)
  - [Milestone 10 — track 10 lessons 1–5](#milestone-10--track-10-lessons-15)
  - [Milestone 10 — track 10 lessons 6–10](#milestone-10--track-10-lessons-610)
  - [Milestone 10 — track 10 projects](#milestone-10--track-10-projects)
  - [Milestone 10 — track 10 challenges and cheat sheet](#milestone-10--track-10-challenges-and-cheat-sheet)
  - [Milestone 10 — content finalisation (all tracks)](#milestone-10--content-finalisation-all-tracks)
- [Milestone 11 — capstones (snake, kanban-board)](#milestone-11--capstones-snake-kanban-board)
- [Milestone 11 — capstones (budget-dashboard, typing-trainer)](#milestone-11--capstones-budget-dashboard-typing-trainer)
- [Milestone 11 — certificates, gating, pricing, legal](#milestone-11--certificates-gating-pricing-legal)
- [Milestone 12 — security review and CI](#milestone-12--security-review-and-ci)
- [Milestone 12 — performance and handover docs](#milestone-12--performance-and-handover-docs)
- [Milestone 12 — offline and service worker](#milestone-12--offline-and-service-worker)
- [Milestone 12 — accessibility and mobile](#milestone-12--accessibility-and-mobile)
- [Milestone 12 — UI polish (error traces, settings plan)](#milestone-12--ui-polish-error-traces-settings-plan)
- [Milestone 12 — handover](#milestone-12--handover)
- [Milestone 12 — sync regression fix](#milestone-12--sync-regression-fix)
- [Milestone 12 — performance round 2](#milestone-12--performance-round-2)
- [Acceptance (SPEC section 10)](#acceptance-spec-section-10)

<!-- toc:end -->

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

## Milestone 10 — track 9 challenges and cheat sheet

- 15 challenges in `content/tracks/debugging-and-testing/challenges/`, all `access: "pro"`:
  - easy (5): `sum-between` (off-by-one `<` vs `<=`), `menu-lines` (missing `return` in a
    `map` callback), `exact-matches` (`==` vs `===`), `assert-unique` (each repeat once, Set),
    `describe-results` (one-line test summary, "No tests ran");
  - medium (6): `leaderboard-sort` (boolean compare function + tie rule), `keep-input-intact`
    (in-place sort and writes to shared objects; driver `topAndOriginal`), `receipt-cents`
    (`4.35 * 100` + `Math.floor`; integer cents), `button-handlers` (one shared `let` captured by
    every closure; driver `clickAll`), `parse-stack-trace` (`{ name, message, frames }`, files
    with colons, built-in frames skipped), `assert-throws` (the "did not throw" error caught by
    its own `catch`; string/object matchers; driver `check` with four named example functions);
  - hard (4): `deep-equal` (`{ equal, path }` to the first difference, NaN, key order, both
    key directions), `diff-lines` (LCS table, removal-first tie rule spelled out),
    `classify-complexity` (last two samples, nearest predicted growth on a log scale),
    `validate-order` (never throws; ordered messages incl. per-item and repeated-sku errors).
  - 2–3 visible and 3–6 labelled hidden tests each; every starter is a plausible buggy
    implementation that fails at least one visible test. Find-and-fix statements describe the
    symptom, not the line. No async challenges (a returned promise compares equal to any
    promise), so "async without await" was left out; `sanitizeInput`, `retryUntil` and
    `memoize` were left out to keep exactly 15.
- Cheat sheet `content/cheatsheets/debugging-and-testing.{ts,mdx}` (slug
  `debugging-and-testing`): debugging method checklist, reading a stack trace (+ error types),
  Hoist console tools (incl. what `trace`/`group` do in the sandbox), hoist/test API and
  matchers, arrange-act-assert, test naming, TDD loop, refactoring moves, defensive checks,
  big-O table, common mistakes. Every code block was run (hoist/test blocks with a shim);
  links only to existing glossary terms (re-checked at the end, including the terms the
  track 9 lessons added).

## Milestone 10 — track 10 lessons 1–5

- Five lessons in `content/tracks/algorithms/lessons/`, all `access: "pro"`, 8 sections each,
  5 quiz questions with per-option explanations, three hints per exercise. Learner code lives
  in `code/*.js` per lesson, loaded with `text()`:
  - `problem-solving-method` (25 min, 829 words): 2 explain (restatement + examples table;
    brute force vs one pass), choice (restate a problem), code ×2 (`countPeaks`, `maxPairSum`),
    predict `choose` (pair comparisons for n = 4 and 8), blanks (`longestFlat`), fix (`coldest`
    starting at 0 / empty list).
  - `string-and-array-patterns` (25 min, 824 words): 3 explain (push/join and `Array.from`;
    in-place reverse and rotate, `visualize`; frequency counts and prefix sums), code ×2
    (`compress`, `canSpell`), fix (swap that loses a value, checked in place with `value`),
    blanks (`buildPrefix`/`rangeSum`), predict.
  - `two-pointers-and-sliding-windows` (30 min, 893 words): 3 explain, all `visualize` (pair
    sum pointers, read/write filter, growing window on "abcbda"), predict (pointer trace),
    code ×3 (`isPalindrome` with `lacks reverse`, `findPair` and `maxWindowSum` with a read
    meter), fix (`removeDuplicates` write pointer).
  - `hash-maps` (25 min, 907 words): 3 explain (lookup vs search, Map growing `visualize`;
    two-sum partners `visualize`; grouping), predict (Map basics), code ×2 (`firstUnique`,
    `twoSum` with the read meter), fix (`groupAnagrams` array key), blanks (`mostFrequent`).
  - `stacks-and-queues` (30 min, 783 words): 2 explain (`hoist/grid` canvas examples: stack
    history columns; BFS ripple with a head-index queue), code ×2 (`isBalanced`, head-index
    `Queue` class via a `runQueue` driver + `lacks shift`), order (`reverseWithStack`, 6
    accepted orders, 1 distractor), blanks (undo stack), predict, fix (print jobs `pop` → queue).
- Coverage contributed: 1 `order`, 1 `choice`, 1 predict `choose`, 6 `visualize` examples.
- O(n) proof without structure checks: a locked-by-convention `meter.js` (Proxy that counts
  index reads) plus a `value` check on `fastEnough` (reads ≤ 5n on 200 items); nested-loop
  wrong examples read 10,100–39,800 items and fail.
- Glossary: 14 new terms (`algorithm`, `edge-case`, `brute-force`, `array-from`, `in-place`
  "In-place algorithm", `frequency-count`, `prefix-sum`, `two-pointers` "Two-pointer
  technique", `palindrome`, `sliding-window`, `hash-map`, `anagram`, `stack` "Stack (data
  structure)", `queue` "Queue (data structure)", both `commonWord: true` because the
  parenthetical is stripped and "stack"/"queue" are used in their everyday sense in tracks 2–9);
  extended `big-o-notation` and
  `breadth-first-search`. Track summary and first two outcomes polished. Open for owners: the
  new `array-from` term gives 2 coverage warnings in objects-and-classes/private-and-static and
  modern-javascript/iterators-and-generators (they mention `Array.from` without listing it).

## Milestone 10 — track 9 lessons 1–4

- Four lessons in `content/tracks/debugging-and-testing/lessons/`, all `access: "pro"`, 8
  sections each, 5 quiz questions with per-option explanations, three hints per exercise:
  - `debugging-method` (25 min, 910 words): 2 explain (reproduce → isolate → hypothesise → test
    → fix → confirm → keep a check, labelled probes, bisecting; `console.table`,
    `console.assert`, commenting out, the error card and output notes, `debugger;` is a no-op in
    Hoist → Visualize, rubber-ducking), choice (pick the experiment), blanks (table + assert),
    predict (coupon probes), fix (bisect a 5-step pipeline), code ×2 (`checkEqual`,
    `firstWrongStep`).
  - `stack-traces` (30 min, 830 words): 2 explain (frames, top/bottom, file:line:column, one
    `visualize: true` example of a throw unwinding three frames; walking down, library and
    `Array.map (<anonymous>)` frames, nameless callback frames), blanks (read a quoted trace),
    predict `choose` (unwinding through try/catch), fix ×2 (multi-file `<=` loop; swapped
    arguments found from a callback frame), code ×2 (`parseFrame`, `firstOwnFrame`). Every
    quoted trace is the runner's real `RuntimeError.stack` text from Chromium.
  - `first-tests` (30 min, 881 words): 2 explain (hoist/test, `test`/`expect`, output format;
    arrange-act-assert, one behaviour per test, `toBe` vs `toEqual`, `toBeCloseTo`, `toThrow`
    with a function, `describe`, edge cases), code ×3 learner-writes-tests (`initials`,
    `tagsFrom`, `shippingCost` edges), order (arrange-act-assert, checked by
    `helperCalls` summary `[1, 0]`), predict `choose` (a `0.1 + 0.2` failure), fix (the bugs
    are in the tests: wrong expectation and `toBe` on an array).
  - `test-driven-development` (30 min, 840 words): 2 explain (red-green-refactor, test list,
    the bus-fare kata; triangulation, small steps, refactor on green), code ×3 (red: one failing
    test, `summary [0, 1]`; green: simplest `fare`; a full cycle that checks both the tests and
    `fare`), predict `choose` (a red senior test), fix (a refactor turned `<` into `<=`),
    choice (next step after red).
- `tests` checks: 6 exercises (`test-initials`, `test-tags`, `fix-the-tests`, `test-the-edges`,
  `red-first`, `child-fares`), 2–4 broken versions each with `brokenLabels`; also
  `helperCalls` on hoist/test `summary`, `structure` `functionCall` `test`/`expect` `minCount`,
  `call`, `output`.
- Format choice: tests live in `main.js` (the entry) and import the code under test from its
  own file, which the `tests` check overlays. Because `call` reaches only the entry's names,
  TDD exercises keep `export { fare }; // Hoist's checks call fare through this line.` in
  `main.js` (verified: an imported binding alone is not callable; a re-export is).
- Predicts that print hoist/test results use `answerMode: "choose"` (typing ✓/✗ is impractical).
- Coverage contributed: 1 `order`, 2 `choice`, 3 predict `choose`, 1 `visualize`.
- Glossary: 19 new terms (`minimal-reproduction`, `print-debugging`, `bisection` "Bisecting a
  bug", `console-table`, `assertion`, `breakpoint`, `rubber-duck-debugging`, `stack-trace`,
  `stack-frame`, `column-number`, `unit-test`, `test-runner`, `matcher`, `arrange-act-assert`,
  `deep-equality`, `test-driven-development`, `red-green-refactor`, `code-kata`,
  `triangulation`); extended `debugging`, `bug`, `call-stack`, `line-number`, `regression`,
  `edge-case`, `refactoring`.

## Milestone 10 — track 9 lessons 5–8

- `content/tracks/debugging-and-testing/lessons/` (all `access: "pro"`):
  - `naming-and-readability` (25 min, 818 words, 8 sections): 2 explain, code ×3 (rename to
    `canBorrow` checked with `call` + `structure` declarations/lacks `chk`; named constants
    checked with `structure` declarations + `noHardcode` per constant; extract `formatLength`
    checked with `functionCall` `within` both callers), predict (names that lie), choice
    `multi: true`, fix (guard-clause order).
  - `refactoring` (30 min, 810 words, 7 sections): every exercise carries a `hoist/test` suite
    that must stay green (`helperCalls` sequence `summary [n, 0]`): code ×2 (extract
    `lineTotal`, if-chain to lookup object), blanks (remove duplication), predict
    `answerMode: "choose"` (test output after a bad inline), fix (extracted helper reads an
    out-of-scope name).
  - `validation-and-defensive-code` (30 min, 925 words, 7 sections): code (`averageScore`
    with TypeError/RangeError `call` `throws` checks), predict (defaults vs `??`), blanks
    (guards + default parameter), fix (`typeof` lets NaN through), dom code (ticket form:
    validate at the boundary despite `min`/`max`).
  - `performance-and-big-o` (30 min, 900 words, 8 sections): explain with `visualize: true`
    (nested loop vs Map lookup step counts), code ×2 (counter read via `value`; Set rewrite),
    order `checkIndent: true` (`hasDuplicate`), predict (O(n)/O(n²)/O(log n) counts), fix
    (index rebuilt inside a loop), blanks (Map vote tally).
- Coverage contributed: 1 `order` (checkIndent), 1 `choice` (multi), 1 extra predict `choose`,
  1 `visualize`.
- Glossary: 14 new terms (`magic-number`, `named-constant`, `helper-function`, `refactoring`,
  `extract-function`, `lookup-object`, `regression` "Regression (bug)", `guard-clause`,
  `fail-fast`, `trust-boundary`, `defensive-code`, `big-o-notation`, `time-complexity`,
  `premature-optimisation`); extended `validation` and `early-return`.
- Timing is taught conceptually (`performance.now()` in prose only); complexity is proven by
  counter variables read with `value` checks, since check runs use a fake clock.

## Milestone 10 — track 10 lessons 6–10

- `content/tracks/algorithms/lessons/` (all `access: "pro"`, 30 min, 8 sections, 5 quiz):
  - `linked-lists` (975 words): 3 explain (traversal; insert/remove with `visualize: true`
    memory view; reverse + slow/fast middle), code ×3 (`toArray`, `fromArray`, `reverse` with
    `lacks` methodCall `reverse`), fix (`removeFirst` head/empty cases), predict (middle of an
    even list). Nodes are `{ value, next }`; checks pass/expect whole lists as `call` args.
  - `backtracking` (945 words): 3 explain (recursion on nested arrays; choose → explore →
    unchoose permutations with `visualize: true`; 4-queens pruning, 5 s / 3 s limits), code ×3
    (`flatten` with `recursiveCall` + `lacks flat`; `subsets` (wrong: records `path` not a copy);
    `teams` with `recursiveCall` on the inner `explore`), predict (take/leave order), fix
    (missing `used[i] = false`).
  - `sorting-algorithms` (850 words): 3 explain (bubble sort drawn pass by pass on `hoist/grid`;
    insertion sort step counts + stability; merge sort / quicksort / built-in sort), predict
    (array after 2 bubble passes), code (selection sort in canvas mode: `gridHasPattern` with a
    value→colour legend checks every pass row), blanks (stable insertion sort by age; `>=` wrong
    example), code (`merge`), fix (merge sort base case `=== 0` overflows). `lacks` methodCall
    `sort` on every implement-it-yourself task.
  - `binary-search` (753 words): 2 explain (lo/mid/hi with `visualize: true`; traps, sorted
    precondition, first/last occurrence, rotated arrays in prose), predict (lo/mid/hi trace),
    order `checkIndent: true` (assemble `binarySearch`, `lo < hi` distractor), fix (`lo < hi`),
    code ×2 (`countGuesses`, `firstIndex` with `lacks indexOf/findIndex`), blanks (`lastIndex`).
  - `trees-and-graphs` (847 words): 2 explain (trees + DFS orders + height with `visualize:
true`; graphs, adjacency lists, BFS with a head-index queue, grid BFS distances on
    `hoist/grid` as the maze-solver preview, cycles via an `onPath` Set), code ×3 (`sumTree`,
    `height`, `bfsOrder`), predict (pre/post-order), choice `multi: true` (which graphs have a
    cycle), fix (`hasCycle` forgets `onPath.delete`).
- Coverage contributed: 1 `order` (checkIndent), 1 `choice` (multi), 4 `visualize` examples.
- Glossary: 18 new terms (`linked-list`, `list-node`, `backtracking`, `permutation`, `pruning`,
  `bubble-sort`, `selection-sort`, `insertion-sort`, `stable-sort`, `merge-sort`, `quicksort`,
  `binary-search`, `tree-data-structure` "Tree (data structure)" with `commonWord: true` since
  "tree" is everyday prose in tracks 3, 5 and 7, `binary-tree`, `depth-first-search`,
  `breadth-first-search`, `graph-data-structure`, `adjacency-list`).

## Milestone 10 — track 9 projects

- 2 guided projects in `content/tracks/debugging-and-testing/projects/`, console mode with
  `helpers: ["hoist/test"]`, track-1 arc (2 intro, "what you are building" runs the solution,
  alternating concept/practice, 2 recaps), `filesAfter` per practice step as multi-file
  `after/<step>/` folders, three extensions, three hints per task (hint 2 links a glossary term,
  a lesson or a concept step):
  - `test-the-cart` (free, 150 min, entry `cart.test.js`): 15 steps (5 practice), 10 tasks,
    35 checks: 10 `tests`, 10 `helperCalls` (`countOf testResult` min N), 10 `output` (summary
    line ends `0 failed`), 5 `structure` (`functionCall test`/`describe` minCount). The given
    `cart.js` (correct, locked whole) and 17 planted-bug copies in `broken/<bug>/cart.js`
    (subtotal ignores quantity, removeItem empties the cart / keeps only the removed line,
    quantity 0 keeps the line, update adds, discount twice, discount above subtotal, cap
    ignored, percent taken as dollars, rounding truncates, shipping `>` vs `>=`, fee counted
    toward free shipping, empty-cart shipping, empty subtotal crashes, shipping before
    discount, duplicate lines, quantity ignored), each with a `brokenLabels` entry; the last
    task runs the whole suite against all 17.
  - `rescue-the-script` (pro, 180 min, entry `main.js` locked): 19 steps (7 practice), 12
    tasks, 66 checks: 27 `structure`, 20 `call`, 12 `helperCalls` (`summary [9, 0]`),
    6 `noHardcode` (`weekReport` follows each constant), 1 `value` (`WEEK` order after the run).
    Files: `report.js` (94-line messy start), `report.test.js` (9 tests, locked), `format.js`
    (title comment until the split step), `main.js`.
- `npm run validate:content -- --only tracks/debugging-and-testing/projects`: content valid,
  zero errors and zero warnings; a sabotage run (subtotal test with quantity 1, literal `10`
  kept beside `BULK_QUANTITY`, sort put back) failed with the intended messages.
  `eslint`, `prettier --check` clean; `typecheck` clean for these files. No glossary terms
  created.

## Milestone 11 — capstones (snake, kanban-board)

- `snake` (free, 210 min, dom mode, `seed` 119870, `fakeClock`, storage seed `snake-best: "1"`):
  14 steps (welcome, what-you-are-building running the solution, 10 milestones, 2 recaps),
  19 tasks, checks: dom 35, value 31, call 22, storage 2, structure 1. Milestones: board and
  snake, game loop, steering (no reversing, two keys per tick), food (free cells + one seeded
  pick), eating, crashing, high score (localStorage), pause and restart, speeding up, polish
  (cells built once: `lacks createElement within render`; crash mark).
- `kanban-board` (pro, 225 min, dom mode, storage seed `kanban-cards` = 3 saved cards): 14
  steps, 17 tasks, checks: dom 65, call 23, value 5, storage 5, structure 3. Milestones: draw
  the board + counts, add (trim, refuse empty, text never HTML), move buttons (delegation), WIP
  limit on Doing, delete, keyboard (tabindex, arrows, Delete), inline edit (dblclick, Enter,
  Escape), search filter, save/restore through one `update(changes)` (`render` called in at most
  two places, `saveCards` in one), Undo (multi-level; proves immutability behaviourally).
- Both: three extensions, 12–13 prerequisites across tracks 2–8, every task fails on its
  milestone's starting files and passes on its `filesAfter`; staged files generated from one
  tagged template per project (not committed; the after/ folders are the source of truth).
- Glossary terms not created (projects agents do not touch the glossary), worth adding:
  `game-loop`, `collision-detection`, `keyboard-focus`, `tabindex`, `wip-limit`,
  `seeded-random`, `undo-history`, `acceptance-check`.

## Milestone 10 — track 10 projects

- `sorting-visualizer` (free, 210 min, dom mode, `seed` 4, `fakeClock`): 19 steps (2 intro,
  8 concept incl. "what you are building" running the solution, 7 practice, 2 recap), 12 tasks,
  57 checks: dom 38, value 10, call 9. Bars are `div.bar` heights from `state.values`; learners
  write `render(state)`, `randomValues`, `swap`, `bubbleSort` (then with `onStep` callback and
  early exit), `recordSteps(sort, values)` (snapshots), `showNextStep` on a `setInterval`,
  counters, `selectionSort`, `insertionSort`, a `SORTS` lookup object with `stable` flags (status
  line names the sort and says stable / not stable), live speed changes (`play()`), and New bars
  stopping a running sort (`stopPlaying()`). Concept examples: 3 dom pages under `examples/`,
  4 console snippets (`entry: "main.js"`).
- `maze-solver` (pro, 200 min, canvas mode, `hoist/grid`, `fakeClock`): 19 steps (same arc), 10
  tasks, 37 checks: value 11, helperCalls 9 (7 `gridHasPattern`, 2 sequences), call 8, output 6,
  structure 3. Learners write `parseMaze`, `drawMaze`, `neighbours`, `paint`, `keyOf`, `bfs`
  (queue + visited Set, then parents Map and stop at goal), `pathTo`, `shortestPath(lines)`,
  `animate` (frames scheduled with `setTimeout(index * DELAY)`), `summary` (null path), and `dfs`
  (stack) on the second maze. Both mazes are locked header data.
- Both: three extensions, prerequisites from track 10 plus tracks 2–9; every task fails on its
  step's starting files and passes on `filesAfter`; stages generated from the solution by a
  throwaway script (not committed). `validate:content --only tracks/algorithms/projects`: content
  valid, zero errors and warnings; `eslint` and `prettier --check` clean.
- Glossary terms not created: hints link the track 10 terms the lessons agents added (`queue`,
  `stack`, `breadth-first-search`, `depth-first-search`, `graph-data-structure`, `bubble-sort`,
  `selection-sort`, `insertion-sort`, `stable-sort`, `time-complexity`). Still worth adding:
  `seeded-random`, `frontier`, `flood-fill`, `grid-coordinates`, `parent-map`, `swap`.

## Milestone 10 — track 10 challenges and cheat sheet

- 15 challenges in `content/tracks/algorithms/challenges/`, all `access: "pro"`, 2–3 visible +
  4–7 hidden tests each (labelled), solution + alternative + explanation with complexity:
  - easy (5): `reverse-words`, `pair-for-target` (Map, "first completed pair" order rule),
    `busiest-stretch` (sliding window; starter is the O(n·k) version with an off-by-one),
    `balanced-brackets` (stack), `first-unique-letter` (frequency map).
  - medium (6): `longest-unique-run` (sliding window; the performance test, see below),
    `merge-bookings` (sort with compare + merge), `rotate-grid` (rectangular, rows as strings),
    `first-position` (binary search; driver counts `list.at` reads and allows
    `2·ceil(log2(n+1)) + 4`, so a linear scan fails the 1,000-item tests), `two-stack-queue`
    (driver `runQueue(ops)`), `count-islands` (BFS with a head index; DFS alternative).
  - hard (4): `longest-rising-subsequence` (O(n log n) tails + binary search; O(n²) DP
    alternative; 2,000 generated points), `coin-combinations` (backtracking with pruning and
    duplicate skipping), `shortest-grid-path` (BFS; the starter is a first-found DFS),
    `lru-cache` (Map order; doubly linked list + Map alternative; driver `runCache`).
- Performance test: `longest-unique-run` has a hidden 100,000-character string from 20,000
  different characters (CJK, one UTF-16 unit each; generated deterministically in the module,
  expected computed there). Restarting at every position takes ~2·10⁹ steps and trips the
  3-second loop guard in Chromium (measured 3.2 s, loop-guard error); the Map window takes
  ~0.25 s. The statement states the size.
- Format choice: the large test is a **string**, not an array. A 100,000-number array argument
  took ~70 s per operation through the validator's Playwright transport (the encoded
  `SerializedValue` tree crosses `page.evaluate` twice), above its 60 s operation timeout, while
  the same call inside the page took 0.4 s. Large array tests are therefore kept at ≤ 2,000 items.
- Cheat sheet `content/cheatsheets/algorithms.{ts,mdx}` (slug `algorithms`): method + input-size
  table, big-O table with JS examples, data-structure operations table (array, Map, Set, linked
  list, stack, queue), pattern table + runnable snippets (frequency map, two pointers, sliding
  window, stack/queue, prefix sum, binary-search template, grid BFS/DFS, backtracking template,
  sorting choices and algorithm table), pitfalls table. Links only to existing glossary terms.
- `npm run validate:content -- --only tracks/algorithms/challenges,cheatsheets/algorithms`
  (with `HOIST_VALIDATE_CONCURRENCY=1`: with the default 4 pages, `page.goto` timed out after
  240 s three times while the shared dev server was loaded): content valid, zero errors and
  warnings.
  `eslint`, `prettier --check` clean. No glossary terms created.

## Content tooling pass 4

- `call` / `value` checks take `file` to reach another module's exports (executor keeps a
  namespace per linked module; `evalRequest` `call` / `read` carry `file`); `CheckContext.read`.
- `structure` `keyword`: `static`, `#private` / `private`, `get` / `set`, `constructor`,
  `yield*`, `function*`, `void` added; the full list is exported (`KEYWORD_NAMES`) and the
  validator rejects unknown names.
- `helperCalls` takes `events` (dom mode); domSnapshot replies carry `helperCalls` since the run
  started.
- `settle: false` on `dom` / `storage` / `value` / `helperCalls` checks with `events` (snapshot
  before timers and mock requests settle).
- `ExampleRunner` runs project concept examples with the project's fixtures, seed, fakeClock,
  helpers and storage (through `forPreview`).
- Registry: atomic write (temp + rename) and staleness by module list (`registryEntries`).
- Validator: issues deduplicated before printing; `--summary-only`; chart predicate args checked
  up front.
- Code-shaped `[a.b](c)` in hints is text for the renderer and the validator
  (`lib/mdx/code-like-link.ts`); clearer message for plain-text links.
- Tests: `tests/unit/runner-tooling4.test.ts`, `checker-tooling4.test.ts`,
  `validator-tooling4.test.tsx`, `workspace-tooling4.test.tsx`, `tests/e2e/tooling4-checks.spec.ts`.
  Docs: lib/checker/README.md, lib/runner/README.md, content/README.md, DECISIONS.md.

## Milestone 11 — capstones (budget-dashboard, typing-trainer)

- 2 capstones in `content/tracks/capstones/projects/`, both `kind: "capstone"`, `access: "pro"`,
  dom mode with a locked `index.html`, three extensions, three hints per task (nudge → lesson
  link → "Design: ..." nudge, no code), 13 steps each: intro "The brief", concept "The finished
  ..." (example runs the solution and explains the scaffold), 10 milestones (Requirements /
  Acceptance checks / Scaffolding, no line-by-line instructions), recap "What you built".
  - `budget-dashboard` (240 min, `hoist/chart`, storage seed `hoist-budget` = sample + April
    salary): 7 files (index.html, data.js, state.js, format.js, render.js, storage.js, main.js),
    15 tasks, 109 checks: dom 57 (39 with events), call 35, helperCalls 8 (chartShows 6, two
    after events; chartSeries 2), structure 3, value 3, storage 3. 15 prerequisites (tracks
    3–8). Milestones: list, add + validation, delete + Undo (immutability), category bar chart
    (reduce), monthly view, budgets, savings rate + balance line chart, search/filter,
    save/restore, JSON export.
  - `typing-trainer` (180 min, `seed: 30`, `fakeClock`, storage seed `hoist-typing-best`): 4
    files (index.html, passages.js, stats.js, main.js), 15 tasks, 76 checks: dom 39, value 19,
    call 17, storage 1; 49 checks replay `keydown`/`click`/`change`/`wait` events. 12
    prerequisites (tracks 1–8). Milestones: show a passage, capture typing, highlight, count
    mistakes, clock, live WPM, finish + results, best scores, restart, punctuation + keyboard.
- Staged files generated from one tagged template per project (not committed). Sabotage runs
  (push in `addTransaction`, `Math.floor` savings rate, restart without `timerId = null`) each
  failed the intended check with the intended message.
- `npm run validate:content` (full run): content valid, 0 errors, 19 warnings (all glossary
  coverage in other tracks). Scoped re-run after the last edit: content valid. `eslint`,
  `prettier --check` clean on both project.ts; `typecheck` clean for these files (one unrelated
  error in tests/unit/billing-config.test.ts). No glossary terms created.

## Milestone 11 — certificates, gating, pricing, legal

Reconstructed at handover: the agent's own entry was lost when several agents appended to this
file at once. The text below is rebuilt from that agent's final report and checked against the
code; the "Verified" list says which evidence is the agent's and which came later. Decisions:
DECISIONS.md, same heading.

### Shipped

- **Entitlement** (`lib/access/entitlement.ts`): pure `canAccess(item, user, billing)`: true when
  billing is off, when the item is `access: "free"`, or when the account's plan is `pro`. Guests
  get free items only while billing is on. `lib/access/flags.ts` keeps `isBillingEnabled()`
  (exactly `"true"`) and adds the dev/test override `hoist-billing-override=true|false`, honoured
  only when `NODE_ENV` is `development` or `test`; a production build ignores it, even with
  `HOIST_DEV_HARNESS=1`.
- **Server-side gating** (`lib/access/server.ts`): `billingEnabled()` and
  `checkAccess(item)`, which reads the session only for a Pro item while billing is on.
  `lib/access/session.ts` is a new read-only session lookup (`lookupSessionUser`), because
  `validateSession` slides the session forward and a page render cannot set the matching cookie.
  The lesson, project build and challenge pages render `LockScreen` for a locked item and send
  none of its content (prose, starters, solutions, tests) to the browser. The project overview
  keeps its pitch and step list; the live preview becomes `LockedPreview` and Start becomes an
  `UpgradeCard`. With billing off every page stays static; with billing on, Pro pages render per
  request.
- **Billing flag everywhere it shows**: `await billingEnabled()` in `app/page.tsx`,
  `app/projects`, `app/tracks/[track]`, `app/challenges`, `app/settings` and `app/layout.tsx`
  (`<body data-billing>`). `AccessBadge` ("Free" / "Pro", only while billing is on) on the
  catalogue, track pages, the challenge list, the landing page's featured projects and search
  results (the search index now stores `access`).
- **Pricing config** (`config/pricing.json`, validated by `lib/billing/config.ts`): one plan,
  Hoist Pro, 199 USD a year, 14-day full refund, feature list, free-tier sentence. A broken file
  fails with the path of each problem.
- **Billing provider** (`lib/billing/provider.ts`): `BillingProvider { id, configured,
startCheckout(user), manageSubscriptionUrl?(user) }`; `getBillingProvider()` maps
  `BILLING_PROVIDER` to an implementation and today always returns
  `NotConfiguredBillingProvider` ("Billing is not configured on this Hoist server yet...").
- **`POST /api/billing/checkout`**: 403 foreign Origin, 409 `billing_disabled` while billing is
  off, 503 `billing_not_configured` from the default provider (guest or account), 401 for a guest
  once a provider is configured, 200 `{ url }` on success (502 `checkout_failed` when a configured
  provider errors). `POST /api/billing/manage` was added later by the UI polish work (milestone
  12): 403 / 409 `billing_disabled` / 401 / 409 `not_pro` / 503 `manage_not_configured` / 200
  `{ url }`.
- **`/pricing`** reads the config: plan, price, what Pro includes, the free tier, refund terms and
  an FAQ. The checkout button shows "Billing is not configured" inline instead of failing. With
  billing off the page says everything is free and offers no checkout. There is no `/refund`
  route: refund terms live on `/pricing` and `/terms`.
- **Certificates**: `/certificates/[id]` is a public page (learner's display name, track, issue
  date, verification URL from `HOIST_PUBLIC_URL`, else the request's Host) with a Print button
  and print CSS that fits exactly one page (A4 and Letter, portrait and landscape). An unknown id
  gets a friendly 404 page. Issuance runs in `maybeIssueCertificates` after every signed-in sync
  (`app/api/progress/sync`), once per (user, track); guests never get certificates.
  `GET /api/certificates` lists the learner's certificates, newest first, for the dashboard's
  `CertificatesCard`.
- **Legal pages** `/privacy` and `/terms` (`components/legal/LegalPage.tsx`): original text that
  describes what Hoist really stores (a guest's progress and code in the browser's IndexedDB and
  settings in local storage, never sent to Hoist; with an account, the account, plan, progress
  and code on the server, the session cookie, hashed reset tokens; no analytics, advertising or
  third-party trackers), headed "This page needs legal review before public launch.". The footer
  links Pricing, Privacy and Terms.
- **Seed script**: `npm run db:seed-pro -- <email> [--free]` (`scripts/db-seed-pro.ts`, via
  `setPlan`), uses `HOIST_DB_PATH`.
- **Enabling billing later** (README, kept as written): (1) edit `config/pricing.json`;
  (2) implement a `BillingProvider` in `lib/billing/provider.ts` plus a webhook route that calls
  `setPlan` when a payment succeeds or a subscription ends; (3) set `BILLING_ENABLED=true` and
  `BILLING_PROVIDER=<name>`; (4) rebuild, because static pages read the flag at build time.
- **Tests**: unit `tests/unit/access-entitlement.test.ts` (flag parsing, override allowed only
  in development/test, `canAccess`, `lookupSessionUser` never extends a session),
  `billing-config.test.ts` (config, provider, checkout route statuses and the override cookie),
  `certificates-api.test.ts`; e2e `tests/e2e/gating-billing.spec.ts` (guest lock screens, free
  items open, locked overview without Start or preview, no Pro content in the HTML, badges on
  every list only while billing is on, free account locked and the same account with Pro open),
  `pricing-page.spec.ts` (billing on and off, axe in dark), `certificates-issue.spec.ts` (track 1
  completed through the sync API issues a certificate; public page; one printed page in A4 and
  Letter, both orientations, counted from `page.pdf`; guests get none; unknown id 404) and
  `legal-pages.spec.ts`.

### Verified

- Done-when (SPEC 9): completing a track issues a certificate (`certificates-issue.spec.ts`),
  and switching billing locks and unlocks Pro items in tests (`gating-billing.spec.ts` through
  the override cookie against the shared dev server; `BILLING_ENABLED` itself in
  `access-entitlement.test.ts` and `billing-config.test.ts`).
- The agent's report listed the tests above as passing; its exact counts were in the lost entry.
- Later evidence: the milestone 12 accessibility audit ran axe on `/pricing`, `/privacy`,
  `/terms`, a real issued `/certificates/<id>`, a missing certificate and the lock pages, with
  no violation of any level, and 360 px checks on the same pages; the security review's route
  matrix (`tests/unit/security-auth.test.ts`) covers both billing routes and proves the override
  cookie is ignored in production; the full unit runs of milestone 12 (1,136 tests) include the
  milestone 11 files. At handover the five unit files of this work and its follow-ups were re-run
  (see "Milestone 12 — handover").

### Open and follow-ups

- Done later by other milestone 12 work: the `/review` Pro leak (quiz and predict cards of Pro
  lessons were sent to anyone) fixed by the performance work (`loadReviewCards` filters by
  `canAccess`); Settings "Manage subscription" added by the UI polish work; the pricing FAQ and
  terms copy about cancelling softened by the orchestrator (contact us when the Manage
  subscription button is not available).
- No payment provider exists, so checkout and Manage subscription cannot work until one is
  written (README, "Enabling billing later").
- The legal pages need a lawyer's review before a public launch.
- A malformed `hoist-billing-override` cookie makes the billing routes answer 500 instead of 409
  (development and test only; SECURITY.md gaps table).

## Milestone 12 — security review and CI

Finished in two passes (the first agent stopped mid-work on a rate limit; this entry replaces
its partial one).

- **Sandbox escape attempts** (`tests/e2e/security-sandbox-escapes.spec.ts`, 15 tests, plus the
  existing `sandbox-security.spec.ts`): self-navigation by `location.href`/`assign`/`replace`,
  `document.location` and an injected meta refresh (the frame navigates; the host reports
  "navigated away" and removes the frame; the GET carries no cookie and no referrer, is
  `sec-fetch-site: cross-site`, and a logged-in page's `/api/progress` answers 401 to it while
  the page's own fetch still gets 200); `top.location`, `parent.location`, `window.open`,
  `<form target=_top>` (`submit` and `requestSubmit`), `<a target=_parent|_blank>`,
  `parent.history.*`, `top.name`; a 100,000-call `parent.postMessage` flood mixing well-formed,
  wrong-`v`, shapeless, fake-handshake and string messages (none reaches the result); cookie
  writes, child frames (a sandboxed frame's children get a new opaque origin, so every access
  is a `SecurityError`), service workers, shared/`data:` workers, `data:`/`https:`/blob imports,
  `no-cors` fetch, EventSource, sendBeacon, prefetch/preload/dns-prefetch links,
  protocol-relative and `srcset` images, CSS `@import` and `@font-face`, video, object,
  `<iframe src>`, a nested `srcdoc` with a pristine `fetch`, `<base>`; prototype pollution
  (confined to the frame); `"x".repeat(2**30)`, `eval`/`new Function`/string timers with
  `while(true)`, `new Array(1e9).fill(0)` (console: host timeout), `setInterval` bombs in both
  modes, a 200,000-line console flood in dom mode, a loop inside a timer callback (loop guard)
  and deep recursion in dom mode. Every attempt is contained with the page responsive, the app
  URL unchanged and no marker request reaching the network. Outcomes: SECURITY.md.
- **Host caps** (`lib/runner/host.ts`, security tightening): the host no longer trusts the frame
  to cap its output. Streamed console entries past `MAX_CONSOLE_ENTRIES` and helper calls past
  `MAX_HELPER_CALLS` are dropped, and an oversized `done` result is truncated with
  `truncated: true`. The runtime already stops at the same caps, so legitimate runs are
  unaffected (runner unit and e2e suites green).
- **Protocol tests** (`tests/unit/security-protocol.test.ts`): wrong `v`/shape/type messages
  dropped, `__proto__`/`constructor` payloads do not pollute, a 20,000-message malformed flood
  on the port passes nothing up (it was 100,000 within the default 5 s test timeout and timed
  out under load; now 20,000 with a 60 s per-test timeout, while the 100,000 flood lives in the
  e2e suite), window messages ignored, nothing forwarded after dispose, the host caps above,
  the frame document's CSP before any script plus `<meta name="referrer" content="no-referrer">`,
  and no `</script>` break-out.
- **Separate sandbox origin** (`HOIST_SANDBOX_ORIGIN`): not implemented. dom mode would need the
  runtime to assemble the document from files sent over the port (runtime and executor
  changes), which does not fit an additive ≤ 150-line change. Written up in SECURITY.md as the
  recommended production hardening; the tests prove the residual self-navigation is a
  cookie-less, referrer-less, unreadable GET.
- **App security headers** (`next.config.ts` `headers()`): CSP (`default-src 'self'`,
  `script-src 'self' 'unsafe-inline' blob:`, `worker-src 'self' blob:`, `frame-src 'self'`,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`;
  development adds `'unsafe-eval'` and `ws: wss:`), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
  `Permissions-Policy` (camera, microphone, geolocation, payment, usb off) and, in production,
  `Strict-Transport-Security`. `tests/e2e/security-headers.spec.ts` checks the headers on 19
  routes, renders 16 pages with no CSP violation, runs console, dom and canvas code under the
  page CSP with no violation, and asserts the CSP has the dev allowances under `next dev` and
  none under `next start`.
- **Auth/API matrix** (`tests/unit/security-auth.test.ts`, 52 tests): 403 for missing/`null`/
  foreign Origin on all 13 mutating routes (now including `POST /api/billing/manage`); 401 on
  all 8 user routes with no, unknown, garbage or empty cookies; 429 + `Retry-After` on all 6
  rate-limited routes with per-IP and per-route buckets; 413 body caps (declared and actual;
  sync's larger cap); same body for known and unknown reset emails; cookie flags (HttpOnly,
  SameSite=Lax, Path=/, Expires, Secure only in production, Max-Age=0 on clear); argon2id
  `m=19456,t=2,p=1`; session and reset tokens stored as SHA-256 only; account deletion needs
  the password; logout deletes the session row (the device copy is cleared by `signOutLocal`,
  covered by `sync-client.test.ts`); the dev-harness gating for `devMailEnabled`,
  `/api/dev/outbox` and all four `/dev/*` pages; the billing override cookie ignored by
  checkout and manage in production (even with `HOIST_DEV_HARNESS=1`) and honoured under test.
- **Gaps** (SECURITY.md table). Fixed: frame referrer leak, missing app headers, host caps,
  manage route missing from the matrix. Recommended: a per-email log-in bucket and a
  trusted-proxy flag (without a proxy in front, a client can rotate `X-Forwarded-For`), a
  shared rate-limit store for several instances, the separate sandbox origin, a `try` around
  the billing routes' cookie `decodeURIComponent` (500 instead of 409 on a malformed cookie).
  Accepted: sign-up reveals a taken email; `PATCH /api/account` has no rate limit.
- **CI** (`.github/workflows/ci.yml`): `ci` (lint, typecheck, unit, content validation; renamed
  from `check`), `build` (`npm run build`) and `e2e` (`playwright install --with-deps chromium`,
  `npm run test:e2e` with `HOIST_DB_PATH=data/ci.db`, Playwright report and traces uploaded on
  failure, `npm run clean:data` afterwards); `concurrency` cancels superseded runs and the
  token is read-only.
- **`scripts/clean-data.ts` / `npm run clean:data`**: deletes `data/*.db*` except `.gitkeep`
  and the dev database (`--all` includes `data/hoist.db*`, `--dry` lists; open files are
  skipped). Only dry-run here (other agents' servers had `e2e.db`/`perf.db` open). Leftover
  noted: the milestone 11 probe account `m11-probe@example.com` is still in `data/hoist.db`.
- **npm audit**: 4 moderate, 0 high/critical, all dev-only (`esbuild <= 0.24.2` under
  `drizzle-kit`'s `@esbuild-kit` loaders); unchanged by this milestone's new dev dependency.
- **Docs**: SECURITY.md (threat model, attempt table, residual risks, header decisions, auth
  review, gaps, audit, CI, local data, reporting), README "Security", DECISIONS.md.
- **Verification**: `eslint`, `prettier --check` and `tsc --noEmit` clean on every file this
  work touched. `vitest run` of the two security files plus `runner-host.test.ts`: all passed.
  `npm run build` passed (one build of the shared tree, run after the perf agent's
  `next start` had stopped). Against that build (`next start -p 3100`, `HOIST_DEV_HARNESS=1`,
  private `data/security-prod.db`; stopped afterwards): `security-*`, `sandbox-security`,
  `runner-console`/`dom`/`canvas`, `auth-flows` and `smoke`: 75/75 passed. The same build
  without the flag (`-p 3102`, stopped): `/dev/sandbox`, `/dev/check`, `/dev/exercises`,
  `/dev/visualizer` and `/api/dev/outbox` 404, `/` 200. Against the shared `next dev` server
  the suites are slow (page loads of one to three minutes under the parallel agents), so the
  spec timeouts were raised to 300 s; against `next dev` all 15
  escape tests passed (nine in a first run, the six whose page load timed out in a re-run), as
  did the header matrix, the dev-CSP assertion and the three-mode sandbox run under the page
  CSP; the 16 per-page dev renders were not completed (page loads beyond 5 minutes) and are
  covered by the production run. Full `npm test` under that load: 892/899, every failure a
  timeout in files outside this work (auth-routes, validator-content, theme, ...); none in the
  security or runner files.

## Milestone 12 — performance and handover docs

### Shipped

- **Size budgets** (`scripts/perf-budgets.ts`, `npm run perf:budgets [-- --chunks]`): first-load
  JavaScript of `/` and `/lessons/first-steps/printing` (gzipped, read from the prerendered HTML
  because Turbopack writes no `app-build-manifest.json`; `nomodule` scripts left out; chunks that
  bundle CodeMirror marked and kept out of the lesson number), `public/search-index.json` and
  `public/sandbox/runtime.js`. Pure functions unit-tested on a fixture build
  (`tests/unit/perf-budgets.test.ts`, which also asserts the runtime and, when built, the index);
  the real `.next` is checked by `tests/perf/budgets.spec.ts`.
- **Editor time-to-interactive** (`tests/perf/editor-tti.spec.ts`): 4x CPU throttle and a
  1.6 Mbit/s, 150 ms connection over CDP, cold cache, median of 3, clock from navigation to an
  editable `.cm-content`, then a typed marker proves the editor takes input. Pages:
  `/lessons/first-steps/printing` and `/projects/constellation-map/build`.
  `HOIST_PERF_NETWORK=none` drops the network throttle for diagnosis.
- **Lighthouse** (`scripts/lighthouse.ts`, `npm run perf:lighthouse`): default (mobile) config
  through Playwright's Chromium on a remote-debugging port, `/` and the lesson; HTML and JSON
  reports in `.lighthouse/` (git-ignored); fails below performance 90 / accessibility 95 and
  prints the largest opportunities.
- **`npm run perf`** (`scripts/perf.ts`): build (`--skip-build` to reuse), size budgets, `next
start -p 3100` (`--port`) with `HOIST_DB_PATH=data/perf.db`, the Playwright perf suite
  (`tests/perf/playwright.config.ts`, one worker, no retries), Lighthouse, then stops the server
  (`taskkill /T` on Windows, SIGTERM elsewhere) and exits 1 if anything failed. It refuses to
  start when something already answers on the port, so a stale server is never measured.
- **/review no longer server-renders every card.** The page renders lesson titles and links only;
  the client reads the due cards from IndexedDB (session size + 15 spares) and fetches their
  content through the server function `loadReviewCards` (`app/review/actions.ts`; MDX prompts
  with glossary tooltips, at most 60 ids per call, ids validated, unknown ids left out; a failed
  load shows a retry card). The prerendered page is now 35.8 KB of HTML and 25 KB of RSC payload.
- **/review respects entitlement.** While billing is on, cards of Pro lessons are returned only to
  a signed-in Pro learner (`canAccess` with `billingEnabled`/`currentUser` from `lib/access`); the
  session is read only when a requested card is from a Pro lesson. Locked cards stay in the deck,
  unseen, and return after an upgrade. Tests: `tests/unit/perf-review-cards.test.ts` (6).
- **Search index trimmed** (`lib/search/build.ts`, `options.ts`): challenges indexed by the first
  paragraph of their statement, excerpts 90 characters, a stop-word list applied to documents and
  queries, `access` stored for the Pro badge. 609 documents, 339.9 KiB at build time.
- **README.md** rewritten as the handover document (SPEC 10): quick start, every script, every
  environment variable, architecture diagram (content pipeline, host/sandbox protocol, runner,
  checker, tracer, progress/sync, auth, gating), repository layout, content authoring and
  validator flags, extending checks/predicates/custom checks/helpers, testing and CI, performance
  budgets, accessibility and offline, enabling billing later (milestone 11's text kept), security
  (summary of SECURITY.md), troubleshooting, status pointers.

### Measured

Production build of the shared tree on 2026-10-02 (Windows, Node 24, a machine also running other
workstreams' suites). `next build` (Turbopack): compiled in 84 s, type check 119 s, 713 static
pages.

| Budget                                              | Measured                                           | Budget   | Result    |
| --------------------------------------------------- | -------------------------------------------------- | -------- | --------- |
| `/` first-load JS, gzipped (editor chunks aside)    | 452.7 KiB (557.5 KiB with them; 20 chunks)         | 200 KiB  | over      |
| Lesson first-load JS, gzipped (editor chunks aside) | 469.6 KiB (574.4 KiB with them; 21 chunks)         | 300 KiB  | over      |
| No CodeMirror in the lesson's first load            | 2 CodeMirror chunks, 104.8 KiB gzipped             | none     | fail      |
| `public/search-index.json`                          | 339.9–341.4 KiB                                    | 350 KiB  | ok        |
| `public/sandbox/runtime.js`                         | 88.2 KiB                                           | 120 KiB  | ok        |
| Editor interactive, lesson (CPU 4x, 1.6 Mbit/s)     | 9,389 ms median (12,255 / 9,389 / 8,005)           | 2,000 ms | over      |
| Editor interactive, project workspace               | 8,224 ms median (8,224 / 8,162 / 10,961)           | 2,000 ms | over      |
| Lighthouse `/`                                      | performance 65, accessibility 100 (BP 96, SEO 100) | 90 / 95  | perf over |
| Lighthouse `/lessons/first-steps/printing`          | performance 70, accessibility 100 (BP 96, SEO 100) | 90 / 95  | perf over |

Lighthouse metrics: `/` FCP 1.4 s, LCP 3.1 s, TBT 2,120 ms, CLS 0, TTI 7.1 s; lesson FCP 0.8 s,
LCP 2.4 s, TBT 1,920 ms, CLS 0.027, TTI 6.6 s. About 600 KiB of script per page; react-dom alone
accounts for 2.2–2.5 s of throttled scripting (hydration). With the network throttle off
(`HOIST_PERF_NETWORK=none`) the editor still took 9.5 s (lesson) and 14.7 s (workspace) on the
busy machine: the time is main-thread work, not download.

**Where the bytes come from** (import chains traced from the source, chunk contents identified):

- Every route (root layout, about 277 KiB gzipped): React and Next runtime about 125 KiB
  (expected); **zod with all ~40 locales, 88.8 KiB**, through `SiteHeader → AuthLinks →
lib/progress/sync.ts → lib/settings/schema.ts` (`import { z } from "zod"` keeps the whole
  namespace, `z.locales` included); MiniSearch and Radix 16.5 KiB through `SearchButton →
SearchPalette → lib/search/client.ts`.
- Landing and lesson: **CodeMirror language packs, about 178 KiB** (chunks of 92.6, 73.6 and
  12.2 KiB: `@codemirror/lang-javascript`, `-html`, `-css` and their lezer parsers) through
  `components/workspace/HintPanel.tsx → lib/mdx/highlight.tsx`, which bypasses the lazy editor
  boundary; **runner and checker, about 90 KiB** (acorn, astring, linker, loop guard, tracer
  instrumentation) through `lib/workspace/use-runner.ts → lib/runner/index.ts → host → prepare`,
  `lib/checker/run.ts → checks/no-hardcode.ts`, and `ErrorCard` / `ConsolePanel →
explain-error → parse`; zod again through `lib/runner/types.ts` and `lib/content/schemas.ts`.

### Open (top three, with owners)

1. **Lazy-load the static highlighter** (largest win, about 178 KiB gzipped on landing and
   lessons): highlight hint code on the server, or `import()` `lib/mdx/highlight.tsx` when a hint
   with code is first shown. Owner: `lib/mdx` and `components/workspace/HintPanel.tsx` (milestone 4
   workspace). Also makes the "no CodeMirror in first load" perf test pass.
2. **Keep zod off the critical path** (about 89 KiB gzipped on every route): start the sync engine
   in `components/auth/AuthLinks.tsx` with `import()` after hydration (milestone 6 progress and
   auth), and in client-reachable schemas (`lib/runner/types.ts`, `lib/settings/schema.ts`,
   `lib/progress/sync-schema.ts`, `lib/tracer/schema.ts`) use `zod/mini`, or alias
   `zod/v4/locales` to English only with `turbopack.resolveAlias` in the shared `next.config.ts`.
3. **Load the runner and checker on first Run or Check** (about 90 KiB gzipped plus parse time):
   `import()` the host/prepare pipeline and `lib/checker/run.ts` from
   `lib/workspace/use-runner.ts` and the check hooks, and make `explain-error` lazy in
   `ErrorCard` / `ConsolePanel`. Owners: milestones 2 to 4 (`lib/runner`, `lib/checker`,
   `lib/workspace`), `ErrorCard.tsx` (UI polish). After that: lazy `SearchPalette` (`next/dynamic`
   on first open, 16.5 KiB; milestone 8), then profile hydration (TBT about 2 s) once the bundles
   shrink.

The budgets were not loosened to fit the current build: they record the SPEC 8 and 10 targets and
fail until the work above lands. `npm run perf` is not part of `npm run ci` (it needs a build, a
free port and browsers).

### Verified

- `npm run perf -- --port 3101` end to end (build, budgets, server start, perf suite, Lighthouse,
  server stopped, port free afterwards): exits 1 with the failures above, as designed. A stale
  `next start -p 3100` from earlier security work (PID 10356, started 09:46) was still holding
  :3100 and could not be stopped from this session, hence `--port 3101`.
- Unit: `tests/unit/perf-budgets.test.ts` and `tests/unit/perf-review-cards.test.ts`, 15/15.

### Performance fixes

The three "Open" items above, plus the follow-ups, are done. Measured with
`HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --port 3101` on 2026-10-02, on the shared
development machine while other workstreams ran their Playwright suites (CPU 50-80 % busy, so
every timing is inflated and varies by ±15 % between runs).

| Budget                                          | Before                 | After                                                  | Budget   | Result    |
| ----------------------------------------------- | ---------------------- | ------------------------------------------------------ | -------- | --------- |
| `/` first-load JS, gzipped                      | 452.7 KiB (20 chunks)  | 191.8 KiB (12 chunks)                                  | 200 KiB  | ok        |
| Lesson first-load JS, gzipped (editor aside)    | 469.6 KiB (21 chunks)  | 213.1 KiB (14 chunks)                                  | 300 KiB  | ok        |
| No CodeMirror in the lesson's first load        | 2 chunks, 104.8 KiB    | none                                                   | none     | ok        |
| Editor interactive, lesson (CPU 4x, 1.6 Mbit/s) | 9,389 ms               | 5,348 ms (5,962 / 5,319 / 5,348)                       | 2,000 ms | over      |
| Editor interactive, project workspace (same)    | 8,224 ms               | 5,990 ms (6,771 / 5,990 / 5,195)                       | 2,000 ms | over      |
| Editor interactive, CPU 4x only (diagnostic)    | 9.5 s / 14.7 s         | 3,194 ms / 3,266 ms                                    | (2 s)    | over      |
| Lighthouse `/`                                  | perf 65, a11y 100      | perf 74, a11y 100 (FCP 1.2 s, LCP 2.4 s, TBT 1,210 ms) | 90 / 95  | perf over |
| Lighthouse `/lessons/first-steps/printing`      | perf 70, a11y 100      | perf 76, a11y 100 (FCP 1.2 s, LCP 2.5 s, TBT 900 ms)   | 90 / 95  | perf over |
| zod in the browser (runner chunk), gzipped      | 88.8 KiB (all locales) | 38.9 KiB                                               |          |           |

What changed (no learner-visible behaviour change except where noted):

- **Static highlighting on demand.** `lib/mdx/highlight-client.tsx` (new) loads
  `lib/mdx/highlight.tsx` with `import()` when a component that shows code mounts; until it
  arrives the same text shows uncoloured (`useSyncExternalStore` with a `null` server snapshot
  keeps hydration exact). Used by HintPanel, Predict/Blanks/Order exercises, ChallengeSolver,
  PlacementQuiz, PredictCard. `codeLanguage` moved to `lib/mdx/code-language.ts` (re-exported).
  Server-rendered prose still highlights on the server. This took the CodeMirror language core and
  the Lezer parsers (about 180 KiB gzipped) out of every page with hints.
- **`languageOf` out of `lib/editor/setup.ts`** (`lib/editor/language-of.ts`), so
  `lib/editor/format.ts`, imported up front by the project workspace, no longer bundles CodeMirror.
- **zod off the critical path.** Zod-free `lib/content/constants.ts` (`DEFAULT_ENTRY`,
  `HELPER_MODULES`, `RUN_MODES`) and `lib/settings/store.ts` (settings parse/read/write with
  hand-written validation; `lib/settings/schema.ts` keeps `SettingsSchema` and re-exports the
  store; a unit test proves both agree field by field); the landing tutorial's checks are written
  already normalised (a unit test asserts `CheckSchema.parse(check)` equals each); the content
  primitives the runner protocol needs moved to `lib/content/schemas-base.ts` (re-exported by
  `schemas.ts`), so loading the runner no longer builds every content schema. Browser bundles get
  `zod` from `lib/zod-browser.mjs` (`turbopack.resolveAlias` with the `browser` condition): the
  classic API without locales, `core`, JSON Schema and the compiler (`tests/unit/zod-browser.test.ts`).
- **Progress sync after hydration.** `components/auth/AuthLinks.tsx` loads `lib/progress/sync.ts`
  with `import()` from its boot effect (and on Log out).
- **Runner and checker on demand.** `lib/runner/lazy.ts` (new): `createLazySandbox` returns a
  `Sandbox` at once and imports `lib/runner/index.ts` on the first run/eval; `dispose` before the
  load creates no frame. `RunCancelledError` moved to `lib/runner/errors.ts` and
  `createDebouncedRunner` to `lib/runner/debounce.ts` (both re-exported from `index.ts`/`host.ts`).
  `lib/checker/lazy.ts` (new) wraps `runTask` and `runChallenge`; `toTaskResult` moved to
  `lib/checker/result.ts`; `exercise.ts` calls the lazy `runTask`. `lib/workspace/use-runner.ts`
  and `components/visualizer/useTraceRun.ts` use the lazy sandbox; previews warm the runner, the
  checker and the explainer on the learner's first interaction (pointer, key, focus, touch).
- **Error explanations on demand.** `lib/checker/explain-client.ts` (new, `useExplainer`);
  `ErrorCard` shows the error and trace at once and the explanation once loaded (warmed with the
  first run); `ConsolePanel` loads it once a run has finished.
- **MiniSearch on first open** (`lib/search/client.ts` imports it with the index); the palette
  itself stays static so focus behaviour is unchanged.
- **Visualizer on demand.** Landing `VisualizerDemo` loads `Visualizer` with `next/dynamic` when it
  scrolls into view (the static code is the loading state); `VisualizeButton` loads the dialog on
  first click (warmed on hover/focus) and mounts it open, so its focus handling is unchanged.
  `FinishScreen` imports the share codec (zod) when it builds the share link.
- **Editor start-up.** `LazyCodeEditor` starts downloading CodeMirror (and the JavaScript language)
  when the page's scripts run instead of after hydration; language packs load per language
  (`lib/editor/languages.ts`; a `language` compartment in `setup.ts`, applied by CodeEditor when a
  later file's language arrives). JavaScript-only editors no longer load the HTML and CSS parsers.
- **Fonts: Latin subset only** (`app/layout.tsx` imports `@fontsource/*/latin-*.css`). The 42
  unicode-range faces of the default files made the first layout of every page about 40 % slower
  (median 544 ms vs 381 ms at 4x CPU on the lesson). Visible difference: characters outside Latin
  (Cyrillic, Greek, Vietnamese, Latin Extended such as "ł") render in the system fallback font.
- **Tooling.** `next.config.ts` `distDir: process.env.HOIST_DIST_DIR || ".next"` and
  `scripts/perf-budgets.ts` `distDir()`, so perf builds go to `.next/perf` and never delete a
  `.next` another `next start` serves; `tsconfig.json` includes `.next/perf/types`.

What is still over budget, and why:

- **Lighthouse performance 74 / 76.** FCP, LCP, Speed Index and CLS now score 0.9-1.0; Total
  Blocking Time (0.9-1.2 s, 30 % of the score) is what remains. The long tasks left are: CodeMirror's
  module evaluation (about 420 ms at 4x; needed because the editor must be ready within 2 s),
  React and the Next router starting and hydrating (about 250-350 ms each, several tasks),
  the document's own parse and first layout (200-250 ms), and on the landing page the runner with
  zod (about 300 ms) because the tutorial draws as soon as the page is interactive (SPEC 5.2).
  Scores of 90 need TBT under about 300 ms; with CodeMirror and React on the page that means
  roughly halving the measured task times, which a quiet machine may get close to but this one
  could not show. Next candidates: split CodeMirror's evaluation (state/view first, then the
  rest), defer the landing tutorial's first drawing until the editor is idle, and stop Next
  prefetching every header and glossary link in the viewport right after hydration (a dozen RSC
  requests in the first seconds).
- **Editor interactive 5.3 / 6.0 s on the throttled profile.** The editor needs at least about
  380 KiB before it can exist (HTML and CSS about 30 KiB, framework about 125 KiB, page code about
  90 KiB, CodeMirror with the JavaScript language about 120 KiB), and the fonts (about 128 KiB) share
  the link: at 1.6 Mbit/s that is about 2.5 s of transfer before any script runs, so 2,000 ms is
  out of reach on that network by construction. CPU-only (`HOIST_PERF_NETWORK=none`) it is 3.2 s
  here, of which the first layout is about 0.4 s, React start-up and hydration about 1.2 s,
  CodeMirror evaluation 0.4 s and creating the editor view 0.4 s.

### Verified (performance fixes)

- `HOIST_DIST_DIR=.next/perf next build` (713 pages), `npm run lint`, `npm run typecheck`,
  `npm test` (92 files, 1,136 tests). `npm run build` into the default `.next` failed with EPERM
  unlinking `.next/server/app/api/billing` (a Windows file lock left from another workstream's
  `next start -p 3102` on that directory; nothing listening any more); remove `.next` and rebuild.
- `HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --port 3101`: budgets suite 2/2 (sizes
  and "no CodeMirror in the lesson's first load"), editor TTI 0/2, Lighthouse below 90 as above;
  server stopped by the script.
- End-to-end against the dev server (`--workers=2`, raised timeouts, machine busy): lesson-keyboard,
  lesson-mouse, landing-a11y, landing-acceptance, search-palette, visualizer-landing,
  check-harness, a11y-lesson-workspace (40 tests), workspace-keyboard/-mobile/-mouse/-resume,
  runner-canvas/-console/-dom, visualizer-a11y, visualizer-examples, error-trace,
  challenges-solve (53 tests): all pass. Two timed out under load in the batch run and passed
  when re-run alone (lesson-mouse "finishes the sample lesson": `page.reload` past the 240 s test
  timeout; workspace-mouse "hints reveal one at a time": the dev server compiling the DiffView
  chunk for more than 5 s).

## Milestone 12 — offline and service worker

- **Service worker** (SPEC 5.18, SPEC 10 "a lesson already opened still runs with the network
  disconnected"): hand-written in TypeScript (`lib/offline/sw.ts`), bundled into the git-ignored
  `public/sw.js` by `scripts/build-sw.ts` (`npm run build:sw`; also run by `predev`, `prebuild`
  and `pretest:e2e`). The caching rules are a pure module, `lib/offline/caching.ts`:
  - navigations: network first, the cached copy when the network fails, then a redirect to
    `/offline?from=<path>` for a page never visited on this device (an inline fallback page if
    even `/offline` is missing);
  - stale-while-revalidate: `/_next/static/**` (network-first in development, where chunk names
    are stable but their content changes), `/sandbox/runtime.js` (fetched by the runner host and
    inlined into the frame, DECISIONS M2), `/search-index.json` (M8), the manifest, fonts, images
    and other static files;
  - pass-through (the worker never answers): `/api/**` (M6: network-only), non-GET requests,
    other origins, `/sw.js` itself, React Server Component payloads (`RSC: 1`, `?_rsc=`,
    prefetches; Next falls back to a full navigation when one fails), `/_next/image` and the
    dev overlay/HMR endpoints;
  - stored only: same-origin, non-redirected `200`s without `Set-Cookie`; pages must be HTML.
    Caches are capped (60 pages, 1,500 assets, oldest dropped first).
- **Versioning**: the build stamps a version (build time, base 36) into the worker; caches are
  `hoist-sw-<version>-pages|assets`, and `activate` deletes every other `hoist-sw-*` cache. The
  install precaches the sandbox runtime and the manifest (plus `/offline` and the chunks its HTML
  references in production; in development the first page message caches it, so a slow
  on-demand compile does not delay control).
- **First visit is offline-ready**: after registering, the page waits for control
  (`clients.claim()`) and posts `CACHE_URLS` with its own URL and the resources it already
  loaded (Performance API, buffer raised to 2,000 entries, plus the document's script/link
  URLs); the worker refetches and stores them, six at a time. Client-side route changes post
  the new page too (they fetch only RSC payloads, which are not cached). Whenever the worker
  stores a page it also stores every `/_next/static` file the HTML names, including the
  client-component chunk lists inside the inline React payload, which hydration loads on
  demand (without them a cached page rendered offline but never hydrated: found in
  development, where chunk names change with every edit). Lazy CodeMirror chunks (M4) are
  cached as they load.
- **Updates**: no automatic `skipWaiting`. A new worker waits; `components/offline/OfflineUi.tsx`
  shows "A new version of Hoist is ready. [Reload to update] [Later]"; Reload posts
  `SKIP_WAITING` and reloads once on `controllerchange`.
- **Registration** (`lib/offline/register.ts`, mounted by `OfflineUi` in `app/layout.tsx`):
  production always; development only with `NEXT_PUBLIC_ENABLE_SW=1` (whole dev server) or
  `localStorage["hoist:sw"] = "1"` (one browser; what the e2e uses). A development page that is
  not opted in unregisters any leftover worker and deletes its caches. Development registers
  `/sw.js?mode=dev`, which switches the worker to development rules at runtime, so one generated
  file serves `next dev` and `next start` and a `next build` beside a running dev server cannot
  swap the rules under it. `next.config.ts` serves `/sw.js` with `Service-Worker-Allowed: /` and
  `Cache-Control: no-cache, must-revalidate`; registration uses `updateViaCache: "none"`.
- **Offline UI**: `useOnlineStatus()` (`lib/offline/use-online-status.ts`,
  `useSyncExternalStore` over `online`/`offline`; server snapshot "online", so no hydration
  mismatch); a quiet polite-status banner "You're offline. This lesson still works, and your
  progress is saved on this device." (worded per route: lesson, project, challenge, playground,
  review; a generic line elsewhere). `/offline` (`app/offline/page.tsx`) explains the situation,
  offers "Try again" (pointed at `?from=` by a tiny inline script, same-origin paths only) and
  "Go home", and lists the learning pages cached on this device (`CachedPages`).
- **Progress made offline**: unchanged M6 machinery. `lib/progress/sync.ts` already queues every
  change in IndexedDB and `startSync` flushes on `window` `online` (plus backoff retries); the
  worker stays out of `/api/**`, so nothing else was needed.
- **Manifest**: `app/manifest.ts` serves `/manifest.webmanifest` (name, colours, standalone,
  favicon icon); Next links it from every page.
- **Sandbox**: unaffected. The runner frame is `srcdoc` with an opaque origin, so it is never a
  client of the worker, and its blob: worker/modules never reach a fetch handler. The e2e asserts
  the frame is uncontrolled after an offline run.
- **Pages are user-neutral**: no server-rendered page reads cookies (account data comes from
  `/api/**` on the client), so cached HTML never holds one learner's data; sign-out clears the
  IndexedDB copy as before.
- **Tests**: `tests/unit/offline-caching.test.ts` (strategy per request, cacheability, cache
  names and stale-cache cleanup, HTML asset extraction, warm list, dev script URL) and
  `tests/unit/offline-register.test.tsx` (when to register, warm URLs, the online hook, banner
  wording, cached-pages list). `tests/e2e/offline-lesson.spec.ts`: (a) guest opens
  `/lessons/first-steps/printing`, runs the example, waits for control and cache, goes offline,
  reloads: lesson, banner and a second Run work, the sandbox frame is uncontrolled; `/learn`
  (never visited) lands on `/offline?from=%2Flearn` listing the cached lesson; back online "Try
  again" opens `/learn`. (b) signed-in learner completes a section offline: the event is queued
  in IndexedDB, and back online the queue drains and `/api/progress` has the completion. The
  full journey needs a production server (`PLAYWRIGHT_BASE_URL` pointing at `next start`):
  under `next dev` a cached page renders offline but Next's development client never hydrates
  it (no failed request, no error), so against a dev server (a) checks registration, caching,
  the cached lesson HTML and the `/offline` redirect only, and (b) is skipped. The spec tells the
  two apart by the dev CSP's `'unsafe-eval'` (`HOIST_E2E_PRODUCTION=1` forces production).
- **Verification** (machine at 100% CPU with five agents and a shared dev server taking up to
  two minutes per page): eslint, prettier and `tsc --noEmit` clean on every offline file; full
  `npm run lint` fails only on three other agents' files (`lib/checker/lazy.ts`,
  `lib/mdx/highlight-client.tsx`, `lib/runner/lazy.ts`). Unit: the two offline files 23/23;
  full `vitest run` 1133/1134 (the one failure, `sync-client.test.ts`, passes alone: timing
  under load; earlier runs also hit argon2 timeouts in `auth-routes.test.ts` and the content
  agent's `validator-content.test.ts`).
  - `offline-lesson.spec.ts` against `next start -p 3102` (the 11:32 production build, with the
    then-current `public/sw.js`): **both tests passed, twice** (the second run with the payload
    chunk extraction): offline reload hydrates, banner, Run prints "Hello from JavaScript!",
    sandbox frame uncontrolled, `/learn` → `/offline?from=%2Flearn` listing the lesson, "Try
    again" back online; signed-in completion queued offline and synced on reconnect. A third
    run failed only because another agent's `next build` deleted `.next` under that server;
    the rebuilt production bundle (with the final `register.ts`) was **not** re-tested.
  - Against the shared dev server: (a) passed with its dev-only scope, (b) skipped.
  - `smoke`, `lesson-mouse`, `auth-flows` against the dev server (worker not registered there):
    11 passed, 3 failed on load timeouts / an aborted reload / the forgot-password heading
    within 5 s; the same `auth-flows` reset test and the three `lesson-mouse` tests also failed
    against the production server with service workers **blocked**, so none is caused by the
    worker. Not confirmed on a quiet machine.

## Milestone 10 — content finalisation (all tracks)

All 11 tracks are complete: `draft: true` was removed from `debugging-and-testing`, `algorithms`
and `capstones`. `npm run validate:content -- --strict-totals` (full execution pass in headless
Chromium, `HOIST_VALIDATE_CONCURRENCY=2`) prints `content valid` with **0 errors and 0 warnings**
(two full runs, about 5 and 13 minutes on a busy shared server; the no-exec strict run is also clean).

### Totals

| #   | track                 | lessons | projects | challenges (e/m/h) | cheat sheets |
| --- | --------------------- | ------- | -------- | ------------------ | ------------ |
| 1   | first-steps           | 8       | 2        | 15 (5/6/4)         | 1            |
| 2   | decisions-and-loops   | 10      | 3        | 15 (5/6/4)         | 1            |
| 3   | functions             | 9       | 3        | 15 (5/6/4)         | 1            |
| 4   | arrays-and-objects    | 11      | 3        | 15 (5/6/4)         | 1            |
| 5   | the-dom               | 10      | 4        | 15 (5/6/4)         | 1            |
| 6   | async                 | 8       | 2        | 15 (5/6/4)         | 1            |
| 7   | objects-and-classes   | 8       | 2        | 15 (5/6/4)         | 1            |
| 8   | modern-javascript     | 9       | 2        | 15 (5/6/4)         | 1            |
| 9   | debugging-and-testing | 8       | 2        | 15 (5/6/4)         | 1            |
| 10  | algorithms            | 10      | 2        | 15 (5/6/4)         | 1            |
| 11  | capstones             | 0       | 4        | 0                  | 0            |

Totals: 11 tracks, 91 lessons, 29 projects (25 guided, 4 capstones), 150 challenges, 329
glossary terms, 10 cheat sheets.

### Exercise-type coverage per track (lessons; acceptance: tracks 2–10)

Counted over the loaded content (`buildContent`). Required per track 2–10: ≥2 order (≥1
`checkIndent`), ≥2 choice (≥1 `multi`), ≥1 predict with `answerMode: "choose"`. Every track
meets it; no exercise had to be added.

| #   | track                 | order | order checkIndent | choice | choice multi | predict choose | visualize examples |
| --- | --------------------- | ----- | ----------------- | ------ | ------------ | -------------- | ------------------ |
| 1   | first-steps           | 0     | 0                 | 0      | 0            | 0              | 22                 |
| 2   | decisions-and-loops   | 2     | 1                 | 2      | 1            | 2              | 20                 |
| 3   | functions             | 2     | 1                 | 2      | 1            | 1              | 9                  |
| 4   | arrays-and-objects    | 2     | 1                 | 2      | 1            | 2              | 20                 |
| 5   | the-dom               | 2     | 1                 | 2      | 1            | 1              | 1                  |
| 6   | async                 | 2     | 1                 | 2      | 1            | 1              | 6                  |
| 7   | objects-and-classes   | 2     | 1                 | 2      | 1            | 1              | 3                  |
| 8   | modern-javascript     | 2     | 1                 | 2      | 1            | 1              | 2                  |
| 9   | debugging-and-testing | 2     | 1                 | 3      | 1            | 4              | 2                  |
| 10  | algorithms            | 2     | 1                 | 2      | 1            | 1              | 10                 |
| 11  | capstones             | 0     | 0                 | 0      | 0            | 0              | 0                  |

### Fixes

- `content/tracks/{debugging-and-testing,algorithms,capstones}/track.ts`: `draft: true` removed.
  The capstones track needed no standards change: `TRACK_COUNTS[11]` already expects 0 lessons
  and 4 projects, and the track schema allows an empty `lessons` list.
- Glossary coverage (19 warnings to 0):
  - lesson `glossary` lists gained terms the lesson really uses before any earlier lesson lists
    them: `first-steps/what-is-a-program` + `console`, `console-log`, `syntax-error`;
    `functions/recursion` + `range-error`; `arrays-and-objects/creating-arrays` +
    `console-table`; `objects-and-classes/private-and-static` and
    `modern-javascript/iterators-and-generators` + `array-from`. Each term's `lessons` list
    gained the same lesson ids.
  - `commonWord: true` on `value`, `type`, `error`, `number` and `set-collection` (titles
    "Value", "Type", "Error", "Number", "Set"): everyday words in track 1 prose ("type what the
    console shows", "reports an error", "a set of words", "Ready, Set, Go!") before the lessons
    that teach them. All but `set-collection` are listed by track 1 lessons, so later tracks were
    unaffected anyway.
  - Prose rewordings: `what-is-a-program` section 3 "the number of the line where the engine got
    stuck" -> "says which line the engine got stuck on"; `first-steps/numbers` exercise `rug-area`
    prompt drops backticks from "length and width" (they are the rug's
    measurements, not the `length` property); `the-dom/timers-and-animation` section 7 "a
    timestamp in milliseconds" -> "the current time in milliseconds" (the frame time is not an
    epoch timestamp, which is what the glossary term defines).
- Execution: no content errors. Items previously reported as failing under load all pass, also
  re-run with `--only` at concurrency 4: `async/timers-and-callbacks` (`robot-steps`, 3 of 3
  runs), `functions/scope` (level-bonus), algorithms `first-unique-letter` and
  `longest-unique-run`, `async/projects/city-type-ahead`, `capstones/budget-dashboard`.
  `robot-steps` "accepted arrangement 1" is the top-to-bottom order (the message counts from 1);
  it is correct and the order runner did not regress. Order exercises cannot set `fakeClock`, so
  this puzzle runs on real 100 ms timers and is the one exercise sensitive to a starved sandbox.
- `tests/unit/validator-content.test.ts`: the whole tree now passes references and standards
  with `strictTotals` and no issues at all (was: only first-steps draft warnings allowed; timed
  out at 5 s on the full tree, now 60 s). The Node `vm` execution test is scoped to track 1 with
  `only` (it supports console/canvas without timers or the DOM; the browser validator runs every
  track) and asserts the scope is 8 lessons, 2 projects, 15 challenges. 2/2 pass.

### Checks

`npm run validate:content -- --strict-totals` content valid (0 errors, 0 warnings);
`npm run glossary:check` none missing; `npm run typecheck`, `npx eslint content`,
`npx prettier --check "content/**/*.ts"` clean; `npx vitest run
tests/unit/validator-content.test.ts` 2/2.

### Remaining warnings

None.

## Milestone 12 — UI polish (error traces, settings plan)

### Done

- **Error card full trace** (`components/workspace/ErrorCard.tsx`): the top-frame "At file, line
  N, column M" stays; below it a collapsed `<details>` "Show full trace (N frames)" /
  "Hide full trace" (`aria-expanded` mirrors `open`, keyboard via the native summary) lists the
  mapped `RuntimeError.stack` frames as `at fn (file:line:col)` (`traceFrames()` in
  `lib/runner/format.ts`, additive). Frames are plain text (see DECISIONS: host wiring needed
  for click-to-highlight). `ConsolePanel` keys cards by stack so a new error starts collapsed.
- **Learner-held stacks mapped** (`lib/runner/sandbox/stack.ts`, additive:
  `rewriteStackText`, `mapSerialized`, `traceLines`, `formatFrames`): every console argument is
  mapped in the sandbox (`Executor.consoleArg`), so `console.log(err.stack)` prints
  `ReferenceError: …\n    at lineTotal (cart.js:2:3)\n    at main.js:12:3` with runtime, helper
  and `<anonymous>` frames dropped, exactly like the error card.
- **`console.trace(...)`** prints its arguments plus the call site's learner frames
  (`lib/runner/sandbox/console.ts`, new optional `captureTrace`; the executor passes
  `new Error().stack` mapped with `traceLines`). Executor change is 3 small additive edits.
- **Settings plan** (`app/settings/PlanStatus.tsx`, extracted from SettingsView; `page.tsx`
  passes `manageSubscription`): billing on + Pro shows "Manage subscription" (posts to the new
  `app/api/billing/manage/route.ts`, then goes to the provider URL) when the provider implements
  `manageSubscriptionUrl`, else "Subscription management is not configured yet.". Billing off
  and Free states unchanged.
- Tests: `tests/unit/stack-mapping-console.test.ts` (blob URL -> file:line:col, nested,
  async/anonymous/Gecko frames, non-matching text untouched, serialized values, console.trace,
  traceFrames), `tests/unit/error-card-trace.test.tsx` (collapsed by default, expand/collapse,
  aria-expanded, frame list, no disclosure without frames),
  `tests/unit/settings-plan-status.test.tsx` (all plan states, button navigates, error message),
  `tests/unit/settings-plan-route.test.ts` (403/409/401/not_pro/503/200, provider failure);
  `tests/e2e/error-trace.spec.ts` (playground share link, two files: full trace names cart.js
  and main.js, keyboard + mouse toggle; logged `err.stack` and `console.trace` show file names,
  no `blob:` anywhere).

### Checks

`npm run lint` clean; `npm run typecheck` clean; `npm run build:sandbox` OK (88.1 KiB); `npm
test` 1128/1132 under load, the 4 failures (auth-routes x2, queries-content, workspace-exercises:
5 s timeouts, files not touched here) pass when re-run alone (34/34). New unit files 41/41
with runner-sandbox-parts. E2E (shared dev server, very slow: harness ready in ~130 s):
`error-trace.spec.ts` 2/2; `runner-console.spec.ts` 13/13 (including the 1,000,000-line flood);
`dashboard-settings.spec.ts` 4/6 first run, empty-dashboard passed on retry, the round-trip test
reached past login and Settings and then timed out on `page.goto` of a lesson
(`ERR_ABORTED`); `workspace-mouse.spec.ts`: hints and ReferenceError (error card + line
highlight) pass, the step-1-to-finish test timed out twice in `page.goto` waiting for the
"load" event before any step ran.

### Follow-ups

- Click-to-highlight frames needs an `onSelectFrame` prop wired in each host (DECISIONS).
- Content prose for the new UI (cheat sheet "trace prints no stack", stack-traces lesson's
  "the error card shows the top frame's place") reported to the content agent.
- Pricing FAQ / terms say "cancel from the Plan section of Settings": true only once a provider
  implements `manageSubscriptionUrl` (billing is not configured today).

## Milestone 12 — accessibility and mobile

- **Audit scope.** axe (`@axe-core/playwright`, learner preview iframes excluded) on every
  SPEC 5.1 route with real slugs, in the light and the dark theme, after each page's client
  parts have settled (`tests/e2e/a11y-all-routes.spec.ts`, 48 tests): `/`, `/learn`,
  `/tracks/first-steps`, `/lessons/first-steps/printing`, `/projects`,
  `/projects/constellation-map`, `/projects/constellation-map/build`, `/challenges`,
  `/challenges/shout`, `/playground`, `/review`, `/reference`, `/reference/template-literal`,
  `/reference/first-steps`, `/dashboard`, `/login`, `/signup`, `/settings`, `/pricing`,
  `/privacy`, `/terms`, `/offline` (not in 5.1; the service worker's fallback) and a real
  `/certificates/<id>` (an account syncs every track 1 completion through `/api/progress/sync`
  and the issued certificate is opened). Interactive states: the mobile menu, the search
  palette with results, the workspace shortcut list, the not-found page and a missing
  certificate; `a11y-lesson-workspace.spec.ts` adds a lesson exercise with a failed check and a
  hint, and a practice step with a failure, the Tests tab and the step drawer, in both themes.
  Serious and critical findings fail; moderate and minor ones are attached to the report and
  printed as `[axe-moderate]` lines.
- **Mobile** (`tests/e2e/mobile-all-routes.spec.ts`, 38 tests): every route above at 360 px
  (touch, mobile viewport): no horizontal scroll (the failure lists the overflowing elements),
  no primary control under 24 x 24 CSS px (WCAG 2.2 2.5.8 with its inline and spacing
  exceptions; checkboxes and radios measured by their label), no `pre`/editor spilling out of
  its box, tables wider than the screen sit in a scrolling container; the menu, search palette,
  step drawer and shortcut list fit the viewport; the challenge test table scrolls inside its
  region. 390 and 768 px spot checks on `/`, the lesson, the workspace, the challenge solver,
  `/dashboard`, `/settings` and `/pricing`. The workspace tabs with the sticky Check and the
  lesson's Read/Try tabs stay covered end to end by `workspace-mobile.spec.ts`.
- **Screen reader** (`tests/e2e/screen-reader-project.spec.ts`): constellation-map from step 1
  to the finish screen by keyboard only (Tab/Enter, Ctrl+Shift+Enter; code through the dev
  editor hook). Asserts the main landmark and the Instructions / Code / Result regions, the
  editor's name, `aria-multiline` and its "Escape then Tab" description, the h1's accessible
  name "Constellation map Step n of 17: <title>" at every step, `aria-current="step"` and
  "Current task:" on the task list, `aria-keyshortcuts` on Check and Next, the first failure
  announced in the `role="status"` check feedback in neutral words, "Task complete" / "Step
  complete" and "+n XP" in live regions, focus on Next (or Finish) after the last task and on
  the step heading after Next, the drawer's "n. title, current step" / "done" names, focus back
  on Steps after Escape, the finish region's focused heading, and the canvas figure's
  `aria-describedby` pointing at the generated description. A `toMatchAriaSnapshot` of the
  workspace pins the regions, separators, tablist and controls.
- **Reduced motion and shortcuts** (`tests/e2e/a11y-motion-shortcuts.spec.ts`,
  `tests/unit/a11y-shortcuts.test.ts`): with `prefers-reduced-motion: reduce`, passing a task
  leaves no running or pending CSS animation or transition longer than 0 ms (the `.hoist-pass`
  pulse has `animation-name: none`) and every run request posted to a sandbox has
  `animate: false`. The `?` dialog lists all eight SPEC 8 shortcuts (unit test against
  `WORKSPACE_SHORTCUTS`, e2e against the rendered rows); the challenge and playground lists
  carry the four editor-wide ones. The "Press Escape then Tab to leave the editor." note is
  visible and is the editor's accessible description on the lesson, workspace, playground and
  challenge editors, and it is true: Tab indents, Escape then Tab moves focus out.
- **Violations fixed, by type.** axe reported no serious or critical violation on any route in
  either theme once the pages had settled, M11's pricing, legal, certificate and lock pages
  included, and no moderate or minor finding either. Fixed while auditing: landmark/`region`
  (the skip link sat outside every landmark without being off-screen; `SkipLink` now moves
  off-screen while unfocused); accessible names (the shortcut lists read "EscthenTab" and
  "Ctrl+Enter" run together, now real spaces around "then" / "+" in `ShortcutsDialog` and
  `ShortcutHelp`; the workspace h1's hidden suffix read "Constellation map: step 1 of 17,
  Welcome" and is now the phrase "Step 1 of 17: Welcome"); `WORKSPACE_SHORTCUTS` exported so
  the list is tested against SPEC 8.
- **Test reliability.** The flaky dark-theme lesson test (`a11y-lesson-workspace.spec.ts`) ran
  axe while the example editor was still a skeleton or mid colour transition. It now waits for
  `data-theme` and the theme's body background, every CodeMirror instance mounted and themed
  (the lesson's first section is an example editor, which registers no dev test hook, so the
  wait is on the editor DOM), the header hydrated, the pointer moved away and no finite
  transition running. All the milestone 12 suites navigate with `domcontentloaded`, wait up to
  150 s per attempt and reload up to twice when a page has not hydrated (seen under load when
  the shared dev server recompiles mid-load or resets a connection); `routes.spec.ts` got a
  300 s test timeout for the same reason.
- **Remaining issues and owners.** No serious, critical or moderate axe finding remains, so
  nothing is handed to another owner. Under heavy parallel load the shared dev server
  occasionally serves a page that never hydrates until reloaded (infrastructure, not app code;
  the suites reload).
- **Verification.** `npm run lint`, `npm run typecheck` clean; `npm test` 1136 tests (the five
  that timed out at 5 s while every suite shared the CPU pass when rerun); Playwright
  `a11y-*.spec.ts`, `mobile-*.spec.ts`, `screen-reader-*.spec.ts` and `routes.spec.ts` (117
  tests) green with nothing skipped, the remaining failures of the first full run being the
  lesson waits fixed above and rerun green; the previously flaky dark-theme lesson test passes
  with `--repeat-each=3`.

## Milestone 12 — handover

- **Logs repaired.** Audit of both logs against the expected section list: `PROGRESS.md` lacked
  only the milestone 11 product section; `DECISIONS.md` lacked it too, plus 19 of the 37
  milestone 9 and 10 content sections (listed in DECISIONS, "Milestone 12 — handover"; their
  format choices are in the PROGRESS sections). No section in either file is truncated.
  "Milestone 11 — certificates, gating, pricing, legal" was reconstructed in both files.
  Prettier fixes (formatting only) and a table of contents in milestone order at the top of each
  file.
- **README final pass**: every environment variable named in DECISIONS, with the recommended
  `HOIST_TRUST_PROXY` and the designed `NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN` marked as not
  implemented; the accessibility and offline summaries point at their sections here; "Where
  things stand" gives the real status; a "Known limitations and follow-ups" list; the CI job is
  called `ci` (was `check` in two places); certificate issuance described as it works (after
  sync).
- **CI**: the `build` job runs `npm run perf:budgets` after `npm run build` (size budgets only).
- **Vitest**: `testTimeout: 20000` (DECISIONS, "Milestone 12 — handover").
- **Verified** (2026-10-02, while the final Playwright run used the dev server):
  `npx prettier --check PROGRESS.md DECISIONS.md README.md SECURITY.md` clean; `npm run lint`
  clean after the config change; `npm run typecheck` clean; `npx vitest run` of the milestone 11
  unit files and their follow-ups (`access-entitlement`, `billing-config`, `certificates-api`,
  `settings-plan-route`, `perf-review-cards`): 5 files, 46 tests passed;
  `npx tsx scripts/perf-budgets.ts` on the production build of 14:11: all four size budgets ok;
  every repository file README.md links to exists (checked with a script).

## Acceptance (SPEC section 10)

Status at handover, 2026-10-02. ✅ met, ⚠️ partially met, ❌ not met. Each line names the test,
command or measurement that proves it. The first Quality item is split in two (passing suites,
no skipped tests) because they have different answers.

| Group     | ✅  | ⚠️  | ❌  |
| --------- | --- | --- | --- |
| Product   | 8   | 0   | 0   |
| Content   | 2   | 2   | 0   |
| Quality   | 7   | 2   | 0   |
| Handover  | 2   | 1   | 0   |
| **Total** | 19  | 5   | 0   |

Nothing is not met: the Lighthouse item, the last one open at handover (74 on `/`, 76 on the
lesson), is met since "Milestone 12 — performance round 2" (96 and 97). The partly met items
below are unchanged.

### Product

- ✅ **A first-time visitor writes and runs code on the landing page within 30 seconds, with no
  account.** `tests/e2e/landing-acceptance.spec.ts`: a fresh browser context with no account
  edits the landing editor, the canvas redraws, the three tutorial tasks pass through real
  checks, and the first project opens and its first step passes. The spec does not time the
  path; the timing evidence is the performance section: Lighthouse on `/` FCP 1.5 s and LCP
  2.6 s with the starter code and its drawing in the first paint, and CodeMirror loading on the
  visitor's first interaction (the lesson's eagerly loaded editor is interactive in 1.5 s at 4x
  CPU, 4.1 s with the slow network added; "Milestone 12 — performance round 2"), well inside
  30 seconds.
- ✅ **A guest completes a free lesson and project, closes the browser, returns, and resumes at
  the same step with code intact.** `tests/e2e/workspace-resume.spec.ts` (a new browser context
  resumes the same project step with the same code), `tests/e2e/lesson-mouse.spec.ts` (the
  sample lesson finished, reload keeps progress), `tests/unit/progress-local-store.test.ts`.
  Exercised on `first-steps/printing` and `constellation-map`; every free item uses the same
  store.
- ✅ **Signing up merges guest progress; logging in on a second browser shows the same progress
  and code.** `tests/e2e/sync-guest-merge.spec.ts` ("guest progress survives sign-up and appears
  on a second browser after log-in", "changes on one signed-in browser reach another after a
  reload"); `tests/unit/merge-properties.test.ts` (commutative, associative, idempotent over 300
  random snapshots), `tests/unit/sync-client.test.ts`.
- ✅ **Every SPEC 5.1 route renders, has a title and description, and has no console errors.**
  `tests/e2e/routes.spec.ts` (every route with real slugs: title, description, h1, no console
  errors; unknown certificate and unknown route pages), `tests/e2e/smoke.spec.ts`;
  `a11y-all-routes.spec.ts` and `mobile-all-routes.spec.ts` load every route again.
- ✅ **All six exercise types, all nine check types and all three run modes are used by real
  content.** Exercise types: the per-track table in "Milestone 10 — content finalisation"
  (order, choice and predict-choose in every track 2–10; code, blanks, predict and fix are
  required in every lesson by the SPEC 6 standards the validator enforces). Check types, counted
  in `content/` source at handover (lower bounds: some checks are built by helpers): `output`
  233, `value` 191, `call` 410, `helperCalls` 104, `dom` 164, `structure` 164, `noHardcode` 45,
  `tests` 7, `custom` 5, and the tenth type added later, `storage`, 6. Run modes: `console` 973,
  `dom` 166, `canvas` 108 occurrences.
- ✅ **The visualizer replays loops, closures, recursion, shared references and promise
  chains.** `tests/unit/tracer-pipeline.test.ts` and `tracer-replay.test.ts` (the real recorder
  in Node `vm` realms: values per step, frames, heap ids, event-loop order),
  `tests/e2e/visualizer-examples.spec.ts` (all five examples scrubbed in Chromium).
- ✅ **A playground share link reproduces its files in a clean browser profile.**
  `tests/e2e/playground-share.spec.ts` ("a shared link opens with the same files and mode in a
  fresh browser", and a link made by `encodeShare`).
- ✅ **Completing a track issues a certificate that prints on one page.**
  `tests/e2e/certificates-issue.spec.ts`: every track 1 lesson and project synced for an account
  issues a certificate; its public page prints on exactly one page in A4 and Letter, portrait
  and landscape (page count read from `page.pdf`).

### Content

- ✅ **`npm run validate:content` passes with 11 tracks, 91 lessons, 29 projects, 150
  challenges, 150 or more glossary terms and 10 cheat sheets.**
  `npm run validate:content -- --strict-totals`: "content valid", 0 errors, 0 warnings, with
  11 / 91 / 29 / 150 / 329 / 10 (two full execution runs, "Milestone 10 — content
  finalisation"); `tests/unit/validator-content.test.ts` asserts the whole tree with
  `strictTotals`. Since the 2026-10-15 curriculum expansion the totals are 11 / 91 / 39 / 300 /
  340 / 10 (`lib/content/standards.ts`), and the full execution run passes with those
  ("Curriculum expansion" below).
- ✅ **Every reference solution passes its checks and every wrong example fails with a specific
  message.** The validator's execution pass (milestone 3) runs every solution, wrong example,
  wrong answer, wrong order, fix starter, blanks answer, project step (each task must fail on
  the step's starting files and pass on `filesAfter`) and challenge starter, solution and
  alternative in headless Chromium; the full tree has 0 errors. Every failure is the authored
  message plus a "Found: ..." clause from the learner's run, and a wrong example that fails only
  because a checker crashed is an error. `tests/unit/validator-broken.test.ts` and
  `tests/e2e/check-validator.spec.ts` prove broken content is rejected with clear reasons. The
  content sections record that authors read each wrong example's message.
- ✅ **No lesson uses a concept before the curriculum has taught it.** Automated in part: the
  glossary-coverage check warns when lesson prose uses a term before any lesson lists it (0
  warnings left), and lesson and project prerequisites must resolve. There is no automated check
  of code constructs against curriculum order; that rests on each author's recorded scope (for
  example "only track 1–2 concepts", "no regular expressions, `??`, `?.` or try/catch" in track 5
  challenges). Known, deliberate early introductions, each explained where it happens: a rest
  parameter as "a list of values" in track 3, `structuredClone` before spread in track 4, and
  `try`/`catch` in the statement of the track 4 challenge `settings-from-json`. The recommended
  read-through was done on 2026-10-15: every lesson was read in curriculum order against a
  running list of taught constructs, 16 early uses were explained in place, the string methods
  that were never taught got a teaching home in tracks 1 and 4, and every edited track passed the
  execution pass ("Curriculum read-through" below).
- ⚠️ **No text, project idea, helper library or artwork is taken from the reference site or any
  other course.** The helper libraries were written from scratch (milestone 2), the placement
  questions and legal pages are original (milestones 5c and 11), and every content section was
  written for this build. No independent originality review was recorded and none can be
  automated; a human spot check before launch is recommended.

### Quality

- ✅ **`npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e` pass.** Lint and
  typecheck: clean (2026-10-15). Unit: 125 files, 4,054 tests pass (2026-10-15, after the
  curriculum expansion and the app review; earlier full runs counted 92 files and 1,136 tests at
  handover, and the only failures ever seen were 5 s timeouts while every suite shared the CPU,
  since raised to 20 s).

  End to end (2026-10-15, "Full end-to-end run" below): the complete suite against a production
  build with the dev harness on (`--workers=3`): 339 tests, 333 passed, 6 failed, 0 skipped,
  13.4 minutes, no load-induced failures. The 6 are the billing tests (`gating-billing.spec.ts`
  and `pricing-page.spec.ts` "with billing on"), which switch billing with an override cookie
  that a production build deliberately ignores; against `next dev`, which is what
  `npm run test:e2e` uses, they pass 8/8. The run found one real production bug (the landing
  editor's chunks could load in the wrong order), fixed with a regression test.

- ✅ **...with no skipped tests.** A search of `tests/` finds no `test.skip`, `it.skip`,
  `describe.skip`, `.only`, `fixme` or `todo`. The one conditional skip that existed
  (`tests/e2e/offline-lesson.spec.ts`, "progress made offline while signed in syncs when the
  connection returns", under `next dev`) was replaced on 2026-10-02 by a dev-capable variant that
  asserts the completion is queued in IndexedDB while offline and that the queue drains and
  `/api/progress` shows it once back online; the production variant still reloads the cached
  lesson offline. The spec passes in both modes with nothing skipped.
- ✅ **Unit coverage of `lib/runner`, `lib/checker`, `lib/tracer` and `lib/progress` is at least
  85% of lines.** `npm run test:coverage` at the milestones: `lib/runner` 97.1% (milestone 2) and
  97.75% (milestone 7); `lib/checker` 96.5% (milestone 3) and 94.5% (content tooling pass 1);
  `lib/tracer` 95.18% (milestone 7); `lib/progress` 97.4% (milestone 6). Not re-measured after
  milestone 12 added the lazy-loading modules (`lib/runner/lazy.ts`, `debounce.ts`, `errors.ts`,
  `lib/checker/lazy.ts`, `result.ts`); re-run `npm run test:coverage` to confirm.
- ✅ **axe reports no serious or critical issues on any route; the full first project is
  completable by keyboard and with a screen reader.** `tests/e2e/a11y-all-routes.spec.ts` (48
  tests: every SPEC 5.1 route plus `/offline` and a real certificate, light and dark, with
  interactive states) and `a11y-lesson-workspace.spec.ts`: no violation of any level.
  `tests/e2e/workspace-keyboard.spec.ts` builds constellation-map by keyboard only;
  `tests/e2e/screen-reader-project.spec.ts` completes it by keyboard while asserting what a
  screen reader announces (landmarks, regions, accessible names, live-region feedback, focus
  moves, an ARIA snapshot). No session with a real screen reader (NVDA, VoiceOver) was recorded.
  Lighthouse accessibility is 100 on both measured pages.
- ✅ **The workspace is usable at 360 px wide.** `tests/e2e/mobile-all-routes.spec.ts` (38
  tests: no horizontal scroll, 24 px targets, editors and tables contained, menus and drawers
  fit), `tests/e2e/workspace-mobile.spec.ts` (Instructions / Code / Result tabs, sticky Check,
  lesson Read / Try tabs).
- ✅ **An infinite loop, a huge console flood and a deep recursion each end with a friendly
  message and a responsive page.** `tests/e2e/runner-console.spec.ts`: an infinite loop ends
  with the loop-guard message after about 3 s while the page answers within 1 s; 1,000,000
  `console.log` calls are cut to 1,000 entries with `truncated: true` and the page stays
  responsive; deep recursion is reported as a stack overflow with a base-case hint.
  `tests/e2e/security-sandbox-escapes.spec.ts` repeats the flood and recursion in dom mode and
  adds timer-callback loops and `setInterval` bombs.
- ✅ **Learner code cannot read cookies, storage or the parent page, and cannot make network
  requests.** `tests/e2e/sandbox-security.spec.ts` and `security-sandbox-escapes.spec.ts` attempt
  each in console and dom mode and confirm failure; `security-headers.spec.ts` and
  `tests/unit/security-protocol.test.ts` cover the page CSP and the message protocol. Against a
  production build: 75/75 passed (security review). Residual risk, tested and documented in
  SECURITY.md: the frame can navigate itself, which is a cookie-less, referrer-less GET it cannot
  read.
- ✅ **Lighthouse scores at least 90 for performance and 95 for accessibility on the landing
  page and a lesson page.** `npm run perf` against a production build (2026-10-02, after
  "Milestone 12 — performance round 2"): every budget met; Lighthouse median of three runs per
  page: `/` performance 96 (97/96/96), `/lessons/first-steps/printing` 97 (97/94/97),
  accessibility 100 and best practices 100 on both (TBT 40 ms and 90 ms, LCP 2.6 s and 2.4 s,
  CLS 0 and 0.027). The related SPEC 8 budget is met too: the editor is interactive in 1,514 ms
  (lesson) and 1,468 ms (project workspace) at 4x CPU, median of 3, asserted by
  `tests/perf/editor-tti.spec.ts`; with a 1.6 Mbit/s network it is 4.1 / 4.7 s, reported but not
  asserted (DECISIONS, "performance round 2", says why). The machine was shared with other
  suites; single runs vary (one busy run: workspace 2,037 ms, lesson score 91). **Re-measure
  on AC power before launch:** three runs on 2026-10-15 with the laptop on battery (CPU at
  1.0 GHz) scored landing 85–94 and lesson 84–85 with editor TTI about 6 s at 4x CPU, while
  first-load JavaScript was unchanged and the unthrottled editor was ready in under 850 ms; see
  "Full end-to-end run and performance check" below. Until an AC run confirms the budgets, treat
  this item as met on 2026-10-02 and unverified for the 2026-10-15 code.
- ✅ **A lesson already opened still runs with the network disconnected.**
  `tests/e2e/offline-lesson.spec.ts` against `next start`: both tests passed, twice (offline
  reload hydrates, the example runs, a page never visited lands on `/offline`, progress made
  offline syncs on reconnect). Under `next dev` the spec checks registration, caching and the
  offline redirect only. The final production bundle (with the last `lib/offline/register.ts`)
  was not re-run against `next start`.

### Handover

- ✅ **`README.md` covers setup, scripts, environment variables, architecture, how to add a
  lesson, project, challenge and check type, and how to enable billing later.** Headings "Quick
  start", "Scripts", "Environment variables", "Architecture", "Content authoring" (bullets "A
  lesson", "A project", "A challenge"), "Extending the checker and the helpers" (bullet "A check
  type") and "Enabling billing later".
- ⚠️ **`PROGRESS.md` shows every milestone complete with its verification; `DECISIONS.md` lists
  each choice made where this spec was silent.** Every milestone has a section with its
  verification, but the milestone 11 product sections were rebuilt from the agent's report after
  the original appends were lost, and several milestone 9 and 10 content sections never reached
  `DECISIONS.md` (their choices are recorded in their PROGRESS sections instead). Milestone 12 is
  otherwise complete since the Lighthouse item above was met (performance round 2).
- ✅ **A fresh clone runs with `npm install && npm run dev` and no other setup.** README "Quick
  start" (no keys, services or Docker; the SQLite database is created and migrated on first
  use; `predev` regenerates the content registry, search index, sandbox runtime and service
  worker); milestone 1 verified a clean copy with `npm ci` then `npm run ci`; the generated
  content registry is committed by design. Not repeated on a fresh clone at the end of milestone
  12, and everything after the commit "Milestone 10 (part 1)" is still uncommitted, so it must be
  committed (including `lib/content/registry.generated.ts`) before a clone can show it.

## Milestone 12 — sync regression fix

`tests/e2e/sync-guest-merge.spec.ts` "changes on one signed-in browser reach another after a
reload" failed after the performance pass: browser A's code reached the server, but browser B
opened the workspace with the project's starting files. Cause and choices: DECISIONS.md,
"Milestone 12 — sync regression fix".

- `components/auth/AuthLinks.tsx`: marks the coming boot (`window.__hoistAccountBoot`) when the
  module is evaluated; the sync engine stays a lazy `import()` started in the first effect.
- `lib/progress/boot-signal.ts` (new): the pending-boot promise signed-in reads wait on,
  settled by `bootAccount()`'s gate release (`lib/progress/sync.ts`), 10 s fallback.
- `lib/progress/local.ts`: `ready()` waits on the boot signal for a device with an owner;
  `mergeCodeFromServer()` merges an account copy per file without announcing a change.
- `lib/progress/latest-code.ts` (new): `loadLatestCode()` / `fetchServerCode()`, the gated
  device copy merged with `GET /api/code/<scope>/<id>` for signed-in devices; guests unchanged.
- `lib/workspace/use-saved-files.ts`: loads through `loadLatestCode`, injectable deps for tests,
  and no save of any kind before the load has finished.
- `tests/unit/sync-latest-code.test.tsx` (new, 11 tests): reads held until a late boot's pull
  is applied, guests never held, fallback; newer server file wins, newer device file wins, no
  echo to the sync queue, guest makes no request, offline and malformed responses, encoded ids;
  nothing saved before the load and the first autosave carries the account's code; cold load
  on a signed-in device shows the account's code; guest path unchanged.

Verification:

- `npx playwright test tests/e2e/sync-guest-merge.spec.ts tests/e2e/workspace-resume.spec.ts
tests/e2e/dashboard-settings.spec.ts tests/e2e/auth-flows.spec.ts --workers=1` against the dev
  server: 17 passed (the regression test, "changes on one signed-in browser reach another after
  a reload", in 26 s; no test files edited).
- `npm run lint` clean; `npm run typecheck` clean; `npm test` 95 files, 1154 tests passed.
- `HOIST_DIST_DIR=.next/sync next build` then `npm run perf:budgets`: `/` first-load JS
  191.9 KiB of 200 (handover build 191.8; the header adds one statement, about 40 bytes
  gzipped, and imports nothing new), lesson 213.2 of 300, search index 341.4 of 350, sandbox
  runtime 88.2 of 120. The new code (`latest-code.ts`, `boot-signal.ts`) loads only with pages
  that already read the progress store.

## Milestone 12 — performance round 2

Second (final) performance round. The reasons behind each change, and what was tried and
dropped, are in DECISIONS.md (same heading).

### Measured

Production build (`HOIST_DIST_DIR=.next/perf npm run build`; Turbopack; compile hints added by
`postbuild`), served by `next start` on :3101, on 2026-10-02, on the same laptop as round 1
(Intel i5-1135G7, Windows, Node 24), which other workstreams' suites shared all day. "Round 1
build, today" is that build re-measured at the start of this round, on a busy machine. The final
numbers are `HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --port 3101` ("every budget
met") and, for Lighthouse, a median of three further runs per page.

| Check                                               | Round 1 (documented)  | Round 1 build, today         | After round 2                                                 | Budget   | Result |
| --------------------------------------------------- | --------------------- | ---------------------------- | ------------------------------------------------------------- | -------- | ------ |
| `/` first-load JS, gzipped                          | 191.8 KiB (12 chunks) | 191.8 KiB                    | 192.8 KiB (12 chunks)                                         | 200 KiB  | ok     |
| Lesson first-load JS, gzipped (editor aside)        | 213.1 KiB (14 chunks) | 213.1 KiB                    | 214.3 KiB (14 chunks), no CodeMirror chunk                    | 300 KiB  | ok     |
| Editor interactive, lesson, CPU 4x (asserted)       | 3,194 ms              | 4,884 ms (5,105/4,660/4,884) | 1,514 ms (1,402/1,514/1,686)                                  | 2,000 ms | ok     |
| Editor interactive, workspace, CPU 4x (asserted)    | 3,266 ms              | not measured                 | 1,468 ms (1,468/1,437/1,715)                                  | 2,000 ms | ok     |
| Same, lesson / workspace, 1.6 Mbit/s (informative)  | 5,348 / 5,990 ms      | not measured                 | 4,080 / 4,718 ms                                              | reported | —      |
| Lighthouse `/` (median of 3)                        | 74 (TBT 1,210 ms)     | 71 (71/71/70, TBT 2,070 ms)  | **96** (97/96/96): FCP 1.5 s, LCP 2.6 s, TBT 40 ms, CLS 0     | 90       | ok     |
| Lighthouse `/lessons/first-steps/printing` (median) | 76 (TBT 900 ms)       | 72 (74/72/72, TBT 1,620 ms)  | **97** (97/94/97): FCP 1.4 s, LCP 2.4 s, TBT 90 ms, CLS 0.027 | 90       | ok     |
| Lighthouse accessibility / best practices, both     | 100 / 96              | 100 / not recorded           | 100 / 100                                                     | 95 / —   | ok     |

Timings move with the machine's load: in runs while other workstreams' suites were running, the
workspace editor once took 2,037 ms (2,163/1,990/2,037) and the lesson once scored 91; in quiet interleaved runs (7 each) the editor took 1,288 ms (lesson) and 1,499 ms
(workspace). Step by step on the lesson page (Lighthouse medians, same machine): compile hints
and the font change alone took it from 77 to 88 and `/` from 70 to 82 (through a measuring proxy,
before any code change); the landing's static first paint took `/` to 91; the editor and network
changes took the lesson to 96 and the editor from 3.0 s to 1.7 s.

### What changed

- **V8 compile hints** (`scripts/compile-hints.ts`, new; `postbuild` in `package.json`; also run
  by `scripts/perf.ts`, idempotent): every browser chunk starts with
  `//# allFunctionsCalledOnLoad`, so Chromium compiles it on the streaming thread instead of
  compiling each module factory on the main thread when it first runs, which was about a third of
  the scripting time during hydration. `tests/unit/compile-hints.test.ts` (4 tests).
- **Fonts** (`app/fonts.ts`, new; `app/layout.tsx`): `next/font/local` over the same `@fontsource`
  Latin files; IBM Plex Sans 400 and Space Grotesk 700 preloaded; `font-display: optional` on
  every face. The first layout no longer loads system fonts for fallback text (about half of it
  at 4x CPU) and the page is laid out once instead of twice.
- **Landing tutorial: no CodeMirror or runner on load** (`components/landing/TryIt.tsx`,
  `app/page.tsx`; new `lib/editor/StaticCodeEditor.tsx`, `components/landing/StaticDrawing.tsx`,
  `lib/landing/starter-drawing.ts`, `lib/editor/EditorSkeleton.tsx` (split out of
  `LazyCodeEditor.tsx`, re-exported); `Preview` gets a `placeholder` prop; `highlightLines` in
  `lib/mdx/highlight.tsx`; `CodeEditor` gets `onReady`). The server renders the starter code as an
  editor look-alike and its drawing as SVG with the same description under it. CodeMirror loads on
  the visitor's first pointer movement, press, key, focus, touch or wheel, and at once on a click
  or focus in the editor, which then gets focus, the caret where the visitor clicked and any
  characters typed meanwhile. The runner warms on the same interaction and draws on the first
  edit, Run or Check. Saved code other than the starter still opens the live editor at once.
  `tests/unit/landing-starter-drawing.test.ts` (3 tests) runs the starter and checks the calls
  and the description. Pixel comparison, static against live: 0 pixels differ (editor, 1280 and
  360 px, light; 1024 px, dark); drawing: 16 anti-aliased pixels at the frame's rounded corners.
- **Editor start-up** (`lib/editor/LazyCodeEditor.tsx`, `lib/editor/theme.ts`): CodeMirror in two
  steps with a task between them (the view, then the rest of the editor with the JavaScript
  language); the loaded component kept in state instead of `next/dynamic`, whose suspension React
  held back for up to 300 ms after CodeMirror was ready; `fontSizeTheme` memoised per size.
- **Prefetch on intent** (`components/ui/IntentLink.tsx`, new; used by
  `components/layout/NavLinks.tsx`, the wordmark in `SiteHeader.tsx`, and glossary terms in
  `lib/mdx/Term.tsx`); no prefetch for footer links (`SiteFooter.tsx`) and the landing track list
  (`components/landing/Sections.tsx`). Every page used to prefetch the header's routes and every
  glossary term, with their scripts, while it was still starting.
- **Service worker registered once the page has settled** (`components/offline/OfflineUi.tsx`,
  `whenSettled`: after `load`, at least 4 s after navigation, then an idle period).
  `tests/unit/offline-settled.test.ts` (2 tests).
- **Editor TTI test** (`tests/perf/editor-tti.spec.ts`): asserts 2,000 ms on the CPU-only profile
  and reports the 1.6 Mbit/s profile without asserting it (`HOIST_PERF_NETWORK=fast3g` asserts
  that one instead; `none` skips it). README's environment table updated.
- **End-to-end helpers** (`tests/e2e/workspace-helpers.ts` `activateLandingEditor`, used in
  `landing-acceptance.spec.ts`, `landing-a11y.spec.ts` and `a11y-helpers.ts`): move the mouse
  over the landing editor, as a visitor would, before waiting for it.

### What remains

Nothing is over budget. What is left in the measured runs, for whoever picks this up next:

- **Lesson page, Lighthouse long tasks** (simulated, median run): the document's parse and first
  layout (159 ms, mostly before FCP), React hydration (97 + 77 ms), creating the editor (64 ms),
  CodeMirror's second loading step (62 ms), Next's router start (59 ms). Landing: the document
  (186 ms, straddling FCP) and hydration (92 ms). Lighthouse's remaining opportunity is "reduce
  unused JavaScript" (40–150 ms).
- **Project workspace editor**: the editor renders only once the saved code has been read from
  IndexedDB (`lib/workspace/use-saved-files.ts`), about 200 ms at 4x after CodeMirror is ready in
  a fresh profile, and CodeMirror's constructor then forces a full-page style and layout pass
  (about 100 ms at 4x) in the same task as the workspace's own render. Mounting CodeMirror's
  style sheets ahead of time did not help (DECISIONS).
- **Preloading JetBrains Mono 400** (code font, above the fold on lessons and the workspace) took
  about 145 ms off the workspace editor in interleaved runs; not done, because the brief limits
  preloads to the two faces above the fold on every page. A route-scoped preload would need a
  second declaration of the face.
- **Radix in the header**: the dialog (search, mobile menu) and the dropdown (theme, account menu)
  are still in every page's first load; a lazily loaded theme menu was built and reverted because
  `AuthLinks`' account menu keeps the dropdown in the bundle anyway.

### Verified

- `npm run lint` clean, `npm run typecheck` clean, Prettier clean on every changed file.
- `npm test`: the last full run passed 93 files and 1,123 tests; three files whose workers timed
  out while starting under load (`validator-authoring`, `workspace-exercises`, `sync-client`)
  pass when run on their own (with the new tests: 7 files, 56 tests). An earlier full run passed
  95 of 96 files (1,155 of 1,156 tests); the one failure, `auth-routes` "serves certificates
  publicly by id", was a 20 s timeout while a build ran and passes alone (12/12).
- End to end against the dev server (`--workers=2`, raised timeouts): landing-acceptance,
  landing-a11y, smoke, visualizer-landing, search-palette (26 passed); lesson-mouse,
  lesson-keyboard, a11y-lesson-workspace, routes (32 passed); and on the final code
  landing-acceptance, lesson-mouse, lesson-keyboard, smoke, a11y-lesson-workspace,
  search-palette again (17 passed).
- `HOIST_DIST_DIR=.next/perf npm run build` (713 pages; `postbuild` added the compile hint to
  95 chunks), then `HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --port 3101`: size
  budgets, budgets suite 2/2, editor TTI 2/2 asserted and 2 informative, Lighthouse 96 and 94;
  "perf: every budget met"; the server was stopped by the script and :3101 is free.

## Learning Studio and practice expansion

- Added `/studio` with 48 authored concept packs across six topic groups and 12 teaching
  modes per pack (576 activities). Modes include explanations, analogies, visual steps,
  prediction, quiz, debugging, code reconstruction, flashcards, teach-back, interview,
  comparison, and project briefs. Checked answers and self-assessments remain distinct.
- Added daily mixes, configurable study queues, review prioritization, a focus timer,
  activity-specific session results, bookmarks, notes, mode feedback, Keep/Tune/Hide
  controls, and bounded JSON export/merge import. Studio data stays in this browser;
  the Settings export section points to its separate backup.
- Added `/practice` with 30 authored families and 60 deterministic variants each:
  1,800 additional coding challenges, for 1,950 total (13 times the original 150).
  Variants use the existing sandbox, drafts, hints, answer reveals, XP, achievements,
  and dashboard continuation. Counts distinguish variants from full authored lessons.
- Integrated both experiences into navigation, entry pages, and global search.
  Regenerated search contains 687 documents, including 48 concepts and 30 practice families.
  Content, mode rendering, planning, and persistence have separate typed modules;
  `docs/learning-studio.md` describes authoring and feature refinement.
- Five additional Sol agents reviewed persistence, usability, documentation, source checks,
  and browser behavior; an Astra reviewer checked the final integration. Reviews fixed
  full-import note retention, obsolete imported concept links/counts, and backup scope copy.

### Expansion verification

- Six focused unit suites passed 248 tests, including all 1,800 practice variants,
  Studio examples, planning, persistence, generated-ID dashboard support, and search.
- The full repository test attempt was stopped after an existing curriculum-validator
  timeout under host load. Two component workers also initially timed out before starting;
  their isolated retry passed 29 tests across both suites, bringing expansion coverage
  to 277 passing tests across eight suites.
- All eight expansion browser scenarios passed across targeted runs: all 30 practice
  families in the real sandbox, coding/draft/progress flows, filters and stable daily picks,
  Studio notes/bookmarks, mode preferences and sessions, mobile overflow/accessibility,
  and invalid routes. Desktop, mobile, and dark screenshots were inspected.
- Scoped ESLint passed for the expansion and integration files, including Settings.
- Final incremental TypeScript check passed. The original curriculum content validator
  also passed with execution disabled; practice execution was checked separately as above.
- Development server left running at `http://localhost:3000` for exploration.

## Second content expansion

- Doubled Studio content from 48 to 96 authored packs across twelve topics. The six additional
  topics cover numbers/text, function/object design, browser state, async coordination,
  testing/refactoring, and algorithms/data structures. Existing IDs and ordering remain stable.
- Doubled the practice bank from 30 to 60 authored families, with 60 variants per family:
  3,600 variants plus the original 150 challenges. Added a filtered, deterministic surprise pick.
- Added four modes: Fill the code, Guided questions, Concept connections, and Change the brief.
  The Studio now offers 16 modes and 1,536 mode activities. Written activities and project
  checklists save drafts per concept/mode; grading state remains separate from draft state.
- Added six goal paths, twelve topic trails, stage-specific continuation, a spaced-review desk,
  an evidence map, and up to 24 personal collections with rename, membership, bookmark import,
  removal, and resumable collection sessions. Review scheduling distinguishes checked work,
  self-assessment, and revisit requests.
- Extended version 1 Studio backups compatibly for drafts and collections. Local work takes
  precedence during merges. Product counts now derive from registries, and server/client tabs
  share a navigation contract. Global search regenerated with 765 documents (96 concepts and
  60 practice families plus the original 609 documents).
- Five Sol implementation/verification agents and an Astra reviewer supported this pass.
  Review fixed guided-question draft reopening, cleared external draft state, and resolving
  written revisit requests. A 19-concept factual audit also clarified safe-integer boundaries
  and the debounce model's scope.

### Second expansion verification

- 527 tests passed across eleven focused suites: 386 content tests, 66 practice-catalog tests,
  and 75 state/planning/path/review/search/player/session/dashboard/cloze checks. These execute
  every concept example/comparison and every practice variant's reference, alternative, and
  deliberately wrong solution. Initial UI startup timeouts and a whitespace-only assertion
  were resolved by a serial rerun and precise text assertion.
- Scoped ESLint, full incremental TypeScript checking, targeted Prettier, and diff checks pass.
- All twelve targeted browser scenarios passed across the initial run and two successful
  retries after adding saved-state readiness guards to prevent early selector changes from
  resetting. Coverage includes all sixty practice families in the real sandbox, all four
  new modes, collections, path continuation, spaced review, draft persistence, and mobile
  accessibility. A separate long-name mobile collection audit caught and fixed overflow.
- The original curriculum validator passed with execution disabled: 91 lessons, 29 projects,
  150 challenges, 329 glossary terms, and 10 cheat sheets. Expanded executable examples and
  practice variants are covered by the focused tests above.
- Nine asset-budget unit tests passed. The regenerated search index contains 765 documents
  at 410.1 KiB; its budget is now 425 KiB to account for the additional authored content.
  Full production build/performance checks and the full legacy test suite were not rerun.
- Development server remains available at `http://localhost:3000` for exploration.

## Third content and feature expansion

- Expanded 96 Studio packs to 240 across thirty topics and 60 practice families to 150, each
  with sixty variants. That makes 9,000 practice variants plus the original 150 challenges.
  Existing published concept/family IDs and the original curriculum remain available.
- Added eight modes for a total of 24 (5,760 concept/mode activities): step matching,
  reasoning order, closed-book summary, code annotation, counterexamples, test cases,
  debugging journals, and decision records. Two modes check authored references; six use
  explicit self-assessment. Main written drafts persist.
- Added eight session recipes, activity previews, shuffling, sixteen saved exact queues,
  weekly activity goals, a 28-day history calendar, confidence ratings, suggested next steps,
  paired mode trials with feedback, and six/twelve-question knowledge checks with follow-up
  sessions for missed ideas. Library cards load in batches of forty-eight with full filtering.
- Extended compatible Studio backups with goals, confidence, and saved sessions. Raised draft
  capacity to 6,000; saving a session cannot truncate unrelated drafts. Practice browsing uses
  lightweight metadata separately from executable builders.
- Five Sol agents contributed implementation/verification; Astra reviewed content and behavior.
  Review removed overlapping objectives and formulaic distractors, varied answer positions,
  clarified analogy mappings, preserved annotation line numbers, and fixed assessment feedback.

### Third expansion verification

- All twelve focused Studio/dashboard suites passed, 1,061 tests total. This includes all
  240 authored examples and comparisons, the 24-mode player, knowledge checks, state/backup
  behavior (including 1,200 drafts), recipes, paths, review, search, and session handling.
- All 156 practice-catalog tests passed, validating 9,000 variants against reference,
  alternative, and deliberately wrong solutions. A separate behavior probe confirmed that
  all ninety new families produce different results between variants one and sixty.
  Review also fixed reserved-key handling, Unicode indexing, ambiguous input domains,
  repeated variant rules, and ineffective wrong-answer examples.
- Real-browser checks exposed a sandbox transfer bug for own `__proto__` properties.
  Deserialization now defines data properties explicitly, preserving keys, object prototypes,
  and cycles. The browser harness also transports authored cases as JSON so Playwright does
  not silently discard the same key from expected values. Practice page data uses the same
  JSON-text boundary to avoid the framework's prop transport losing reserved keys. All 9,000
  full challenge objects round-trip without changing data, including negative-zero semantics.
- All eighteen targeted browser scenarios passed: thirteen Studio flows and five practice flows.
  Coverage includes all 150 practice families in the real sandbox, reserved-key submission
  through the real page, all twelve recent modes, recipes, goals/confidence, trials, knowledge
  checks, library pagination, saved work, and narrow-screen accessibility. A separate global
  search smoke check found the new API-migration concept and opened its correct Studio route.
- Eighteen focused serializer and checker-equality tests passed, including the new reserved-key
  and cycle regression.
- Nine asset-budget tests passed. The regenerated search index contains 999 documents at
  513.6 KiB within its 550 KiB budget; JavaScript and sandbox budgets are unchanged.
- Full incremental TypeScript checking, scoped Studio/practice ESLint, targeted formatting,
  and diff checks passed. The original curriculum validator passed with execution disabled:
  91 lessons, 29 projects, 150 challenges, 329 terms, and 10 cheat sheets.
- Full production build/performance checks and the full legacy suite were not rerun.
- Development server remains available at `http://localhost:3000` for exploration.

## Fourth content and feature expansion

- Expanded the Studio from 240 to 600 concept packs across 66 topics, with 360 new packs
  covering language protocols, text and binary data, platform state, accessibility, resources,
  observability, data structures, graph algorithms, testing decisions, and system design.
- Doubled teaching modes from 24 to 48. The additional approaches include elimination,
  quiz/debug relays, exact output reconstruction, confidence checks, staged hints, read-aloud,
  code spotlighting, spaced recall, oral rehearsal, peer review, rubrics, requirements,
  tradeoff matrices, decision memos, invariants, contracts, change explanations, storyboards,
  pseudocode, fading support, teaching younger learners, postmortems, and mutation plans.
- Doubled practice families from 150 to 300, each with sixty deterministic variants: 18,000
  practice challenges in addition to the original 150. New domains include stacks, queues,
  priority queues, weighted graphs, forests, CSV parsing, dictionaries, price joins, bounded
  state changes, interval timelines, nested JSON, tokens/brackets, grids, and scheduling.
- Added a study workshop with personal courses and daily stages, a mistake reflection journal,
  topic exploration, learning experiments with keep/change/drop decisions, printable worksheets,
  and a downloadable learning portfolio. Recall decks add three card styles, topic/progress
  filters, keyboard controls, and one bounded retry for cards marked Again.
- Compatible version 1 backups include the new workspace. Capacity now covers 30,000 activity
  drafts and attempts, 1,200 saved concept records, 12 courses, and 24 learning experiments.
  The course editor supports up to sixty ordered concepts with one to three teaching stages.
- Studio cards remain batched at forty-eight. Practice family browsing now uses pages of thirty.
  The workshop loads on demand. Five Sol agents implemented the expansion; Astra reviewed
  content, grading behavior, and saved-work semantics.

### Fourth expansion verification

- All 2,539 tests passed across seventeen focused Studio/dashboard/asset-budget suites. These
  include every authored example, comparison, and code-bearing quiz; all teaching modes; workspace
  import/export and persistence; recall decks; planners, paths, review, discovery, and search.
  Forty-eight player/new-mode tests passed again after the final speech capability change.
- All 307 practice-catalog checks passed across 18,000 variants: reference and independent
  alternative results, deliberately wrong rejection, schemas, JSON transport, and meaningful
  behavior changes between variants. A minified-bundle VM smoke passed every new family at
  variants one and sixty. Static builder/metadata parity is 150 unique additions on each side.
- Astra's content review corrected analogy mappings, paired-program questions, and mismatches
  between explanations and code. Independent randomized weighted-graph and forest probes passed.
  Mode review fixed duplicate-token grading, whitespace preservation, revealed-answer credit,
  relay aggregation, staged-draft escaping, fading support, and single-line spotlight behavior.
- Persistence review preserved local reflections at the import cap and made new misses reopen
  resolved notes even with inconsistent clocks. Capacity failures now appear visibly; users can
  edit or remove saved reflections without deleting activity history. Regression tests passed.
- Full incremental TypeScript checking, scoped Studio/practice ESLint, and targeted formatting
  passed. The original curriculum validator passed with execution disabled: 91 lessons,
  29 projects, 150 challenges, 329 glossary terms, and 10 cheat sheets.
- Global search contains 1,509 documents. Its 790,011-byte index (771.5 KiB) fits the updated
  800 KiB asset budget; JavaScript and sandbox limits are unchanged. The build script now reports
  actual UTF-8 bytes rather than string length.
- Full production build/performance checks and the full legacy suite were not rerun.
- All twenty-seven targeted browser scenarios passed across the integrated run and successful
  retries. They cover all 300 practice families in the actual sandbox, complex new variants
  submitted using the app-served worked solutions, all 24 new modes, courses, reflections,
  experiments, printable sheets, keyboard recall, portfolio downloads, and existing Studio flows.
  Narrow-screen layout and serious/critical accessibility checks passed. The first catalog run
  hit Playwright's deep-result transport limit; returning compact verdicts fixed the test.
- Reviewed mobile screenshots of the new mode player, workshop, and flashcard decks. Replaced
  the 600-dot header overview with an accessible compact progress bar so the expanded catalog
  does not push study tools down the screen. Mobile/accessibility checks passed after this edit.
- The development server remains available at http://localhost:3000 for exploration.

## Curriculum expansion — a third project and 15 more challenges per track

Date: 2026-10-15. Seven Opus agents in parallel (challenges tracks 1–5, challenges tracks 6–10,
projects tracks 1–4, 5–7 and 8–10, plus the app and Studio reviews below), orchestrated and
reviewed by Fable. See DECISIONS.md, "Curriculum expansion".

### New guided projects (10; 39 in all)

| Track                   | Project              | What the learner builds                                                                                                                          | Mode / helper         | Steps | Tasks | Min | Access |
| ----------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | ----- | ----- | --- | ------ |
| 1 first-steps           | `harbour-lighthouse` | a lighthouse whose every size comes from three numbers; the starter throws a `ReferenceError` the first task fixes                               | canvas, pen           | 17    | 9     | 150 | free   |
| 2 decisions-and-loops   | `skyline-at-dusk`    | eight towers from one `for` loop: `if`/`else if`, `switch` colours, nested window loops, `continue`, `while` + `break` stars                     | canvas, pen           | 17    | 9     | 150 | pro    |
| 3 functions             | `stamp-pad`          | a 16×16 cottage from "stamp" functions, one per lesson concept (params, return, arrow + default, rest, callback, closure, recursion, pure)       | canvas, grid          | 19    | 8     | 180 | pro    |
| 4 arrays-and-objects    | `trail-map`          | a hiking map from stop objects: `for...of`, bracket lookup, `push`/`splice`, `filter`, `reduce`, sorted spread copy, `Map` counts, JSON          | canvas, pen           | 19    | 10    | 180 | pro    |
| 5 the-dom               | `seat-picker`        | a 40-seat booking page: delegated clicks, pricing summary, 2-minute hold countdown, form validation, `localStorage`                              | dom                   | 17    | 13    | 180 | pro    |
| 6 async                 | `live-bus-board`     | a four-stop bus board fed by a misbehaving mock API: `allSettled`, `race` timeout, loading state, auto-refresh with pause, stale last-good times | dom, `hoist/api`      | 15    | 9     | 180 | pro    |
| 7 objects-and-classes   | `garden-plot`        | a garden that grows a day at a time: getters/setter, `extends`/`super`, composition, static factories, `#private`, frozen diary                  | canvas, grid          | 17    | 11    | 180 | pro    |
| 8 modern-javascript     | `departure-board`    | a station board from seven modules: generators, `Symbol.iterator` merge, `html` tag, `Intl` clock and relative times                             | dom, multi-file       | 17    | 9     | 180 | pro    |
| 9 debugging-and-testing | `car-park-bugs`      | six bug reports worked red-then-green with `hoist/test`; 7 planted-bug copies must fail the learner's tests                                      | console, `hoist/test` | 17    | 12    | 150 | pro    |
| 10 algorithms           | `map-colouring`      | colour a nine-region island: adjacency list, greedy vs backtracking, ordering heuristics, 67-frame replay                                        | canvas, grid          | 17    | 9     | 180 | pro    |

Every project lists its prerequisite lessons, uses only concepts from its own and earlier
tracks, and passed the validator's execution pass (every task fails on the step's starting files
and passes on `filesAfter`).

### New challenges (150; 300 in all, 30 per track as 10 easy / 12 medium / 8 hard)

- **first-steps** (free): average-of-three, distance-apart, surname-first, boxes-needed,
  cents-to-price · clamp-number, first-word, swap-halves, percent-change, censor-word,
  round-to-step · wrap-index, middle-character, count-letter, digit-in-place.
- **decisions-and-loops**: exactly-one, join-copies, longer-word, title-or-default,
  alternate-caps · collatz-steps, greatest-common-divisor, to-binary, count-words, triangle-kind,
  coin-count · caesar-shift, roman-numeral, luhn-check, wrap-lines.
- **functions**: format-amount, safe-divide, count-by, join-parts, triangle-number · map-text,
  once-only, pipe-steps, ruler-pattern, grid-routes, all-rules · tower-moves, permutations-text,
  first-true, make-the-total.
- **arrays-and-objects**: pluck-values, last-items, min-and-max, from-pairs, remove-at ·
  running-totals, rank-with-ties, list-changes, csv-to-objects, deep-flatten, book-index ·
  object-changes, leaf-paths, pivot-totals, deep-merge.
- **the-dom**: css-text, dataset-key, progress-width, arrow-key-direction, live-search ·
  next-focus, form-data, page-of-items, shortcut-match, sort-table-rows, gather-text ·
  render-tree, undo-redo-history, css-specificity, highlight-matches.
- **async**: any-mirror, arrival-order, pet-owner-chain, error-value-pair, async-filter ·
  debounce-times, poll-job-status, follow-pages, promise-state-probe, save-queue, show-in-order ·
  fake-clock, batch-loads, stale-while-revalidate, hedged-request.
- **objects-and-classes**: arrow-this-trap, vector-math, safe-to-json, full-name-accessors,
  color-from-hex · fraction-class, undo-redo-editor, shipping-strategies, private-brand-check,
  cached-getter, report-template · deep-clone, classes-without-class, changed-paths,
  state-machine.
- **modern-javascript**: range-generator, find-hashtags, plural-label, relative-days,
  percent-or-error · parse-duration, chunk-lazily, cause-chain, dedent-tag, path-get,
  sort-versions · mini-template, lazy-pipeline, parse-csv, next-weekly-slot.
- **debugging-and-testing**: map-parseint, admin-check, nested-loop-index, close-enough,
  only-and-skip · spy-function, coverage-gaps, memo-key-collision, common-items-fast,
  parse-age-strictly, switch-fall-through · shrink-failing-input, self-time-profile,
  surviving-mutants, schema-check.
- **algorithms**: zeros-to-end, missing-ticket, majority-vote, sorted-squares, same-pattern ·
  wait-for-warmer, bracket-patterns, tree-levels, list-has-loop, search-rotated, rooms-needed ·
  cheapest-route, shortest-cover-window, edit-steps, place-queens.

Twelve of the tracks 6–10 challenges take a small spec such as `{ size: 200_000 }` and a locked
driver function builds the input inside the sandbox and returns a fingerprint, because a large
test argument times out the validator (DECISIONS.md).

Each has visible tests, labelled hidden tests for the edge cases, a solution, an explanation of
the key decision or classic mistake, and an alternative where a different approach exists.

### Review of the new content

Three Fable reviewers read every new project and challenge after the builders finished, as a
learner and as an editor, and fixed what they found with the smallest edit; none changed check
logic, `filesAfter`, starting or solution files, and no redesign was needed.

- **Projects (10):** all ready. Nine prose-level edits: a hint ladder that gave the answer
  twice (`harbour-lighthouse`, now a near-solution with blanks), a missing `printing`
  prerequisite, three inaccurate counts ("more than a hundred shapes", "ten kinds of function",
  "seven numbers" for a chain that makes six), a wrong reason for not sorting in place
  (`trail-map`), a false claim that an example persists bookings between runs (`seat-picker`),
  a false "only grown plant" claim (`garden-plot`), and an extension that invited a fruitless
  hunt for a five-colour map (`map-colouring`).
- **Challenges, tracks 1–5 (75):** strong; 14 files edited. Two statements now state what a
  hidden test checks (`count-letter`: the character can be a space; `to-binary`: `toBinary(0)`
  is `"0"`), one explanation lost a `do...while` no lesson teaches, two duplicate concept tags
  were dropped, and idioms were replaced. Expected values were re-derived with node (Hanoi,
  Collatz, Luhn, GCD, Caesar wraps, rounding).
- **Challenges, tracks 6–10 (75):** sound; 30 files edited. Every solution, alternative and
  starter was executed against every test in node and no solution or expected value was wrong;
  all 75 starters fail at least one test. Edits: statements that now define microtask turns,
  the `{ size }` spec and fingerprint, extra spaces, return shapes and case-sensitivity; a
  hidden test that did not actually collide (`memo-key-collision`), an example that passed with
  the planted bug (`nested-loop-index`) and a needlessly strict `-0` expectation
  (`map-parseint`); a starter comment that gave the bug away; four explanations with wrong
  reasoning (`rooms-needed`'s invariant, `relative-days`' `-0` claims, strict-mode reasons);
  concept tags aligned with existing glossary slugs; and a Bellman-Ford alternative sped up
  from 1.2 s to 0.3 s so it stays clear of the loop guard.

### Glossary

New terms: `specificity`, `greedy-algorithm`, `debounce`, `dynamic-programming`,
`mutation-testing` (no lesson teaches these; `lessons: []`, linked from the challenge or project
that uses them) and the six string-method terms from the read-through below. Total: [N].

### Verification

- Each agent: `npm run validate:content -- --only <its scope>` with the execution pass in headless
  Chromium, "content valid" with zero in-scope issues, and `npm run typecheck` clean.
- Orchestrator, whole tree after the counts were raised and all reviews landed:
  `npm run validate:content -- --strict-totals`: execution pass 232.5 s, "content valid", 0
  errors, 0 warnings, totals 91 / 39 / 300 / 340 / 10; `npm run lint` clean; `npm run typecheck`
  clean; `npm test` 124 files, 4,051 tests passed (first full run after the content landed;
  the final run after the app fixes is recorded under "App review" below).
- Tests updated for the new counts: `tests/unit/validator-content.test.ts` (track 1 scope
  8 / 3 / 30), `tests/e2e/learn-skillmap.spec.ts` (41 items per track 1 ring, "8 lessons ·
  3 projects · 30 challenges"), `tests/e2e/catalogue-filters.spec.ts` (track 1 projects).

## Curriculum read-through — concepts taught before use

Date: 2026-10-15. Two Fable reviewers read every `lesson.ts` and section of all 91 lessons in
curriculum order, keeping a running list of taught constructs, hand-tracing every predict
exercise, checking every quiz answer and internal link, and verifying numeric claims with node.
A third reviewer applied the follow-ups. See DECISIONS.md, "Curriculum read-through".

### Edits (smallest change, in place)

| Lesson                                                                                                                 | Issue                                                                          | Edit                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| first-steps/numbers                                                                                                    | `%` described as whole-numbers only                                            | reworded: how many whole times the right number fits, and what is left over          |
| decisions-and-loops/tracing-loops (predict)                                                                            | `const` inside a loop body before block scope is taught                        | one sentence: the block's `const` is created afresh each iteration                   |
| functions/pure-functions                                                                                               | `Math.random()` never explained                                                | explained inline                                                                     |
| the-dom/selecting-elements                                                                                             | NodeList `forEach` "like an array's" (array `forEach` is never taught)         | reworded as a method that calls the callback once per element                        |
| the-dom/forms-and-validation                                                                                           | `Number.isNaN` unexplained                                                     | one sentence before the try-it line                                                  |
| async/async-await                                                                                                      | `Date.now()` two tracks before dates are taught                                | one sentence: milliseconds, subtract to measure                                      |
| async/promise-combinators, objects-and-classes/classes and immutability, debugging-and-testing/test-driven-development | idioms ("gets old fast", "catch people out", "under your feet", "Not so fast") | plain words                                                                          |
| objects-and-classes/immutability                                                                                       | `Object.isFrozen` unexplained                                                  | inline comment                                                                       |
| modern-javascript/symbols-and-protocols                                                                                | `for...in` named but never taught                                              | gloss: an older loop over an object's keys                                           |
| modern-javascript/error-types (quiz)                                                                                   | `repeat` not yet taught                                                        | gloss in the prompt                                                                  |
| debugging-and-testing/debugging-method, naming-and-readability, performance-and-big-o                                  | `split`, `padStart`, `Math.log2` unexplained                                   | one sentence or comment each                                                         |
| first-steps/strings                                                                                                    | `startsWith`, `endsWith`, `repeat`, `padStart` never taught                    | four rows in the method table, a paragraph, the example, predict and blanks extended |
| arrays-and-objects/creating-arrays                                                                                     | `split`, `join` never taught                                                   | a paragraph and example in section 1; `packing-list` exercise extended               |
| first-steps/reading-errors                                                                                             | explain section came after the exercises whose hints cite it                   | section moved to index 2                                                             |
| functions/recursion (quiz)                                                                                             | brace-less `if` in the prompt                                                  | braces                                                                               |

Confirmed as explained in place and left alone: the three deliberate early introductions already
recorded (rest parameter in track 3, `structuredClone` in track 4, `try`/`catch` in the track 4
challenge `settings-from-json`) and about 25 more one-line asides (`Math.round` in track 1,
`hoist/card` object literal in track 2, `new` and `new Date` in track 4, `FormData`, `{ capture:
true }`, `cancelAnimationFrame` in track 5, and so on). All predict answers, quiz answers,
event-loop orderings, `this` rules, regex and `Intl` facts and big-O claims checked out; no `var`
or loose equality in learner-facing code; every `/reference/` and `/lessons/` link resolves.

### Verification

Every edited track: `npm run validate:content -- --only tracks/<track>/lessons` with the execution
pass, "content valid", 0 errors (async 88 s, objects-and-classes 123 s, modern-javascript 153 s,
debugging-and-testing 215 s, algorithms 90 s, tracks 1–5 together 188 s, and the follow-up run
over first-steps, arrays-and-objects, functions and the glossary). `npm run typecheck` clean.
The acceptance item "No lesson uses a concept before the curriculum has taught it" is now met
by a recorded read-through.

## App review — core learner flows

Date: 2026-10-15. One Opus agent reviewed the lesson player, project workspace, runner and
checker, exercises, challenges, playground, review, search, settings, auth and sync with three
read-only reviewers first and then verified each finding itself. Every fix has a test. See
DECISIONS.md, "App review".

### Bugs fixed (26)

| Area                    | Bug                                                                                                                                                                    | Fix                                                                                                                                                                                        | Test                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Project workspace       | the preview stayed blank after "Finish the project" then "Back to the steps" (the sandbox kept appending frames to the first, detached mount element)                  | `attachFrame` disposes the old sandbox when the mount element changes; the workspace re-runs the preview on return                                                                         | `workspace-preview-runner.test.tsx`; `workspace-mouse.spec.ts` |
| Example runner          | "Reset" left the old drawing under the "Press Run" overlay                                                                                                             | `reset()` disposes the frame                                                                                                                                                               | same unit file                                                 |
| Workspace and exercises | "Reset step", "Reset code" and "Show solution" previewed a stale mix of files in multi-file projects (each per-file `setDoc` scheduled a preview from an old snapshot) | one preview with the complete new set                                                                                                                                                      | `workspace-reset-preview.test.tsx`                             |
| Code exercise           | "Show solution" and "Reset code" did nothing before CodeMirror loaded, but the reveal was recorded and XP halved                                                       | files are written through `saved.setFile` when there is no editor handle yet                                                                                                               | same                                                           |
| Predict exercise        | a wrong prediction, a reload and typing the output just shown earned full XP                                                                                           | a `solutionRevealed` completion earns no XP; dead `answered` guard removed                                                                                                                 | `workspace-predict-xp.test.tsx`                                |
| Quiz                    | the wrong choice was un-selected a moment after "Check answer" (storing the completion remounted the question); an empty quiz crashed                                  | the page view keeps its picks; an empty quiz shows "See your recap"                                                                                                                        | `quiz-keeps-choice.test.tsx`                                   |
| Order exercise          | dragging a program line onto "Set aside" moved it to the end of the program                                                                                            | the set-aside list is a drop target that removes the line                                                                                                                                  | `order-drag.test.tsx`                                          |
| Playground              | a share-link fragment survived templates, snippet Open and mode switches, so a reload restored the shared program over the learner's work                              | `leaveLink()` on those paths                                                                                                                                                               | `playground-share.spec.ts`                                     |
| Review                  | an `answerCard` failure (IndexedDB, or a card removed in another tab) stranded the learner with no "Next"                                                              | catch, advance, alert; unsaved answers earn no summary XP                                                                                                                                  | `review-answer-failure.test.tsx`, `review-ui-session.test.ts`  |
| Review                  | midnight passing mid-session reloaded the deck and restarted; due cards that were all filtered out (Pro-gated or rewritten lessons) read "Nothing to review"           | a session is fixed to its start day; a distinct "waiting on their lessons" message with the count                                                                                          | `review-session-day.test.tsx`                                  |
| Search                  | Ctrl+K inside the editor on macOS also opened search; "Clear" under recent searches stole focus; Enter during IME composition opened a result                          | `defaultPrevented` honoured; `onMouseDown` prevented; `isComposing` guard                                                                                                                  | `review-pass-ui.spec.ts`, `search-palette.spec.ts`             |
| Header                  | a mobile menu left open while the window grew past the desktop breakpoint became an invisible focus trap with a scroll lock                                            | closes on the media query change                                                                                                                                                           | `review-pass-ui.spec.ts`                                       |
| Challenge solver        | Ctrl/Cmd+Enter ran the starter before saved code had loaded, and fired from inside dialogs                                                                             | waits for `saved.ready`; `inDialog()` helper                                                                                                                                               | `challenges-solve.spec.ts`                                     |
| Dashboard               | the streak copy named only some of the activities that count                                                                                                           | copy derived from `STREAK_ACTIVITIES`, which mirrors `STREAK_ITEM_TYPES`                                                                                                                   | `dashboard-streak-copy.test.tsx`                               |
| Sync                    | after a 401 mid-session nothing the learner did afterwards was ever queued                                                                                             | sync pauses, keeps the listener and queue, and the same account's next log-in sends it                                                                                                     | `sync-client.test.ts`                                          |
| Sync                    | logging out while offline wiped the queue and the device copy while the cookie stayed valid                                                                            | network errors rethrow without wiping; "Log out (needs a connection)" is disabled offline                                                                                                  | same                                                           |
| Sync                    | the server silently dropped activity events from a device whose clock was over 10 minutes fast                                                                         | `at` is clamped to now + 10 min                                                                                                                                                            | `sync-server.test.ts`                                          |
| Sync                    | one invalid event dropped a whole 200-event batch on a 400                                                                                                             | the batch is resent one event at a time and only rejected events are dropped                                                                                                               | `sync-client.test.ts`                                          |
| Sync                    | an oversized guest snapshot (a file over the server limit) made the sign-in merge fail on every load                                                                   | `lib/progress/limits.ts` and `codeFitsSync()`; oversized code stays on the device, is never queued and is excluded from the snapshot                                                       | `sync-client`, `sync-server`                                   |
| Sync                    | an offline page load showed a signed-in learner as a guest                                                                                                             | `AuthStatus` "offline": the last profile is remembered, kept when the session check fails with a network error and matches the device owner, and re-checked on `online`                    | `sync-client.test.ts`                                          |
| Sync                    | session expiry at boot wiped the unsent queue                                                                                                                          | `signOutLocal({ keepQueueOf })` parks the queue; the same account's next log-in sends it, another account's drops it                                                                       | same                                                           |
| Sync                    | code deleted on one device came back on another (the sign-in merge was a union)                                                                                        | `code_deletions` tombstones: table, migration `drizzle/0002_code_deletions.sql`, `codeDeletes` on full sync responses, client removal in `signInMerge`; the newer copy wins; 90-day memory | 3 server, 2 client tests                                       |
| Dashboard bundle        | `lib/progress/achievements.ts` and `dashboard.ts` imported `lib/practice/selection`, shipping the 300-family practice metadata in the dashboard's first load           | a compact `practiceFamilies` table on the content index (`practice-index.ts`, `practice-ids.ts`); /dashboard first-load JS 202.5 → 190.5 KiB gzipped                                       | `practice-ids.test.ts`                                         |

### Verification

- The four specs that failed once under load in the last full run passed alone with
  `--workers=1`: gating-billing 5/5, lesson-keyboard 2/2, playground-share 7/7,
  workspace-mouse 3/3.
- Targeted end-to-end batches against the dev server with `--workers=2`: workspace-mouse,
  playground-share, challenges-solve, review-session, search-palette, lesson-mouse (20 passed,
  3 load-induced failures that passed alone); smoke, routes, auth-flows, sync-guest-merge,
  lesson-keyboard, workspace-keyboard, a11y-motion-shortcuts, dashboard-settings, offline-lesson
  (50/50); review-pass-ui and search-palette (5/5); review-session, dashboard-settings,
  auth-flows, sync-guest-merge, offline-lesson (21/21); sync-guest-merge and auth-flows after the
  tombstones (10/10).
- Typecheck, lint and Prettier clean on every touched file; the touched unit files green
  (sync-client 27/27 three times after a test-ordering fix).

### Recommendations not taken

- An edit made on a device after a deletion elsewhere reaches the account only if it is in
  that device's queue; an edit that never reached the queue stays local until saved again.
- `ChallengeList` calls `replaceState` on every filter change; Safari throttles it (low risk).

## Studio and practice review

Date: 2026-10-15. One Opus agent reviewed `/studio` and `/practice` for grading correctness,
persistence, bundle boundaries, accessibility and mobile layout. See DECISIONS.md, "Studio and
practice review".

### Fixed

- **Two modes granted a checked success for nothing.** The Code puzzle started already solved
  for the 240 concepts whose example is one line (one line reversed is the same line), and
  Rebuild the output accepted any click order for the 107 concepts whose output is one short
  value or identical pieces. New `lib/studio/reconstruct.ts` splits a one-line example into
  top-level statements (outside brackets, strings, template literals and comments) and
  guarantees the puzzle never starts solved; `canRebuildOutput` gates the other mode. The 19
  single-expression examples and the 107 one-value outputs show a note pointing at Fill the code
  or Predict the output instead of a check. `tests/unit/studio-reconstruct.test.ts` runs every
  concept.
- **Merging an import could drop local confidence ratings** at the 1,200-entry cap because
  `{ ...incoming, ...local }` put incoming keys first. Local keys first, as for notes.
- **axe serious violation** on the printable worksheet (`aria-label` on a plain `div`): sr-only
  text instead.
- **Data boundary.** The 300-family practice metadata was bundled into `/studio` (for two
  counts) and `/practice/[id]` (for next and previous variant); both now get server-computed
  values. `/studio/cards` and `/studio/check` send only the fields they render. The hub's
  curriculum copy derives its lesson, project and challenge counts from the content registry
  instead of hard-coding them.
- **Typing no longer rewrites the whole store on every keystroke.** Notes, drafts and mode
  feedback write on a 300 ms debounce with a synchronous flush on `pagehide`, on
  `visibilitychange` to hidden, before import merges and before the notebook export and
  portfolio download; a failed flush reports the same storage error as an immediate write.
  Another tab's save is parsed once by a single module-level listener instead of once per
  subscriber, with unsaved local typing re-applied on top.
- Duplicated shuffle and hash code unified in `lib/studio/shuffle.ts` (equality with the old
  algorithm pinned by a test); copy fixes (back link, internal-link arrows).

| Route                | Before (KiB gz) | After | Note                         |
| -------------------- | --------------- | ----- | ---------------------------- |
| `/studio`            | 211.6           | 200.8 | practice metadata chunk gone |
| `/practice/[id]`     | 213.6           | 201.7 | same                         |
| `/studio/cards` HTML | 160             | 129   | trimmed props                |
| `/studio/check` HTML | 95              | 83    | trimmed props                |

Other routes unchanged and under budget; no route bundles the `content/studio` tree as
JavaScript.

### Verification

- `npm run test:learning`: 19 files, 2,851 tests passed.
- Studio and practice end-to-end specs: 26 of 27 on the shared dev server (the one failure,
  "learning paths resume individual stages", passed alone in 22 s); a re-check of four Studio
  specs 16/16 after the debounce change.
- An axe and overflow audit of 18 routes at 1280 and 360 px against a production build: no
  horizontal overflow; the only serious or critical finding was the worksheet one, now fixed.
- Lint and typecheck clean.

### Recommendations not taken

- `/studio/cards` and `/studio/check` still embed all 600 concepts in their server-rendered
  data (129 and 83 KiB gzipped); a per-topic fetch when a deck or check starts would cut this.
- Studio data shares the origin's localStorage quota with the main progress store; a very large
  Studio history could make progress saves fail. IndexedDB or a smaller attempt cap would remove
  the risk.

## Full end-to-end run and performance check

Date: 2026-10-15. One Opus agent built the app for production and ran the whole Playwright suite
against it, then the performance suite. See DECISIONS.md, "Full end-to-end run".

### Build

`HOIST_DIST_DIR=.next/e2e HOIST_DEV_HARNESS=1 NEXT_PUBLIC_HOIST_DEV_HARNESS=1 npm run build`:
910 static pages in 115 s; postbuild added compile hints to 107 of 107 chunks. The two harness
variables are needed because `/dev/*`, `/review?today=` and the editor test hook
(`window.__hoistEditor`) do not exist in a plain production build, so every test that drives an
editor would wait until it timed out; `lib/editor/test-hook.ts` now installs the hook in
development or in a build made with `NEXT_PUBLIC_HOIST_DEV_HARNESS=1`, never otherwise
(`tests/unit/editor-test-hook.test.ts`). README "Testing" records the commands.

### Full run

`PLAYWRIGHT_BASE_URL=http://localhost:3200 npx playwright test --workers=3` against
`next start` with `HOIST_DB_PATH=data/e2e.db`: **339 tests, 333 passed, 6 failed, 0 skipped,
13.4 minutes.** No failure was load-induced.

| Failing test                                                                                | Verdict                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gating-billing.spec.ts` (5) and `pricing-page.spec.ts` "with billing on"                   | By design on a production build: they toggle billing with the `hoist-billing-override` cookie, which production ignores (`lib/access/flags.ts`), and static pages read `BILLING_ENABLED` at build time. Against `next dev` the same 6 pass 8/8 (8.8 min). The security decision was kept.                                                                                                                                                                                                                                                                                                                               |
| `security-headers.spec.ts` "the production CSP has no development allowances" (earlier run) | Test bug: its dev-server check matched the word "turbopack", which production chunk names also contain. It now matches `hmr-client`, which only `next dev` pages load. Production 21/21, dev 1/1.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `landing-acceptance.spec.ts:131`, `landing-a11y.spec.ts:74` (earlier run)                   | **Real production bug.** `TryIt` loaded CodeMirror and its language pack side by side; in the production build the language chunk was sometimes evaluated before the view chunk and threw "module factory is not available", so about half of fresh visits never got the editor from mouse movement. Fixed: `loadEditor` imports `@codemirror/view` first, as `LazyCodeEditor` already did. Regression test "moving the mouse brings the real editor in on every fresh visit" (5 fresh contexts, cold cache) failed on the old build and passes on the new one; both landing specs passed twice with `--repeat-each=2`. |

### Performance

`HOIST_DIST_DIR=.next/e2e npm run perf -- --skip-build --port 3201`, twice, on the same build:

- Size budgets, all met: `/` first-load JS 193.3 of 200 KiB gzipped; lesson first-load JS
  215.3 of 300 KiB (no CodeMirror chunk); `search-index.json` 874.6 of 950 KiB;
  `sandbox/runtime.js` 88.3 of 120 KiB; budgets suite 2/2.
- Editor TTI at 4x CPU, median of 3: lesson 6,060 / 6,039 ms, workspace 6,118 / 6,616 ms
  (budget 2,000 ms). Lighthouse performance `/` 85 / 90, lesson 84 / 84 (budget 90);
  accessibility, best practices and SEO 100 on both pages.
- Those two were measured with the laptop on battery (Balanced plan, the CPU at 1.0 of 2.4 GHz)
  with OneDrive sync using about one core, so they are not comparable with the 2026-10-02
  numbers (1,514 / 1,468 ms and 96 / 97, measured on AC). Unthrottled, the lesson editor was
  ready in 747 ms and the workspace in 819 ms; at 1.7x CPU 1,711 and 1,668 ms. First-load
  JavaScript is within 1 KiB of the round-2 measurement.
- A third run by the orchestrator on an otherwise idle machine, still on battery (51%, CPU at
  1.0 GHz): size budgets met (budgets suite 2/2); editor TTI lesson 5,656 ms (5,977 / 5,656 /
  5,424), workspace 6,412 ms (6,630 / 5,768 / 6,412), fast-3G informative 6,924 / 7,100 ms;
  Lighthouse `/` performance 94, lesson 85, accessibility, best practices and SEO 100. The
  landing page meets its budget; the lesson page and the TTI budgets do not under these
  conditions. Whether any of the day's changes cost real time cannot be told apart from the
  machine state until `npm run perf` is re-run on AC power with OneDrive paused; that re-run is
  the one open item before the Lighthouse and TTI budgets can be called met again.

### Checks after the fixes

`npm run typecheck` and `npm run lint` clean; Prettier clean; the new unit test 3/3; full unit
suite 125 files, 4,054 tests passed. All servers started for the run were stopped; `tsconfig.json` was restored
after Next appended the `.next/e2e` type entries.

## Handbook expansion — system design and senior-engineer chapters

Date: 2026-10-16. The `docs/` engineering handbook (SPEC section 11) grew from 36 to 60 chapters
in 8 sections, 12 to 18 practice exercises and 7 to 8 templates, about 134,000 new words (the
folder went from about 118,000 to 252,000 words), with half of the new material on system
design. The work ran as one workflow: an Opus planner read the whole handbook
and fixed the outline; one Opus writer per piece; one fresh Fable reviewer per piece checked
facts against the code, shape, links and voice and edited in place; an Opus integrator rewired
the indexes and reading path; a critic verified completeness. See DECISIONS.md, "Handbook
expansion".

### New section 8, System design (12 chapters)

Approaching a system design (requirements, constraints, back-of-envelope estimates, the interview
and the real-world method); From one box to many (stateless services, load balancing, sessions,
SQLite to Postgres); Data at scale (storage models, indexing, partitioning, replication,
consistency models); Caching layers and invalidation; Asynchronous work: queues, workers and the
outbox; Consistency and coordination (CAP and PACELC, transactions, locks, clocks, conflict
resolution with Hoist's merge, tombstones and clock clamp); Service boundaries and contracts;
Event-driven architecture and streaming; Resilience patterns; Capacity, cost and SLOs; Security
and multi-tenancy at scale; and Four worked case studies (short share links, a notification
system, a collaborative playground, a remote code-execution service for Hoist).

### New chapters in the existing sections (12)

Foundations: Concurrency models and race conditions; Networking for application engineers.
Design: Domain modelling and boundaries; Registries and plugin contracts. Quality: Debugging
production issues; Managing technical debt. Systems: Databases for application engineers; Build
systems and bundling (with the landing editor chunk-order bug as the worked example). Delivery:
Zero-downtime migrations and progressive rollouts (the `code_deletions` migration); Operating
what you ship. People: Leading a technical project; Interviewing and hiring as an engineer.

### Practice and templates

Exercises 13 and 14 (Level 3): Profile and fix a slow page; Expand, migrate, contract a schema
change. Exercises 15 to 18 (new Level 4, Design): Design a rate limiter for the Hoist API; Design
search and recommendations over 18,000 practice variants; Design the content release pipeline;
Design sync for a million learners across regions. Template: System design doc.

### Integration

`docs/README.md` has a section 8 table, the new rows in every section, an 18-week reading path
(12 core, 2 going deeper, 4 system design; every chapter and exercise appears exactly once), a
"System design" row in the skills matrix and a corrected intro (the code exists now; chapters
cite real paths). `00-how-to-use-this.md` and `07-practice/README.md` describe eighteen
exercises in four levels; the reading list gained a System design block; the "Next:" chain runs
through every new chapter.

### Verification

- Every reviewer verdict was "ready after edits" (1 to 8 edits each; no rewrites). Reviewers
  opened the cited Hoist files for every claim (sync constants, merge rules, rate limiter,
  migrations, offline strategies, validator scope, build hints).
- Link check over `docs/`: 91 files, 1,144 relative links and anchors, 0 broken; every numbered
  chapter has the header blockquote, five key takeaways and three senior signals; every
  backticked repository path in the new files exists.
- Chapters are 3,900 to 5,500 words, longer than the 2,500 to 3,500 the briefs asked for;
  reviewers judged the extra length earned (worked estimates and Hoist walk-throughs) and the
  reading times in the headers match the real lengths. Prettier clean.

## UI and performance pass

Date: 2026-10-16 to 17. One workflow: a performance investigation, six route-group UI audits
with screenshots at 1280 and 360 px in light and dark, a refutation pass on every medium and
high finding, one fixing agent per ownership area, a shell follow-up for cross-area token and
layout requests, and a final check. Every subagent ran on Opus. See DECISIONS.md, "UI and
performance pass".

### Performance: no regression, and the budgets have headroom again

- The 2026-10-15 numbers (lesson editor 2,034 ms, workspace 2,759 ms, Lighthouse 82 / 90 on AC)
  were measurement conditions, not code. The investigator served the 2026-10-02 round-2 build
  side by side with the current build and measured them in alternation: Lighthouse landing 96
  vs 96 and lesson 94 vs 97 inside a 92 to 97 run-to-run spread; editor time-to-interactive
  (nine samples each) lesson 1,838 vs 1,800 ms and workspace 2,012 vs 1,962 ms; the same
  scripts in the same order, first-load JS within 0.9 KiB, identical inline RSC data, TTFB
  6 to 14 ms. Lighthouse's CPU benchmark index was 900 to 1,060 during the bad runs (OneDrive
  sync, Defender, a compiling dev server, battery at 1.0 GHz) against 1,017 to 1,640 later.
- Four real improvements came out of it, all fixed: the workspace editor no longer waits on
  three serial IndexedDB reads before it mounts (the saved-code read starts in the first client
  render); the dashboard no longer serialises the whole 300-challenge and 300-family content
  index into its HTML (it sends tracks only and resolves titles through a server action; HTML
  91.6 KiB → about 47 KiB); the below-the-fold landing sections use `content-visibility: auto`
  with intrinsic sizes so the first layout covers the hero and tutorial only; the landing
  editor re-arms its visitor listeners after a failed load.
- Final numbers on a fresh production build (`npm run perf`, two runs): every size budget met
  (landing 194.9 / 200 KiB, lesson 216.1 / 300 KiB, search index 874.6 / 950 KiB, sandbox
  88.3 / 120 KiB); editor time-to-interactive at 4x CPU lesson 1,622 and 1,663 ms, workspace
  1,688 and 1,783 ms (budget 2,000); Lighthouse landing 96 and 95, lesson 86 then 99 on the
  identical build (blocking time 400 → 100 ms: noise, see DECISIONS); accessibility, best
  practices and SEO 100. The Lighthouse acceptance item is met again on the 2026-10-17 code.
- Not yet done, recorded for the next pass: the perf script should record Lighthouse's
  benchmark index and the run-to-run spread with every result, accept a `--baseline <distDir>`
  to alternate against a reference build, and default to a port other than 3100; a build made
  with plain `next build` ships without V8 compile hints (0 of 107 chunks, about 380 ms of
  blocking time on the lesson page) and nothing checks for them yet.

### UI audit and fixes

Six audit agents took 1,447 screenshots across every route and state (header menus, search
palette, mobile menu, offline banner, every exercise type and state, workspace steps and the
finish screen, challenges, playground modes, dashboard with and without progress, review with
due cards, settings, a real certificate and its print layout, every Studio tab and mode,
practice pages) and reported 147 findings; 45 medium or high ones were each re-tested by a
separate agent and 43 reproduced. 140 items were fixed, each re-screenshotted at the same
viewport and theme, with tests where a regression could creep back.

| Area          | Fixed | Examples                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lesson player | 18    | a stale verdict stayed visible after an edit or Run; Check stayed primary after a pass and Show solution stayed on offer; the answered quiz pick was disabled instead of marked; order-exercise lines overflowed under their move buttons at 360 px; the visualizer's close button shrank and its controls scrolled out of view; recap chips used slugs instead of titles                    |
| Shell         | 22    | modal scrim did not darken the page in dark mode; the theme menu and account menu had inconsistent item heights and focus rings; the pricing FAQ contradicted the free tier while billing is off; the mobile menu and search palette lacked loading and empty states; skip link and footer spacing at 360 px; focus-visible rings on header controls                                         |
| Progress      | 17    | dashboard and settings skeletons did not match the loaded layout (layout shift); cards overflowed at 360 px; the "Saved" confirmation rendered off screen; review summary and certificate print layout alignment                                                                                                                                                                             |
| Catalogue     | 20    | project summaries rendered raw markdown tables and backticks in cards (a new summary formatter with 11 unit tests); filter chips wrapped badly; URL updates coalesced to one `replaceState` per frame; glossary and cheat-sheet lists at 360 px; daily challenge badge contrast in dark mode                                                                                                 |
| Landing       | 9     | the visualizer demo card jumped in height when the visualizer loaded; section spacing and the track list at 360 px; the compact read-only editor showed a keyboard note that does not apply; focus order of the hero controls                                                                                                                                                                |
| Studio        | 25    | section navigation became one scrolling row at 360 px with the selected tab in view; progress bar and back link components unified; mode cards and knowledge-check options had uneven heights; code in cards and worksheets was formatted consistently (new formatter with tests); several dark-mode contrast slips                                                                          |
| Workspace     | 29    | three double-encoded characters (mojibake) in the step header, with a test that scans app/, components/ and lib/ for any recurrence; the sticky Check bar overlapped the console at 360 px; touch-only controls hidden on pointer devices; the finish screen's layout at 360 px; shortcuts help contrast; playground mode switch alignment; indentation preserved on soft wrap in the editor |

Skipped with a reason: items whose fix lives in a file outside every area owner's list
(components/challenges/TestResults.tsx: long test values break the table, the Details toggle,
a repeated sentence, stacked cards at 360 px; lib/editor: a fixed editor height is ignored by
the flex layout; components/visualizer: the dialog scrim alias; app/practice/[id]/loading.tsx:
a 0.16 layout shift), the Studio recall prompts built from templates in content/studio, a
contact link the pricing FAQ cannot offer because the app has no contact route, and the
Studio cards and check payload (loading per-topic slices would break offline use). These are
listed for the follow-up pass.

### Verification

- `npm run lint` clean, `npm run typecheck` clean, Prettier clean on the 153 changed files.
- `npm test`: 134 files, 4,112 tests passed.
- End-to-end against the dev server, 17 specs with `--workers=2`: 188 tests, 185 passed; two
  timeouts passed alone (busy dev server); one real failure, the editor skeleton's transparent
  placeholder text tripping axe's colour-contrast rule before CodeMirror loads, fixed with an
  invisible inner span and re-run green.
- `npm run perf` on a fresh production build: all budgets met (numbers above); tsconfig.json
  restored after the build.

## Handbook expansion 2 — system design, case studies and AI engineering

Date: 2026-10-16 to 17. The user asked for three to five times more upskilling material with
a system design and AI focus, with new sections and features to hold it. One workflow of 227
Opus agents (eight section planners, one writer and one reviewer per piece, an integrator and a
critic) added 109 pieces, about 471,000 words. The handbook now has 140 chapters in eleven
sections, 42 graded exercises and 14 templates (about 815,000 words; it was 36 chapters and
118,000 words on 2026-10-15). See DECISIONS.md, "Handbook expansion 2".

### What was added

- **Section 8, System design, chapters 13 to 26:** storage internals (LSM and B-trees, object
  stores), consensus and replication in practice, multi-region and geo-distribution, API
  gateways and the edge, real-time systems, search systems (from Hoist's MiniSearch index),
  workflow and job orchestration, data pipelines and analytics, experimentation and feature
  platforms, observability at scale, multi-tenant SaaS architecture, cost engineering,
  migrating between systems, privacy and the data lifecycle.
- **New section 9, System design case studies (20):** URL shortener, rate limiter as a
  service, key-value store, distributed cache, leaderboard, news feed, chat, notifications,
  typeahead, file sync, video streaming, ride matching, payments ledger, booking and inventory,
  collaborative editor, code execution service, continuous integration, metrics and
  monitoring, ad click aggregation, recommendations. Each: requirements and non-goals,
  estimates with the arithmetic, a text diagram, data model, deep dives, failure modes,
  evolution, interviewer probes and "how Hoist would do it".
- **New section 10, AI engineering (22):** how models work for engineers; prompt design as
  engineering; structured outputs and tool use; retrieval-augmented generation and its
  evaluation; building agents and agent reliability; evals; observability for model features;
  cost and latency engineering; prompting versus retrieval versus fine-tuning; fine-tuning and
  distillation; safety and security; privacy and governance; designing products around
  uncertainty; AI in the development workflow; building with the Claude API and the Agent SDK
  (facts taken from the claude-api skill); multimodal inputs; model operations; economics and
  ethics; an AI tutor in Hoist end to end; careers and interviews.
- **New section 11, AI system design (8):** an AI tutor for failing checks, code feedback on
  project steps, semantic search over practice variants, a lesson-authoring agent with the
  validator in the loop, a handbook support assistant with citations, an evaluation platform,
  an agent tool gateway, a model-chosen review scheduler.
- **Fifteen chapters in sections 1 to 6:** memory and leaks; text, Unicode and encodings;
  numbers and floating point; state machines and workflows; designing developer tools; flaky
  tests; contract testing; load and chaos testing; CDNs and edge delivery; secrets, keys and
  configuration; containers and orchestration; trunk-based development and monorepos;
  infrastructure as code; giving and receiving feedback; writing a promotion case.
- **Exercises 19 to 42:** six matching the new core chapters (Level 3), ten system design
  (Level 4) and eight AI (a new Level 5) including a RAG answerer over the handbook, an eval
  suite for the error explanations, a prompt-injection red team, a model-as-judge agreement
  study, a cost router for an AI tutor and a shadow deployment. **Templates:** AI eval plan,
  AI threat model, capacity plan, runbook, RFC, system design interview scorecard.

### Integration

`docs/README.md` was restructured: a four-part summary (core, practice, system design, AI
engineering), tables for sections 9 to 11, the 42 exercises with a level column, the 14
templates grouped by purpose, three reading paths (the 18-week core path, a 16-week system
design path, a 9-week AI path; every chapter and exercise in exactly one), and an "AI
engineering" row in the skills matrix. The how-to-use page, the practice README (five
levels, the scripted fake model for Level 5) and the reading list (14 AI entries, five more
system design entries) were updated, exercises 1 to 12 gained the newer header and footer
shape, and the "Next:" chain runs through every section.

### Verification

- 109 of 109 reviews: 37 "ready", 72 "ready after edits", 0 rewrites; reviewers opened the
  cited Hoist files, re-derived the estimates, and checked Claude API facts against the skill.
  Every Claude price in the AI case studies matches the skill's table; no other vendor is
  priced; invented rates used for worked arithmetic are labelled as illustrative.
- Link check: 200 files, 3,804 relative links and anchors, 0 broken, 0 shape issues, 0 index
  gaps; no duplicate titles. Prettier clean.
- Chapters run 4,900 to 7,000 words (the briefs asked for 3,000 to 4,500); reviewers judged
  the length earned by the worked estimates and case material and set reading times from the
  real counts.
- A polish pass after the critic reworded nine idioms, added time estimates to the "Try it"
  sections that lacked one, trimmed two exercises to fit an hour, and linked the last core
  chapter into the system design section.

## Follow-up pass — open items, security hardening, perf tooling, Handbook reader

Date: 2026-10-17. After the UI and performance pass, a review of what was still open (the audit's
skipped items, README "Known limitations", the perf investigation's tooling notes) produced one
wave of Opus agents with strict file ownership, then two more for the Handbook reader's
progress and search, and a final check. See DECISIONS.md, "Follow-up pass".

### Perf tooling (scripts/perf.ts, lighthouse.ts, perf-budgets.ts, compile-hints.ts)

- `npm run perf` now prints a machine line (CPU, free memory, battery, Lighthouse's
  benchmark index range), measures each page `--runs` times (default 3) and judges the median,
  records every run and the machine in `.lighthouse/summary.json`, and fails fast when a port
  is taken. Default ports moved from 3100 to 3101 and 3102.
- `--baseline <distDir>` serves a reference build on a second port and alternates runs; timing
  budgets are then judged against the baseline ("no regression" within 10%) as well as the
  absolute number, which is the only honest way to measure on a shared laptop.
- V8 compile hints are a checked budget: `scripts/compile-hints.ts --check` lists unhinted
  chunks, `npm run perf:budgets` (and CI) fails when any chunk lacks the hint, and `perf` no
  longer adds hints silently. A plain `next build` had shipped 0 of 107 hinted chunks, about
  380 ms of blocking time on the lesson page.
- Measured during the work, on battery (benchmark index 486 to 1,247): absolute timing
  budgets missed by a wide margin, but against the baseline build the code showed no regression
  (landing +8 Lighthouse points, lesson +1; editor time within 2 to 6%). The absolute budgets
  need an AC-power run to be re-confirmed after this pass.

### Security hardening (lib/auth, lib/access, app/api)

- `HOIST_TRUST_PROXY=N` (1 to 10 hops) picks the client address as the Nth entry from the right
  of `X-Forwarded-For`; unset in production, forwarded headers are ignored and there is no
  per-IP bucket (a warning is logged once); development, test and the dev harness trust one hop
  so the e2e suite's address isolation still works. `X-Real-IP` is no longer read. Next 16
  route handlers expose no socket address, so this is the only safe design.
- Per-email buckets on log-in (10, then 1 a minute) and password-reset requests (3, then 1
  per 15 minutes), spent before the account lookup so known and unknown emails answer alike;
  per-account buckets on password change, account deletion and `PATCH /api/account` (10,
  then 1 per 30 s).
- The limiter stores each bucket's rule, evicts least-recently-used and full buckets on
  overflow and never clears everything, so a flood of fresh keys cannot reset a victim's bucket.
- Malformed `hoist-billing-override` and `hoist_session` cookies read as absent instead of
  answering 500. SECURITY.md's gaps table and README are updated; still open: a shared store
  before running more than one instance, and the separate sandbox origin.
- Tests: `tests/unit/security-rate-limits.test.ts` (21), updated auth unit and e2e suites;
  auth-flows, security-headers and gating-billing green.

### Determinism and error cards

- Order exercises accept `fakeClock` and `seed` like every other exercise type; the async
  track's `robot-steps` puzzle now runs on the fake clock, so no exercise depends on real
  timers; documented in content/README.md and covered by a unit test and the validator's
  execution pass.
- Stack frames in the error card are buttons ("Go to main.js line 4") that switch the editor to
  the file, place the cursor, scroll and focus, through a new `revealLine` on the editor handle;
  wired in code exercises, the project workspace (switching to the Code pane on narrow screens)
  and the playground; the challenge solver and the landing demo are not wired yet.
- Unit coverage re-measured with the lazy-loading modules included: lib/runner 95.8%,
  lib/checker 94.4%, lib/tracer 95.2%, lib/progress 97.2% (criterion 85%).

### Handbook reader (/handbook)

- The engineering handbook is rendered inside the product: a home page built from the
  README (intro, section grid, the three reading paths), one page per chapter, exercise and
  template (210 prerendered pages) with a collapsible sidebar, breadcrumbs, a header card
  (reading time, prerequisites as links, summary), a table of contents (a details element on
  mobile), previous and next in reading order, and a page per section. Relative links between
  docs become handbook links with anchors; links to missing files render as text; code blocks
  and text diagrams scroll inside their box at 360 px.
- The markdown goes through the app's existing MDX pipeline in plain-markdown mode with the
  same syntax highlighting; the only client component is the sidebar toggle, so the handbook
  adds nothing to the main first-load JavaScript. The "Handbook" link lives in the footer
  navigation (the header is full at 1280 px) and the mobile menu.
- Reading progress and worksheets: a browser-local store (`hoist-handbook` in localStorage,
  versioned, debounced writes with a flush on page hide, quota errors shown, one cross-tab
  listener) records pages read, the last page visited and per-exercise worksheets. Chapters and
  templates have a "Mark as read" toggle; the sidebar, section pages and prerequisites show read
  state with a check mark; exercises render their acceptance criteria as real checkboxes, their
  rubric as a 0/1/2 choice per row with a live total, and their reflection questions as autosaved
  text boxes, all keyed by a hash of the item text so wording changes in whitespace keep answers.
  The home page shows "Continue where you left off" and progress per reading path; /dashboard has
  a handbook card ("n of 140 chapters read, continue with …"), /learn has an entry card, the
  mobile menu links the handbook, and Settings points to the handbook's own JSON export and import.
- Search: a separate, lazily loaded handbook index (`public/handbook-index.json`, 2,493
  documents, one per page and per H2, 1,175.8 KiB raw and 329.7 KiB gzipped against a new 1,350
  KiB budget) behind a sidebar search box, a results page at /handbook/search with section and
  kind filters, highlighted matches and keyboard navigation, and a "/" shortcut. The global palette
  gained 198 handbook chapters as a new "Handbook" kind (titles and summaries only), which took the
  main index to 1,000.4 KiB; its budget rose from 950 to 1,075 KiB. Both index files use the
  offline worker's stale-while-revalidate rule.
- A bug found on the way: every file in docs/08 to 11 is a OneDrive cloud placeholder, which
  `readdirSync`'s directory entries report as neither file nor folder, so the loader skipped
  four sections (404s and "of 64" on the dashboard). The loader and the index builder now fall
  back to `statSync` for such entries.
- Tests: `tests/unit/handbook-loader.test.ts` (24), `tests/e2e/handbook.spec.ts` (17), the
  handbook routes added to the a11y and mobile route suites; a production build with every
  handbook page succeeded (1,121 pages).

### UI follow-ups

Ten items the UI audit had skipped because no area owner held the file: the challenge test
results table no longer scrolls sideways at 360 px (values wrap at spaces, rows become cards
below 32rem, the Details toggle has its own column, the first failure no longer repeats the
verdict after a submit); an explicit editor height is honoured and loading skeletons take the
same height (layout shift 0 on reference, lesson and challenge pages); the read-only static
editor drops the keyboard note; the visualizer dialog uses the shared scrim token and its loading
state takes the replay's shape; the practice page's loading skeleton matches the loaded page
(layout shift 0.338 → 0 at 360 px); the difficulty badge's empty dots reach 3:1 in dark mode;
code blocks in cards no longer push the page sideways; 456 generated Studio recall prompts and
every teach and follow-up prompt now read as sentences; and an optional `HOIST_CONTACT_EMAIL`
turns "contact us" on the pricing FAQ, the terms and the Settings plan card into a mailto link,
pointing at the export and deletion tools when unset. Error-card frame links now also work in
the challenge solver and the landing demo.

### Verification

- `npm run lint` and `npm run typecheck` clean; Prettier clean on every changed file.
- `npm test`: 146 files, 4,260 of 4,261 tests passed; the one failure, a debounce-timing test
  in `tests/unit/sync-client.test.ts`, passed 3 of 3 runs alone (the same load flake seen
  earlier in the day).
- End to end against the dev server (`--workers=1`): the handbook, handbook search, handbook
  progress, UI follow-ups and UI leftovers specs, 53 of 54; the failure ("/" focused the sidebar
  box instead of the search page's own field once the sidebar box was mounted) was fixed by
  leaving the sidebar box off the search page, and the search spec then passed 6 of 6 with
  nothing skipped. Earlier in the pass the agents ran auth-flows, security-headers,
  gating-billing, error-trace, lesson-mouse, challenges-solve, landing-acceptance and
  dashboard-settings green, and a production build with every handbook page succeeded.
- Unit coverage (re-measured): lib/runner 95.8%, lib/checker 94.4%, lib/tracer 95.2%,
  lib/progress 97.2%.
- Search indexes: `search-index.json` 1,878 documents, 1,000.4 KiB (budget 1,075 KiB);
  `handbook-index.json` 2,493 documents, 1,175.8 KiB raw, 329.7 KiB gzipped (budget 1,350 KiB).
- Not re-measured: the absolute Lighthouse and editor-timing budgets. Every perf run in this
  pass was on battery; against a baseline build the code showed no regression. Re-run
  `npm run perf -- --baseline <reference build>` on AC power.

## Test pass — everything added on 2026-10-16 and 17

Date: 2026-10-17 to 18. Four Opus agents tested the new work as users and attackers, each
fixing what it found in its own files with a regression test: a full end-to-end run on a fresh
production build; the Handbook reader, progress, worksheets and search; the security hardening
and the contact address; the learner-facing changes. The orchestrator ran the content validator,
the docs link check, the unit suite and the performance check. See DECISIONS.md, "Test pass".

### Full end-to-end run on production

`HOIST_DIST_DIR=.next/e2e HOIST_DEV_HARNESS=1 NEXT_PUBLIC_HOIST_DEV_HARNESS=1 npm run build`:
1,123 pages, 111 of 111 chunks with compile hints. `PLAYWRIGHT_BASE_URL=http://localhost:3200
HOIST_E2E_PRODUCTION=1 npx playwright test --workers=2`: **421 tests, 411 passed, 10 failed, 0
skipped, 50.9 minutes.** The 10: the six billing tests that toggle billing with a cookie
production ignores (all 8 billing and pricing tests pass against `next dev`); one landing test
that timed out under load and passes alone; one test reading hidden card labels in the new test
results table (fixed: it compares rendered text); and the visualizer axe test, a real regression
(below), fixed and passing 15 of 15.

### Bugs found and fixed (19)

| Area       | Bug                                                                                                                                                      | Fix                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Visualizer | Once explicit editor heights were honoured, the event-loop example's code scrolled inside its 18rem box with no keyboard-reachable element (axe serious) | read-only editors give `.cm-content` `tabindex="0"`, one tab stop; unit test                 |
| Content    | `search-rotated` built a million-item array in the sandbox; on a loaded machine the build crossed the 3 s loop guard                                     | the driver works each item out on read, never stores the list; validator 14 s                |
| Security   | The per-IP limit could be dodged by rotating source ports or IPv6 addresses within a /64                                                                 | `ipKey()` drops ports, maps IPv4-in-IPv6, keys IPv6 by /64                                   |
| Security   | A flood of fresh keys could still evict a victim's spent bucket                                                                                          | eviction drops full buckets, then the fullest first, down to 45,000                          |
| Security   | Request bodies without a Content-Length were read in full before the size check                                                                          | a streaming reader stops at the cap and answers 413 (32 MiB chunked POST: 413 after 576 KiB) |
| Security   | `HOIST_CONTACT_EMAIL` could inject recipients into the mailto link (`?cc=`)                                                                              | a strict plain-address pattern; anything else falls back to the Settings link                |
| Handbook   | Another tab's reading progress could be lost after a client-side navigation away and back                                                                | the cross-tab listener is installed once and never removed                                   |
| Handbook   | A write the browser refused could be lost when another tab saved                                                                                         | refused changes stay pending and are replayed and retried                                    |
| Handbook   | The "storage full" notice rendered below the notes box, out of view                                                                                      | fixed to the bottom of the window                                                            |
| Handbook   | "Clear score" dropped keyboard focus                                                                                                                     | focus moves to the row's first choice                                                        |
| Handbook   | Previous and next disagreed at every section boundary                                                                                                    | section pages are stops in the reading chain                                                 |
| Handbook   | The handbook home had no way into handbook search                                                                                                        | a search field under the title                                                               |
| Handbook   | The home page was labelled and counted as a chapter in search                                                                                            | kind "page"                                                                                  |
| Docs       | `                                                                                                                                                        |                                                                                              | ` inside table cells split rows in exercise 11 | escaped; a test checks no table row has more cells than its header |
| Studio     | The Socratic question lowercased step titles                                                                                                             | the title is quoted with its case kept                                                       |
| Studio     | 120 follow-up prompts ended in a bare value                                                                                                              | the value is quoted                                                                          |
| Studio     | Rating headings read "How was flashcards?"                                                                                                               | "How did “Flashcards” go?"                                                                   |
| Error card | A callback and its caller on one line gave two buttons the same name                                                                                     | ", column N" only when file and line collide                                                 |
| Test       | The challenge spec read hidden card labels as text                                                                                                       | compares rendered text                                                                       |

### Verified and working as documented

The security tester checked every `HOIST_TRUST_PROXY` edge value, the production behaviour on a
real server (rotating `X-Forwarded-For` gains nothing without a trusted proxy; the right-most
entry is used with one), per-email normalisation (plus-addressed emails are separate accounts,
now documented), identical 429 bodies for known and unknown emails, `Retry-After`, per-account
buckets, and a sweep of 18 API handlers with 15 malformed or oversized cookies each (no 500).
The handbook tester rendered all 199 pages offline and all 210 routes in a browser at 360 px
(no overflow, artefacts or broken anchors; all four placeholder sections render), ran axe on
five page types in both themes, walked the worksheet by keyboard, filled worksheets on seven
exercises across all five levels, and pinned search relevance for seven queries with a unit
test. The learner-UI tester exercised stack-frame links in all five hosts by mouse and
keyboard, the saved-code timing change (debounce, reload, navigation, two tabs, no double
saves), challenges and practice at 360 px with layout shift measured (0 to 0.008), the order
exercise 10 times in a row, the visualizer from a lesson and the landing page, 22 Studio concepts,
and landing anchors, find-in-page and a failed-chunk retry.

### Verification

- `npm run lint` and `npm run typecheck` clean; Prettier clean on every changed file.
- `npm test`: 149 files, 4,306 tests passed (after all fixes).
- `npm run validate:content -- --strict-totals` with the execution pass: content valid apart
  from `search-rotated`, fixed and re-validated ("content valid", execution 14 s); totals 91 /
  39 / 300 / 340 / 10.
- Docs link check: 200 files, 3,804 relative links and anchors, 0 broken, 0 shape issues.
- End to end: the full production run above, and each tester's specs green on the dev server
  after their fixes (handbook 4 specs, 50 tests; security, legal, pricing and billing specs;
  error-trace, ui-leftovers, visualizer-a11y 15/15, a11y-lesson-workspace, challenges-solve,
  studio-layout); `npm run test:learning` 2,870.
- Performance on mains power, built fresh into `.next/baseline` (kept as the reference build)
  and compared by alternating runs against this morning's production build: size budgets met
  (landing 195.6 / 200 KiB, lesson 216.7 / 300 KiB, search index 1,000.4 / 1,075 KiB, handbook
  index 1,175.8 / 1,350 KiB, sandbox 88.3 / 120 KiB, 0 unhinted chunks). With 7 runs per build,
  editor time-to-interactive differs by +2.4% (lesson) and +5.3% (workspace) and Lighthouse by
  -1 and -3 points: no regression. A 3-run comparison had flagged +30% to +39% on samples whose
  ranges overlapped almost completely; the 7-run rerun shows it was noise. Absolute budgets were
  not met on this machine during the run (Lighthouse benchmark index 397 to 940, 1.1 of
  11.6 GiB memory free, OneDrive syncing the fresh build's files); the reference build in
  `.next/baseline` lets the next quiet run judge them.

### Known gaps, not fixed

- Handbook search indexes only the first 20 words of each section, so a term defined deeper in
  a chapter (for example "LSM tree") can miss the chapter that explains it; indexing defined
  terms would cost about 120 KiB of the 1,350 KiB budget.
- The global palette indexes handbook titles and summaries only; handbook search covers headings.
- Stack-frame button names ("Go to main.js line 4") do not contain the frame's visible text
  (WCAG 2.5.3, label in name).
- Unreproduced: the first characters typed into a Studio answer box on one fresh load on an
  overloaded dev server were dropped.
- Deployment: set `HOIST_PUBLIC_URL` (reset links otherwise take the request's host) and
  `HOIST_TRUST_PROXY` (sign-up email enumeration is otherwise unthrottled); add a shared
  rate-limit store before running more than one instance; the sandbox still shares the app's
  origin.
