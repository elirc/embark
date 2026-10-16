# Exercise 17: Design the content release pipeline

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md)
> **Summary:** Design how new and changed content is validated, built and delivered to every learner, including offline devices and learners in the middle of a project.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for shipping content changes safely when Hoist has ten times today's content. The doc must say how long validation takes and why, how a changed lesson reaches every learner (including a laptop that has been offline for a week), what happens to a learner whose saved project points at a step that no longer exists, and how you undo a bad change in minutes.

## Background

Hoist's content is code, not database rows. Each lesson, project, challenge and glossary term is a typed TypeScript module under `content/`. `scripts/build-content-index.ts` writes `lib/content/registry.generated.ts`, a file with one static import per module (about 1,580 lines today). A **registry** here means one generated list that every page and tool reads to find the content, as [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md) explains.

`npm run validate:content` (`scripts/validate-content.ts`) runs five passes: layout and registry, schemas, references, standards, and execution. The execution pass runs every solution, wrong example, project step and challenge test in headless Chromium (a real browser with no window) through Playwright (a library that drives a browser from a script), on the `/dev/check` harness page (`lib/content/execution.ts`, `lib/content/playwright-host.ts`). It opens 4 browser pages at once by default (`HOIST_VALIDATE_CONCURRENCY`), and each operation times out after 60 seconds. The `--only` flag (`lib/content/scope.ts`) limits reporting and execution to items under some path prefixes, but still loads the whole tree so references resolve.

The numbers you will build on:

| Fact | Value | Source |
|---|---|---|
| Curriculum | 11 tracks, 91 lessons, 39 projects, 300 challenges, 340 glossary terms | `PROGRESS.md`, "Curriculum expansion", Verification |
| Full execution pass | 232.5 s at 4 pages on today's curriculum; about 5 and 13 minutes at 2 pages on a busy shared server, back when there were 29 projects and 150 challenges | `PROGRESS.md`, "Curriculum expansion" and Milestone 10 |
| Production build | 910 static pages in 115 s (dev harness pages included) | `PROGRESS.md`, "Full end-to-end run" |
| CI | `npm run ci` runs lint, typecheck, unit tests and `validate:content` in one job | `package.json`, `.github/workflows/ci.yml` |

Three more facts shape the design:

- **The service worker never swaps itself in.** `DECISIONS.md` ("No automatic `skipWaiting`") says swapping workers under an open lesson could mix chunk versions. A new worker waits until the learner presses Reload on "A new version of Hoist is ready" (`components/offline/OfflineUi.tsx`). The cache version is the build time (`scripts/build-sw.ts`), and the new worker deletes every older cache when it activates, so each deploy empties the offline cache on every device.
- **Saved code stores a step.** The `saved_code` table (`lib/db/schema.ts`) is keyed by user, scope and scope id, and has a `step_id` column. If that id is not in the project any more, the workspace opens step 1 (`restoredIndex` in `components/workspace/ProjectWorkspace.tsx`). The project overview does something else: `nextStepIndex` in `lib/content/queries.ts` jumps to the first unfinished practice step once the learner has passed any task in that project (before that, it also picks step 1). So today, renaming a step can make the two screens disagree.
- **Completions are keyed by id.** A task completion is stored under the key `task:<slug>/<taskId>` (`itemKey` in `lib/progress/store.ts`). Renaming a task id silently takes away the learner's tick.

## Constraints

- State a time limit for validation at 10 times today's content, and meet it on paper with arithmetic. Two levers are allowed: running in parallel, and skipping items that have not changed.
- Define "unchanged" exactly. An item is unchanged only if a hash of everything that can change its result equals the hash from a run that passed. That includes the item's own files and the **runner version**: a hash of what executes the content (the sandbox bundle `public/sandbox/runtime.js`, `lib/checker`, `lib/content/execution.ts`, and the Chromium and Playwright versions).
- A bad content change must be revertible within a stated number of minutes, measured from the decision to revert.
- A learner whose saved code names a removed or renamed step must land on a sensible step, and the overview and the workspace must agree on which one.
- An offline device must converge: when it reconnects, it ends up on the current content, and its queued saves and completions still count.
- Keep the "no automatic `skipWaiting`" rule unless your doc argues for changing it.

