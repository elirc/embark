# Exercise 28: Design a job scheduler for the content validator

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Design the content release pipeline](17-design-the-content-release-pipeline.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md)
> **Summary:** Design the scheduler that runs validation jobs for many authors at once: priorities, leases, heartbeats, cancellation of superseded runs, retries of flaky browser jobs and fair sharing of workers.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for a scheduler that runs content validation jobs on a pool of browser workers. Build a deterministic simulator in a scratch project to prove three things: every job finishes exactly once in effect, a superseded result never overwrites a newer one, and previews meet their latency target while a large job and a nightly run compete for workers.

## Background

[Exercise 17](17-design-the-content-release-pipeline.md) decided what to shard and what to cache; do not redo that analysis. Take its outputs as given: a list of **work units** (one lesson, project or challenge each) with a cost estimate, and a cache that skips units whose key already passed. This exercise designs the machine that runs those units when twenty authors push at once and a nightly full run is also due.

What runs today:

- `scripts/validate-content.ts` runs five passes: layout and registry, schemas, references, standards, and execution. Only execution needs a browser.
- The execution pass drives headless Chromium through Playwright on the `/dev/check` harness page (`lib/content/execution.ts`, `lib/content/playwright-host.ts`), 4 pages at once by default (`HOIST_VALIDATE_CONCURRENCY`), with a 60-second timeout per operation (`opTimeout`).
- Failures already come in two kinds. A solution that fails its checks becomes a content issue ("the solution fails check 2 ..."). A host operation that throws, for example on a timeout, becomes "could not run" (`attempt` in `execution.ts`). A `HostUnavailableError` means no browser or dev server could start, so the whole pass stops.
- A full pass took 232.5 s at 4 pages (`PROGRESS.md`, "Curriculum expansion"). Exercise 17 turned that into about 2.2 **page-seconds** per item: one browser page busy for 2.2 seconds.
- CI runs everything in one job (`npm run ci`, from the `ci` job in `.github/workflows/ci.yml`). That file already supersedes crudely: a `concurrency` group per git ref with `cancel-in-progress: true`.

There is no retry, no lease and no notion of who is waiting. The [continuous integration case study](../09-system-design-case-studies/17-continuous-integration-system.md) designs a general CI platform. Design the narrower system Hoist needs, one that knows the validator's failure kinds, per-item costs and runner version.

## Constraints

