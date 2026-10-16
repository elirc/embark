# Capacity, cost and SLOs

> **Reading time:** 18 minutes
> **Prerequisites:** [Approaching a system design](01-approaching-a-design.md), [Observability for frontend engineers](../04-systems/06-observability.md), [From one box to many](02-from-one-box-to-many.md)
> **Summary:** Model capacity, run load tests that mean something, turn SLOs into error budgets that drive decisions, autoscale sensibly, and know what each learner costs to serve.

Three questions sit behind most infrastructure arguments. How much load can the system carry before learners feel it? How much failure will we accept, and what do we do when we pass it? What does each learner cost? Teams that cannot answer them buy machines on instinct and learn about cost from the bill.

This chapter answers all three for Hoist. It reuses the estimate from [Approaching a system design](01-approaching-a-design.md): 100,000 daily learners, about 300 sync requests a second at peak, and a SQLite writer busy about 60% of the time at an assumed 2 ms per write. Service level indicators (SLIs) and objectives (SLOs) are defined in [Observability for frontend engineers](../04-systems/06-observability.md) and not repeated here.

## Capacity modelling

A **capacity model** is a few formulas that connect load (requests a second, learners online) to resource use (processor time, connections, memory) and to what users feel (waiting time). Two ideas carry most of the weight.

### Little's law

**Little's law** says that, for a stable system, the average number of things inside it equals the rate at which they arrive times the average time each one stays:

```text
L = λ × W
L = average number in the system
λ = arrival rate (lambda)
W = average time each one spends in the system
```

It holds whatever the arrival pattern, as long as the queue is not growing without limit, so it sizes things you cannot easily measure.

**How many learners are online at once?** Arrivals are 100,000 learners a day. Each stays 30 minutes, which is 30 ÷ 1,440 = 1/48 of a day. So L = 100,000 × 1/48 ≈ 2,080 learners online at an average moment. At a peak three times the average, about 6,250.

**How many database connections does sync need?** After the move to Postgres in [From one box to many](02-from-one-box-to-many.md), each in-flight query holds a connection from a pool. At 300 requests a second and 5 ms of database time each (an *assumption*), L = 300 × 0.005 = 1.5 connections busy. A pool of 10 is plenty. If a slow disk pushes query time to 100 ms, L = 300 × 0.1 = 30. The pool runs out, requests wait, and L grows further. Busy connections scale with latency, not only with traffic.

### Utilisation and queueing

**Utilisation** is the fraction of time a resource is busy. If requests arrive at rate λ and each needs S seconds of service, utilisation is ρ = λ × S. Chapter 1's estimate is exactly this: 300 a second × 2 ms = 0.6, so 60%.

Waiting time does not grow in step with utilisation. A standard model, one server with random arrivals and variable service times (written M/M/1), gives the average time in the system as:

```text
T = S ÷ (1 − ρ)
```

With Hoist's assumed 2 ms write:

| Utilisation | Average time in system | In multiples of the 2 ms service time | Rough 99th percentile |
|---|---|---|---|
| 50% | 4 ms | 2× | 18 ms |
| 70% | 6.7 ms | 3.3× | 31 ms |
| 80% | 10 ms | 5× | 46 ms |
| 90% | 20 ms | 10× | 92 ms |
| 95% | 40 ms | 20× | 184 ms |

In this model the 99th percentile is about 4.6 times the average.

This is why a server at 80% busy feels slow although it has 20% to spare: each request spends four service times waiting and one being served. Going from 80% to 90% adds an eighth more load but doubles the time in the system. Real systems are not exactly M/M/1, but the shape holds, and the slow tail rises first. That is why [From one box to many](02-from-one-box-to-many.md) plans for about 50% at peak.

Hoist adds a detail: better-sqlite3 is synchronous, so while a write runs the whole Node.js process waits, and page requests queue behind sync writes. The utilisation that matters is the process's, not the database's alone.

### Peak versus average

You size for the peak but usually measure averages. The ratio between them is the **peak factor**. For a learning product it comes from predictable rhythms stacked together:

