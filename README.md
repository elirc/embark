# Hoist

Hoist teaches JavaScript by having learners build visible things in the browser, one small checked
task at a time. `SPEC.md` is the product specification; `PROGRESS.md` tracks the milestones and
`DECISIONS.md` records every choice the spec left open.

## Setup

Requirements: Node 24 (see `.nvmrc`) and npm 11.

```sh
npm install
npm run dev        # http://localhost:3000
```

That is all. There are no API keys or services. The SQLite database (`data/hoist.db`) is created
and migrated on first use. Fonts are self-hosted. End-to-end tests need a browser once:
`npx playwright install chromium`.

## Scripts

| Script                                 | What it does                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`                          | Start the dev server (regenerates the content registry first)                      |
| `npm run build` / `npm start`          | Production build (content registry and search index first) / serve it              |
| `npm run lint`                         | ESLint, zero warnings allowed                                                      |
| `npm run typecheck`                    | `tsc --noEmit` in strict mode                                                      |
| `npm test`                             | Unit tests (Vitest + Testing Library, jsdom)                                       |
| `npm run test:watch` / `test:coverage` | Watch mode / coverage of `lib/**`                                                  |
| `npm run test:e2e`                     | Playwright end-to-end tests (starts `npm run dev` if nothing is on port 3000)      |
| `npm run validate:content`             | Validate everything in `content/` (schemas, references, standards)                 |
| `npm run content:index`                | Rewrite `lib/content/registry.generated.ts` after adding or removing content files |
| `npm run build:search`                 | Write the MiniSearch index to `public/search-index.json`                           |
| `npm run format` / `format:check`      | Prettier write / check                                                             |
| `npm run db:generate`                  | Generate a migration in `drizzle/` from `lib/db/schema.ts`                         |
| `npm run db:migrate`                   | Apply migrations to `data/hoist.db` (the app also does this on start)              |
| `npm run db:seed-pro`                  | Grant Pro to a user (milestone 11)                                                 |
| `npm run ci`                           | lint, typecheck, unit tests and content validation, as CI runs them                |

## Environment variables

None are required.

| Variable        | Default           | Purpose                                                                                |
| --------------- | ----------------- | -------------------------------------------------------------------------------------- |
| `HOIST_DB_PATH` | `./data/hoist.db` | SQLite file location                                                                   |
| `CI`            | unset             | When set, `validate:content` fails on a stale content registry instead of rewriting it |

## Layout

```
app/                Next.js App Router routes (SPEC 5.1); route stubs until their milestone
components/layout/  header, footer, navigation, theme menu, search button
components/ui/      shared UI primitives (Button)
content/            lessons, projects, challenges, glossary, cheat sheets (see content/README.md)
lib/content/        Zod schemas, authoring helpers, loader, validator passes
lib/runner/         sandbox protocol types and value serialization (runner itself: milestone 2)
lib/checker/        check result types and extension registries (checkers: milestone 3)
lib/db/             Drizzle schema and SQLite client
lib/search/         search index options
lib/theme/          theme preference store and the no-flash head script
scripts/            content index, content validator, search index, database scripts
tests/unit/         Vitest tests
tests/e2e/          Playwright tests
tests/fixtures/     sample content used by tests
drizzle/            generated SQL migrations
docs/               engineering upskilling material (SPEC section 11)
```

## Architecture in brief

- **Content** is TypeScript modules plus `.mdx` and code files, validated by Zod schemas in
  `lib/content/schemas.ts`. Next.js imports the modules through a generated static registry;
  the server-only loader (`lib/content/loader.ts`) resolves file references and validates.
- **Learner code** never reaches the server. It runs in a Web Worker (console mode) or a sandboxed
  iframe (dom and canvas modes) that talks to the page only through the versioned, validated
  message protocol in `lib/runner/types.ts`.
- **Checks** are pure functions over a fresh run result (`lib/checker/types.ts`).
- **Design tokens** are CSS variables in `app/globals.css`, exposed to Tailwind v4 through
  `@theme inline`. A unit test asserts WCAG AA contrast for every text and background pair in
  both themes.

## Adding content

See `content/README.md` for the full author guide with a complete example of every content type.
Then run `npm run validate:content`.
