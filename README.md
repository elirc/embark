# Hoist

Hoist teaches JavaScript by having learners build visible things in the browser, one small checked
task at a time: 11 tracks, 91 lessons, 39 guided projects and 300 challenges, a step-through
visualizer, a playground, spaced review, a searchable glossary, progress and accounts, all in one
Next.js app. Learner code never reaches the server; it runs in a sandboxed frame in the browser.

The [Learning Studio expansion](docs/learning-studio.md) adds 600 authored concept packs across 66
topics with 48 teaching modes each (28,800 mode activities), guided paths, spaced review,
collections, activity drafts, session recipes, saved queues, weekly goals, a confidence journal,
study history, knowledge checks, and paired teaching-mode trials. The study workshop adds personal
courses with daily schedules, mistake reflections, topic connections, experiment decisions,
printable study sheets, a learning portfolio, and recall decks with keyboard controls.
The practice bank has 18,000 parameterized coding challenges across 300 authored problem families.
Together with the curriculum's 300 challenges, that makes 18,300 coding challenges in all.
Start at `/studio`, `/studio?tab=workshop`, `/studio/cards`, `/studio/check`, or `/practice`. Studio experiments have
their own browser-local notebook; coding practice uses the existing saved-code and progress system.
Run `npm run test:learning` for the expansion's focused unit and component checks.

This file is the handover document. `SPEC.md` is the product specification, `PROGRESS.md` records
what each milestone shipped and how it was verified, and `DECISIONS.md` records every choice made
where the spec was silent. Read all three before changing anything substantial.

Sections:

