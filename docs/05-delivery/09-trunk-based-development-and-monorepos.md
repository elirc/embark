# Trunk-based development, merge queues and monorepos

> **Reading time:** 18 minutes
> **Prerequisites:** [Git mastery](01-git-mastery.md), [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Feature flags and gating](04-feature-flags-and-gating.md)
> **Summary:** Keep many engineers integrating into one main branch every day without breaking it: small changes, merge queues, stacked changes, code ownership and tooling that runs only what a change affects.

When a team is small, the slow part of shipping is writing the code. As the team grows, that changes. Each engineer still writes code at about the same speed, but the cost of combining everyone's work grows faster than the team. Pull requests wait. Branches drift. Two changes that each looked fine break the build together, and nobody can merge until someone works out which one did it.

Call that cost **integration**: taking a change written against one version of the code and making it part of the version everyone else uses. This chapter's argument is that integration, not writing code, is where a growing team slows down, and that small changes merged into one shared branch every day, behind gates that catch conflicts between changes that each passed alone, keep it fast. Rebase mechanics are in [Git mastery](01-git-mastery.md), pipeline design in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), and flags in [Feature flags and gating](04-feature-flags-and-gating.md).

## Integration debt and why long-lived branches hide it

**Integration debt** is the work you will have to do later to combine your change with everyone else's. Every hour your branch lives apart from `main`, other people change `main` and the debt grows. You pay it all at once, at merge time, when you have forgotten the details.

A long-lived branch hides the debt in three ways:

- **Your tests run against old code.** CI on your branch says your change works with the `main` you started from, not the one you will merge into.
- **Conflicts arrive late and in bulk.** A conflict found on day one is one function and a short conversation. Found on day ten, it is tangled with nine days of other edits.
- **Review gets worse as diffs grow.** A reviewer cannot hold a 2,000-line diff in their head, so it often gets one comment and an approval. A 200-line one gets read. See [Code review](../03-quality/05-code-review.md).

A rough model, with assumed numbers. Suppose `main` gets 20 merges a day, and each has a 1% chance of touching a file your branch touches. After one day, the chance that at least one overlaps is 1 − 0.99²⁰ ≈ 18%. After five days (100 merges) it is 1 − 0.99¹⁰⁰ ≈ 63%, and after ten days about 87%. The inputs are invented; the shape is not. Conflicts become likely quickly, and each one is harder to fix because more has changed around it.

*Accelerate* by Nicole Forsgren, Jez Humble and Gene Kim reports that teams with short-lived branches, merged into trunk at least daily, tend to deliver faster and more reliably. That is a finding about teams, not a law, but it matches what you see on any team that has tried both.

## Trunk-based development in practice

