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