## Steps

1. **Requirements and estimates.** Write the functional and non-functional requirements, then the estimates, with the arithmetic shown. Here is a start; redo it with your own measurements.

   Spread the 232.5 s pass over the 430 lessons, projects and challenges (glossary examples are short, so ignore them for now). That is 232.5 × 4 = 930 page-seconds, or about 2.2 page-seconds per item. At 10 times the content: 4,300 × 2.2 ≈ 9,460 page-seconds. On one machine with 4 pages, that is 9,460 / 4 ≈ 2,365 s, about 39 minutes. Suppose the limit is 10 minutes and each machine spends about 60 seconds starting a server and a browser (an assumption; time it). Each machine then has 540 s of working time, and with 4 pages it covers 4 × 540 = 2,160 page-seconds. A full run needs ⌈9,460 / 2,160⌉ = 5 machines.

   Now the common case: an author edits 3 lessons. With a cache, execution is 3 × 2.2 ≈ 7 page-seconds, so start-up dominates and one machine is enough. Estimate how often a full run happens (every runner change, every Chromium upgrade) and how often a cached run happens. Do the same for the build: 910 pages in 115 s is about 0.13 s per page, so about 9,100 pages could take about 1,150 s, nearly 20 minutes, if build time grows in a straight line. Say whether you believe that, and how you would check.

2. **Design the validation pipeline.** Draw it as stages: the static passes (cheap, always over the whole tree), then **sharding** (splitting the execution work into groups that run on separate machines), then a **fan-in** (one step that waits for every shard and combines their results). Give each item a cache key.

   *Illustrative sketch, not code from the repository.*

   ```ts
   declare function sha256(...parts: string[]): string;

   // itemFiles: the contents of every file under the item's folder, in sorted path order.
   function cacheKey(itemFiles: string[], runnerVersion: string): string {
     return sha256(runnerVersion, ...itemFiles);
   }
   ```

   Then answer the hard questions. Which inputs does an item's result depend on outside its own folder? A project step starts from the previous step's `filesAfter`, so a project is one unit, not one unit per step. Glossary terms and links are checked by the reference pass, which reads the whole tree: why is it safe to skip an unchanged item in execution but not in references? Where is the cache stored, who may write to it, and what stops the result of a failed or cancelled run from being saved? How do you split items so that one slow project does not hold up the fan-in? Compare at least three ways to split in a table: by track, round-robin by item, and by measured cost from the last run.

3. **Design delivery.** The build produces an **artifact**: one immutable bundle of HTML, chunks and data, named by a version. Describe how it reaches a **CDN** (content delivery network: servers near learners that keep copies of files). [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) explains why files under `/_next/static/` need no invalidation: their names contain a content hash. HTML at fixed URLs such as `/lessons/first-steps/printing` does need it. Compare purging everything on each release with purging only the URLs whose content hash changed. Then decide whether all of about 9,100 pages should still be prerendered, or whether some (challenges, for example) should render on first request and then stay cached. Say what each option costs in build time, CDN traffic just after a release, and offline behaviour.

4. **Design the client update flow.** Trace a content release from the CDN to an open tab, a closed tab and a device that is offline. Today every deploy empties every device's offline cache when the new worker activates. At ten times the content and several content releases a week, is that still right? One option is two versions: one for the app shell (code), one for content. State what you choose and what it would take to keep "a lesson already opened works offline" true across a release.

5. **Write the versioning and compatibility rules.** These are rules the pipeline enforces, not advice. For example:
   - An id (lesson, step, task, exercise, challenge) never changes meaning once released.
   - Removing or renaming a step or task needs an entry in an **alias map**: a list from each old id to its new id, or to "removed, go to step N".
   - The pipeline compares the new set of ids with the last released set, and fails the release if an id disappears without an alias.

   Then say where aliases are applied. An offline device can upload an old `stepId` days after the release, and `lib/progress/merge.ts` keeps the `stepId` of the newer copy. So a one-time database migration is not enough. Resolve aliases when the content is read, in one function that both the overview and the workspace call. Do the same for task completion keys.

