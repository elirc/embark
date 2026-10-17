# Workflow and job orchestration

> **Reading time:** 18 minutes
> **Prerequisites:** [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Consistency and coordination](06-consistency-and-coordination.md), [Resilience patterns](09-resilience-patterns.md), [Consensus and replication in practice](14-consensus-and-replication-in-practice.md)
> **Summary:** How to make multi-step work finish, and finish once in effect: schedulers and their edge cases, DAGs and critical paths, per-step retries and heartbeats, effectively-once steps, durable execution and fan-out/fan-in, with Hoist's build and validator as examples.

Running one step is easy. You call a function, it returns or it throws, and you know which. Once work has several steps, that clarity goes away. A process dies after step 3 of 5. Was step 3 finished? Was its result saved? Is it safe to run step 3 again, or will that send a second email or delete the wrong files? The hard part of multi-step work is not running steps. It is knowing which steps finished, retrying the right ones, and never doing a harmful one twice.

This chapter builds on [Asynchronous work](05-asynchronous-work.md) (queues, the outbox, scheduled jobs), [Consistency and coordination](06-consistency-and-coordination.md) (sagas and leases) and [Event-driven architecture](08-event-driven-architecture.md#ordering-partitions-and-the-exactly-once-myth) (why "exactly once" ends at a platform's edge). Its question is the next one: how do you run a sequence of steps so that it always finishes, and finishes once?

Hoist has two multi-step jobs today, both run on a developer's machine or in CI: the build, a chain of npm scripts, and the content validator, which fans thousands of checks out to browser pages. Both already show the patterns this chapter teaches.

## Jobs, pipelines and workflows

Three words get used loosely. Use them precisely.

- A **job** is one unit of work that runs to completion on its own: "delete expired sessions", "bundle the sandbox runtime".
- A **pipeline** is a fixed sequence or graph of jobs where each consumes what earlier ones produced, usually run as a batch. Hoist's build is a pipeline.
- A **workflow** is a multi-step process whose state must survive failures, and which often waits: for a timer, another system or a person. "Delete this learner's account everywhere" is a workflow.

There are two ways to connect steps. In **choreography**, no one is in charge: each service listens for events and reacts. The certificate service hears "track completed" and issues a certificate; the mail service hears "certificate issued" and sends an email. In **orchestration**, one coordinator, the **orchestrator**, knows the whole sequence and tells each step when to run.

| | Choreography | Orchestration |
|---|---|---|
| Who knows the whole flow | Nobody; it emerges from subscriptions | The orchestrator, in one place |
| Answering "where is job 42?" | Reconstruct it from several services' logs | Read one record |
| Adding a step | Add a subscriber; nobody else changes | Change the orchestrator |
| Failure in the middle | Each service retries its own part; nobody notices a stalled chain unless you build a check | The orchestrator sees the failure and retries, waits or compensates |
| Coupling | Services depend on event shapes | Services depend on the orchestrator's calls |
| Fits | Independent reactions, such as analytics or cache warming | Sequences that must complete, have an order, or need undoing |

Hoist's sync already uses orchestration in miniature. `applySync` in `lib/progress/server.ts` saves the progress, then calls its `afterWrite` hook, which `app/api/progress/sync/route.ts` sets to `maybeIssueCertificates`. One function decides the order. Choose orchestration when the steps must all happen, and choreography only when each reaction is optional.

## Schedulers

A **scheduler** starts jobs because time has passed rather than because a request arrived. Hoist has none; [chapter 5](05-asynchronous-work.md#scheduled-jobs) explains why lazy cleanup inside requests is enough for now. The first will probably run the evening reminders from [case 2 of the case studies](12-case-studies.md#case-2-streak-and-daily-goal-reminders). It has four edge cases to get right.

### Cron semantics

Most schedulers accept **cron expressions**: five fields for minute, hour, day of month, month and day of week. They hide traps.

- `*/15 * * * *` means "at minutes 0, 15, 30 and 45", not "every 15 minutes from when I started".
- In classic cron, when both day of month and day of week are restricted, the job runs when **either** matches. `0 9 1 * 1` runs on the first of the month and on every Monday.
- The expression is read in the scheduler's time zone, often the server's. Move the server to another region and every job moves.

### Missed runs

The scheduler was down from 18:00 to 20:00. What happens to the 19:00 run? It depends on the job.

| Policy | Behaviour | Fits |
|---|---|---|
| Skip | Forget missed runs; wait for the next one | Reminders: one two hours late is worse than none, as case 2 decides |
| Run once | One catch-up run, however many were missed | Cleanup: one run removes everything that has expired |
| Catch up each | Every missed run, each for its own period | Rollups such as "count completions for day D" |

The third policy needs each run to be named by the period it covers, not by when it starts. "Summarise yesterday", run late on Wednesday, summarises Tuesday, and Monday is lost. "Summarise 2026-10-14" means the same day whenever it runs.

### Overlapping runs

A job scheduled every five minutes takes seven, so two copies run at once. Schedulers usually offer three choices, which Kubernetes CronJob, for example, names Allow, Forbid and Replace: start the new run anyway, skip it, or stop the old run and start the new one. Forbid is the safe default for anything that writes. Whatever you choose, alert when a run takes longer than its interval: that is a capacity problem, not a scheduling one.

### Time zones and daylight saving

Some local times do not exist and some happen twice. In `America/New_York`, clocks jump from 02:00 to 03:00 on Sunday 8 March 2026, so a job at `30 2 * * *` has no 02:30 that day. On Sunday 1 November 2026 they fall back from 02:00 to 01:00, so `30 1 * * *` sees 01:30 twice. Schedulers differ: some run the skipped job after the jump, some skip it, some run a repeated hour's job twice. Avoid the question. Run infrastructure jobs in UTC, and compute per-learner local times from the time zone database when you schedule each one, as [case 2's deep dive](12-case-studies.md#deep-dive-scheduling-in-each-learners-time-zone) does. [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers the rules.

### One scheduler at a time

Run the scheduler on two servers and every job fires twice. You need one **leader**: the one instance allowed to start jobs. [Consensus and replication in practice](14-consensus-and-replication-in-practice.md#where-hoist-meets-consensus) recommends borrowing leadership from the database rather than building it, and [chapter 6's lease with a fencing token](06-consistency-and-coordination.md#locks-leases-and-fencing-tokens) is the tool: the scheduler holds a lease row and stamps its token on every job it starts, so a paused old leader cannot start a duplicate. Still design each job to survive running twice. A lease reduces duplicates; it does not remove them.

## DAGs and the critical path

When steps depend on each other's outputs, they form a **DAG**, a directed acyclic graph: each step is a node, each "B needs A's output" is an edge, and no chain of edges loops back. **Serial time** is the sum of every step's time. **Critical-path time** is the length of the longest chain of dependent steps: the least you can pay, however much runs in parallel.

Hoist's build is a DAG flattened into a line. In `package.json`, `prebuild` runs `build-content-index`, `build-search-index`, `build-sandbox` and `build-sw` in sequence, joined with `&&`; `build` runs `next build`; `postbuild` runs `compile-hints`. `predev` runs the same four scripts before `next dev`. To find the real edges, list what each script reads and writes.

| Step | Reads | Writes | Time |
|---|---|---|---|
| `build-content-index` | Every module under `content/` (`discoverContent`) | `lib/content/registry.generated.ts`, only if stale | 4 s |
| `build-search-index` | `registry.generated.ts` and every module it imports, `content/studio`, `lib/practice/metadata` | `public/search-index.json` | 12 s |
| `build-sandbox` | `lib/runner/sandbox/runtime.ts` and its imports | `public/sandbox/runtime.js` | 5 s |
| `build-sw` | `lib/offline/sw.ts`, `lib/offline/caching.ts` | `public/sw.js` | 4 s |
| `next build` | `app/`, `lib/` (including `registry.generated.ts`), `content/` | `.next/` | 240 s (assumed) |
| `compile-hints` | `.next/static/chunks` | The same chunks | 3 s |

The times were measured on 2026-10-16 on a Windows laptop shared with other work, without writing any output. Starting a `tsx` process took 3.4 to 4.3 s, so each row is about 4 s of start-up plus the work: 0.1 s for the content index, 8 s for the search index (mostly importing 791 content modules), and under 1 s for each bundle. `compile-hints` was timed in its read-only `--check` mode. `next build` was not run in this shared tree: PROGRESS.md records one on 2026-10-02 that compiled in 84 s and type-checked in 119 s, and the 240 s adds an assumed 37 s for generating 713 pages. Measure your own machine before trusting these.

Now mark the edges.

- **Real:** content index → search index, because `build-search-index.ts` imports `registry.generated.ts`. Content index → `next build`, because `lib/content/loader.ts` imports the same file. `next build` → `compile-hints`, which edits the chunks the build wrote.
- **Incidental:** everything else. The two bundles read none of the other outputs, and `next build` reads neither bundle. The browser fetches the search index at run time; the build never reads it.
- **Serve-time:** the service worker precaches `/sandbox/runtime.js` by URL when a browser installs it (`lib/offline/sw.ts`). Both files must ship together, but neither must be built first.

The arithmetic:

- Serial: 4 + 12 + 5 + 4 + 240 + 3 = 268 s.
- Critical path: content index → `next build` → `compile-hints` = 4 + 240 + 3 = 247 s. The other branch, content index → search index, takes 16 s.
- Saving from perfect parallelism: 21 s, about 8%.

For `npm run build`, a parallel graph is not worth the complexity: the critical path is almost all `next build`. For `predev`, serial time is 4 + 12 + 5 + 4 = 25 s and the critical path is 4 + 12 = 16 s, a 36% saving on every dev start. But about 16 s of the 25 is four process start-ups. Doing all four scripts' work in one process took 12.1 to 12.9 s in the timing runs, which beats perfect parallelism with no concurrency at all.

That is the general lesson. Before parallelising a DAG, separate each step's fixed overhead from its work. When overhead dominates, merge steps. When one step dominates, speed up that step or accept it.

## Per-step retries, timeouts and heartbeats

A workflow should not have one retry policy; it should have one per step, because steps fail in different ways. [Resilience patterns](09-resilience-patterns.md#which-failures-to-retry) covers backoff, jitter and which failures to retry. In a workflow, each step needs four settings:

1. **Retry policy:** how many attempts, and how long to wait between them.
2. **Non-retryable errors:** failures that will repeat every time. Retrying them wastes time and hides the problem.
3. **Timeout:** how long one attempt may take.
4. **Heartbeat interval:** for long steps, how often the worker must report that it is alive.

Hoist's validator already sorts its errors into kinds, which is the hard part of the second setting. In `lib/content/execution.ts`, an ordinary failure in one item, such as a solution that fails its checks, becomes one issue for that item, and the run continues. A `HostUnavailableError`, raised by `lib/content/playwright-host.ts` when no browser or dev server can start, means every later item will fail the same way. The limiter records it as `fatal`, waiting operations fail fast, and the pass reports one issue, "the execution pass could not run", not 3,752. When the cause is shared, stop the whole workflow once.

### Heartbeats

A timeout says an attempt took too long. It cannot say whether a 20-minute step is progressing or stuck. A **heartbeat** is a small, regular signal from the worker, such as "still working, at item 1,200", recorded by the coordinator. If none arrives within the heartbeat timeout, the coordinator treats the worker as dead and hands the step to another. A step can then run for hours while a stuck worker is still caught within a minute. A heartbeat that carries progress is also a cheap checkpoint: the next worker can start at item 1,200.

The validator shows why a timeout alone is not enough. Each host operation has a 60-second limit (`opTimeout` in `playwright-host.ts`). When it fires, the call rejects and the page returns to the pool. The timeout ends the wait, not the work: whatever the page was evaluating may still be running when the next operation arrives. The runner's own limits usually stop learner code first, so this rarely matters, but it is the stuck-worker shape: replace an unresponsive worker (close the page, open a fresh one) rather than reuse it.

### Parking poison steps

A **poison step** fails on every attempt, like chapter 5's poison messages. After its last attempt, **park** it: move it to a parked state with its inputs and last error, alert a person, and let unrelated work continue. The validator's version is its issue list: an item that "could not run" is recorded with its file and position, other items still run, and the exit code reports the failure at the end.

## Effectively-once steps

Chapter 5 defined **effectively once**: a step may run more than once, but its effect happens once. In a workflow, three habits give you that.

**Checkpoint after each step.** Record "step 3 done" durably before starting step 4, so a restart skips finished steps. Chapter 6's `continueDeletion` sketch does this with its `done` list.

**Use deterministic step ids.** Build each step's id from what it is, not when it ran: `delete-account:<user id>:objects`, not a random id per attempt. A retry then maps to the same record, and the id can be an outside service's idempotency key.

**Close the gap between doing and recording.** There is always a moment after a step's effect and before its checkpoint. A crash there makes the coordinator run the step again. You cannot remove that moment, only make the second run harmless.

| Approach | How | Example |
|---|---|---|
| Same transaction | Do the effect and write the checkpoint in one database transaction | Updating rows and the job's state in the same SQLite file |
| Idempotent effect | Make running the effect twice leave the same result | Deleting a file that is already gone succeeds |
| Judge by result | Before acting, check whether the result already exists | `syncRegistry` and `compile-hints` |

`syncRegistry` in `lib/content/registry-sync.ts` is the clearest Hoist case. Its header explains the need: `content:index` runs may overlap, because an author's `validate:content` and the dev server's `predev` both call it. DECISIONS.md, "Registry writes are atomic and judged by content", records two answers.

- **Atomic write.** `writeFileAtomic` writes to a temp file in the same folder, then renames it over the target. A rename within one folder replaces the file in one step, so a reader sees the old file or the new one, never half. If the rename fails (on Windows another writer may hold the file), it retries once, then accepts a file that already says what it meant to write.
- **Staleness judged by content.** It compares the modules the existing file declares (`registryEntries`) with the modules on disk (`sameEntries`), not modification times or exact text. A reformatted registry counts as current; a truncated one does not parse and is rewritten.

So the step is safe to run twice, concurrently, or again after a crash at any point. `compile-hints` does the same in a smaller way: `withCompileHint` leaves a chunk alone if it already starts with the hint. Compare `build-sw`, whose version is `Date.now().toString(36)`: every run writes a different file. Rerunning it is correct, but each rerun is a new worker version, and browsers delete the old caches when it activates. A step can be safe to repeat and still not free to repeat.

## Durable execution

The checkpointing above is hand-written. A **durable execution engine** does it for you. You write the workflow as ordinary code that calls steps, and the engine records each step's result in a durable history. If the worker dies, another runs the same code from the beginning, and for each step with a recorded result the engine returns that result instead of running the step. Execution catches up to the first unrecorded step and continues. This is called **replay**. Temporal and Azure Durable Functions work this way; cloud state-machine services such as AWS Step Functions give similar durability with the workflow written as a definition rather than code.

*Illustrative sketch. The `WorkflowContext` interface is invented for teaching and is not any real engine's API.*

```ts
interface WorkflowContext {
  step<T>(name: string, fn: () => Promise<T>): Promise<T>; // runs once; replays from history
  sleep(ms: number): Promise<void>; // a durable timer, not setTimeout
  now(): number; // the time recorded in history, not Date.now()
}

async function deleteAccount(ctx: WorkflowContext, userId: string) {
  const names = await ctx.step("list-objects", () => listObjectNames(userId));
  await ctx.sleep(7 * 24 * 60 * 60 * 1000); // grace period: the learner may cancel
  await ctx.step("delete-objects", () => deleteObjects(names));
  await ctx.step("delete-rows", () => deleteUserRows(userId));
}
```

### The determinism constraint

Replay works only if the workflow code makes the same decisions every time. If the first run read `Date.now()` and took one branch, and the replay reads a later time and takes another, the code asks for steps the history does not contain, and the engine stops with an error. Workflow code must be **deterministic**: given the same recorded results, it calls the same steps in the same order. So it must not read the clock, random numbers or environment variables directly (use the engine's recorded versions, like `ctx.now()`), must not touch the network or files outside a step, and must sort anything whose order could change between runs. Steps themselves may do anything.

### Versioning workflows in flight

The deletion above waits seven days. You ship a change that adds "revoke API tokens" before "delete-objects". A workflow started last week replays against the new code and finds a recorded "delete-objects" where it expected "revoke-tokens". There are three ways out:

- **Version markers:** the code asks the engine which version this workflow started under and branches; delete the old branch once the last old workflow finishes.
- **A new workflow type:** start new work as `deleteAccountV2` and let the old type drain.
- **Keep old workers:** run the previous code until its workflows finish.

Each means planning a change to last as long as the longest wait. A workflow that waits seven days makes every change to it a seven-day migration.

### When it is worth the cost

The cost is real: another stateful system to run, or a hosted one to depend on; a programming model the team must learn; and a history holding every step's inputs and outputs, which may include learner data that deletion must reach ([Privacy, compliance and the data lifecycle](26-privacy-compliance-and-data-lifecycle.md)). It pays off with many workflows, long waits, waits on people, or hand-written checkpoint code that has started to dominate the work.

## Fan-out and fan-in

**Fan-out** splits one job into many independent pieces that run in parallel. **Fan-in** gathers their results into one answer. The validator's execution pass does both.

`runExecutionChecks` in `lib/content/execution.ts` starts the verifications for every lesson, project and challenge, plus one for all runnable examples, together under `Promise.all`. Every call they make to the host passes through `createLimiter`, which lets at most `host.concurrency` run at once. The Playwright host takes that from `HOIST_VALIDATE_CONCURRENCY`, default 4, and opens that many browser pages. `--only` (`lib/content/scope.ts`) narrows the fan-out: the whole tree still loads so references resolve, but only matching items execute.

**Partial failure** is normal in fan-out, so ask what one failure does to the rest. Here it becomes data: the `attempt` helper catches an item's error and records an issue, so `Promise.all` never rejects because one item broke. Only `HostUnavailableError` escapes.

**Fan-in** combines the results: each verification returns its issues sorted, `groups.flat()` joins them, `dedupeIssues` (`lib/content/issues.ts`) removes duplicates found by two passes, `scopeIssues` hides those outside an `--only` scope, and the exit code counts the remaining errors. Because results are values, not exceptions, the report is complete even when many items fail.

Two weaknesses remain. A fan-out's wall time is set by its slowest pieces: one operation that hits the 60-second limit near the end adds up to 60 seconds alone. And there are no checkpoints, so a crash after three minutes restarts all 3,752 operations. `--only` is a manual partial rerun; the [validator job scheduler exercise](../07-practice/28-design-a-job-scheduler-for-the-validator.md) asks you to design the rest.

### Estimate: validator wall time and a flaky 2%

**Count the work.** A counting host, a stand-in that records each call and returns at once, run over the current content (91 lessons, 39 projects, 300 challenges, 340 glossary terms), recorded 3,752 host operations: 1,186 exercise checks, 900 challenge runs, 846 task checks and 820 plain runs.

**Find seconds per operation.** PROGRESS.md records a full `validate:content --strict-totals` run with the same totals whose execution pass took 232.5 s. It does not record the concurrency; assume the default 4.

- Seconds per operation = 232.5 × 4 ÷ 3,752 = 0.248, about 0.25 s.
- Wall time = items × seconds per item ÷ concurrency = 3,752 × 0.25 ÷ 4 = 234 s, about 4 minutes.

This assumes the dev server keeps up as concurrency rises. It does not always: PROGRESS.md and DECISIONS.md record runs where 4 pages made `page.goto` time out on a busy shared server, and later runs used 1 or 2 pages. Concurrency is limited by the slowest shared resource.

**Now suppose 2% of operations fail at random** and pass on a second try: 0.02 × 3,752 = 75 per run.

- **No retries:** about 75 false errors per run. A clean run has probability 0.98^3,752 = e^(3,752 × ln 0.98) = e^(−75.8), effectively zero.
- **One retry, failures independent:** an operation fails twice with probability 0.02² = 0.0004, so 3,752 × 0.0004 = 1.5 false errors per run; a clean run happens e^(−1.5) = 22% of the time.
- **Two retries:** 0.02³ × 3,752 = 0.03 false errors; about 97% of runs are clean.

The cost depends on how the failure shows itself.

- **Fast failure** (0.25 s): 75 × 0.25 s ÷ 4 = about 5 s extra.
- **Timeout** (60 s each): 75 × 60 s ÷ 4 = 1,125 s extra, so the run grows from about 4 minutes to about 23.

The timeout matters more than the retry count. A 60-second limit is 240 times the average operation; a 10-second limit would cut the cost to 75 × 10 ÷ 4, about 190 s, at the risk of failing slow but correct items on a loaded server. Failures caused by load are not independent, so retry at the end of the run with lower concurrency rather than at once. And an item that passes only on retry may be flaky in a learner's browser too, so report it as a warning, never silently. [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) goes deeper.

## Compensation

Today, deleting an account is one step. The `DELETE` handler in `app/api/account/route.ts` checks the password and calls `deleteUser`, and every child table's foreign key in `lib/db/schema.ts` has `onDelete: "cascade"`, so one statement removes everything. [Data at scale](03-data-at-scale.md) proposes moving large `saved_code` file bodies into object storage, under names made from a hash of their content. Deletion then spans two systems with no shared transaction, which makes it a small saga; [chapter 6](06-consistency-and-coordination.md#sagas) gives the general shape. The proposal adds three workflow details.

**Order the steps so the workflow never loses what it needs.** If the rows go first, the list of object names goes with them, and the bodies become **orphans**: objects nothing refers to and nothing will delete. So step 1 copies the names into the job's own record.

| Step | Reversible? | On failure |
|---|---|---|
| 1. Mark the account deleting, end its sessions, write the job row with the object names, in one transaction | Yes, by clearing the mark: this is the compensation | Roll back; report the error |
| 2. Wait out a grace period, if the product offers one | Yes, by cancelling the job and running step 1's compensation | Nothing to do |
| 3. Pivot: delete the objects | No, but each delete is idempotent | Retry with backoff; park after the limit |
| 4. Delete the rows (the cascade) | No | Retry; it is one transaction |

**Compensation only runs before the pivot.** Chapter 6 put the pivot at the job row; a grace period moves it to the first delete, because until then the learner can still cancel. After step 3, the account cannot be restored, so the workflow only moves forward: retry, park and alert.

**Content-addressed names change what "the learner's objects" means.** If names come from a content hash, two learners who saved the same starter file share one object, and deleting A's objects deletes B's file. Either put a learner prefix in every name, giving up sharing, or keep a per-object reference count and delete at zero, adding a write to every save. I would choose the prefix: it makes deletion obviously correct.

A parked step or a bug can still leave orphans, so add a weekly job that deletes objects with no matching row, older than a safety margin. It is the reconciling idea behind `maybeIssueCertificates`: recompute what should exist from stored state. [Design a data deletion pipeline](../07-practice/33-design-a-data-deletion-pipeline.md) takes this further.

## What I would choose for Hoist

**No workflow engine.** Hoist's multi-step work is a six-step build and a validator with one fan-out, and both already have the properties that matter.

- **Keep the npm-script DAG.** Its critical path is 247 of 268 seconds, so a parallel runner would save about 8%. Keep every step atomic and judged by content, as `syncRegistry` and `compile-hints` are. If dev start-up becomes a complaint, merge the four `predev` scripts into one process before parallelising them.
- **For the first server-side multi-step job, use a table-backed state machine in the same database.** This extends chapter 5's outbox: one `jobs` row per workflow with its kind, current step, finished steps, attempt count, next run time, lease expiry and last error. A worker claims due rows under a lease, runs the next step, and records the result in the same transaction as any database effect, with step ids built from the job id and step name. The account deletion is the likely first user; [State machines and workflows](../02-design/09-state-machines-and-workflows.md) shows how to model the states.
- **Revisit a durable execution engine** when there are more than a handful of multi-step workflows, or any that wait on a person, such as a teacher approving a class roster. By then each hand-written state machine would be reinventing timers, versioning and replay.

This gives up an engine's ready-made view of every workflow, and its timers, heartbeats and parking, which must be written by hand. At Hoist's size that is a few hundred lines, and the state lives in the database the team already backs up and understands.

## Key takeaways

- Choose orchestration, with one coordinator that knows the sequence, when every step must happen; choose choreography only when each reaction is independent.
- Decide each scheduled job's missed-run and overlap policy on purpose, name runs by the period they cover, run infrastructure jobs in UTC, and keep one scheduler leader under a fenced lease.
- Draw the DAG from what each step reads and writes, then compare serial and critical-path time; Hoist's build is 268 s serial and 247 s critical, so the lever is `next build`, and for `predev` it is process start-up.
- Give each step its own retries, timeout and heartbeat, and classify errors: a shared-cause error such as `HostUnavailableError` stops the run once, while item failures become data.
- Make steps effectively once with checkpoints, deterministic step ids and repeatable effects, as `syncRegistry`'s atomic, content-judged write is; adopt a durable execution engine only when hand-written state machines multiply.

## Try it

Draw Hoist's build DAG, in under an hour.

1. Open `package.json` and list every step in `prebuild`, `build` and `postbuild`.
2. Open each script in `scripts/` and write down the files it reads and writes. Follow imports one level down where a script imports a generated file.
3. Draw the graph. Mark each edge as a real data dependency or incidental order. Add any serve-time dependency as a dotted edge.
4. Time each step on your machine. Run `npx tsx -e "0"` a few times first to measure process start-up, so you can separate overhead from work. If you cannot run `next build`, use the PROGRESS.md figures and label them.
5. Compute serial time, critical-path time, and the saving from perfect parallelism.
6. For each step, say whether rerunning it after a crash at any point is safe, and why: look for atomic writes, content checks, and output that changes every run, such as `build-sw`'s timestamp version. Name one step that is safe to rerun but not safe to run while a server reads its output, and say what would fix it.

## Senior signals

- They ask "which steps are finished, and how do we know?" before "how do we run this faster?", and their designs record the answer durably after every step.
- They separate per-step overhead from work and compute the critical path before parallelising anything, and can say in seconds what a change will save.
- They classify every failure in a workflow as retryable, non-retryable for the item, or fatal for the run, and reach for a workflow engine only when they can count the workflows that need it.

---

Next: [Data pipelines and analytics](20-data-pipelines-and-analytics.md)