1. [Quick start](#quick-start)
2. [Scripts](#scripts)
3. [Environment variables](#environment-variables)
4. [Architecture](#architecture)
5. [Repository layout](#repository-layout)
6. [Content authoring](#content-authoring)
7. [Extending the checker and the helpers](#extending-the-checker-and-the-helpers)
8. [Testing](#testing)
9. [Performance budgets](#performance-budgets)
10. [Accessibility and offline](#accessibility-and-offline)
11. [Enabling billing later](#enabling-billing-later)
12. [Security](#security)
13. [Troubleshooting](#troubleshooting)
14. [Where things stand](#where-things-stand)
15. [Known limitations and follow-ups](#known-limitations-and-follow-ups)

## Quick start

Requirements: Node 24 (`.nvmrc`) and npm 11. Nothing else: no API keys, no services, no Docker.

```sh
npm install
npm run dev        # http://localhost:3000
```

The SQLite database (`data/hoist.db`) is created and migrated on first use. Fonts are self-hosted.
`npm run dev` first regenerates the content registry, the search index, the sandbox runtime and
the service worker (the `predev` script), so the first start takes a little longer.

End-to-end tests and the content validator need a browser once: `npx playwright install chromium`.

A production build and server:

```sh
npm run build
npm start          # http://localhost:3000
```

## Scripts

| Script                      | What it does                                                                                                                                                                                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Dev server on :3000. `predev` first runs `content:index`, `build:search`, `build:sandbox` and `build:sw -- --dev`.                                                                                                                                         |
| `npm run build`             | Production build (Turbopack). `prebuild` runs the same four generators (service worker in production mode); `postbuild` adds V8 compile hints to the chunks (`scripts/compile-hints.ts`), so deploys must use `npm run build`, never a plain `next build`. |
| `npm start`                 | Serve the production build (`next start`).                                                                                                                                                                                                                 |
| `npm run lint`              | ESLint over the repository, zero warnings allowed.                                                                                                                                                                                                         |
| `npm run typecheck`         | `tsc --noEmit` in strict mode (app, lib, scripts and tests; `docs/` excluded).                                                                                                                                                                             |
| `npm test`                  | Unit and component tests (Vitest, jsdom, Testing Library). `pretest` rebuilds the sandbox runtime.                                                                                                                                                         |
| `npm run test:watch`        | Vitest in watch mode.                                                                                                                                                                                                                                      |
| `npm run test:coverage`     | Unit tests with V8 coverage of `lib/**` (SPEC 10 asks for 85 % of lines in runner, checker, tracer and progress).                                                                                                                                          |
| `npm run test:e2e`          | Playwright end-to-end tests (`tests/e2e`). Reuses a dev server on :3000, otherwise starts one (`playwright.config.ts`).                                                                                                                                    |
| `npm run validate:content`  | The content validator: schemas, references, links, SPEC 6 standards, then every solution and example run in headless Chromium. Flags below.                                                                                                                |
| `npm run glossary:check`    | Read-only report of glossary slugs referenced but missing, and terms pointing at missing lessons.                                                                                                                                                          |
| `npm run content:index`     | Rewrite `lib/content/registry.generated.ts` (one static import per content module). Commit it with your content.                                                                                                                                           |
| `npm run build:search`      | Write the MiniSearch indexes to `public/search-index.json` and `public/handbook-index.json` (git-ignored).                                                                                                                                                 |
| `npm run build:sandbox`     | Bundle the sandbox runtime and helper libraries to `public/sandbox/runtime.js` (git-ignored).                                                                                                                                                              |
| `npm run build:sw`          | Bundle the service worker to `public/sw.js` (git-ignored); `-- --dev` for development caching rules.                                                                                                                                                       |
| `npm run perf`              | Performance check end to end: build, size and compile-hint budgets, production server on :3101, editor time-to-interactive and Lighthouse (median of 3 runs, machine recorded), stop the server.                                                           |
| `npm run perf:budgets`      | Size budgets and the compile-hint check over an existing build (`HOIST_DIST_DIR`; `-- --chunks` lists every first-load chunk).                                                                                                                             |
| `npm run perf:lighthouse`   | Lighthouse on `/` and a lesson page against a running production server (`-- --base http://localhost:3101 --runs 3`, `--baseline-base <url>` to alternate with a second server); reports and `summary.json` in `.lighthouse/`.                             |
| `npm run format` / `:check` | Prettier write / check.                                                                                                                                                                                                                                    |
| `npm run db:generate`       | Generate a Drizzle migration in `drizzle/` from `lib/db/schema.ts`.                                                                                                                                                                                        |
| `npm run db:migrate`        | Apply migrations to the database (the app also does this on start).                                                                                                                                                                                        |
| `npm run db:seed-pro`       | `-- <email> [--free]`: set an existing account to the Pro plan, or back to free (SPEC 5.17); uses `HOIST_DB_PATH`.                                                                                                                                         |
| `npm run clean:data`        | Delete SQLite files tests left in `data/` (keeps `data/hoist.db`; `-- --all` deletes that too; `-- --dry` lists).                                                                                                                                          |
| `npm run ci`                | What the `ci` job of CI runs: lint, typecheck, unit tests, content validation.                                                                                                                                                                             |

Validator flags (`npm run validate:content -- <flags>`): `--no-exec` skips the browser execution
pass; `--only tracks/the-dom/lessons,glossary` limits reporting and execution to path prefixes
under `content/` (missing targets outside the scope become warnings); `--strict-totals` also
enforces the SPEC 6 curriculum totals and rejects draft tracks; `--summary-only` prints the counts
and the summary table without the issue lists; `--check-registry` fails on a stale content
registry instead of rewriting it (implied when `CI` is set); `--root <dir>` and
`--skip-standards` validate a small fixture tree. See `content/README.md`.

`npm run perf` flags: `-- --skip-build` reuses a fresh build; `-- --port <n>` serves it on another
port than 3101; `-- --runs <n>` sets the runs per page (default 3, judged on the median);
`-- --baseline <distDir>` also serves a reference build on :3102 (`--baseline-port <n>`) and
alternates every Lighthouse and editor run between the two (see "Performance budgets"). The
script stops before building when anything answers or listens on either port, so it never
measures a server it did not start. With `HOIST_DIST_DIR=.next/perf` the build, the budgets and the server use a separate output
directory, so a perf build never deletes a `.next` that another `next start` is serving
(`tsconfig.json` already includes `.next/perf/types`, so Next does not rewrite it).

## Environment variables

None are required. Everything below has a safe default.

| Variable                           | Default                 | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BILLING_ENABLED`                  | unset (off)             | Exactly `"true"` turns access gating on: Pro items show a badge and a lock screen pointing at `/pricing`; entitlement reads `users.plan`. Anything else leaves every item open (SPEC 5.17). Read on the server only.                                                                                                                                                                                                                  |
| `BILLING_PROVIDER`                 | unset (`none`)          | Which `BillingProvider` (`lib/billing/provider.ts`) the checkout button calls. Only the built-in "not configured" provider exists; see [Enabling billing later](#enabling-billing-later).                                                                                                                                                                                                                                             |
| `HOIST_DIST_DIR`                   | `.next`                 | Build output directory (`next.config.ts` `distDir`), also read by `scripts/perf-budgets.ts`. `.next/perf` keeps perf builds apart from a `.next` in use.                                                                                                                                                                                                                                                                              |
| `HOIST_DB_PATH`                    | `./data/hoist.db`       | SQLite file. Playwright's own dev server uses `data/e2e.db`, CI `data/ci.db`, `npm run perf` `data/perf.db`.                                                                                                                                                                                                                                                                                                                          |
| `HOIST_PUBLIC_URL`                 | unset                   | The deployment's public origin, used for password-reset links and the CSRF Origin check. **Set it in production**; without it the request's Host header is trusted.                                                                                                                                                                                                                                                                   |
| `HOIST_MAILER`                     | unset                   | `console` makes production log outgoing mail (reset links) to the server console like development does. Without it production uses a `NullMailer` that drops mail; install a real `Mailer` (`lib/mail`) to send it.                                                                                                                                                                                                                   |
| `HOIST_CONTACT_EMAIL`              | unset                   | Support address for plan questions. Set, the pricing FAQ and the terms offer a `mailto:` link for cancelling; unset, they point to the export and delete tools in Settings. Static pages read it at build time.                                                                                                                                                                                                                       |
| `HOIST_DEV_HARNESS`                | unset                   | `1` serves the development harness pages (`/dev/sandbox`, `/dev/check`, `/dev/exercises`, `/dev/visualizer`), `/api/dev/outbox` and the `/review?today=` override in a production build. **Never set it on a public deployment** (it hands out reset links).                                                                                                                                                                          |
| `NEXT_PUBLIC_HOIST_DEV_HARNESS`    | unset                   | `1` at build time installs the editor test hook (`window.__hoistEditor`) in a production build so the end-to-end suite can drive editors (`lib/editor/test-hook.ts`). **Never set it for a public build.**                                                                                                                                                                                                                            |
| `HOIST_VALIDATE_URL`               | unset                   | A running app the content validator should use for its execution pass instead of finding or starting a dev server (`lib/content/playwright-host.ts`).                                                                                                                                                                                                                                                                                 |
| `HOIST_VALIDATE_CONCURRENCY`       | `4`                     | Browser pages the validator runs in parallel.                                                                                                                                                                                                                                                                                                                                                                                         |
| `NEXT_PUBLIC_ENABLE_SW`            | unset                   | `1` registers the service worker in development too (production always registers it). `localStorage["hoist:sw"] = "1"` opts a single page in, which the offline e2e test does.                                                                                                                                                                                                                                                        |
| `PLAYWRIGHT_BASE_URL`              | `http://localhost:3000` | Where Playwright points (`playwright.config.ts`; `tests/perf/playwright.config.ts` defaults to :3101). With it set, Playwright does not start a server.                                                                                                                                                                                                                                                                               |
| `PORT`                             | `3000`                  | Port of the dev server Playwright starts or reuses.                                                                                                                                                                                                                                                                                                                                                                                   |
| `HOIST_E2E_PRODUCTION`             | unset                   | Tells the e2e suite that `PLAYWRIGHT_BASE_URL` is a `next start` server: `security-headers.spec.ts` then asserts the production header values (no `'unsafe-eval'`, HSTS) and `offline-lesson.spec.ts` runs its full journey, including the test it skips under `next dev`.                                                                                                                                                            |
| `HOIST_PERF_NETWORK`               | unset                   | Editor TTI test profiles (`tests/perf/editor-tti.spec.ts`). Unset: assert the CPU-only profile (4x CPU) and report the 1.6 Mbit/s one; `none`: CPU-only only; `fast3g`: assert the 1.6 Mbit/s profile instead.                                                                                                                                                                                                                        |
| `HOIST_PERF_RUNS`                  | `3`                     | Runs per page of the editor TTI test, judged on the median (`npm run perf -- --runs <n>` sets it).                                                                                                                                                                                                                                                                                                                                    |
| `HOIST_PERF_BASELINE_URL`          | unset                   | A second production server with a reference build (`npm run perf -- --baseline <distDir>` sets it to :3102): the editor TTI test alternates runs between the two and judges the budget against the baseline.                                                                                                                                                                                                                          |
| `HOIST_TRUST_PROXY`                | unset                   | **Set it behind a reverse proxy**: the number of proxies in front of the app that append to `X-Forwarded-For` (`1` for one, up to `10`); the rate limiter then keys on the right-most untrusted entry. Unset (or any other value) in production: the header is ignored and there are no per-IP limits, only per-email and per-account ones. Development and `HOIST_DEV_HARNESS=1` trust one hop. SECURITY.md, "Accounts and the API". |
| `NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN` | not implemented         | **Design only**: the origin of a separate sandbox host (`DECISIONS.md` calls it `HOIST_SANDBOX_ORIGIN`). Nothing reads it today; the design is in `SECURITY.md`, "Residual risk: self-navigation of the frame".                                                                                                                                                                                                                       |
| `CI`                               | unset                   | Set by CI: the validator fails on a stale content registry instead of rewriting it; Playwright gets retries and an HTML report and never reuses a server.                                                                                                                                                                                                                                                                             |
| `NODE_ENV`                         | set by Next             | `production` disables the dev harnesses, the billing override cookie and the console mailer, and turns the `Secure` cookie flag and HSTS on.                                                                                                                                                                                                                                                                                          |

Test-only knob that is not an environment variable: the `hoist-billing-override` cookie
(`true`/`false`) replaces `BILLING_ENABLED` for one request in `development`/`test` builds so the
gating tests can run against the shared dev server (`lib/access/flags.ts`).

## Architecture

One Next.js 16 App Router application (React 19, TypeScript strict, Tailwind v4 with design
tokens as CSS variables, Radix primitives) holds the site, the API and the content. Server
components render prose (MDX) and metadata; client components hold the editor, the sandbox and
the progress store.

```mermaid
flowchart LR
  subgraph content [Content pipeline, build time]
    C1[content/**: defineLesson, defineProject, ...] --> C2[scripts/build-content-index.ts -> lib/content/registry.generated.ts]
    C2 --> C3[lib/content/core.ts: file refs resolved, Zod schemas]
    C3 --> C4[lib/content/loader.ts, server-only]
    C3 --> C5[scripts/build-search-index.ts -> public/search-index.json]
    C3 --> C6[scripts/validate-content.ts: schemas, references, standards, execution in Chromium]
  end

  subgraph page [App page, the host]
    P1[Lesson player / Project workspace / Playground / Challenges]
    P2[lib/editor: CodeMirror 6, lazy]
    P3[lib/checker: 10 check types, runTask / runExercise / runChallenge]
    P4[lib/runner host: acorn parse, loop guard, module linker, tracer instrumentation]
    P5[lib/progress: IndexedDB guest store, XP, streaks, review deck, sync queue]
    P6[lib/tracer + components/visualizer: replay of recorded steps]
    P1 --> P2
    P1 --> P3 --> P4
    P1 --> P5
    P1 --> P6
  end

  subgraph sandbox [Sandbox: opaque-origin srcdoc iframe, CSP blocks all network]
    S1[public/sandbox/runtime.js: executor, console capture, mock fetch, fake clock, storage shim]
    S2[hoist/pen, grid, card, chart, api, test helpers: every call recorded]
    S3[Web Worker for console mode, created by the frame]
    S1 --> S2
    S1 --> S3
  end

  P4 -- "MessagePort, protocol v1 (run, evalRequest, replay)" --> S1
  S1 -- "console, helperCall, error, domSnapshot, trace, done" --> P4
  C4 --> P1

  subgraph server [Server]
    A1[app/api/auth/*: argon2id, httpOnly session cookie, Origin check, rate limits]
    A2[app/api/progress, /progress/sync, /code, /certificates]
    A3[lib/db: Drizzle + better-sqlite3, data/hoist.db, migrations on start]
    A1 --> A3
    A2 --> A3
  end

  P5 -- "debounced batches, offline queue, merge on sign-in" --> A2
```

How the pieces fit:

- **Content** is TypeScript modules plus `.mdx` and code files under `content/`, validated by the
  Zod schemas in `lib/content/schemas.ts`. Next.js cannot import paths computed at runtime, so
  `npm run content:index` writes a static registry; the server-only loader resolves file
  references and validates. Adding content never touches application code.
- **Runner.** The host parses learner code with acorn, adds a 3-second loop guard, links
  multi-file programs (specifiers become blob URLs in dependency order), captures top-level
  bindings and, for the visualizer, instruments every statement. The prepared program goes over a
  private `MessagePort` to a `srcdoc` iframe with `sandbox="allow-scripts allow-forms"` (never
  `allow-same-origin`) whose first element is a Content-Security-Policy that blocks every network
  request. Console mode runs in a classic Web Worker the frame creates. Every message is
  validated on both sides (`lib/runner/types.ts`, protocol version 1). The host owns the 5-second
  timeout and tears the frame down. Details: `lib/runner/README.md`.
- **Checker.** Every check type is a pure async function over a fresh run result
  (`lib/checker/checks/*`), registered in a typed `CheckerRegistry`. Failures show the authored
  message plus a "Found: ..." clause from the learner's own run, never the expected value. Error
  explanations (`explain-error.ts`) cover 41 patterns with "did you mean" suggestions. Details:
  `lib/checker/README.md`.
- **Tracer.** `RunRequest.trace` records one snapshot per statement (scopes, call stack, heap
  versions, event-loop events) inside the sandbox; the visualizer replays it with a scrubber,
  variables, call stack, memory view and event-loop view.
- **Progress.** Guests and signed-in learners both read and write the IndexedDB store
  (`lib/progress/local.ts`). Signed in, every change becomes a state-based sync event, flushed in
  order from an offline queue; one commutative, associative, idempotent merge
  (`lib/progress/merge.ts`) runs on sign-in, on every sync batch and on every pull. Streaks,
  freezes and levels are derived from the stored rows, never stored themselves.
- **Auth.** Email and password with argon2id, server-side sessions in an httpOnly SameSite=Lax
  cookie, Origin check on every mutation, per-IP token-bucket rate limits, Zod-validated bodies,
  typed JSON errors. Password reset goes through a `Mailer` interface (console in development).
- **Access gating.** `BILLING_ENABLED` (`lib/access/flags.ts`) and the pure `canAccess`
  (`lib/access/entitlement.ts`) decide whether a learner may open a Pro lesson, project or
  challenge; `lib/access/server.ts` applies it in server components, reading the session only
  for a Pro item while billing is on, so free pages stay static. A locked item renders a lock
  screen pointing at `/pricing` and never sends its content (prose, starter code, solutions,
  review cards) to the browser. Certificates are issued on the server after a signed-in sync
  (`maybeIssueCertificates`) once every lesson and project of a track is complete; each has a
  public, printable page at `/certificates/[id]`.
- **Search.** A MiniSearch index over lessons, projects, challenges, glossary terms, cheat
  sheets and handbook pages (title, section and summary), built at build time and fetched on
  the first Ctrl/Cmd+K. The handbook has its own index of every H2 section
  (`public/handbook-index.json`, written by the same `build:search` step), searched from the
  handbook ("/" focuses the field) and at `/handbook/search`.
- **Offline.** `public/sw.js` (built from `lib/offline/sw.ts`) caches the app shell, static
  assets and every page visited; `/api/**` is never cached. Progress made offline is already
  queued by the sync engine.
- **Design tokens** are CSS variables in `app/globals.css`, exposed to Tailwind v4 through
  `@theme inline`; a unit test asserts WCAG AA contrast for every text and background pair in
  both themes.

## Repository layout

```
app/                     Next.js routes (SPEC 5.1) and API route handlers under app/api
  api/auth, account, progress, code, certificates, billing, dev
  dev/                   development harnesses (404 in production unless HOIST_DEV_HARNESS=1)
  review/                spaced review page + server function that loads due cards on demand
components/
  access/ auth/ catalogue/ certificates/ challenges/ exercises/ landing/ layout/ learn/
  lessons/ offline/ playground/ reference/ review/ search/ tracks/ ui/ visualizer/ workspace/
content/                 the curriculum (see content/README.md)
  tracks/<track>/track.ts, lessons/<lesson>/, projects/<project>/, challenges/<id>.ts
  glossary/<slug>.ts     cheatsheets/<slug>.ts
config/pricing.json      the one plan /pricing shows (price, guarantee, what it includes)
lib/
  access/ billing/       access flag, entitlement, BillingProvider interface
  auth/ mail/ db/        accounts, sessions, rate limits, mailer, Drizzle schema and client
  checker/               check types, exercise and challenge rules, error explanations
  content/               schemas, define helpers, loader, validator passes, scope, glossary report
  editor/                CodeMirror setup, theme, read-only regions, diff view, lazy loader
  helpers/               hoist/pen, grid, card, chart, api, test (bundled into the sandbox)
  landing/ placement/    landing tutorial tasks, placement quiz
  mdx/                   MDX rendering, glossary links, static code highlighting, inline Markdown
  offline/               service worker source, registration, caching rules
  playground/ share/     templates, snippets, compressed share links
  progress/              local store, merge, sync, XP, levels, streaks, achievements, review
  runner/                host, prepare, linker, loop guard, protocol types; sandbox/ runtime
  search/ settings/ theme/ tracer/
  workspace/             runner hooks, assistant extension point, pane state
public/                  static files; sandbox/runtime.js, search-index.json and sw.js are generated
scripts/                 generators, validator, database and performance scripts
tests/
  unit/                  Vitest (pure modules, components, API handlers in-process)
  e2e/                   Playwright against the dev server
  perf/                  Playwright against a production server (npm run perf)
  fixtures/              sample and deliberately broken content trees, fake sandboxes
drizzle/                 generated SQL migrations
docs/                    engineering handbook (SPEC 11): 139 chapters in 11 sections, 42 graded exercises, 14 templates; readable in the app at /handbook
SECURITY.md              threat model, sandbox review, headers, how to report
```

## Content authoring

The full author guide, with a complete example of every content type, is `content/README.md`.
The short version:

- **A lesson** is `content/tracks/<track>/lessons/<lesson>/lesson.ts` (default export
  `defineLesson({...})`) with its prose in `sections/*.mdx` pulled in by `mdx("sections/01-intro.mdx")`.
  5 to 8 sections, each prose with a runnable example or one exercise (`code`, `fix`, `predict`,
  `order`, `choice`, `blanks`), 600 to 1,000 words, at least 3 coding exercises, 1 predict, 1 fix
  and a 5-question quiz. Add the slug to `lessons` in the track's `track.ts`.
- **A project** is `projects/<project>/project.ts` (`defineProject`) with `files/` (starting
  files), `solution/`, `steps/*.mdx` and `after/<step>/` (the files after each practice step).
  12 to 20 steps following the arc intro, concept, practice, recap; 6 to 14 tasks, each with
  checks and three hints. Capstones use `kind: "capstone"` with 8 to 12 milestones. Add the slug
  to `projects` in `track.ts`.
- **A challenge** is `challenges/<id>.ts` (`defineChallenge`): statement, `functionName`,
  starter, visible and labelled hidden tests, solution, explanation and an alternative. Tracks 1
  to 10 have 15 each (5 easy, 6 medium, 4 hard).
- **A glossary term** is `content/glossary/<slug>.ts` (`defineTerm`): definition, runnable
  example, common mistakes, the lessons that teach it. **A cheat sheet** is
  `content/cheatsheets/<slug>.ts` (`defineCheatSheet`) with its body in a sibling `.mdx`.
- Then `npm run validate:content` (or `-- --only tracks/<track>` while you work). It regenerates
  the registry, checks schemas, slugs, references, internal links, inline Markdown in hints and
  messages, the SPEC 6 standards, and runs every solution, wrong example, fix starter, project
  step and challenge test in the real sandbox. Commit `lib/content/registry.generated.ts`.
- Standards worth repeating: second person, plain words, `const` by default, strict equality,
  every exercise ships a plausible wrong answer that fails with a specific message, prefer
  behaviour checks over `structure`, and lock scaffold headers only (never footers).

## Extending the checker and the helpers

- **A check type**: add its Zod schema to `CheckSchema` in `lib/content/schemas.ts`, write
  `lib/checker/checks/<type>.ts` exporting a `Checker`, register it in `checkers` (`run.ts`; the
  `CheckerRegistry` type makes a missing entry a type error), document it in `content/README.md`
  and test it with the `FakeSandbox`. Step by step: `lib/checker/README.md`, "Adding a check type".
- **A helper-call predicate** (for `helperCalls` checks such as `drawsClosedShape`): a
  `HelperCallPredicate` in `lib/checker/predicates/<name>.ts`, registered in `predicates/index.ts`.
- **A custom check** (use sparingly): a `CustomCheckFn` in `lib/checker/custom/<name>.ts`,
  registered in `custom/index.ts`; the validator rejects unknown names.
- **A helper library** (`hoist/<name>`): a factory in `lib/helpers/<name>.ts` recording every
  call, its export names in `lib/helpers/exports.ts`, the factory in `lib/helpers/index.ts`, the
  name in `HELPER_MODULES` (`lib/content/schemas.ts`), then `npm run build:sandbox`. Step by
  step: `lib/runner/README.md`, "Adding a helper library"; learner-facing reference:
  `lib/helpers/README.md`.
- **The AI tutor extension point** is `AssistantProvider` in `lib/workspace/assistant.ts`; the
  hint panel renders nothing until a provider is registered.

## Testing

- **Unit and component tests** (`npm test`): Vitest with jsdom and Testing Library in
  `tests/unit/**/*.test.ts(x)`. API route handlers run in-process against an in-memory SQLite
  database; the checker runs against a Node `vm` sandbox and a canned `FakeSandbox`
  (`tests/fixtures/sandbox`). `npm run test:coverage` reports V8 line coverage of `lib/**`.
- **End-to-end tests** (`npm run test:e2e`): Playwright (Chromium) in `tests/e2e`, against the dev
  server. They cover every route (title, description, no console errors), the sample lesson and
  project by mouse and by keyboard, the runner and its security boundary, accounts and sync
  across two browsers, the visualizer, challenges, playground share links, review, reference,
  search, gating, certificates, accessibility (axe on every route, light and dark, 360 px) and
  offline. One spec at a time: `npx playwright test tests/e2e/review-session.spec.ts`.
  To run the suite against a production build instead (the service worker, offline journey and
  production headers only exist there), build and serve with the harness switched on, then point
  Playwright at the server:

  ```sh
  HOIST_DIST_DIR=.next/e2e HOIST_DEV_HARNESS=1 NEXT_PUBLIC_HOIST_DEV_HARNESS=1 npm run build
  HOIST_DIST_DIR=.next/e2e HOIST_DEV_HARNESS=1 HOIST_DB_PATH=data/e2e.db PORT=3200 npm run start
  PLAYWRIGHT_BASE_URL=http://localhost:3200 HOIST_E2E_PRODUCTION=1 npx playwright test --workers=3
  ```

  Without `HOIST_DEV_HARNESS` the `/dev/*` pages and the `/review?today=` override are missing,
  and without `NEXT_PUBLIC_HOIST_DEV_HARNESS` the editor test hook is absent, so every test that
  drives an editor waits until it times out. The six billing tests (`gating-billing.spec.ts`,
  `pricing-page.spec.ts` "with billing on") switch billing with an override cookie that production
  deliberately ignores, so they fail on a production build by design and are verified against
  `next dev`.

- **Content validation** (`npm run validate:content`) is a test suite of its own over the whole
  curriculum; it runs in headless Chromium through the `/dev/check` harness.
- **Performance** (`npm run perf`): see the next section.
- **CI** (`.github/workflows/ci.yml`): three jobs on every push and pull request. `ci` runs
  `npm run ci` (lint, typecheck, unit tests, content validation with Chromium installed);
  `build` runs a production build, then `npm run perf:budgets` (the size budgets below); `e2e`
  runs the Playwright suite against `next dev` with `HOIST_DB_PATH=data/ci.db` and uploads the
  report on failure.

## Performance budgets

SPEC 8 asks for the editor to be interactive within 2 seconds on a mid-range laptop and SPEC 10
for Lighthouse scores of at least 90 (performance) and 95 (accessibility) on the landing page and
a lesson page. `npm run perf` checks all of it against a production build and server on :3101:

| Check                                                              | Budget                                 | Before milestone 12   | Round 1               | Round 2, 2026-10-02                              | Where                                                         |
| ------------------------------------------------------------------ | -------------------------------------- | --------------------- | --------------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| `/` first-load JavaScript                                          | 200 KiB gzipped                        | 452.7 KiB             | 191.8 KiB             | 192.8 KiB                                        | `scripts/perf-budgets.ts`, `tests/perf/budgets.spec.ts`       |
| `/lessons/[track]/[lesson]` first-load JavaScript                  | 300 KiB gzipped, editor chunk aside    | 469.6 KiB             | 213.1 KiB             | 214.3 KiB, no CodeMirror chunk in the first load | same                                                          |
| `public/search-index.json`                                         | 550 KiB after Studio expansion         | 341.4 KiB             | 341.4 KiB             | 341.4 KiB                                        | same, and `tests/unit/perf-budgets.test.ts`                   |
| `public/sandbox/runtime.js`                                        | 120 KiB                                | 88.2 KiB              | 88.1 KiB              | 88.2 KiB                                         | same                                                          |
| Chunks under `<distDir>/static/chunks` without the V8 compile hint | 0                                      | n/a (no hints yet)    | n/a (no hints yet)    | 0, every chunk hinted                            | `scripts/perf-budgets.ts`, `scripts/compile-hints.ts --check` |
| Editor interactive, lesson / workspace, CPU 4x (asserted)          | 2,000 ms (median of 3)                 | 9.5 / 14.7 s          | 3,194 / 3,266 ms      | **1,514 / 1,468 ms**                             | `tests/perf/editor-tti.spec.ts`                               |
| Same with a 1.6 Mbit/s, 150 ms network (informative)               | (reported only)                        | 9,389 / 8,224 ms      | 5,348 / 5,990 ms      | 4,080 / 4,718 ms                                 | same                                                          |
| Lighthouse `/` and `/lessons/first-steps/printing` (median of 3)   | performance >= 90, accessibility >= 95 | 65 / 100 and 70 / 100 | 74 / 100 and 76 / 100 | **96 / 100 and 97 / 100** (TBT 40 ms / 90 ms)    | `scripts/lighthouse.ts`, reports in `.lighthouse/`            |

"First-load JavaScript" is the gzipped size of every script the route's HTML loads (what
`next build` printed per route before Next 16), without `nomodule` polyfills. Every budget passes
(`npm run perf`: "every budget met"). CI enforces the size budgets (`npm run perf:budgets` in the
`build` job); the timing budgets are not in CI because they depend on the machine. They were taken
on a mid-range laptop (Intel i5-1135G7) shared with other workstreams' test suites, so single runs
vary by about ±300 ms and ±5 Lighthouse points; on a busy moment the workspace editor measured
2,037 ms once. The editor budget is asserted on the CPU-only profile: SPEC 8 names a machine, and
on a 1.6 Mbit/s link the ~380 KiB any React and CodeMirror editor needs take longer than 2 s to
arrive; that profile is still measured and printed (`HOIST_PERF_NETWORK=fast3g` asserts it
instead).

Every timing result records the machine it was taken on, because on 2026-10-15 a day of
"regressions" turned out to be the laptop (battery, OneDrive, Defender, a compiling dev server):
`npm run perf` prints one line with the CPU model and nominal clock, the platform, free memory,
battery or mains, and the range of Lighthouse's CPU `benchmarkIndex` over the runs (900 to 1,060
on the bad day, 1,017 to 1,640 on good ones), then every run's values next to each median.
Everything goes to `.lighthouse/summary.json` next to the HTML reports. To tell the code from the
machine, compare against a reference build in the same session:

```bash
npm run perf -- --baseline .next/perf   # build into .next, alternate with the reference build
```

With `--baseline` the timing budgets are judged against it: a candidate inside the budget passes;
one that misses a budget the baseline also misses on this machine, within 10% of the baseline,
is reported as "no regression"; anything else that misses is a regression. Without a baseline
the budgets are absolute. Accessibility and the size budgets are always absolute.

The compile-hint budget catches a build made without `postbuild`: a plain `next build` ships 0 of
107 chunks hinted, which costs the lesson page about 380 ms of blocking time and 10 to 17
Lighthouse points and looks exactly like a code regression. Deploys must use `npm run build`. A
one-off build made for a measurement must get the hints afterwards with the same output
directory: `HOIST_DIST_DIR=.next/perf npx tsx scripts/compile-hints.ts` (`--check` only
lists the chunks without the hint and exits 1). `npm run perf` no longer adds them silently, so
the build it measures is the build that would ship.

What changed and why is in `PROGRESS.md` and `DECISIONS.md` (milestone 12, "Performance fixes"
and "performance round 2"). In short: the static highlighter, the runner, the checker, the error
explainer, the progress sync engine, MiniSearch, the visualizer and the share codec load on
demand; client code gets zod without locales (`lib/zod-browser.mjs`); every browser chunk carries
V8's `//# allFunctionsCalledOnLoad` compile hint (`scripts/compile-hints.ts`, run by
`postbuild`); fonts are the Latin subsets through `next/font/local`, two faces preloaded, all
`font-display: optional`; the landing tutorial is server-rendered (code and drawing) and loads
CodeMirror on the visitor's first interaction; lesson and workspace editors load CodeMirror in two
steps from hydration; header and glossary links prefetch on hover or focus; the service worker
registers once the page has settled.

## Accessibility and offline

- **Accessibility** (WCAG 2.2 AA; details in
  [PROGRESS.md, "Milestone 12 — accessibility and mobile"](PROGRESS.md#milestone-12--accessibility-and-mobile)).
  axe runs in Playwright on every SPEC 5.1 route, plus `/offline` and a real certificate, in
  light and dark and in interactive states (`tests/e2e/a11y-all-routes.spec.ts`); it reports no
  violation of any level, and Lighthouse accessibility is 100. Every route is also checked at
  360 px (no sideways scroll, 24 px targets; `mobile-all-routes.spec.ts`), the first project is
  completed by keyboard alone while the screen-reader announcements are asserted
  (`screen-reader-project.spec.ts`), and reduced motion stops every animation and the pen
  animation. Contrast for every token pair in both themes is a unit test.
- **Offline** (details in
  [PROGRESS.md, "Milestone 12 — offline and service worker"](PROGRESS.md#milestone-12--offline-and-service-worker)).
  A hand-written service worker (`lib/offline/sw.ts`, rules in `lib/offline/caching.ts`) serves
  pages network-first with the cached copy as fallback, and static chunks, the sandbox runtime,
  the search index and fonts stale-while-revalidate; `/api/**`, non-GET requests and RSC
  payloads are never touched. The first visit is already offline-ready (the page tells the
  worker what it loaded), a page never visited redirects to `/offline`, a new version waits for
  "Reload to update", and progress made offline stays in the sync queue until the connection
  returns. Under `next dev` a cached page renders but does not hydrate offline, so verify
  offline behaviour against `next start`.

## Enabling billing later

With `BILLING_ENABLED` unset every lesson, project and challenge is open and no badge shows.
To charge for Pro:

1. Set the plan, yearly price, currency, refund window and feature list in
   `config/pricing.json` (validated on start; `/pricing`, the lock screens and `/terms` read it).
2. Implement `BillingProvider` (`lib/billing/provider.ts`) for your payment service:
   `startCheckout(user)` returns a hosted checkout URL, `manageSubscriptionUrl(user)` the
   customer portal. Add it to `getBillingProvider()` under a `BILLING_PROVIDER` name, and add a
   webhook route that calls `setPlan(db, email, "pro" | "free")` (`lib/auth/accounts.ts`) when a
   payment succeeds or a subscription ends.
3. Set `BILLING_ENABLED=true` and `BILLING_PROVIDER=<name>` and rebuild: static pages read the
   flag at build time. Pro pages then render per request to check `users.plan`.
4. To give someone Pro by hand: `npm run db:seed-pro -- someone@example.com`.

The `hoist-billing-override` cookie (`true` / `false`) switches billing per browser for
end-to-end tests. It only works under `next dev` or Vitest (`NODE_ENV` development or test),
never in a production build.

## Security

`SECURITY.md` holds the threat model, the list of sandbox escape attempts with their outcomes,
the header decisions and how to report a problem. In short:

- Learner code runs in an opaque-origin `srcdoc` frame (or a worker that frame creates) behind a
  `default-src 'none'` CSP; it cannot read cookies, storage or the page, and cannot make network
  requests. The one thing it can still do is navigate its own frame, which is a cookie-less GET the
  host detects and stops. Serving the sandbox from its own origin is the recommended production
  hardening (design in `SECURITY.md`).
- Every response carries a Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options`, `Permissions-Policy` and (production) `Strict-Transport-Security`, set in
  `next.config.ts`. The development CSP additionally allows `'unsafe-eval'` and `ws:` for Next's
  tooling.
- Mutating API routes check the `Origin` header and are rate limited; sessions are server-side,
  `HttpOnly`, `SameSite=Lax`, `Secure` in production; passwords are argon2id; tokens are stored
  hashed. Set `HOIST_PUBLIC_URL` in production and never set `HOIST_DEV_HARNESS=1` publicly.
  Log-in and reset requests are also limited per email, and signed-in mutations per account.
  Behind a reverse proxy set `HOIST_TRUST_PROXY=1` (the number of proxies) so the per-IP limits
  apply; without it `X-Forwarded-For` is ignored in production — see `SECURITY.md`.
- `npm run clean:data` removes test databases from `data/` (`--all` includes `data/hoist.db`;
  `--dry` lists). CI runs `ci`, `build` and `e2e` jobs (`.github/workflows/ci.yml`).
- Tests: `tests/e2e/security-*.spec.ts`, `tests/e2e/sandbox-security.spec.ts`,
  `tests/unit/security-*.test.ts`.

## Troubleshooting

- **Everything is slow on Windows under OneDrive.** The repository syncs every write; the dev
  server compiles each route on first visit in seconds, `npm install` and `next build` take
  minutes, and e2e timeouts stretch. Pause OneDrive sync while working, or move the clone out of
  a synced folder. Exclude `node_modules`, `.next`, `data` and `test-results` from sync.
- **`next dev` refuses to start a second server** ("Another next dev server is already running"):
  Next 16 locks the project folder (`.next/dev/lock`). Reuse the running server (Playwright and
  the validator do so by default) or stop it: `taskkill /PID <pid> /F` on Windows.
- **Port 3000 is busy** and Next starts on 3001: tests then point at the wrong server. Stop the
  stray process or set `PORT` / `PLAYWRIGHT_BASE_URL`.
- **Stale content registry**: a new lesson or term 404s in the app or the validator reports a
  missing slug. Run `npm run content:index` (or restart `npm run dev`); under `CI` a stale
  registry is an error.
- **Dev harness pages 404** (`/dev/*`, `/api/dev/outbox`, `?today=` on `/review`) in a
  production build: set `HOIST_DEV_HARNESS=1` for local checks only.
- **Multi-line commands in PowerShell**: bash heredocs do not exist there. Put long scripts in a
  file and run them with `npx tsx file.ts`, or use the Git Bash shell.
- **The validator is slow or times out under load** (several suites sharing one dev server):
  lower `HOIST_VALIDATE_CONCURRENCY` to 1 or 2, scope it with `--only <prefix>`, or run
  `--no-exec` for the static passes only. Point it at a quiet server with `HOIST_VALIDATE_URL`.
- **`npm run perf` says port 3101 is taken**: a production server from an earlier run (or
  another workstream) is still up; the script stops before building. Stop it, or pass
  `-- --port <n>` (`-- --baseline-port <n>` for the baseline's :3102). Lighthouse
  and the perf suite use Playwright's Chromium (`npx playwright install chromium`).
- **Rebuilding while `next start` serves `.next`**: the old server keeps answering with the
  previous build ID and 404s on the new chunks. Restart it after every `npm run build`.
- **The validator cannot start a browser**: run `npx playwright install chromium` once. It
  otherwise reuses the dev server on :3000 or starts its own on :3977.
- **Sandbox runtime missing** (`/sandbox/runtime.js` 404, "the sandbox could not start"): run
  `npm run build:sandbox`; `predev`, `prebuild` and `pretest` do this for you.
- **A production build fails on a type error in a test file**: `next build` type-checks the whole
  project. Fix the test, or for a one-off measurement build in two steps,
  `npx next build --experimental-build-mode compile` then `--experimental-build-mode generate`,
  which skip the type check.
- **Lint or typecheck fails in a file you did not touch**: several workstreams share the tree;
  check `git status` before assuming your change caused it.

## Where things stand

All 12 milestones are built. The curriculum is complete and validates with
`--strict-totals` (11 tracks, 91 lessons, 39 projects, 300 challenges, 340 glossary terms, 10
cheat sheets, 0 errors, 0 warnings; the 2026-10-15 curriculum expansion added a third guided
project and 15 more challenges to every track 1 to 10, see PROGRESS.md). Accounts, sync, the visualizer, challenges, playground,
review, search, certificates, gating, offline, the accessibility audit and the security review
are done and covered by tests.

The SPEC 10 acceptance list is in
[PROGRESS.md, "Acceptance (SPEC section 10)"](PROGRESS.md#acceptance-spec-section-10): 19 items
met, 5 partly met, none not met. Performance was the last open item and is met since the second
performance round: Lighthouse performance 96 on `/` and 97 on a lesson page (median of 3,
accessibility 100), and the editor interactive in about 1.5 s at 4x CPU on the lesson and the
project workspace (see "Performance budgets"). The partly met items are a conditional skip of one
offline test under `next dev`, the end-to-end result of the final run, concept-order and
originality checks that rest on recorded author review, and log sections rebuilt after lost
appends.

- `PROGRESS.md`: every milestone with what shipped, how it was verified and what is still open,
  ending with the acceptance list. Sections are in the order they were written; the table of
  contents at the top lists them by milestone.
- `DECISIONS.md`: every choice made where `SPEC.md` was silent, with the same kind of table of
  contents.
- `SECURITY.md`: threat model, sandbox review, residual risks and recommended hardening.
- `SPEC.md`: the specification, the single source of truth for scope.

## Known limitations and follow-ups

- **Performance budgets.** All met; the current margins are in PROGRESS.md, "UI and performance
  pass". The editor needs about 4.1 to 4.7 s on a 1.6 Mbit/s connection (informative, not
  asserted). The project workspace's editor waits for the saved code (IndexedDB) before it
  renders; the remaining candidates are in PROGRESS.md, "Milestone 12 — performance round 2".
  The search index now holds 1,680 documents, 874.6 KiB against a 950 KiB budget; `DECISIONS.md`
  records the content-growth basis.
- **Rate limits are per process, and per-IP limits need `HOIST_TRUST_PROXY`.** Log-in and reset
  requests are limited per email whatever the address, and `X-Forwarded-For` is read only when
  `HOIST_TRUST_PROXY` says how many proxies append to it (right-most untrusted entry). Without
  it, production has no per-IP buckets, so sign-up is unlimited apart from argon2id's cost: set
  it behind your proxy. Buckets live in one process's memory; running more than one instance
  needs a shared store (Redis or the database) behind the `RateLimiter` interface.
- **No separate sandbox origin.** Learner code can still navigate its own frame (a cookie-less,
  referrer-less GET it cannot read). Serving the sandbox from its own origin is the recommended
  production hardening; the design is in `SECURITY.md` and needs runtime and executor work for
  dom mode.
- **Billing has no provider.** Checkout answers "Billing is not configured", and Settings'
  "Manage subscription" appears only once a provider implements `manageSubscriptionUrl`; until
  then the pricing FAQ and terms tell Pro learners to contact you to cancel. See
  [Enabling billing later](#enabling-billing-later). The legal pages need a lawyer's review.

- **Large array test arguments are slow in the validator.** A 100,000-number array argument took
  about 70 s per operation through the validator's Playwright transport (the encoded value
  crosses `page.evaluate` twice), so challenge tests keep arrays at 2,000 items or fewer and use
  strings for large inputs.
- **The service worker does not hydrate cached pages under `next dev`.** Offline works against
  a production server; the dev server only shows the cached HTML. The signed-in offline test is
  therefore skipped by `npm run test:e2e` (which uses `next dev`) and should run in CI against
  `next start` with `HOIST_E2E_PRODUCTION=1`.
- **Smaller items**: characters outside the Latin font subset use the system font. (Line
  coverage, re-measured on 2026-10-17 with the lazy-loading modules, is 95.8 % in runner, 94.4 %
  in checker, 95.2 % in tracer and 97.2 % in progress, against SPEC 10's 85 %.)
