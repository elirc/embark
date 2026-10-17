# Load, soak and chaos testing

> **Reading time:** 22 minutes
> **Prerequisites:** [Testing strategy and the pyramid](01-testing-strategy.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md)
> **Summary:** Test how a system behaves under heavy, long and broken conditions on purpose, with a question, a hypothesis and a stopping rule, so its first real overload or outage is not a surprise.

Every test in [Testing strategy and the pyramid](01-testing-strategy.md) asks the same kind of question: given this input, does the code produce this output? Those are **functional tests**. They run one request at a time, on a quiet machine, with a network that always answers. They tell you what the code does.

They cannot tell you what happens around the code: four hundred learners syncing in the same second, a server up for nine days, a sync response lost after the server saved the batch. These are ordinary life for a deployed app. They are just impolite, and functional tests are written for polite conditions.

This chapter covers three families of test that remove the politeness on purpose: load tests (traffic), soak tests (time) and chaos tests (failure). Each one is an **experiment**, not a script you run and admire. An experiment has four parts, and if any is missing you will produce graphs but no decision:

1. **A question.** "How many sync requests a second can one Hoist process handle before learners notice?"
2. **A hypothesis.** A prediction you could be wrong about. "Up to 200 a second, the 95th percentile stays under 100 ms."
3. **A measure.** The numbers that would prove the hypothesis wrong, and where you read them.
4. **An abort rule.** The condition under which you stop at once, before the experiment hurts something it was not meant to touch.

[Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) explains why load tests must be realistic and how a capacity model predicts the results. This chapter is the hands-on method: how to build the test, run it, read it and keep what you learn.

## The kinds, and the question each answers

People use these names loosely. Use them precisely, because each implies a different traffic shape and a different question.

| Kind | What you do | Question it answers | Typical length | Hoist example |
|---|---|---|---|---|
| Load | Send the expected peak traffic, steadily | Do we meet our latency and error targets at the load we planned for? | 15 to 60 minutes | Sync requests at the planned evening peak |
| Stress | Raise traffic step by step past the expected peak | Where is the limit, and what does failure look like past it? | Until something breaks | Add 25 sync requests a second every 2 minutes |
| Spike | Jump from low traffic to very high traffic at once, then drop back | Do we survive a sudden burst, and do we recover afterwards? | Minutes | Every open tab retrying in the same second after a restart |
| Soak | Run ordinary traffic for a long time | Does anything grow without limit: memory, files, disk, queues? | 4 to 72 hours | Normal sync traffic overnight, watching memory and the database log |
| Chaos (fault injection) | Cause a specific failure on purpose while the system works | Does the system behave as we believe when a part of it fails? | Minutes per fault | Drop the network in the middle of a sync batch |

**Fault injection** is causing a failure deliberately: refusing a request, delaying it, killing a process. **Chaos engineering** is the discipline of running fault injection as a planned experiment against a working system, with a written hypothesis and limits. In this chapter "chaos test" means one such experiment.

The first four kinds vary traffic and time; the fifth varies whether the parts work. You often combine them. Chaos experiments are most informative under moderate load, because many failure-handling paths only misbehave when there is a queue behind them.

## Designing a load test that means something

A load test is only as good as its **workload model**: a description of who sends what, how often, with what data. A test that sends one tiny request type from one empty account measures something real. It just does not measure your system as learners use it.

### Build the workload from real usage

Start from what learners do, then turn behaviour into requests. Hoist has no production traffic yet, so every number below is an **estimate** to replace with measured values. The arithmetic is the part to copy.

**Learners in the busiest hour.** The worked design in [Approaching a system design](../08-system-design/01-approaching-a-design.md) assumes 100,000 learners a day, 70% of them signed in, so 70,000 learners who sync. Assume the busiest evening hour holds 15% of them: 70,000 × 0.15 = 10,500 sessions start in that hour.

**Learners online at once.** With 30-minute sessions, Little's law (average number present = arrival rate × average time spent, explained in the capacity chapter) gives 10,500 per hour × 0.5 hours = 5,250 learners online at once.

**Sync requests.** The client in `lib/progress/sync.ts` syncs one second after the learner's last change (`SYNC_DEBOUNCE_MS = 1000`), so the rate follows how often learners change something. Keep the design chapter's assumption of one sync every 15 seconds while active: 5,250 ÷ 15 = 350 requests a second.

