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