- **Daily.** Learners study after school and after work, so evenings are busy.
- **Weekly.** Sunday evening, when people plan the week, is often the busiest evening.
- **Seasonal.** The first weeks of a term and the weeks before exams are high; long holidays are low.
- **Classroom bursts.** A teacher says "everyone sign in now", and thirty requests arrive in the same minute from the same school network.

Multiply the rhythms that can coincide. Suppose 100,000 learners is a typical term-time day, the evening peak is 3 times the daily average, and the first week of term is 1.5 times a typical day (both *assumptions*). Chapter 1's average was about 97 sync requests a second:

```text
97 × 3 × 1.5 ≈ 440 requests a second
440 × 2 ms = 880 ms of writer time per second → 88% utilisation
```

At 88% the model gives about 17 ms per write on average and near 80 ms at the 99th percentile, with every page request on the process waiting too. The busiest evening of the year, not the average day, decides whether one box is enough. Name your peak scenario ("Sunday evening, first week of the autumn term") so others can challenge it.

## Load testing

A model is a guess with arithmetic. A **load test** checks it by sending synthetic traffic to a real deployment. There are four kinds.

| Kind | Traffic shape | Question it answers | Hoist example |
|---|---|---|---|
| Load test | Steady, at the expected peak | Do we meet our SLOs at the planned peak? | 440 sync requests a second for 30 minutes |
| Stress test | Rising until something breaks | Where is the limit, and how do we fail past it? | Raise the rate by 50 a second every 2 minutes until the 99th percentile passes 1 s |
| Soak test | Normal load for many hours | Does anything grow without limit? | 150 a second for 8 hours; watch memory, the SQLite write-ahead log and disk |
| Spike test | A sudden jump, then back down | Do we survive a burst, and do we recover? | 30 sign-ups and sign-in merges in one minute from one network address |

### What `npm run perf` measures, and what it does not

`npm run perf` runs `scripts/perf.ts`. It builds the app, checks size budgets (`scripts/perf-budgets.ts`), starts a production server on port 3100 with its own database (`data/perf.db`), runs the Playwright suite in `tests/perf/` with one worker, and runs Lighthouse on the landing page and a lesson page. `tests/perf/editor-tti.spec.ts` throttles the CPU 4×, measures from navigation until CodeMirror's editable element exists, three times per page, and asserts a median of at most 2,000 ms.

That is **lab performance for a single user**: one throttled browser and an otherwise idle server. It answers "is one visit fast on a mid-range laptop?" It cannot answer "does the server stay fast with 6,000 learners online?", because the server never has a second visitor. A page that is interactive in 1.5 seconds alone may take 4 seconds when its HTML waits behind a queue of sync writes.

### Designing a load test for `POST /api/progress/sync`

Sync is the first target, because the writer is the first limit. `app/api/progress/sync/route.ts` does six things per request: an Origin check (`guardMutation`), a session lookup (`requireSession`), validation against `SyncRequestSchema` with an 8 MiB body cap, `applySync`, a certificate check after the write, and `listCertificates`. Inside `lib/progress/server.ts`, `applySync` begins with `loadProgress(db, userId)`, which reads the learner's completions, saved code, activity, reveals, review cards and achievements, then merges and writes the difference. So the cost of a request grows with **the learner's whole history**, not just the batch. Empty test accounts give a flattering answer.

A useful test has five parts.

**1. A stated goal.** "At 440 requests a second for 30 minutes, with production-sized accounts, the 99th percentile stays under 250 ms and fewer than 0.1% of requests fail." Without a goal you get graphs but no decision.

**2. A realistic mix of requests.** The client in `lib/progress/sync.ts` sends batches of up to 200 events (`SYNC_BATCH_SIZE`), one second after the last change. The server accepts up to 500 (`MAX_EVENTS_PER_BATCH` in `lib/progress/sync-schema.ts`). A plausible mix, every share an *assumption* to replace with field data:

| Request type | Share | Shape |
|---|---|---|
| Ordinary edit | 85% | 1 to 5 events: activity counters, a code save, sometimes a completion |
| Reconnect after time offline | 10% | 50 to 200 events, oldest first |
| Sign-in merge | 4% | A guest snapshot with `full: true`, which returns the whole merged state |
| Largest valid batch | 1% | 500 events, the server's limit, to check the worst case stays bounded |