**Events per sync.** An ordinary sync carries an activity counter for today, perhaps a code save, now and then a completion. Assume 3 events on average: 350 × 3 = 1,050 events a second for `applySync` in `lib/progress/server.ts`.

**Batch sizes.** The client sends at most 200 events per request (`SYNC_BATCH_SIZE`). The server accepts at most 500 (`MAX_EVENTS_PER_BATCH` in `lib/progress/sync-schema.ts`) and refuses a larger array as invalid. So a 500-event batch in your test checks the server's worst case, which an older or buggy client could send. It is not normal traffic.

| Request | Share of requests | Events | Why it is in the mix |
|---|---|---|---|
| Ordinary edit | 85% | 1 to 5 | The everyday case |
| Reconnect after time offline | 10% | 50 to 200 | A queue draining after a train tunnel |
| Sign-in merge | 4% | A whole guest snapshot | Returns the full merged state, so it is the heaviest request |
| Largest valid batch | 1% | 500 | Keeps the worst case honest |

Two details turn this from plausible to useful.

**Data shape.** `applySync` starts with `loadProgress(db, userId)`, which reads the learner's entire progress before merging. A request from an account with two years of history costs more than the same request from a new one. Seed the test database with accounts of realistic size.

**Idempotency** (applying an event twice has the same effect as applying it once). The header of `lib/progress/sync-schema.ts` says every event is state-based: a completion, a whole file with its times, a device's absolute counters for a day. That protects learners and traps load tests. If your script sends the same activity event every time, the server has nothing new to write after the first, and you measure a mostly read-only path. Give each event new state, such as a growing `minutes` count.

### Open and closed load models

A **closed model** has a fixed number of virtual users; each sends a request, waits for the answer, then sends the next. An **open model** sends requests on a schedule, at a set rate, whether or not earlier answers have arrived.

Real learners form an open system: nobody waits for another learner's sync before pressing Continue. When the server slows, a closed tool slows its own sending, and the server gets a rest real traffic would never give it.

Closed models still have a use. To find how much throughput a process can deliver, ramping the number of concurrent workers works well, and the Try it below does that. Just do not read a closed tool's latencies as what learners would feel. The capacity chapter has an illustrative open-model generator.

### Coordinated omission

**Coordinated omission** is the error a closed tool makes when the server stalls. The tool cannot send while it waits, so the requests it *would* have sent during the stall never exist, and their long waits are never recorded. Tool and server, in effect, agree to leave out the bad moments.

A worked example with made-up numbers. You intend 100 requests a second for 100 seconds: 10,000 requests, normally 1 ms each. Once, the server stalls for 2 seconds.

- **The closed tool** sends one request into the stall, waits 2,000 ms, then carries on. It records about 9,800 fast answers and one slow one. Its 99th percentile is 1 ms.
- **The open view** knows 200 requests were due during the stall. Each waits from its due time until the stall ends, so their waits spread evenly from about 2,000 ms down to 0. Those 200 are 2% of all requests. The slowest 1% (100 requests) are the 100 longest waits, between 1,000 and 2,000 ms, so the 99th percentile is about 1,000 ms.

Same server, same stall: 1 ms versus 1,000 ms. The fix is to time each request from when it was *scheduled*, not when it was sent. Gil Tene's talk "How NOT to Measure Latency" is the standard explanation.

### Percentiles, not averages

A **percentile** is the value below which a given share of measurements fall. The 95th percentile (p95) is the latency that 95% of requests beat; the 50th (p50) is the median.

Averages hide the slow requests learners remember. If 98 requests take 20 ms and 2 take 3,000 ms, the average is (98 × 20 + 2 × 3,000) ÷ 100 = 79.6 ms, which sounds fine. The p99 is 3,000 ms.

The tail matters more than it looks, because one learner makes many requests. A 30-minute session at one sync every 15 seconds makes 1,800 ÷ 15 = 120 syncs. If 1% of syncs are slow, the chance a session meets at least one is 1 − 0.99^120 ≈ 1 − 0.30 = 70%. The p99 is something most learners meet every session.

Report p50, p95, p99 and the maximum, with the number of requests behind each. A p99 from 300 requests rests on three values.

