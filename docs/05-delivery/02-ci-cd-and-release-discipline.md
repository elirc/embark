# CI/CD and release discipline

> **Reading time:** 14 minutes
> **Prerequisites:** [Git mastery](01-git-mastery.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
> **Summary:** Design a pipeline that gives fast, trustworthy feedback, and release a single-server SQLite app in a way you can verify and undo.

Continuous integration (CI) means every change is merged into the main line often and checked automatically when it is. Continuous delivery (CD) means the main line is always in a state you could release, and releasing is a routine, scripted act rather than an event. Neither is a tool. They are habits backed by automation, and the automation only helps if the team trusts it.

This chapter covers what Hoist's spec asks CI to check, how to arrange those checks so feedback is fast and honest, how to work on a short-lived-branch model, and how to release a Next.js app with a SQLite file on a single server without losing data or stranding users on a broken version.

## The gates the spec asks for

SPEC.md does not describe a pipeline, but its milestones and acceptance criteria imply one. Each item is a gate: a check that must pass before a change can merge or ship.

| Gate | Command (as the spec names it) | What it catches | Relative cost |
|---|---|---|---|
| Lint | `npm run lint` | Banned patterns, likely bugs, inconsistent style | Seconds |
| Typecheck | `npm run typecheck` | Type errors under strict mode | Seconds |
| Unit tests | `npm test` | Logic errors in runner, checker, tracer, progress | Short |
| Coverage | part of `npm test` | Untested code in `lib/runner`, `lib/checker`, `lib/tracer`, `lib/progress` (at least 85% of lines) | Same run |
| Content validation | `npm run validate:content` | Broken schemas, unresolved slugs, solutions that fail their own checks, wrong examples that pass | Long; runs a headless browser |
| End-to-end | `npm run test:e2e` | Broken user journeys across pages, sandbox escapes, offline behavior | Long |
| Accessibility | axe inside Playwright | Serious or critical axe issues on any route | Part of e2e |
| Performance budget | Lighthouse | Performance below 90 or accessibility below 95 on the landing and lesson pages | Long, and noisy |

Two points about this list. First, the content validator is a real gate, not a nice-to-have. In Hoist, content is code: a project step whose `filesAfter` fails its own tasks is as broken as a function that throws. Second, the spec says the quality commands must pass "with no skipped tests". That will matter when we discuss flaky tests.

For how these layers relate, see [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md); for why lint and types are a team contract rather than a personal preference, see [Linting, formatting and types as a team contract](../03-quality/06-linting-formatting-and-types.md).

## Designing the pipeline

### Fast checks first, fail fast

Order gates by cost. If a change has a type error, you want to know in under a minute, not after waiting for Playwright. A typical layout:

1. **Install** with the lockfile.
2. **Static stage**, in parallel: lint, typecheck.
3. **Unit stage**: unit tests with coverage thresholds.
4. **Slow stage**, in parallel: content validation, end-to-end tests (with axe), Lighthouse.

If stage 2 fails, stop. There is no point spending minutes of browser time on code that does not compile.

### The same commands locally and in CI

CI should call the same npm scripts a developer runs. If CI runs a long inline shell command that nobody can reproduce, then "it passes on my machine" and "it fails in CI" become two different truths. Keep the logic in `package.json` scripts and keep the CI file thin. A convenient extra is one aggregate script such as `npm run check` that runs lint, typecheck and unit tests, so the pre-push habit is a single command.

### Deterministic builds

A build is deterministic when the same commit always produces the same result. The main threats are floating dependency versions and environment differences.

- Commit `package-lock.json`, and install with `npm ci`, which installs exactly what the lockfile says and fails if `package.json` and the lockfile disagree. `npm install` may rewrite the lockfile; never use it in CI. More on this in [Dependency management and upgrades](03-dependency-management.md).
- Pin the Node.js major version (for example in an `.nvmrc` file and the `engines` field) and use the same version in CI.
- Seed randomness and fake time in tests. The spec already demands this for content checks: tasks involving randomness or time seed `Math.random` and fake the clock.

### Cache and parallelise

Cache the npm download cache keyed on the lockfile hash, and cache Playwright browsers keyed on the Playwright version. Run independent stages as separate jobs so they overlap. Playwright can also shard a large suite across machines with its `--shard` option.

Here is the shape as a GitHub Actions workflow. Other CI systems have the same concepts under different names.

```yaml
name: ci
on: [pull_request, push]
jobs:
  static:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
  unit:
    needs: static
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm test -- --coverage
  browser:
    needs: unit
    runs-on: ubuntu-latest
    strategy:
      matrix: { task: ["validate:content", "test:e2e"] }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run ${{ matrix.task }}
```

### Coverage thresholds that fail the build

A coverage target that only appears in a report is a wish. Put the threshold in configuration so the unit run fails when it drops. Vitest supports per-path thresholds:

*Illustrative sketch, not code from the repository.*

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      thresholds: {
        "lib/runner/**": { lines: 85 },
        "lib/checker/**": { lines: 85 },
        "lib/tracer/**": { lines: 85 },
        "lib/progress/**": { lines: 85 },
      },
    },
  },
});
```

Coverage tells you what code ran, not whether the assertions were meaningful. Treat it as a floor that catches neglected modules, not as proof of quality.

### Budgets that are noisy

Lighthouse scores vary from run to run. If you gate on a single run you will get false failures, and false failures teach people to ignore red builds. Run it several times and take the median, run it against a production build rather than the dev server, and keep the budget at the spec's thresholds rather than tightening it to whatever today's score happens to be. [Exercise 6: Enforce a performance budget in CI](../07-practice/06-performance-budget-in-ci.md) walks through this, and [Performance engineering](../04-systems/01-performance.md) explains what the numbers mean.

## Branching: trunk-based development

In trunk-based development, everyone integrates into `main` (the trunk) at least daily, through short-lived branches that live for hours or a day or two. The benefits are concrete: smaller diffs to review, fewer painful merges, and bugs found while the change is still fresh in the author's head.

It depends on three supports:

- **Required checks.** The repository host blocks merging until the CI gates pass. Nobody can merge "just this once" with red checks.
- **Small changes behind flags.** Work that takes weeks lands in small pieces, with unfinished parts hidden. See [Feature flags and gating](04-feature-flags-and-gating.md).
- **An up-to-date base.** Two changes can each pass CI against an old `main` and still break when combined. A merge queue solves this in principle: approved pull requests enter a queue, and each is tested against `main` plus everything ahead of it before it lands. On a very small team, "rebase on the latest `main` before merging, and let CI rerun" achieves the same thing by hand.

## Release discipline for a single server with SQLite

Hoist is one Next.js app with its database in a single file, `./data/hoist.db`. There is no cluster, no blue-green load balancer. That makes releases simpler, but it also means there is no second copy of anything unless you make one.

### Build once, deploy the artifact

Build the app once in CI, package the output, and deploy that exact package. Do not rebuild on the server. Rebuilding means the thing you tested is not the thing you run. Next.js can produce a self-contained server bundle (its `standalone` output mode), which is a good unit to ship.

One Hoist-specific catch: better-sqlite3 and argon2 are native modules, compiled for a particular operating system, CPU architecture and Node.js version. The artifact must be built on a platform that matches the server, for example in a container image with the same base as production. Building on a Windows laptop and copying to a Linux server will fail at startup.

### Migrations before code: expand and contract

Never ship a release that needs the code and the schema to change at the same instant. Use expand and contract:

1. **Expand.** Add the new column or table in a migration. Old code ignores it. Deploy the migration.
2. **Migrate behavior.** Deploy code that writes to both shapes and reads from the new one. Backfill old rows.
3. **Contract.** Once nothing reads the old shape, remove it in a later release.

Each step is safe to roll back on its own, because the previous code still works with the current schema. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) covers schema evolution in more depth.

### Back up before every migration

Take a backup of `./data/hoist.db` immediately before any migration runs. Do not just copy the file while the app is running: SQLite may be mid-write, and in write-ahead logging mode recent changes live in a separate `-wal` file. Use SQLite's own online backup instead:

```sh
sqlite3 data/hoist.db ".backup 'backups/hoist-2026-10-01T2100.db'"
```

better-sqlite3 exposes the same backup API from Node if you prefer to script it. A backup you have never restored is a hope, not a backup; restore one into a scratch directory as part of a regular drill.

### Health checks, smoke tests and a rollback plan

A deploy script for Hoist might do this:

1. Back up the database.
2. Run migrations (expand-only in this release).
3. Start the new version alongside the old, or stop old and start new.
4. Poll a health route until it reports ready: the server responds and can query the database. The spec does not define a health route, so adding one is a decision to log in `DECISIONS.md`.
5. Run smoke tests against production: load `/`, run code in the landing editor and see the canvas change, open a lesson page, sign in with a test account. A short Playwright suite tagged for production does this well.
6. If any step fails, roll back by switching to the previous artifact. Because migrations were expand-only, the old code still works with the new schema, and you do not need to restore the database (which would lose writes made since the backup).

Write the rollback steps down before you need them, and time them in a drill. During an incident, nobody should be inventing the procedure; see [Incident response and postmortems](05-incident-response-and-postmortems.md).

### Service worker versioning

Hoist's service worker caches the app shell and visited content so lessons run offline. That is a feature, and it is also the most likely way to pin users to an old or broken version. Make versioning explicit:

- Give each build's cache a name that includes the build id, and delete caches with other names in the worker's `activate` event.
- Fingerprint static assets (Next.js does this for its bundles) so a new runner bundle has a new URL.
- Serve the service worker script itself with headers that prevent long caching, so browsers check for a new worker promptly.
- Decide how a waiting worker takes over: tell the user an update is ready and reload on their action, rather than swapping code under a learner halfway through a task.
- Keep an escape hatch: know how you would ship a worker that clears its caches and unregisters itself.

[Offline and resilience](../04-systems/05-offline-and-resilience.md) covers the caching strategies themselves.

## Milestones as release criteria

Each of Hoist's 12 milestones ends with a "done when" test, such as "a guest can finish the sample lesson and sample project end to end, by mouse and by keyboard alone". These are release criteria: observable, binary, and checked before moving on. Treat them the same way at release time. A release is ready when its criteria pass in CI, not when the work "feels done".

`PROGRESS.md` then works as a release log. After each milestone, it records what shipped, what was verified and what is open. A good entry names the commit or tag, the commands that passed, any manual checks performed, and the known issues carried forward. When something breaks later, this log plus a clean Git history tells you what changed and when.

## Keeping CI green is everyone's job

A red `main` blocks everyone. The team rule should be simple: if `main` is red, fixing it is the top priority, and the fastest fix is usually to revert the commit that broke it, then fix forward on a branch.

Flaky tests (tests that pass and fail on the same code) are worse than missing tests, because they teach people to rerun until green and ignore real failures. When you find one:

1. Confirm it is flaky by rerunning it many times on an unchanged commit.
2. Quarantine it: move it out of the required gate into a separate, non-blocking job, so it still runs and reports.
3. Give it an owner and a deadline, recorded where the team will see it (an issue, and an "open" line in `PROGRESS.md`).
4. Fix the cause, which is usually shared state, real timers, ordering assumptions or an unawaited promise, and move it back.

Note the tension with the spec: acceptance requires tests to pass "with no skipped tests". Quarantine is a short-term tool for keeping `main` usable, not a way to meet the bar. A milestone with a quarantined test is not done.

## Key takeaways

- Hoist's gates are lint, typecheck, unit tests with coverage thresholds, content validation, Playwright end-to-end tests with axe, and Lighthouse budgets; content validation is a real gate because content is code.
- Order checks by cost, fail fast, cache and parallelise, and run the same npm scripts locally and in CI with `npm ci` and a pinned Node.js version.
- Integrate into `main` daily through short-lived branches protected by required checks, and test changes against the latest `main` before they land.
- Build once on a platform that matches production, back up `./data/hoist.db` with SQLite's backup command, migrate with expand and contract, and verify with health checks and smoke tests before declaring a release done.
- Version the service worker and its caches deliberately, treat "done when" tests as release criteria, and quarantine flaky tests only with an owner and a deadline.

## Try it

Write the deploy runbook for Hoist as a numbered list that a teammate could follow at 2 a.m.: backup command, migration step, start, health check, smoke tests, and the exact rollback steps. Then pick one plausible schema change (for example, adding a `last_seen_at` column to `users`) and split it into expand, migrate and contract releases, noting for each which previous version you could roll back to safely. For the CI side, do [Exercise 6: Enforce a performance budget in CI](../07-practice/06-performance-budget-in-ci.md).

## Senior signals

- When `main` goes red, they revert the breaking commit first and fix forward afterwards, and they quarantine a flaky test only after filing an owner and a date for it.
- They write and rehearse the rollback steps before a risky release, including a test restore of the database backup, rather than assuming the deploy will work.
- They split schema changes into expand and contract releases by default and can explain, for any release, which earlier version it is safe to roll back to.

---

Next: [Dependency management and upgrades](03-dependency-management.md)