6. **Design rollback.** A revert target of a few minutes rules out rebuilding (step 1 estimated nearly 20 minutes). Describe how you keep the last good artifacts and switch back to one, what you purge, and what the service worker sees. To a device, a rollback is just another new version. Then answer the forward case: learners saved code against new step ids during the bad release. What does the old content do with ids it has never seen?

7. **List failure modes.** Make a table with the failure, how you detect it, the effect on learners, and the response. Include at least: a shard that never reports back, a cache entry written by a broken runner, a CDN edge that serves new HTML naming chunks it cannot find yet, a release that removes a step without an alias, and a device that was offline across two releases.

8. **Name your trade-off.** End with one paragraph that says what you chose for Hoist and what you gave up. If you want a starting position to argue against: keep prerendering lessons and projects, render challenges on demand, cache validation results by content hash plus runner version, purge only changed URLs, and keep a single cache version until measurements show learners losing offline lessons.

## Acceptance criteria

- [ ] The doc follows the system design doc template, with estimates that show their arithmetic and mark every assumption.
- [ ] A validation time limit at 10 times the content is stated and met on paper, for a full run and for a typical small change.
- [ ] "Unchanged" is defined as a hash of named inputs, including the runner version, and the doc explains why that definition is safe.
- [ ] The shard, cache and fan-in design says what happens when a shard fails, and includes a comparison table of sharding strategies.
- [ ] Delivery covers hashed assets, HTML invalidation and the prerender decision, each with a cost.
- [ ] The client update flow covers an open tab, a closed tab and an offline device, and keeps or explicitly changes the `skipWaiting` rule.
- [ ] Compatibility rules are written as checks the pipeline runs, and aliases are resolved at read time in one place.
- [ ] Rollback has a time target in minutes and handles data written during the bad release.
- [ ] The failure-mode table has at least five rows.

## Stretch goals

- **Staged content rollout.** Release a content change to 5% of learners first. A learner's group must be stable across devices, so decide what to hash: the account id, and for guests the device. Explain how a static page at a fixed URL can differ by group without making the CDN cache useless (for example, a versioned path, or a routing rule at the edge). Say what you watch before going to 100%, and what happens to a learner who moves between groups halfway through a project.
- Prototype the cache key and the id check as a script that reads the content tree and the last release's id list. Show it failing on a renamed step.
- Measure the real cost per item from one validation run, find the 10 slowest items, and redo your shard estimate with them.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates | Numbers without arithmetic | Arithmetic shown from the real figures | Per-item cost measured, start-up cost included, and the estimate checked against a real run |
| Validation at scale | "Run it in parallel" | Shards, a cache key and a fan-in | "Unchanged" is shown to be safe, failed runs never fill the cache, and slow items are balanced across shards |
| Delivery and caching | Purge everything, cost unstated | Hashed assets and HTML handled separately | Prerender or on-demand decided per page type, with build time, CDN load and offline costs |
| Client compatibility | Ids may change freely | Alias map for renamed steps | Rules enforced by the pipeline, aliases resolved at read time, overview and workspace agree, late uploads of old ids handled |
| Rollback | "Revert the commit and rebuild" | Switch to a stored artifact | Time target met, data written during the bad release handled, the service worker's view explained |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Which input to your cache key was the easiest to forget, and what would have gone wrong without it?
2. Your design keeps or changes the rule that every deploy empties the offline cache. What evidence would make you reverse that choice?
3. An author asks to rename a project step "because the old name was confusing". Walk through everything that happens, from their pull request to a learner who was offline on that step.
4. Which part of this pipeline would you build first, and which part could wait until the content really is ten times larger?

Back to the [practice set](README.md). Related chapters: [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md). Back to the [Hoist engineering handbook](../README.md).