### Warm-up and environment parity

The first minutes of a run are unlike the rest: Node.js compiles hot functions, SQLite fills its page cache, and a development server compiles each route on first use. `PROGRESS.md` records page loads of one to three minutes on the shared `next dev` server under parallel agents, and `tests/perf/playwright.config.ts` runs only against a production server, never the dev server. Run against `next build` and `next start`, send light traffic for a few minutes, discard those minutes, and write down how long they were.

**Environment parity** means the test machine matches production in everything that changes the answer: processor, disk, Node.js version, build mode and data volume. [Debugging production issues](07-debugging-production-issues.md) tells how a run on battery power looked like a fourfold slowdown. Keep the load generator off the server's machine, and record the machine's state next to every result.

## Hoist's expected limits, read from the code

Before you send any traffic, read the code and predict where it will give way. A test that confirms or refutes a prediction is worth more than one that produces an unexplained number.

### One SQLite file, one writer

`openDb` in `lib/db/client.ts` opens `data/hoist.db`, sets `journal_mode = WAL`, and keeps one connection per process. **WAL** (write-ahead log) mode appends each commit to a separate `-wal` file and copies it into the main file later, at a **checkpoint**. Readers do not block the writer, but there is only one writer at a time. [Storage internals](../08-system-design/13-storage-internals.md) explains the log in detail.

Hoist uses better-sqlite3, which is synchronous: while a query runs, the whole Node.js process waits. So "the database is busy" and "the server is busy" are the same thing. A 5 ms sync write is 5 ms in which that process serves nothing else.