**3. Seeded data.** Load the test database with, say, 50,000 accounts with a realistic spread of history: many with a few completions, some with hundreds of completions and dozens of saved projects. Every event type is **idempotent** (applying it twice has the same effect as once), so replaying identical events gives `applySync` nothing to write. Give each generated event a fresh id and timestamp.

**4. An open arrival model.** A **closed model** has a fixed number of virtual users, each waiting for its response before sending again. When the server slows, so does the load, and the measured latency looks better than learners would see. This error is called **coordinated omission**: the tool stops sending during exactly the moments that matter. Real learners do not wait for each other. Use an **open model**, which sends at a fixed rate whatever the responses do, and time each request from the moment it was *scheduled*.

*Illustrative sketch, not code from the repository.* It assumes sessions were created beforehand and shows only the scheduling idea:

```ts
// Open-model load generator: send at a fixed rate, time from the scheduled moment.
const RATE = 440; // requests per second
const DURATION_MS = 30 * 60_000;
const start = performance.now();
const latencies: number[] = [];
let failures = 0;

for (let i = 0; i < (RATE * DURATION_MS) / 1000; i++) {
  const scheduledAt = start + (i * 1000) / RATE;
  const delay = scheduledAt - performance.now();
  if (delay > 0) await new Promise((r) => setTimeout(r, delay));

  const { cookie, body } = nextRequest(); // picks a seeded account and a mix entry
  fetch(`${BASE}/api/progress/sync`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, cookie },
    body: JSON.stringify(body),
  })
    .then((res) => { if (res.status >= 500) failures++; })
    .catch(() => { failures++; })
    .finally(() => latencies.push(performance.now() - scheduledAt)); // not "sent at"
}
```

The `origin` header matters. `guardMutation` answers 403 when the Origin is missing or foreign, and the test would then measure how fast the server says no.

**5. Measurements on both sides.** From the generator: latency percentiles and errors by status code. From the server: event-loop delay, time inside `applySync`, memory, and the size of the SQLite write-ahead log. The first tells you *that* the system is slow; the second tells you *why*.

A spike test can also find a design problem. `lib/auth/rate-limit.ts` allows 5 sign-ups per client address, then one every 2 minutes, keyed by `clientIp` from `lib/auth/request.ts`. A classroom of 30 often shares one public address. Five sign up at once; the other 25 get one slot every 2 minutes, so the last student waits 25 × 2 = 50 minutes. A test that spreads requests across many addresses never finds this.

### Environment parity