[CI/CD and release discipline](02-ci-cd-and-release-discipline.md#branching-trunk-based-development) gives the short version: everyone integrates into `main`, the **trunk**, at least daily, through branches that live for hours or a day or two. Here is how you work that way.

### Branch lifetime of a day or two

A branch should live long enough to be reviewed and no longer. The limit changes how you plan. You stop asking "how do I build this feature?" and ask "what is the smallest piece I can merge today without breaking anything?"

Suppose you are adding a check type to Hoist's checker. Check types are Zod schemas in `lib/content/schemas.ts`, listed in `CHECK_TYPES`. `lib/checker/types.ts` defines `CheckerRegistry`, which maps every check type to a checker function, and `lib/checker/run.ts` fills it in, so a type without a checker is a type error. The type system decides what must land together. A two-day plan:

1. Day one: the schema, the `CHECK_TYPES` entry, a checker file under `lib/checker/checks/`, its registry line, and unit tests. No content uses the type, so learners see no change.
2. Day two, morning: document it in the check table in `content/README.md`.
3. Day two, afternoon: the first content that uses it.

Each step passes CI alone and takes ten minutes to review.

### Hiding unfinished work

Some work cannot be made useful in a day. You still merge daily; you stop learners from reaching it. A **release flag** keeps new behaviour off in production until you turn it on ([Feature flags and gating](04-feature-flags-and-gating.md)). **Branch by abstraction** puts an interface in front of the code you want to replace, moves callers to it, builds the new implementation behind it, switches, then deletes the old one, all in small mergeable steps; [Refactoring safely](../03-quality/04-refactoring-safely.md#branch-by-abstraction) walks through it with Hoist's module linker. Often you need neither. A check type no content uses, like day one above, is already hidden. Use the simplest hiding that works.

### Releasing from trunk, and patch branches

Every commit on `main` should be releasable, and you release by building a commit on `main`. Hoist works this way: `.github/workflows/ci.yml` runs on every push to `main` and every pull request, and there are no long-lived release branches.

The exception is a patch. You released version N, `main` has moved on with changes you are not ready to ship, and N has a bug that needs fixing today. Cut a **release branch** from the released commit and release the fix from there. Fix on `main` first, then copy the fix across with `git cherry-pick`. A fix made only on the release branch comes back as a bug in the next release from `main`. Release branches get fixes, never features, and are deleted after the next normal release.

| Practice | Long-lived feature branches | Trunk-based development |
|---|---|---|
| Typical branch life | Weeks | Hours to two days |
| When conflicts appear | At the end, all together | Daily, one or two at a time |
| How unfinished work is hidden | It stays on the branch | Flags, branch by abstraction, or code nothing reaches yet |
| What CI tests | The branch against an old base | Each small change against a recent `main` |
| Release source | Often a merge of several branches | A commit on `main` |
| Patch releases | Often from the feature branch | A short release branch; the fix lands on `main` first |

## Keeping trunk green at scale

Trunk-based development needs `main` to stay **green**: every required check passes on it. When `main` is red, nobody knows whether their own change is broken or inherited the failure, and merging stops. Required checks on each pull request are the first gate. Semantic conflicts are why they are not enough.

### Semantic conflicts

A **textual conflict** is one Git can see: two changes edit the same lines. A **semantic conflict** is one Git cannot see: the changes touch different lines or files, Git merges them cleanly, and the result is wrong.

Hoist has a real one. `DECISIONS.md`, in "Curriculum expansion — a third project and 15 more challenges per track (2026-10-15)", records that authors wrote challenges in parallel and that "**Name clashes between parallel agents** were resolved by renaming the later file". Three challenge ids changed (`cents-to-price`, `format-amount`, `join-parts`) "to avoid ids owned by another track or by lesson exercises".

Each challenge lives in its own file, such as `content/tracks/algorithms/challenges/balanced-brackets.ts`. Two authors on different tracks each write a file declaring the id `format-amount`. Git sees two new files in two folders, so there is nothing to conflict. Each branch passes CI, because each has one `format-amount`. Merge both, and `lib/content/references.ts` reports `duplicate challenge id "format-amount"`. `main` is red. The same shape appears whenever one change alters a name another change depends on: a renamed function and a new caller of the old name, or a removed config key and a new reader of it.

### Why pull-request CI misses them

On GitHub, pull-request CI runs on a temporary merge of the branch into the base as the base was when the run started. But the base moves. If A runs CI at 10:00 and merges at 10:30, and B ran CI at 10:15 against the `main` before A, B's green result describes a `main` that no longer exists. Requiring "branch must be up to date" and rerunning CI fixes this on a small team. On a busy one it becomes a race: you rebase, wait 20 minutes, someone else merges first, and you rebase again.

### Merge queues

A **merge queue** automates that loop. You add your approved pull request to a queue instead of merging it. The queue tests each entry against `main` plus every entry ahead of it, and merges only entries that pass. `main` only ever receives a state that was tested exactly as it will exist.

A serial queue is correct but slow. With assumed numbers: a full run takes 20 minutes, so the queue merges at most 60 / 20 = 3 pull requests an hour, or 24 in an 8-hour day. Twelve engineers merging two small pull requests a day need 24 slots. The queue is full, and one failure pushes work into tomorrow.

**Batching** tests several entries as one combined change. If a batch of 4 passes, all 4 merge after one run, so throughput becomes 4 × 3 = 12 an hour. **Speculative runs** start testing entry 2 on top of entry 1 before entry 1 finishes, and throw the run away if entry 1 fails. That trades CI machines for time.

### Bisecting a failed batch

When a batch fails, the queue finds the culprit with the binary search `git bisect` uses: test half the batch on `main`, then keep halving the half that fails. With the same assumptions, a batch of 4 needs at most log₂ 4 = 2 extra rounds (40 minutes) to find one bad entry, and a batch of 8 needs 3 (60 minutes).

If one pull request in 20 fails in the queue, a batch of 4 fails 1 − 0.95⁴ ≈ 19% of the time and a batch of 8 about 1 − 0.95⁸ ≈ 34%. For a team of Hoist's likely size I would start with batches of 4: less peak throughput, but a failure usually delays four changes by 40 minutes rather than eight by an hour.

Fix flaky tests before you add a queue. A test that fails at random fails batches at random, and the queue ejects innocent changes; see [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md). [Case study: a continuous integration system](../09-system-design-case-studies/17-continuous-integration-system.md) designs the system that runs all this.

| Gate | Catches textual conflicts | Catches semantic conflicts | Cost |
|---|---|---|---|
| CI on the branch only | No | No | Lowest |
| CI on a merge with the base as it was when the run started | Yes | Only with changes merged before the run | Low |
| "Branch must be up to date" plus CI | Yes | Yes, if nobody merges during the run | Rebase races on busy repositories |
| Merge queue, serial | Yes | Yes | One full run per merge limits throughput |
| Merge queue, batched with bisection | Yes | Yes | More CI machines; failed batches cost extra rounds |

## Hoist's pipeline as the base

Hoist has no merge queue. Its pipeline is what you would build one on. `.github/workflows/ci.yml` runs on `push` to `main` and on every `pull_request`, with three jobs that run side by side:

| Job | What it runs | Time limit |
|---|---|---|
| `ci` | `npm ci`, installs Chromium for Playwright, then `npm run ci` | 20 minutes |
| `build` | `npm run build`, then `npm run perf:budgets` (size budgets read from the build output) | 20 minutes |
| `e2e` | `npm run test:e2e` against `next dev`, with `HOIST_DB_PATH: data/ci.db`; uploads the Playwright report on failure | 60 minutes |

`npm run ci` in `package.json` is `npm run lint && npm run typecheck && npm test && npm run validate:content`, one command you can also run before you push.

The workflow has a **concurrency group**, a name that runs share:

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

With `cancel-in-progress: true`, a new run in the group cancels the one already running. For a pull request, `github.ref` is that pull request's own reference, so a new push cancels CI for the commit it replaced. Nobody needs that result, so this is pure saving.

On `main` it costs something. Every push to `main` shares `ci-refs/heads/main`, so if two merges land five minutes apart, the first one's run is cancelled. If the second then fails, you do not know whether the first commit was green, which is the result that tells you where to start looking. On a busy repository I would cancel only for pull requests, for example with `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`, and pay for more CI minutes on `main` in exchange for a result on every commit that reached it.

A queue would run all three jobs on each candidate, so the slowest job sets its pace, and the 60-minute limit on `e2e` would matter far more than today. A common answer is to keep the fast `ci` job as the pull-request gate and run the full set only in the queue.

## Stacked changes

Sometimes work needs several steps, each depending on the last, and you do not want to wait for step 1's review before starting step 2. **Stacked changes** are a series of small pull requests, each based on the one before it rather than on `main`:

```text
main
 └─ PR 1: schema, CHECK_TYPES, checker, registry line, tests   (base: main)
     └─ PR 2: document the check in content/README.md           (base: PR 1)
         └─ PR 3: first content that uses it                     (base: PR 2)
```

Reviewers see only PR 1's diff while you work on PR 2. When PR 1 merges, most hosts retarget PR 2 to `main`. If PR 1 was squash-merged, its original commits are not on `main`, so rebase PR 2 onto `main` before its diff shows only its own change again. The hard part is upkeep: a change requested on PR 1 means rebasing PR 2 and PR 3 on top of it, one `git rebase` per layer. Stacking tools, as command-line tools or as repository-host features, remember which branch sits on which, rebase the whole stack in one command, and keep one pull request per layer.

To review a stack well:

- **Authors** say where each layer sits ("2 of 3: documents the new check; depends on #1", which fits the [pull request template](../templates/pr-description.md)), keep every layer green on its own, and put refactors and behaviour changes in separate layers.
- **Reviewers** go bottom up, because a comment on layer 1 can change everything above it. They read each diff against its own base, not against `main`, and approve layers as they go so the bottom can merge early.

A stack deeper than four or five layers usually means the work was not cut well. If layer 5 rests on choices that review of layer 1 may change, you will redo it.

## Generated files

A **generated file** is written by a program, not a person. Hoist has an instructive one. Next.js cannot import a path computed at runtime, so `scripts/build-content-index.ts` walks `content/` and writes `lib/content/registry.generated.ts`, one static import per content module. Its first line reads `AUTO-GENERATED by scripts/build-content-index.ts. Do not edit by hand.` It lists 791 modules in 1,588 lines today. `predev` and `prebuild` in `package.json` regenerate it, and `DECISIONS.md` records that "The file is committed so lint, typecheck and tests work on a clean clone."

### Fail on stale, do not rewrite

A committed generated file goes **stale** when someone adds a module and forgets to regenerate. `scripts/validate-content.ts` has a `--check-registry` flag, and its argument parser turns it on whenever `CI` is set:

```ts
checkRegistry: argv.includes("--check-registry") || Boolean(process.env.CI),
```

GitHub Actions sets `CI` in every job, so the `ci` job reports "registry is stale; run `npm run content:index` and commit the result" instead of fixing it. On your machine, without `CI`, the same command rewrites the file and says so. Locally you want the fix. In CI, a rewrite would let the check pass on a file CI made while the committed file stayed wrong for the next person who clones.

One detail: the `build` job's `prebuild` step runs `build-content-index.ts`, which does rewrite, so `build` passes even with a stale registry. Only the validator in `npm run ci` catches it. Keep it in the gate if you ever split that job.

`lib/content/registry-sync.ts` judges staleness by the list of modules the file declares, not its exact text, and writes through a temporary file and a rename so two runs at once never leave half a file. `DECISIONS.md` records both under "Registry writes are atomic and judged by content".

### The merge conflicts each choice creates

The registry numbers its imports `m0` to `m790` in the order a sorted walk of `content/` finds them (`lib/content/discover.ts`). Adding one module near the start renumbers every later import, so the diff touches almost every line after it. Two pull requests that each add one module both rewrite large overlapping parts of the file, and Git reports a textual conflict though the real changes do not overlap. Never merge such a file by hand: take either side, run `npm run content:index`, and commit what it writes.

| Choice | Examples in Hoist | Clean clone type-checks | Merge conflicts | Stale risk |
|---|---|---|---|---|
| Commit the generated file | `lib/content/registry.generated.ts` | Yes | Frequent; resolve by regenerating | Caught by `--check-registry` in CI |
| Generate during the build, ignore in Git | `public/search-index.json`, `public/sw.js`, `public/sandbox/` (all in `.gitignore`) | Yes, nothing type-checks them | None in the file | None; always rebuilt |

The registry is committed because type checking needs it before any build step. The others are ignored because nothing reads them until `predev`, `prebuild`, `pretest` or `pretest:e2e` has run the generators. For any new generated file, ask: does a check need it before the generator could have run?

## Monorepos

A **monorepo** is one repository holding several projects that could live apart. A **polyrepo** gives each its own repository. Hoist is a small monorepo:

| Folder | What it is |
|---|---|
| `app/` | Next.js routes and pages |
| `components/` | React components |
| `lib/` | Libraries: checker, runner, content loading, progress sync, auth, billing and more |
| `content/` | Tracks, lessons, projects, challenges, glossary and cheat sheets, as typed modules |
| `scripts/` | Build, validation, migration and performance tools |
| `tests/` | Unit tests (Vitest) and end-to-end tests (Playwright) |
| `docs/` | This handbook |

It has one `package.json`, one lockfile and no workspace tool. The benefit shows when a change crosses folders: a new check type touches `lib/content/schemas.ts`, `lib/checker/`, `content/README.md` and content, and CI tests it against the whole tree. In a polyrepo, the content repository would wait for a checker release and then upgrade. *Why Google Stores Billions of Lines of Code in a Single Repository* by Rachel Potvin and Josh Levenberg describes one of the largest monorepos and the tooling it needs.

| Concern | Monorepo | Polyrepo |
|---|---|---|
| A change across projects | One pull request, tested together | One per repository, released in order |
| Dependency versions | Usually one of each, for everyone | Each repository picks; versions drift |
| Breaking an internal API | You fix every caller in the same change | Callers upgrade when they choose, or never |
| CI cost | Grows with the repository unless you run only what changed | Small per repository |
| Access control | Coarser; needs code owners and path rules | Natural: one repository, one set of people |
| Tooling needed at scale | Affected-only builds, caching, code owners, merge queue | Release automation, version tracking across repositories |

A monorepo trades "coordinate releases between repositories" for "keep one large build fast". For Hoist, where content and checker change together every week, it is clearly right.

## Affected-only builds and tests

An **affected-only** build runs only the work a change could have influenced. It needs the **dependency graph**: which files import which. If `lib/checker/checks/value.ts` changes, every file that imports it, directly or indirectly, is affected, and so are their tests. If only `docs/` changes, no app test is affected; `tsconfig.json` even lists `docs` in `exclude`. Monorepo build tools read the graph from imports or from build files you write, and walk it backwards from the changed files. The finer the graph, the less they rerun.

A **build cache** reuses a task's earlier output when its inputs (source, configuration, tool versions) hash to the same key, even across machines. It is only safe for **hermetic** tasks, whose output depends on declared inputs alone. A test that reads the clock or the network is not hermetic, and caching it hides failures. Hoist caches only npm downloads, through `actions/setup-node` with `cache: npm` ([Cache and parallelise](02-ci-cd-and-release-discipline.md#cache-and-parallelise)).

### `--only` as a content-scoped example

The content validator has a hand-steered version of the idea. `npm run validate:content -- --only tracks/the-dom/lessons,glossary` limits reporting, and the slow execution pass that runs solutions in headless Chromium, to content whose path starts with a prefix. `lib/content/scope.ts` is careful about what it gives up:

- The whole tree still loads, so references resolve against everyone's work.
- A missing reference to a file outside the scope becomes a warning labelled "(outside --only scope)", because, in the file's own words, "somebody else may be writing that file right now".
- Errors that belong to no content file, such as the stale registry, are always reported, and the exit code counts only in-scope errors.

`PROGRESS.md` records a full-tree run whose execution pass took 232.5 seconds. If content were spread evenly over the 11 tracks, an estimate, one track would take about 232.5 / 11 ≈ 21 seconds. Ten runs an hour becomes about 4 minutes of waiting instead of 39. But the author picks the scope, not a graph. A checker change can break content anywhere and `--only` will not say so, which is why the `ci` job still runs the whole tree.

## Code ownership and review routing

**Code ownership** names a person or team responsible for each part of the repository. A **code-owners file** lists path patterns and the owners whose approval each needs; most repository hosts can request those reviews automatically and block merging without them. Hoist has none (`.github/` holds only `workflows/`). A first version might look like this; the syntax depends on the host.

*Illustrative sketch, not a file in the repository.*

```text
# Path pattern            Required reviewers
/content/                 @content-reviewers
/lib/content/             @content-tooling
/lib/checker/             @checker-owners
/lib/runner/              @sandbox-owners @security-reviewers
/lib/progress/            @sync-owners
/drizzle/                 @sync-owners
/.github/workflows/       @platform
/docs/                    @handbook-editors
```

Content and app reviewers are split because they check different things. A content reviewer asks whether a lesson teaches clearly and a challenge fits its track. An app reviewer asks whether a change to `lib/runner/` weakens the sandbox. Neither should wait on the other.

Keep it light. Require owners only where mistakes are expensive, such as the sandbox, migrations and the CI workflow; three required teams per change rebuilds the slow integration you were removing. Give every entry an active owner, because a path owned by a team that no longer exists blocks merges. And loosen ownership of files everyone touches, like a track's `track.ts`, when CI checks them. [Ownership and judgment](../06-people/05-ownership-and-judgment.md) covers the human side.

## Versioning inside a monorepo

You can give everything **one version**, so every project is always at the same commit, or give each package **independent versions** and publish them separately. Independent versions are for packages people outside the repository depend on. Inside one repository they bring back polyrepo coordination without polyrepo isolation. Hoist has one version: `package.json` says `"version": "0.1.0"` and `"private": true`.

Versions still matter wherever two copies of the code can run at once, and Hoist versions each such boundary:

- **The sandbox protocol.** `PROTOCOL_VERSION` is `1` in `lib/runner/types.ts`. A dependency-free copy in `lib/runner/constants.ts` keeps Zod out of the sandbox bundle, and `tests/unit/runner-sandbox-parts.test.ts` checks the two are equal: a small contract between two parts of one repository.
- **The service worker.** `scripts/build-sw.ts` stamps each build with a version made from the build time.
- **The database.** Migrations in `drizzle/` are numbered, from `0000_init.sql` to `0002_code_deletions.sql`.

A monorepo lets you change both sides of a call in one commit only when both sides deploy together. Open tabs, queued offline events and cached sandbox bundles cross deploys, so they still need [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) and [Zero-downtime migrations and progressive rollouts](07-zero-downtime-migrations-and-progressive-rollouts.md). Third-party versions are in [Dependency management and upgrades](03-dependency-management.md).

## Many contributors at once

Hoist was built by many contributors, mostly AI agents, working in one tree at once, so its records show integration at high speed. `DECISIONS.md`, under "Curriculum expansion — a third project and 15 more challenges per track (2026-10-15)", says:

> Seven agents wrote in parallel with strict file ownership: two for challenges (tracks 1 to 5 and 6 to 10), three for projects (tracks 1 to 4, 5 to 7, 8 to 10). None edited an existing lesson, project or challenge, PROGRESS.md or DECISIONS.md; each appended one slug to its tracks' `track.ts` and validated its own scope with `--only`. The orchestrator bumped the counts, ran the full tree, and merged the reports here.

That is most of this chapter in one paragraph:

- **Strict file ownership** prevented textual conflicts: each writer owned new files only.
- **Shared files were cut to one-line appends** to `track.ts`, so any conflict stayed trivial.
- **Hotspot files had one writer.** Only the orchestrator touched `PROGRESS.md` and `DECISIONS.md`, a single serial point, like a merge queue.
- **Each writer ran a scoped check** (`--only`), and **the full check ran once on the combined result**, which is what catches semantic conflicts like the duplicate ids above.

The hotspot rule was learned the hard way. Under "Milestone 12 — handover" the same file records: "About 40 agents appended to `PROGRESS.md` and this file at once and some appends were lost." The missing sections were rebuilt later from agents' reports, `PROGRESS.md` and the content files. Appending looks safe because nobody removes anything. But when many writers each read, add to and save one file, a writer who saves second can overwrite the first one's addition. That is a **lost update**, the race [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) covers for databases. For human teams the lesson is the same: split concurrent work by file, keep shared registration points append-only or generated, and give each hotspot file one writer.

## Key takeaways

- Integration debt grows with every hour a branch lives apart from `main`; long-lived branches hide it until merge time, when it is most expensive to pay.
- Trunk-based development keeps branches to a day or two by cutting work into mergeable pieces, hiding unfinished work behind flags, branch by abstraction or code nothing reaches, and releasing from `main`.
- Two pull requests can each pass CI and break `main` together; a merge queue tests each change against `main` plus everything ahead of it, and batching with bisection keeps it fast.
- Commit a generated file only when checks need it before any build step, resolve its conflicts by regenerating, and make CI fail on a stale copy instead of rewriting it, as Hoist's `--check-registry` does.
- A monorepo makes cross-cutting changes atomic, but stays fast only with affected-only builds, caching, code owners and strict ownership of shared files.

## Try it

Describe two Hoist pull requests that would each pass CI but break `main` together. One suggestion: pull request A renames a check type, for example `noHardcode`, in `lib/content/schemas.ts`, `CHECK_TYPES`, the registry in `lib/checker/run.ts` and every content file that uses it. Pull request B, opened before A merged, adds a new lesson exercise with a `noHardcode` check (`type: "noHardcode"`). It has to be a lesson or a project step: `ChallengeSchema` in `lib/content/schemas.ts` gives challenges visible and hidden tests, not checks.

For each, write one sentence on why its own CI passes. Then answer three questions, naming the exact command or job that fails, or saying why nothing does:

1. With pull-request CI alone, as `.github/workflows/ci.yml` runs it today, does merge order matter, and which step of which job first reports the break on the push to `main`? Hint: content modules are TypeScript files that `tsconfig.json` includes.
2. Which step of `npm run validate:content` would also report it, and with what kind of message?
3. With a merge queue, which pull request is ejected, and what does its author see?

Finish with one process change that would make this conflict less likely in the first place. Allow about 45 minutes.

## Senior signals

- They split a large feature into pull requests that each merge within a day or two, and can say for each one what keeps it from changing behaviour before it is ready.
- When `main` breaks after two green merges, they look for a semantic conflict between them before blaming either change, and they propose the gate that would have caught it.
- They decide whether to commit a generated file by asking what needs it before the generator runs, and they make CI fail on a stale copy rather than quietly fix it.

---

Next: [Infrastructure as code for app teams](10-infrastructure-as-code.md)