That gives a prediction. If one sync needs S milliseconds of process time, one process serves at most 1,000 ÷ S requests a second. With S = 2 ms (the design chapter's assumption) that is 500. Queueing theory, summarised in the capacity chapter, says latency climbs steeply from roughly 70 to 80% busy, so predict a knee near 350 to 400 a second for small requests, and much lower for 200-event batches or long histories, because S grows with both. The workload model predicted 350 a second at peak, so one process would run close to its knee. Then measure S and correct the prediction.

### The rate limiter, and the address it keys on

`lib/auth/rate-limit.ts` is an in-memory token bucket per route and client address. A **token bucket** holds tokens; each request takes one, tokens refill at a fixed rate, and an empty bucket answers 429 (too many requests). The rules cover the account routes only: log-in allows 10 attempts then one every 30 seconds, sign-up 5 then one every 2 minutes, and so on. The sync route does not use the limiter.

`DECISIONS.md` records two consequences for load tests.

- **The client address is the first `X-Forwarded-For` entry** (`clientIp` in `lib/auth/request.ts`), then `X-Real-IP`, then `"unknown"`. The end-to-end tests rely on this: `isolate` in `tests/e2e/auth-helpers.ts` gives each browser context a random `x-forwarded-for` header so parallel tests get separate buckets.
- **Buckets live in one process's memory.** Several processes each allow the full rate, and a restart forgets every bucket.

So a load test that signs up many virtual users from one address is refused after five. That is the limiter working by design, not a performance finding. Create accounts and sessions before the timed part of the run, spread across addresses as the end-to-end tests do, then measure sync on its own.

Setting your own `X-Forwarded-For` works only because a local server trusts it. If it works against staging, you have found the security gap `DECISIONS.md` already records as "recommended before a public launch".

## What to measure

Measure from both sides. The load generator tells you what learners would feel; the server tells you why.

| Signal | Where you read it | What it tells you |
|---|---|---|
| Latency percentiles (p50, p95, p99, max) | The load generator, timed from the scheduled moment | What learners feel |
| Error rate, by status code | The load generator | Whether requests fail, and how: 400, 401, 403, 429 and 500 mean different things |
| Throughput (completed requests a second) | The load generator | Whether the server keeps up with what you send |
| Processor use of the Node.js process | The operating system | Whether one core is the limit |
| Event-loop delay | Inside the server process | How long ready work waits for the process to be free |
| Database lock waits | The server's error output, `SQLITE_BUSY` errors | Whether a second process is fighting for the writer |
| Size of `data/hoist.db-wal` | The file system | Whether checkpoints keep up |

**Saturation** is how much work is waiting for a resource. Latency and errors tell you something is wrong; saturation tells you which resource is the cause.

For Hoist the most telling saturation signal is **event-loop delay**: the time between work becoming ready and the process getting to it. Because SQLite calls block the process, a slow write shows up here directly. Node.js measures it with `monitorEventLoopDelay` from `node:perf_hooks`.

*Illustrative sketch, not code from the repository.* A temporary probe, loaded once when the server starts and removed after the test:

```ts
import { monitorEventLoopDelay } from "node:perf_hooks";

const delay = monitorEventLoopDelay({ resolution: 20 });
delay.enable();
setInterval(() => {
  // The histogram records nanoseconds.
  console.log(JSON.stringify({
    probe: "event_loop_delay",
    p99ms: Math.round(delay.percentile(99) / 1e6),
    maxms: Math.round(delay.max / 1e6),
  }));
  delay.reset();
}, 10_000);
```

Inside one Hoist process there are no database lock waits to measure: the single connection runs one statement at a time while the process waits. Lock waits appear only when a second process writes to the same file, such as a migration script, a backup, or a chaos experiment holding a transaction open. Then one writer waits up to the driver's busy timeout and fails with `SQLITE_BUSY`. `lib/db/client.ts` does not set that timeout, so check the driver's documented default before predicting the wait.

### Reading the knee of the curve

Run the stress test in steps and plot throughput and p95 against offered load. The **knee** is where the system stops absorbing extra load: throughput stops rising, and latency rises sharply instead.

The table is an **illustrative example of the shape**, not a measurement of Hoist.

| Step (requests a second sent) | Completed a second | p50 | p95 | Errors |
|---|---|---|---|---|
| 50 | 50 | 4 ms | 9 ms | 0% |
| 100 | 100 | 4 ms | 11 ms | 0% |
| 200 | 199 | 6 ms | 24 ms | 0% |
| 300 | 296 | 11 ms | 70 ms | 0% |
| 400 | 352 | 140 ms | 1,900 ms | 0.4% |
| 500 | 355 | 1,300 ms | 6,000 ms | 6% |

Up to 200, everything tracks. At 300, throughput still tracks but p95 has tripled: queueing has begun. At 400, the server completes only 352 a second, the other 48 a second join a queue that keeps growing, and latency explodes. The knee is between 300 and 400; usable capacity is about 300, where p95 still meets its target with room to spare.

Two warnings. Run finer steps between the last good point and the first bad one rather than reading the knee off a fitted curve. And watch what happens *after* you drop the load: recovering in seconds and staying slow for minutes while a backlog drains are very different in production.

## Soak tests

A soak test runs ordinary traffic for hours and asks what short tests cannot: does anything grow that should stay flat? A small leak is invisible in ten minutes and fatal in ten days. Use a load well below the knee, perhaps half of it, sample a few numbers every few minutes, and look for slopes rather than values.

**Memory.** A healthy server's memory rises at first, then settles into a sawtooth as garbage collection runs. A leak is a line whose low points keep rising. Hoist has one bounded structure worth testing on purpose: the rate limiter's map of buckets is capped at `MAX_BUCKETS` (50,000) and pruned, or cleared, past that. A soak sending log-in attempts from many addresses should show its memory rising to a ceiling and staying there. The [Memory and leaks](../04-systems/09-memory-and-leaks.md) chapter covers finding what holds memory once a soak shows a slope.

**File handles.** Hoist should hold a steady, small number of open files: the database, its `-wal` and `-shm` files, and what Next.js keeps open. A climbing count ends at the operating system's limit, with failures in odd places.

**WAL growth.** SQLite checkpoints by default every 1,000 pages, as [Storage internals](../08-system-design/13-storage-internals.md) explains. A checkpoint cannot reuse the log while a reader still needs an older view of the data, so a long-lived reader lets the log grow. Record the size of `data/hoist.db-wal`. Do not expect it to fall after a checkpoint: SQLite reuses the file from the start but does not shrink it, because `lib/db/client.ts` sets no `journal_size_limit`. The size is a high-water mark. A size that levels off is healthy; one that keeps climbing means checkpoints cannot restart the log.

**Latency over time.** Plot p95 per ten-minute window. A slow upward drift often traces back to one of the items above.

Soaks cost wall-clock time, so write the hypothesis first ("over 8 hours at 150 requests a second, resident memory stays within 20% of its hour-one value, and the WAL never exceeds 50 MB") and decide in advance what slope counts as failure.

## Chaos and fault injection at application scale

Chaos engineering is often described at the scale of data centres. It works just as well for one app and one browser. Three terms carry the method.

- **Hypothesis.** A testable statement about the steady state. "If the network drops in the middle of a sync batch, no event is lost and none is applied twice."
- **Blast radius.** Everything the experiment could affect if it goes wrong. Keep it as small as the question allows: one browser context, one test account, one local server.
- **Abort condition.** A measurable condition that stops the experiment at once. "Stop if the queue gets shorter without a successful sync."

[Resilience patterns](../08-system-design/09-resilience-patterns.md) covers the patterns these experiments test; here the focus is running them. The book "Chaos Engineering" by Casey Rosenthal and Nora Jones describes the discipline at larger scale.

### The offline queue

The sync client in `lib/progress/sync.ts` promises a great deal. It keeps unsent events in IndexedDB (database `hoist-sync`) and sends them in order, in batches. It deletes only the ids the server acknowledges. It retries with a delay that doubles from 1 second to 60, and at once when the browser fires `online`. It pauses on a 401. On a 400 it resends the batch one event at a time, so only the invalid event is dropped. Each promise is a hypothesis.

| Fault | How to inject it | Hypothesis |
|---|---|---|
| Network lost before the request arrives | `context.setOffline(true)` while events are queued | Events stay queued; when the network returns, the queue drains and the server holds each once |
| Response lost after the server saved the batch | Route the request, forward it with `route.fetch()`, then `route.abort()` | The client resends; idempotent events leave the server's state unchanged |
| Session ended mid-sync | Answer the sync request with a 401 | Sync pauses; changes keep queueing; logging back in to the same account sends them |
| Server errors | Answer with a 500 for the first few attempts | The client backs off (1, 2, 4 seconds and so on) and loses nothing |
| Duplicated delivery | Forward the same request to the server twice | The second copy changes nothing |
| One invalid event | Answer the batch with a 400, then let single events through | Only the invalid event is dropped |

Most of these behaviours have unit tests against an in-process server, such as "keeps the queue while offline and replays it when back online" in `tests/unit/sync-client.test.ts` and "is idempotent: the same snapshot or events twice change nothing" in `tests/unit/sync-server.test.ts`. A chaos experiment adds a real browser, real IndexedDB, real timers and the real server at once: "the whole handles this", not "each part handles this".

Playwright gives you two injection tools. `context.setOffline(true)` takes the browser context off the network, as the second test in `tests/e2e/offline-lesson.spec.ts` does: a signed-in learner completes a section offline, the test checks the IndexedDB queue holds events, reconnects, waits for the queue to drain, then confirms the completion through `GET /api/progress`. **Route interception** (`page.route` or `context.route`) lets your code answer, delay, forward or drop single requests.

The most valuable experiment is the lost response, because it is the only fault that makes the client resend something the server already has.

*Illustrative sketch, not code from the repository.* It assumes a signed-in, isolated context, a `completeSection` helper, the completed section's `sectionId`, and the `queuedEvents` helper from `tests/e2e/offline-lesson.spec.ts`:

```ts
// Experiment: the server saves a batch, but the browser never sees the answer.
let lost = 0;
await context.route("**/api/progress/sync", async (route) => {
  if (lost === 0) {
    lost++;
    await route.fetch();   // the request reaches the server, which applies it
    return route.abort();  // the browser sees a network failure instead of the answer
  }
  return route.continue();
});

await completeSection(page);                          // queues a completion
await expect.poll(() => lost).toBe(1);                // the fault happened
await expect.poll(() => queuedEvents(page), { timeout: 120_000 }).toBe(0); // retried and drained

const res = await page.request.get("/api/progress");
const { data } = await res.json();
const matches = data.completions.filter((c) => c.itemId === sectionId);
expect(matches).toHaveLength(1);                      // present, and present once
```

The last assertion is the hypothesis. Before running it, also write down the path you expect: a network error, a wait of about a second, a resend, an acknowledgement. If the queue never drains, the completion appears twice, or the day's XP doubles, you have found something. Activity travels as a device's absolute counts for the day, not increments, so doubled XP would mean the schema header's promise is broken somewhere.

Reading the code already suggests one finding: the backoff has no **jitter** (a random spread added to retry delays). [Resilience patterns](../08-system-design/09-resilience-patterns.md) estimates the effect: tabs that failed together after a restart retry together. A spike test that restarts the server while many browser contexts sync would confirm or refute that estimate.

### The sandbox under hostile code

Hoist's sandbox has to survive faults from inside: learner code that is broken, greedy or hostile. The security suites are written as experiments with a hypothesis and a measure.

`tests/e2e/sandbox-security.spec.ts` runs learner code that tries to read cookies, storage and the parent page and to make network requests. The hypothesis: every attempt fails and no request reaches the app server. The measure: a `page.route` handler records and drops any request carrying the attack marker, and the test asserts that list is empty. `tests/e2e/security-sandbox-escapes.spec.ts` adds resource attacks: memory allocations such as `new Array(1e9)`, timer bombs, infinite loops inside event handlers, deep recursion and console floods. For the allocation it asserts that the run ends with a timeout error saying Hoist stopped it, within 8 seconds of wall time, and that the app page still answers a round trip in under a second. The default run timeout is `DEFAULT_TIMEOUT_MS`, 5,000 ms, in `lib/runner/constants.ts`. `tests/e2e/runner-console.spec.ts` floods the console with a million lines and checks that output is truncated and the page stays responsive.

"The host page still responds" is a good model for any chaos test: check not only that the fault was handled but that everything around it kept working. [Threat modelling the sandbox](../04-systems/03-threat-modelling-the-sandbox.md) explains where these attacks come from.

## Game days on a small team

A **game day** is a scheduled session in which a team runs chaos experiments together and practises its response. A small team can run a useful one in 90 minutes with three people.

| Role | What they do |
|---|---|
| Facilitator | Owns the plan and the clock; calls the abort |
| Operator | Injects the fault and runs the commands |
| Observer | Watches the signals and writes down what happens, and when |

A plan for Hoist might look like this.

1. **Before the day.** Choose one scenario: "the server restarts during the evening peak". Write the hypothesis: "every queue drains within 3 minutes of the server returning, with no lost or doubled events". Prepare a production build on a staging machine, a seeded database, and a script that completes sections in 50 browser contexts.
2. **Start.** Confirm and record the steady state: sync succeeding, queues near empty, latency normal.
3. **Inject.** Stop the server for 90 seconds, then start it.
4. **Observe.** Record queue lengths, status codes and latency. Nobody fixes anything unless the abort condition is met.
5. **Abort or finish.** Stop if any queue shrinks without a successful sync, or the staging database becomes unusable.
6. **Debrief.** Compare the result with the hypothesis and write it up with the [postmortem template](../templates/postmortem.md), even when nothing broke.

A game day often finds that the system coped but nobody could tell, which is a finding about [observability](../04-systems/06-observability.md). [Exercise 12](../07-practice/12-incident-drill-and-postmortem.md) practises the response side, and [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) covers the roles.

## Safety

These tests cause harm in a controlled place, and the control is the whole point. Never run a load or chaos test against production without guardrails and the consent of the people who own it.

- **Consent.** The system's owner, and whoever is on call, agree in writing to the time, the scope and the abort condition. On a hosted platform, read its rules: heavy synthetic traffic can look like an attack and is billed like real traffic.
- **A named person with an off switch.** Someone watches the whole run and can stop it at once. Test the off switch first.
- **The smallest blast radius that answers the question.** Prefer a local server, then staging, then a slice of production. In production, use test accounts and a small share of traffic behind a [feature flag](../05-delivery/04-feature-flags-and-gating.md) that can be turned off.
- **No real learner data.** Seed test accounts; never copy learners' code or emails into a test environment.
- **Know your own defences.** Hoist's rate limiter will lock test addresses out of log-in until buckets refill or the process restarts. A run that "passes" because most requests became 429s has measured nothing.
- **Clean up.** Remove test accounts, probes and routes, and write down what you changed.

A chaos experiment that damages the system it was meant to study has failed, even if it confirmed the hypothesis.

## Turning findings into tests and budgets

An experiment run once tells you about one version of the code. To keep the lesson, turn each finding into something that runs again: a regression test for a behaviour, or a **budget** (a limit a check enforces) for a quantity.

| Finding | What to keep | Where it lives |
|---|---|---|
| A lost response caused a doubled count | A unit test replaying the same events, plus the end-to-end experiment | `tests/unit/sync-server.test.ts`, `tests/e2e/` |
| The knee is near 300 requests a second per process | A capacity number with its date, machine and workload | A capacity plan using the [capacity plan template](../templates/capacity-plan.md) |
| A 500-event batch blocks the event loop for 150 ms | A budget on the worst-case batch, or a lower `MAX_EVENTS_PER_BATCH` | A recorded decision in `DECISIONS.md`, and a test of the limit |
| The WAL grew all night | An alert threshold on the WAL size, plus a test for the long-lived reader that caused it | Monitoring, and the code that held the reader |
| Tabs retried in step after a restart | Jitter in the backoff, and a unit test that delays differ | `lib/progress/sync.ts` and `tests/unit/sync-client.test.ts` |

These rows illustrate the pattern; they are not findings from Hoist's records. The records do show the habit: every bug in the "App review" table in `PROGRESS.md` has a Test column. If a chaos test finds a bug, its smallest reproduction becomes a fast test, and the slow experiment stays as a periodic check rather than a gate on every change. [Performance engineering](../04-systems/01-performance.md) and [Exercise 6](../07-practice/06-performance-budget-in-ci.md) show how to make a budget fail a build.

Some experiments will be flaky at first, because they depend on timing and machine load. Treat that as a test defect with a cause, as [Flaky tests and test reliability](09-flaky-tests-and-test-reliability.md) chapter describes, not as a reason to ignore the result.

## Key takeaways

- Functional tests check what the code does; load, soak and chaos tests check how the system behaves when traffic, time and failures stop being polite.
- Treat every run as an experiment with a question, a hypothesis, a measure and an abort rule, or it will produce graphs but no decision.
- Build the workload from real usage and real data shapes, use an open model or time from the scheduled moment to avoid coordinated omission, and report percentiles, never only the average.
- In Hoist, a synchronous SQLite writer means a slow write stalls the whole process, so event-loop delay is the saturation signal to watch; the rate limiter keys on `X-Forwarded-For` and will refuse a load test of the account routes from one address by design.
- Keep the blast radius small, get consent before touching anything shared, and turn every finding into a regression test, a budget or a dated capacity number.

## Try it

Pick one of these and give it under an hour.

**Find the knee.** Build and start a production server locally, sign up one test account with a unique `x-forwarded-for` header, and keep its `hoist_session` cookie. Write a short Node script with plain `fetch` that runs C concurrent workers for 60 seconds per step, each sending `POST /api/progress/sync` with the cookie, an `origin` header matching the server, and one `activity` event whose `minutes` count grows with every request. Step C through 1, 2, 4, 8, 16 and 32, and record completed requests a second, p50 and p95 for each step. This is a closed model, so say so next to the results. Mark the step where throughput stops rising and p95 jumps. Then predict how the knee moves if every request carries 200 events, and check.

**Or prove nothing is lost or doubled.** Write a Playwright experiment based on the second test in `tests/e2e/offline-lesson.spec.ts`, with the hypothesis in a comment first. Complete a section, then use `context.route` to let the sync request reach the server and drop its response, as in this chapter's sketch. Assert that the queue drains and that `GET /api/progress` shows the completion exactly once. Then add a second fault, `context.setOffline(true)` during the retry, and check again.

For the full versions, see [Exercise 21: Load-test the sync API](../07-practice/21-load-test-the-sync-api.md) and [Exercise 22: Run a chaos drill on the offline queue](../07-practice/22-chaos-drill-the-offline-queue.md).

## Senior signals

- Before running any load or chaos test, they write the question, the hypothesis, the measure and the abort rule, and they predict the result from the code.
- They distrust averages and closed-model latencies, report percentiles with sample sizes and machine state, and can explain coordinated omission with numbers.
- They turn each finding into a regression test, a budget or a dated capacity figure, and they run experiments only where they have consent and a working off switch.

---

Next: [Performance engineering](../04-systems/01-performance.md)