**Environment parity** means the test environment matches production in everything that changes the answer: processor class and speed, disk type (SQLite's commit cost depends on the disk), Node.js version, a production build, and data volume. `tests/perf/playwright.config.ts` measures only a production server, because the development server compiles pages on first visit.

Hoist has a recorded example. The "Full end-to-end run" section of `DECISIONS.md` says performance verdicts count only from runs on AC power with OneDrive idle, because the 2026-10-15 runs were on battery at 1.0 GHz. `PROGRESS.md` records Lighthouse scores of 84 to 94 and about 6 seconds to editor interactive at 4× throttling, against about 1.5 seconds in the earlier valid run, with first-load JavaScript within 1 KiB of the earlier build. The record draws the only safe conclusion: the result cannot be told apart from the machine state until the run is repeated on AC power. Two more rules: keep the load generator off the machine under test, and record the environment next to every result.

## Error budgets

An **error budget** is the amount of failure an SLO allows over its window:

```text
error budget = 1 − SLO
```

Take the observability chapter's example SLO: 99.5% of sync requests succeed over 28 days. The budget is 0.5%. At chapter 1's 8.4 million requests a day:

```text
8,400,000 × 28 = 235,200,000 requests in the window
235,200,000 × 0.005 = 1,176,000 failed requests allowed
```

In time, 28 days is 40,320 minutes, and 0.5% of that is about 202 minutes of complete failure. The budget turns "is reliability good enough?" into a balance you can spend and check.

### An error budget policy

A budget changes behaviour only if the team agrees in advance what happens when it runs low. That written agreement, signed by the product owner and the engineering lead, is an **error budget policy**. A starting version for Hoist:

1. **Under 50% spent:** ship as normal. Spare budget can pay for risky but valuable changes, such as a database migration.
2. **Over 50% spent with more than half the window left:** the largest cause of spent budget becomes the top item of the next planning cycle.
3. **Budget exhausted:** feature releases stop until the 28-day figure is back inside the SLO. Fixes, security patches and reliability work continue.
4. **Any single incident that spends more than 20% of the budget** gets a written postmortem ([Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md)).

### Burn-rate alerts

The **burn rate** is how fast you are spending the budget compared with spending it evenly. A burn rate of 1 uses exactly the whole budget by the end of the window. A burn rate of 10 uses it in a tenth of the window, about 2.8 days out of 28.

Alert on burn rate rather than on "error rate above 0.5%": a brief blip above the line does not matter, but a steady burn does. The window is 28 × 24 = 672 hours. To page someone when one hour of failures spends 2% of the budget:

```text
burn rate = 0.02 × 672 ÷ 1 = 13.4
error rate threshold = 13.4 × 0.5% ≈ 6.7% of sync requests failing over the last hour
```

| Alert | Budget spent | Over | Burn rate | Error rate that triggers it | Response |
|---|---|---|---|---|---|
| Page | 2% | 1 hour | 13.4 | 6.7% | Someone looks now |
| Page | 5% | 6 hours | 5.6 | 2.8% | Someone looks now |
| Ticket | 10% | 3 days | 0.93 | 0.47% | Look during working hours |

Pair each window with a short one (the last 5 minutes must also exceed the threshold), so the alert clears soon after the fix instead of firing for another hour.

### Choose SLOs learners would feel

Raw uptime is a poor SLO for Hoist. Lessons are prerendered, code runs in the browser, and progress is saved to IndexedDB first, so a 30-minute server outage is mostly invisible: the queue in `lib/progress/sync.ts` retries with backoff up to 60 seconds and catches up. Yet a broken `public/sandbox/runtime.js` would pass every health check while no learner could run a line of code. An uptime SLO pages for the first and misses the second.

Choose indicators that match what a learner notices. The objectives below are illustrative choices:

| SLI | Why a learner feels it | Example SLO, 28 days | Budget |
|---|---|---|---|
| Sync freshness: share of queued events acknowledged within 60 s while the device is online | Progress made on a laptop appears on a phone | 99% | 1% |
| Editor ready: share of lesson page loads where the editor accepts input within 2 s, field data | SPEC 8's two-second promise, measured the way `tests/perf/editor-tti.spec.ts` measures it in the lab | 90% | 10% |
| Run outcome: share of runs that end in output or a learner-facing message, not a host crash | Pressing Run always does something sensible | 99.9% | 0.1% |
| Sign-in: share of valid log-ins answered without a server error (a 5xx status) | Getting into the account at the start of a lesson | 99.9% | 0.1% |

Sync freshness is measured on the device, from queueing to acknowledgement, so it captures retries, backoff and server slowness in one number and ignores failures the queue quickly recovered from. It needs a small, privacy-preserving report from the client.

## Autoscaling

**Autoscaling** adds or removes instances automatically in response to a signal. It needs three decisions.

**What to scale on.** Use the signal closest to the real limit. Machine-wide processor use is a weak signal for Node.js, because one busy process uses only one core. Better signals are event-loop delay, in-flight requests per instance (Little's law again: rate × latency), or, for background workers, the age of the oldest queued message ([Asynchronous work](05-asynchronous-work.md)). Never scale on a limit that more instances cannot fix. If the database is the bottleneck, more app servers only add contention.

**Cooldowns.** A **cooldown** is a pause after a scaling action before the next one is allowed. Without one, the system adds instances, load per instance drops, it removes them, load rises, and it repeats. This is called **flapping**. A common shape: scale out quickly (a 1-minute cooldown, up to 50% more instances) and scale in slowly (a 10-minute cooldown, one instance at a time). Spare capacity costs money; missing capacity costs latency.

**Cold starts.** A **cold start** is the delay before a new instance can serve at full speed. For Hoist it includes starting the Next.js server, `getDb()` running Drizzle migrations on first use (`lib/db/client.ts`), and `getContentIndex()` loading all content on the first sync request (`lib/progress/server-index.ts`, cached after that first build in production). An instance that takes a minute to warm up cannot help with a one-minute classroom burst. For predictable peaks, use **scheduled scaling**: add capacity before term-time evenings.

### The parts that cannot scale out

Autoscaling assumes stateless instances. Two pieces of Hoist's state rule it out today:

- **The SQLite file.** `data/hoist.db` (the default `DB_PATH` in `lib/db/client.ts`) has one writer and lives on one machine's disk. An instance on another machine cannot share it.
- **The rate limiter.** `authLimiter()` in `lib/auth/rate-limit.ts` keeps its buckets in a `Map` on `globalThis`. Two instances would each allow the full limit.

So Hoist's capacity plan today is one machine sized for the busiest evening of the year, behind a CDN (content delivery network). Autoscaling becomes useful at stage 3 of the roadmap in [From one box to many](02-from-one-box-to-many.md), after the move to Postgres and a shared rate limiter, and even then only for the app servers. The database is scaled up deliberately, not automatically.

## Cost

The useful cost number is not the monthly bill but **unit economics**: what one unit of use costs to serve. For Hoist the natural unit is the **monthly active learner** (MAL), anyone who opened a lesson that month. Cost per MAL is the monthly bill divided by MAL; compare it with revenue per MAL.

Every price below is a round *assumption* to show the method; replace them with real quotes. The scenario is chapter 1's 100,000 daily learners, assumed to come from 300,000 MAL.

### The biggest cost decision is already made

SPEC 4 says learner code never reaches the server; it runs in a browser sandbox. That one decision removes the most expensive line from Hoist's bill. Here is what a server-side runner would add, priced per **vCPU**, one virtual processor core:

```text
Runs per daily learner per day:    40              (assumption; live preview could double it)
Runs a day:                        100,000 × 40 = 4,000,000
Processor time per run:            0.5 vCPU-seconds (assumption, including sandbox start-up)
Processor time a day:              4,000,000 × 0.5 = 2,000,000 vCPU-seconds ≈ 556 vCPU-hours
Average busy processors:           556 ÷ 24 ≈ 23 vCPUs
Provisioned at 50% utilisation:    ≈ 46 vCPUs average; allow 70 for peaks and scaling lag
Monthly cost at $0.04 a vCPU-hour: 70 × 720 hours × $0.04 ≈ $2,016
Per run:                           $2,016 ÷ 120,000,000 runs ≈ $0.000017, about 1.7 cents per thousand
```

Under two cents per thousand runs sounds small, yet it is more than the rest of the infrastructure in the comparison below put together. Other costs are not on the bill: every run needs a network round trip, running untrusted code on servers is a serious security project ([Security and multi-tenancy at scale](11-security-and-multi-tenancy.md)), and runs would need a connection, which breaks the SPEC 5.18 promise that lessons in progress keep working offline.

### Static prerendering

`PROGRESS.md` records a production build of 910 static pages. A **prerendered** page is HTML produced once at build time, so serving it is a file read or a CDN cache hit that never reaches the server. Its cost per view is almost all bandwidth leaving your network. That outgoing traffic is called **egress**, and most providers charge for it per gigabyte.

### Egress for the search index

`public/search-index.json` is 895,553 bytes on disk today, about 875 KiB, and about 213 KiB with gzip. The client fetches it on the first search of a page load (`lib/search/client.ts`). Using chapter 1's assumption that 20% of daily learners search once a day, at $0.08 per GB of egress:

```text
Searches a month:  100,000 × 0.2 × 30 = 600,000
With gzip:         600,000 × 213 KiB ≈ 122 GiB → about $10
Uncompressed:      600,000 × 875 KiB ≈ 501 GiB → about $43
```

Both figures are small in dollars. The larger cost is the learner's time: about 0.7 seconds on a 10 Mbit/s connection before the first search works. Count time and money separately; [Caching layers and invalidation](04-caching-and-invalidation.md) covers the levers for time.

### Storage for saved code

Signed-in learners' saved code is stored as text in the `saved_code` table. At chapter 1's assumed 100 KB per registered learner, 1,000,000 × 100 KB = 100 GB: about $10 a month for the disk and a few times that for backups. Storage is cheap; the risk is the tail. `lib/progress/limits.ts` caps a saved file set at 50 files of 200,000 characters each, and the sync body is capped at 8 MiB, but those caps bound one request, not one account. A model built on the average is wrong in exactly the month someone abuses it.

## Making the trade visible

Put the options side by side, with the same scenario and labelled assumptions, so the people deciding see what they buy. Monthly figures, 300,000 MAL:

| | A. One box and a CDN | B. Stateless servers and managed Postgres | C. B plus a server-side runner |
|---|---|---|---|
| Compute | 1 large machine, $200 | 3 app servers, $240, plus load balancer, $25 | B, plus about 70 vCPUs for runs, $2,016 |
| Database | SQLite on local disk, in the compute price | Primary and standby, $700 | As B |
| CDN egress (pages, assets, search index) | $370 | $370 | $370 |
| Storage and backups | $40 | $40 | $40 |
| **Monthly total** | **about $610** | **about $1,375** | **about $3,390** |
| **Cost per MAL** | **$0.002** | **$0.005** | **$0.011** |
| Availability ceiling | One machine; a disk failure means hours down and loss since the last backup | Survives one server or database machine failing | As B, but runs fail whenever the runner fleet does |
| What learners feel when the server is down | Little: lessons from the CDN, code runs locally, progress queues | Rarely down | Code stops running, including offline |
| Engineering effort | Low | A migration project | B plus a hardened sandbox service |

The CDN line assumes 90 million page loads a month (100,000 daily learners × 30 pages × 30 days) at about 50 KB each after browser caching: 4.5 TB at $0.08 per GB is about $360, plus the search index. It is option A's largest line, which is common for products that serve mostly static pages.

The trade-off to choose for Hoist: stay with option A while the capacity model and load tests say one box carries the busiest evening, and move to B when the availability target needs a second machine or the writer passes 70% at the named peak. Reject C. It costs more than five times as much per learner as A, adds a large security surface, and breaks offline learning, to run code the learner's device already runs for free. [Four worked case studies](12-case-studies.md) designs one anyway, for the day a need such as a language browsers cannot run justifies it.

## Key takeaways

- Little's law (L = λ × W) sizes what you cannot measure directly, such as learners online and connections in use, and shows that in-flight work grows with latency as well as traffic.
- Waiting time grows like S ÷ (1 − ρ): at 80% busy a request waits four service times, and the tail rises first, so plan for about 50% at a named, seasonal peak.
- `npm run perf` measures one learner on an idle server; a load test for sync needs an open arrival model, seeded accounts with realistic histories, real request origins and an environment that matches production.
- An error budget is 1 − SLO; a signed policy and burn-rate alerts turn it into decisions, and the SLIs should be ones learners feel, such as sync freshness and editor ready time.
- Know your cost per learner: running learner code in the browser is Hoist's largest saving, egress is the largest line, and storage risk lives in the largest accounts, not the average.

## Try it

Build a spreadsheet model of Hoist's monthly cost at 10,000, 100,000 and 1,000,000 monthly active learners. Put every input on an "Assumptions" sheet, one per row, with its value, unit and source (a file path, a measurement, or the word "assumption"). Include the daily-to-monthly ratio, pages and bytes per page, search share, sync rate and write time, storage per learner, peak factor, target utilisation and each price. On a second sheet, derive peak sync rate, writer utilisation, egress and storage for each column, choose option A or B for each, and total the cost and the cost per learner. Then double the two inputs you trust least and note which column changes architecture. Allow 50 minutes.

## Senior signals

- They name the peak they size for ("Sunday evening, first week of term"), show the utilisation it implies, and keep it well below the point where waiting time climbs steeply.
- They ask how a load test was run (open or closed model, seeded data, where the traffic came from, on what hardware) before they believe its numbers, and they record the environment next to every result.
- They talk about cost per learner rather than the monthly bill, and they put options in one table with labelled assumptions so a non-engineer can see what each choice buys.

---

Next: [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md)
