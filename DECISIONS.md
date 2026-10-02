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