- **Three job classes.** An *author preview* (a push to a draft branch) returns a result within 60 seconds, at the 95th percentile. A *pull request check* finishes within 10 minutes, Exercise 17's limit. A *nightly full run* executes every item on a fresh **runner version** (Exercise 17's hash of what executes the content, including Chromium and Playwright) and finishes before a stated morning hour.
- **Superseding.** A new push by the same author to the same branch makes their older job obsolete. Its queued work is dropped and its running work stops promptly.
- **At-least-once execution, idempotent writes.** A unit may run more than once; writing its result twice must change nothing.
- **Leases.** A worker holds a **lease** on each attempt: a claim that expires unless renewed by a **heartbeat** (a small periodic "still alive" message). A dead worker loses its lease and the unit is retried elsewhere. Use **fencing tokens** as [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#locks-leases-and-fencing-tokens) explains; do not re-teach them.
- **Flaky versus real.** Infrastructure failures (timeout, page crash, lost worker) are retried a bounded number of times and flagged when a retry passes. Content failures are never retried.
- **Fairness.** One author with 500 changed items cannot starve the others.
- **Elastic capacity.** Workers follow queue depth, between a floor and a ceiling.
- **The simulator** uses a virtual clock and a seeded random number generator: no real time, no browser, no sleeps. Its tests run in under 5 seconds.

## Steps

1. **Requirements and estimates.** Fill in the template's estimates with the arithmetic shown. Here is a start at Exercise 17's ten times today's content; replace every assumption with your own.

   ```text
   Per item:            2.2 page-seconds                          (Exercise 17, from PROGRESS.md)
   Full run at 10x:     4,300 items × 2.2 = 9,460 page-seconds
   Worker:              4 pages, 60 s to start server and browser  (assumption, as in Exercise 17)
   Static passes:       8 s per job                                 (assumption; time --no-exec)

   Previews at peak:    20 authors, one push each 5 minutes = 20 × 12 = 240 an hour
                        3 items each (assumption): 3 × 2.2 = 6.6 page-seconds
   PR checks at peak:   20 an hour, 15 items each (assumption): 15 × 2.2 = 33 page-seconds
   Peak hour:           240 × 6.6 + 20 × 33 = 1,584 + 660 = 2,244 page-seconds
   One worker an hour:  4 pages × 3,600 s = 14,400 page-seconds
   ```

   Average load fills about 16% of one worker (2,244 / 14,400). Bursts are the problem. Take the worst moment: at 10:00 twenty authors push previews (20 × 6.6 = 132 page-seconds), author A's pull request with 500 changed items is queued (500 × 2.2 = 1,100 page-seconds), and a nightly run (9,460 page-seconds) is still going after a failed first attempt.

   - **First come, first served, one worker:** previews behind A wait 1,100 / 4 = 275 s. Target missed.
   - **Previews first, one worker:** 132 / 4 = 33 s of page time, plus 8 s of static passes (run for all twenty jobs in parallel, off the browser pages; assumption), plus about 5 s to claim and report (assumption): about 46 s. One slow page that hits the 60-second timeout breaks it.
   - **Previews first, two workers:** 132 / 8 = 16.5 + 8 + 5 ≈ 30 s, with room for one slow item.
   - **Nightly within 30 minutes:** each worker has (1,800 − 60) × 4 = 6,960 page-seconds, so ⌈9,460 / 6,960⌉ = 2 workers. They run the new runner version, so they cannot be the preview workers.

   So: a worker takes as long to start as the whole preview target, and only a floor of warm workers in authoring hours can absorb a preview burst. And the 60-second operation timeout equals the preview budget; decide whether previews use a shorter one. Check your worker count with [Little's law](../08-system-design/10-capacity-cost-and-slos.md#littles-law): busy pages = arrival rate × page-seconds per job, and workers = busy pages ÷ 4. At the peak hour that is 2,244 / 3,600 ≈ 0.6 busy pages on average, which is why the bursts, not the average, set the floor.

2. **Design the data model.** Specify four tables with their keys and state machines ([State machines and workflows](../02-design/09-state-machines-and-workflows.md) shows how to draw one).

   | Table | One row per | Key fields |
   |---|---|---|
   | `jobs` | Requested validation | class, author, branch, commit, `generation` (grows by one per push on that author and branch), runner version, state, deadline |
   | `units` | Work unit in a job | job id, item id, cache key, estimated cost, state, infrastructure-failure count |
   | `attempts` | Try at one unit | unit id, worker id, fencing token, lease expiry, last heartbeat, outcome, error |
   | `results` | Settled result | job id and item id (primary key), outcome, `flaky` flag, writing attempt and token |

   The result write must be **idempotent** (doing it twice has the same effect as once) and reject a stale writer.

   *Illustrative sketch, not code from the repository.*

   ```sql
   -- Settle a unit only if this attempt holds the newest token for it
   -- and its job is still running (not superseded or cancelled).
   INSERT INTO results (job_id, item_id, outcome, flaky, attempt_id, token)
   SELECT :job, :item, :outcome, :flaky, :attempt, :token
    WHERE :token = (SELECT max(token) FROM attempts WHERE unit_id = :unit)
      AND (SELECT state FROM jobs WHERE id = :job) = 'running'
   ON CONFLICT (job_id, item_id) DO NOTHING;
   ```

   Explain why `DO NOTHING` is right and "update" is not. Write the author-facing status (pull request badge, preview panel) only `WHERE stored_generation <= :generation`, so a late generation 7 result never replaces generation 8's.

3. **Choose lease and heartbeat timing.** The heartbeat interval *h* and lease length *L* set recovery: a dead worker's unit restarts after at most *L* plus one claim cycle. With *h* = 5 s and *L* = 15 s, a worker that dies at second 20 is noticed by second 35, and rerunning the preview's 6.6 page-seconds on one page finishes near second 45. With *L* = 60 s, the preview misses.

   The opposite risk is **false expiry**: a live worker misses heartbeats, say while Chromium starves it of CPU, and loses a lease it still uses. That costs one duplicate unit (about 2.2 page-seconds), and fencing rejects the old write. Slow recovery costs a missed preview. Choose *h* and *L* per class from that asymmetry. Send heartbeats from a timer separate from page work, and take expiry times from the database clock.

4. **Choose a priority and fairness policy.** Compare at least these three, then choose.

   | Policy | How it picks the next unit | Previews in the 10:00 burst | Who can starve | Cost |
   |---|---|---|---|---|
   | Strict priority | Highest class first; oldest first within it | Fast, unless one author's large preview is ahead of the rest | The nightly run on a busy day; small previews behind a 500-item preview | Trivial |
   | Weighted fair queuing | Each queue (class, then author) gets pages in proportion to its weight; the next unit comes from the queue served least for its weight, in page-seconds | Bounded wait for every author | Nobody, if every weight is above zero | Needs cost estimates (Exercise 17's last-run costs) |
   | Per-author quotas | Each author holds at most *k* pages at once | A's 500 items use only *k* pages | Nobody, but pages sit idle when few authors are active | Low |

   One workable mix: weighted fair queuing between classes (nightly weight never zero), round-robin by author inside a class, and a per-author page cap. Show the 10:00 burst under your policy with numbers.

5. **Define cancellation.** Say step by step what happens when generation 8 arrives while generation 7 runs. Queued units of generation 7 become `superseded` in the transaction that inserts generation 8. A running attempt learns on its next heartbeat, whose reply says "cancel". The worker then reloads the harness page, because a timeout ends the wait, not the work ([Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md#heartbeats)). Then decide three edge cases: is an in-flight unit with the same cache key in both generations cancelled or adopted by generation 8; do pushes to `main` supersede each other, as in `ci.yml` today; and is the nightly run ever superseded?

6. **Separate flaky from real failures.** Give each validator outcome a retry rule.

   | Outcome | Example | Retry? | Reported as |
   |---|---|---|---|
   | Content failure | "the solution fails check 2" | Never | Error |
   | Could not run | "timed out after 60s", page crash | Up to 2 more times, on a fresh page, preferably another worker | Pass with `flaky` if a retry passes; otherwise error |
   | Worker lost | Lease expired | Yes, under its own cap (say 3 lost leases), separate from the could-not-run budget | Nothing; at the cap, park the unit and alert |
   | Host unavailable | `HostUnavailableError` | Not on that worker: drain it and release its leases | Worker health alert |

   Count retries per unit, never per job. If most nightly units on a new runner version fail the same way, stop and blame the runner once, in the spirit of the `fatal` path in `runExecutionChecks`, which today stops the whole pass on the first `HostUnavailableError`. [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) and [Exercise 19](19-triage-a-flaky-test.md) cover what to do with the flags.

7. **Design autoscaling.** Scale on queued page-seconds, not job count: one job can hold 3 items or 500. Desired workers = ⌈queued page-seconds ÷ (4 × drain target)⌉ per runner version, between floor and ceiling. Example: 1,100 queued pull request page-seconds with a 300 s drain target needs ⌈1,100 / 1,200⌉ = 1 worker. Say when the floor drops, how you avoid adding and removing the same worker every minute, and how a worker drains: stop claiming, finish or hand back leases, exit.

8. **Build the simulator.** Model workers, pages, the queue and the clock as plain data, and advance a virtual clock from event to event.

   *Illustrative sketch, not code from the repository.*

   ```ts
   type Event =
     | { at: number; kind: "push"; author: string; branch: string; items: number; jobClass: JobClass }
     | { at: number; kind: "unitDone"; attemptId: string; outcome: Outcome }
     | { at: number; kind: "heartbeat" | "workerCrash"; workerId: string }
     | { at: number; kind: "workerPause"; workerId: string; resumeAt: number };

   interface Scenario {
     seed: number;
     flakyRate: number; // chance an attempt fails as "could not run"
     slowRate: number;  // chance an attempt runs until the operation timeout
     events: Event[];   // pushes, crashes and pauses planned up front
   }
   ```

   Run the 10:00 burst with crashes, pauses (a worker freezes, loses its lease, wakes and tries to write), slow pages and a 2% flaky rate. Assert on every seed:

   - Every unit of every job not superseded has exactly one row in `results`, however many attempts it took.
   - No author-facing status moves to a lower generation.
   - A paused worker's late write is rejected by its fencing token.
   - Content failures have one attempt; a unit has at most three could-not-run attempts and stays within its lost-lease cap; a pass after a retry carries `flaky`.
   - Preview latency at the 95th percentile is at most 60 s, and the nightly run meets its deadline.

   Then break the design on purpose (drop the token check, use strict priority, set *L* = 60 s) and show which assertion catches it.

9. **List failure modes.** Use the template's columns: failure, detection, effect on authors, mitigation, degraded behaviour. Include at least: a worker that crashes mid-unit; a worker that wakes after its lease moved; a dev server that hangs on every page; a poison unit that times out on every worker; a runner version that breaks every item; the scheduler's database being down; a burst beyond the ceiling; a late result from a superseded job.

10. **Name your trade-off.** End with one paragraph on what you chose and what you gave up. A starting position to argue against: a table-backed queue in the existing database, as [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md#what-i-would-choose-for-hoist) recommends for Hoist's first server-side jobs; two warm workers in authoring hours; weighted fair queuing with a per-author cap; *h* = 5 s and *L* = 15 s for previews; two infrastructure retries per unit. It accepts duplicate work and idle warm workers, because a preview that misses its minute teaches authors to stop waiting for it.

## Acceptance criteria

- [ ] The doc follows the template, estimates show the arithmetic, and every assumption is marked.
- [ ] Each job class has a latency target in numbers, and the 10:00 burst is worked through.
- [ ] The data model covers jobs, units, attempts and results; the result write is idempotent and fenced.
- [ ] Lease and heartbeat timing is chosen per class, with the recovery-versus-false-expiry trade-off stated.
- [ ] A table compares strict priority, weighted fair queuing and per-author quotas, and the doc chooses.
- [ ] Cancellation covers queued work, running work and the three edge cases in step 5.
- [ ] Every validator outcome has a retry rule; content failures are never retried; flaky passes are flagged.
- [ ] Autoscaling uses queued page-seconds, with a floor, ceiling and drain procedure.
- [ ] The simulator is deterministic, asserts all five properties on many seeds, and visibly fails on a deliberately broken design.
- [ ] The failure-mode table has at least eight rows.

## Stretch goals

- **Adopt instead of cancel.** When generation 8 has a unit whose cache key matches one still running for generation 7, attach it to that attempt. Measure the page time saved in a burst of quick re-pushes.
- **Measure real heartbeat gaps.** Record them during a full pass at 4 and 8 pages, and set *L* from the 99.9th percentile.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates | Numbers without arithmetic | Peak load and worker count from 2.2 page-seconds | Burst worked per class, start-up and slow pages included, checked with Little's law |
| Leases and correctness | "Retry if it fails" | Leases, heartbeats, idempotent writes | Fenced writes, per-class timing with the false-expiry trade-off, generation checks on author status |
| Priority and fairness | One first-come queue | Classes ordered by priority | Policy chosen from a table, nobody starves, the burst shown with numbers |
| Cancellation and retries | Not addressed | Superseded jobs cancelled; failures retried | Running work stopped through heartbeats, retry rules per outcome, flaky passes flagged, runner-wide breakage detected |
| Simulator | Absent or uses real time | Virtual clock, happy path | Crashes, pauses, slow pages and flakes on many seeds, five properties asserted, a broken design caught |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Your warm floor costs money every authoring hour, even when nobody pushes. What measurement would make you lower it, and what would make you raise it?
2. A unit passes on its second attempt every night for a week. Is that the scheduler's problem, the content's or the runner's, and how would your flags tell you?
3. Which property did your simulator catch failing first, and would a unit test of the scheduler's functions have found the same bug?
4. Where does "exactly once in effect" depend on the database, and what changes with a store that has no conditional writes?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
