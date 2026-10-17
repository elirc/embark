# Cost engineering

> **Reading time:** 18 minutes
> **Prerequisites:** [Capacity, cost and SLOs](10-capacity-cost-and-slos.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md), [Observability at scale](22-observability-at-scale.md)
> **Summary:** Managing cost as a design property: building cost models, pricing a single feature, right-sizing, data-transfer architecture, storage lifecycle, hidden lines such as telemetry and CI, and making cost visible to the people who decide.

Ask a team how fast a new endpoint will be and someone will guess a number in milliseconds. Ask what it will cost each month and usually nobody has a number. Most teams learn the cost of a design from the bill, weeks after the design is fixed and the code is in production.

This chapter argues that cost is a property of a design, like latency or availability. You can estimate it before you build, you can trade it against other properties, and you can test for it. An engineer who can say "this feature costs about a quarter of a cent per learner a month, and almost all of that is our own time" makes better trade-offs, and wins more arguments, than one who says "it should be cheap".

[Capacity, cost and SLOs](10-capacity-cost-and-slos.md) introduced **unit economics**: what one unit of use costs to serve. Its unit is the **monthly active learner** (MAL), anyone who opened a lesson that month, and its scenario is 300,000 MAL. It priced a server-side runner at about $2,016 a month, search-index egress at about $10 to $43, saved-code storage at about $10 plus backups, and compared three architectures in an options table (A at about $610 a month, B at about $1,375, C at about $3,390). This chapter uses those figures and does not recompute them. [Operating what you ship](../05-delivery/08-operating-what-you-ship.md) covered the running cost of a feature in people's time. Model costs for AI features belong to [Cost and latency engineering](../10-ai-engineering/10-cost-and-latency-engineering.md) and are left out here.

Every price below is a round number labelled as an assumption. None is a quote from any provider. Replace them with your own before you decide anything.

## Cost is a design property

### Total cost and unit cost

**Total cost** is the bill: what the whole system costs in a month. **Unit cost** is that bill divided by a unit of use, such as cost per MAL or cost per thousand sync requests. Total cost tells finance what to pay. Unit cost tells engineers whether the design is healthy.

The two can move in opposite directions. If Hoist doubles its learners and the bill rises by half, total cost went up and unit cost went down. That is a good month. If the bill doubles while learners stay flat, something in the design is growing on its own: a log level left at debug, a table without retention, a cache that stopped hitting. Unit cost is the number that shows it.

### Fixed, variable and step costs

Costs come in three shapes, and a design changes which shape dominates.

| Shape | Definition | Hoist example | How unit cost behaves as learners grow |
|---|---|---|---|
| Fixed | Paid whatever the traffic | The one machine in option A; an on-call rotation | Falls |
| Variable | Grows in step with use | CDN egress for pages; stored saved code | Stays flat |
| Step | Flat until a threshold, then jumps | Moving from option A to option B when the writer passes 70% busy at the named peak | Falls, jumps at each step, then falls again |

A **step cost** deserves the most attention, because it is where a design decision hides inside a growth curve. In chapter 10's table the move from A to B more than doubles the monthly bill. Nothing about the learners changed on the day of the move. A design that pushes the step further out, for example by keeping page traffic off the process that writes to SQLite, is worth real money.

### What a feature costs

A feature's cost has three parts, and engineers usually count only the first.

- **Infrastructure:** compute, storage, data transfer and telemetry that the feature uses.
- **Operations:** the ongoing work to keep it healthy: alerts, on-call time, dependency upgrades, data clean-up. [Operating what you ship](../05-delivery/08-operating-what-you-ship.md) lists four such costs for Hoist, such as deletion tombstones in `code_deletions` whose expired rows are deleted only during that account's next full sync.
- **People:** the time to design, build, test and review it, plus the time to change it later.

For a product of Hoist's size, the people part is almost always the largest. The worked example below shows this with numbers.

## Building a cost model

A **cost model** connects what the system does to what it costs. It has two kinds of input.

- **Drivers** are quantities of use: requests a month, bytes stored, gigabytes sent, hours of engineering time. They come from the product: how many learners, how often they act, how big each action is.
- **Unit prices** are the cost of one unit of each driver: dollars per vCPU-hour, per gigabyte-month, per gigabyte sent, per engineer-hour.

Each line of the model is a driver multiplied by a unit price. The model is the sum of the lines, divided by the unit you care about.

### Which assumptions dominate

Most drivers are products of several assumptions. Syncing learners equals MAL times the share who use the feature times the share who are signed in. A chain of three guesses, each off by a factor of two, can be off by a factor of eight. The assumptions that dominate are the ones that are both uncertain and multiplied together, and the ones attached to the most expensive price.

You find them with a **sensitivity check**: change one assumption at a time, usually by doubling it, and record how much the total moves. Sort the results by size. The result is often drawn as a **tornado chart**, a bar chart with the widest bar at the top, but a sorted table works as well. The top row is the assumption to measure before anyone believes the model.

### A structure you can reuse

The [system design doc template](../templates/system-design-doc.md) has a "Capacity, SLOs and cost" section. Fill its cost part with the same seven headings each time, so reviewers know where to look.

*Illustrative sketch of a cost section, not a file in the repository:*

```text
Cost
1. Unit:        cost per MAL a month (also per 1,000 requests if useful)
2. Scope:       what is in (new infrastructure, operations, people) and what is not
3. Drivers:     one row each: name, value, unit, source (measurement, file path, or "assumption")
4. Prices:      one row each: name, value, unit, labelled assumption or quote with its date
5. Lines:       compute, storage, transfer, telemetry, operations, people; driver × price
6. Scales:      three columns, for example 30,000 / 300,000 / 3,000,000 MAL
7. Sensitivity: double each assumption; sort by how much the total moves
   Dominant driver, and the design decision it implies (one sentence)
```

The last line matters most. A cost model that does not change a decision was not worth building.

## Pricing one feature: Studio history sync

### The feature today

The Studio keeps its data in the browser only. `lib/studio/data.ts` defines the storage key `STUDIO_STORAGE_KEY = "hoist:studio:v1"` and the cap `MAX_ATTEMPTS = 30000`, and `lib/studio/store.ts` reads and writes the whole document to `localStorage`, with writes debounced by `STUDIO_WRITE_DELAY_MS = 300`. Each attempt is a small record (`StudioAttempt` in `lib/studio/types.ts`): a concept id, a mode id, an outcome (`completed`, `correct`, `incorrect` or `revisit`) and a timestamp. A learner who moves from laptop to phone starts the Studio's history again.

The proposal is to keep that history on the server for signed-in learners, so it follows them between devices. `mergeStudioData` in `lib/studio/data.ts` already merges imports by keying each attempt on its time, concept, mode and outcome, so applying the same attempt twice has no effect. A server design can reuse that idea.

### Two designs with different costs

There are two obvious ways to build it.

**Design 1: sync the whole document.** On each debounced write, send the whole `hoist:studio:v1` document to the server and store it as one value. It is easy to build, because the client already serializes the whole document for `localStorage`.

**Design 2: append attempts.** Send only new attempts, in small batches, and store one row per attempt. Pull the history on sign-in and when a page comes back into view, the "refresh on focus" step that [Real-time systems](17-real-time-systems.md) recommends for progress.

The difference is write volume. Assume a document of 300 KB (attempts, notes and drafts) and 400 saves a month for each syncing learner. Design 1 writes 400 × 300 KB = 120 MB a month per learner to the database. Design 2 writes 200 attempts × 200 bytes = 40 KB. That is about 3,000 times less. Every byte written is also written to the database's log, copied to backups and, in option B, sent to a standby. [Storage internals an engineer must know](13-storage-internals.md) explains why rewriting large values is expensive below the query. The rest of this section prices design 2.

### Assumptions

| Input | Value | Source |
|---|---|---|
| Monthly active learners | 300,000 | Chapter 10's scenario |
| Share of MAL who use the Studio | 30% | Assumption |
| Share signed in | 70% | Assumption, as in [Real-time systems](17-real-time-systems.md) |
| Syncing learners | 300,000 × 0.3 × 0.7 = 63,000 | Derived |
| Attempts per syncing learner a month | 200 | Assumption |
| Attempts per write request | 5 | Assumption (batched, like progress sync) |
| Full history pulls per learner a month | 4 | Assumption (new device, sign-in, focus after a long gap) |
| Server time | 5 ms per write, 20 ms per pull | Assumption |
| Stored bytes per attempt, row and index | 200 bytes | Assumption |
| History after 12 months | 2,400 attempts | 200 × 12 |
| Pull size | 2,400 × about 110 bytes of JSON, gzip at 5 to 1: about 53 KB | Assumption |
| Telemetry per request | 1 KB of log and trace data | Assumption |
| Backup bytes | 3 × live bytes | Assumption (a weekly full copy plus daily changes, kept 30 days) |
| Build effort | 3 engineer-weeks, spread over 24 months | Assumption |
| Operations | 3 hours a month (alerts, upgrades, support questions) | Assumption |

Prices, all assumptions: $0.04 per vCPU-hour and $0.08 per GB of internet egress (both from chapter 10), $0.10 per GB-month of database disk, $0.02 per GB-month of backup storage, $0.50 per GB of telemetry ingested and kept for 30 days, and $100 per engineer-hour fully loaded (salary plus overheads).

### The estimate

```text
Requests a month
  Writes:  63,000 × 200 ÷ 5        = 2,520,000
  Pulls:   63,000 × 4              =   252,000

Compute
  Server time: 2,520,000 × 5 ms + 252,000 × 20 ms = 12,600 s + 5,040 s = 17,640 vCPU-s ≈ 4.9 vCPU-hours
  At 50% target utilisation: ≈ 10 vCPU-hours × $0.04            ≈ $0.40

Storage (at month 12)
  Live:     63,000 × 2,400 × 200 B ≈ 30 GB × $0.10              ≈ $3.00
  Backups:  30 GB × 3 = 90 GB × $0.02                           ≈ $1.80

Egress
  Pulls:    252,000 × 53 KB        ≈ 13.4 GB
  Replies:  2,520,000 × 1 KB       ≈  2.5 GB
  Total:    ≈ 16 GB × $0.08                                     ≈ $1.30

Telemetry
  (2,520,000 + 252,000) × 1 KB ≈ 2.8 GB × $0.50                 ≈ $1.40

Infrastructure subtotal                                         ≈ $8 a month

People
  Build:       3 weeks × 40 h × $100 = $12,000 ÷ 24 months      ≈ $500
  Operations:  3 h × $100                                       ≈ $300
People subtotal                                                 ≈ $800 a month

Total ≈ $808 a month → $808 ÷ 300,000 ≈ $0.0027 per MAL
```

Infrastructure is about 1% of the feature's cost. It adds about $8 to option A's $610 bill. The rest is people.

### Three scales

Infrastructure grows with learners. People cost does not, except that operations grow a little with more users and more support questions (assumed 6 hours a month at the largest scale).

| | 30,000 MAL | 300,000 MAL | 3,000,000 MAL |
|---|---|---|---|
| Syncing learners | 6,300 | 63,000 | 630,000 |
| Compute | $0.04 | $0.40 | $4 |
| Storage and backups | $0.48 | $4.80 | $48 |
| Egress | $0.13 | $1.30 | $13 |
| Telemetry | $0.14 | $1.40 | $14 |
| Operations | $300 | $300 | $600 |
| Build, spread over 24 months | $500 | $500 | $500 |
| **Monthly total** | **about $801** | **about $808** | **about $1,179** |
| **Cost per MAL** | **$0.027** | **$0.0027** | **$0.0004** |

### Sensitivity

Double each assumption alone and see how far the 300,000 MAL total moves:

| Assumption doubled | Total becomes | Change |
|---|---|---|
| Build effort, 3 to 6 weeks | about $1,308 | +62% |
| Operations, 3 to 6 hours a month | about $1,108 | +37% |
| Attempts per learner a month | about $816 | +1% |
| Stored bytes per attempt | about $813 | under +1% |
| Telemetry per request | about $809 | under +1% |

The dominant driver is engineering time, at every scale. Inside the infrastructure lines, storage leads and is the only line that grows every month the feature runs: history at month 24 is twice history at month 12. `MAX_ATTEMPTS` bounds the worst learner at 30,000 × 200 bytes, about 6 MB, which at 200 attempts a month takes 12.5 years to reach.

So the decision is not "can we afford the servers?" It is "is history on every device worth three engineer-weeks and three hours a month?" That is a product question, and the model hands it to the people who own product questions. If the answer is yes, choose design 2: design 1 costs about the same to build and multiplies the write volume by thousands.

## Right-sizing

**Right-sizing** means choosing the smallest machine, or the fewest instances, that still meets your targets. It starts with measurement, not with the provider's list of machine sizes.

### Look at the distribution, not the average

Utilisation averaged over a month hides everything that matters. A machine that is 12% busy on average may be 35% busy at the 95th percentile (p95, the value 95% of samples stay below) and 70% busy on a Sunday evening in the first week of term. Size it from the average and it fails at the named peak. Size it from the single worst minute and you pay all month for a spike that lasts one minute.

Collect at least two weeks of samples that include a real peak. Then size on a high percentile of the busiest period, against the headroom target from [Capacity, cost and SLOs](10-capacity-cost-and-slos.md): about 50% processor use at peak, because waiting time climbs steeply after that.

### Find the resource that binds

A workload is **CPU-bound** when the processor runs out first and **memory-bound** when memory runs out first. Paying for a larger processor does not help a memory-bound process, and the reverse is also true.

The two fail differently, so they need different headroom. A processor at 100% makes requests slow. Memory at 100% makes the process crash, or the operating system stops it. Plan processor headroom around waiting time, and memory headroom around the largest burst you expect, with a hard margin.

Hoist's server has a memory floor that does not depend on traffic. `getContentIndex()` in `lib/progress/server-index.ts` builds an index of all content and, in production, keeps it in memory for the life of the process. Every extra instance pays for that copy again. Measure the resident memory of an idle production server before choosing a machine size, then add the peak.

### Floors are a fixed cost

An autoscaling group has a minimum instance count, its **floor**. [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) explains when Hoist can autoscale at all (not before it moves off one SQLite file). When it does, a floor of two instances is paid every hour of the month, including at 4 a.m. when one would do. That is the price of surviving one failure. Write it in the model as an availability cost, not as waste, so nobody removes it to save money.

### Commitments and on-demand

Most providers sell capacity two ways. **On-demand** capacity is paid by the hour and can be released at any time. A **commitment** is a promise to pay for a set amount for a term, often one or three years, in exchange for a lower rate.

The arithmetic is simple. If a commitment gives a discount of d, it pays only when you would have used more than 1 − d of the committed capacity anyway. At an assumed 30% discount, you must use more than 70% of what you commit to, averaged over the whole term. Commit to the floor you are sure of, and keep the peaks on demand. A commitment bought during a growth spurt, before usage settles, can cost more than it saves.

## Data transfer

Data transfer is billed by where the bytes go, and the same gigabyte can cost very different amounts.

| Path | Example | Assumed price | Notes |
|---|---|---|---|
| Inside one zone | App server to a database in the same zone | Free | A **zone** is a separate data centre within one region |
| Between zones | App server in zone 1 to the database primary in zone 2 | $0.01 per GB | Some providers charge each direction |
| Between regions | Replication to a standby in another region | $0.02 per GB | [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md) estimated about $3,000 a month for this |
| To the internet | Pages and assets to learners | $0.08 per GB | Chapter 10's assumption |

Cross-zone traffic is the line people miss. In option B, app servers spread over three zones talk to one database primary, so about two thirds of database traffic crosses a zone. `applySync` in `lib/progress/server.ts` starts by loading the learner's whole history, so every sync reads far more than it writes. Assume 20 KB read per sync (an assumption) at chapter 10's 8.4 million syncs a day:

```text
8,400,000 × 20 KB ≈ 168 GB a day × 2/3 cross-zone ≈ 112 GB a day
112 GB × 30 ≈ 3,400 GB a month × $0.01 ≈ $34, or $68 if both directions are charged
```

Small, but it scales with the size of each learner's history, not only with the number of learners. Reading less per sync reduces it, and the same change makes sync faster.

### CDN offload

A CDN (content delivery network) serves cached copies from servers near the learner, called **edges**. The server behind it, which holds the real copies, is the **origin**. The **offload ratio** is the share of traffic the edges answer without asking the origin. It can be measured by requests or by bytes, and the two differ: a few large cached files can give a high byte ratio while many small revalidations keep the request ratio low.

Take chapter 10's figures: 90 million page loads and about 4.5 TB from the CDN a month. Assume 5 requests reach the CDN per page load, so 450 million requests, and assume $0.09 per GB for the origin's own egress. For simplicity the table applies the same offload ratio to bytes and to requests.

| Offload | Origin bytes | Origin egress cost | Origin requests a month | Average a second | Peak (× 3) |
|---|---|---|---|---|---|
| 80% | 4,500 GB × 0.20 = 900 GB | $81 | 90,000,000 | about 35 | about 100 |
| 95% | 225 GB | $20 | 22,500,000 | about 9 | about 26 |
| 99% | 45 GB | $4 | 4,500,000 | about 2 | about 5 |

Going from 80% to 99% saves about $77 a month. That is not the main reason to do it. At 80% the origin answers about 100 requests a second at peak, and on Hoist's single process those requests queue behind sync writes to SQLite. Offload buys back writer capacity, which postpones the step to option B.

Hoist's offload is decided by file names. Files under `/_next/static/` carry a content hash in their name and can be cached for a year ([From one box to many](02-from-one-box-to-many.md), [Caching layers and invalidation](04-caching-and-invalidation.md)). `public/search-index.json` and `public/sandbox/runtime.js` have no hash, so browsers revalidate them: a cheap request, but a request to the origin unless the CDN is given its own cache time for them. Content-hashing those two files moves them into the first group. [Design a CDN strategy for the sandbox runtime](../07-practice/29-design-a-cdn-strategy-for-the-sandbox-runtime.md) works through that change.

### Byte budgets are cost controls

The CDN bill is bytes times price, whatever the offload. So the bigger lever is how many bytes each page sends. `scripts/perf-budgets.ts` sets four budgets: 200 KiB of gzipped first-load JavaScript for the landing page, 300 KiB for a lesson page (the editor chunk aside), 950 KiB on disk for the search index and 120 KiB on disk for the sandbox runtime. CI runs `npm run perf:budgets` after every build. Today the two files are 895,553 bytes and 90,390 bytes on disk.

Those budgets were set for speed. They also cap cost. Each deploy that changes a hashed chunk gives it a new name, which every returning browser downloads once. Suppose 20% of page loads fetch lesson chunks fresh, from first visits and from the first visit after a deploy (an assumption), and a change adds 100 KiB to the lesson's first load:

```text
90,000,000 × 20% = 18,000,000 fresh loads × 100 KiB ≈ 1.8 TB a month
1.8 TB × $0.08 per GB ≈ $147 a month, and every one of those learners waits longer
```

That one regression costs more each month than all the infrastructure for Studio history sync at 3,000,000 MAL. A budget that fails the build stops it before it reaches the bill.

## Storage lifecycle

Stored bytes have a lifecycle: written, read often, read rarely, kept for a reason, deleted. Each stage can live on a cheaper **tier**, a class of storage with its own price, speed and retrieval cost.

| Tier | Good for | Relative storage price | Catch |
|---|---|---|---|
| Database disk | Data read on every request | Highest | You pay for speed whether or not the data is read |
| Object store, standard | Large bodies read sometimes | Lower | A round trip per object ([Storage internals](13-storage-internals.md)) |
| Object store, infrequent access | Backups, old exports | Lower again | A fee per gigabyte read back |
| Archive | Records kept for legal reasons | Lowest | Hours to read back; minimum storage periods |

**Retention** is how long data is kept before it is deleted. It should be a written rule enforced by code, not a hope. Hoist has two examples. `CODE_DELETION_TTL_MS` in `lib/progress/server.ts` keeps deletion tombstones for 90 days. The CI workflow uploads the Playwright report only when the end-to-end job fails, and keeps it for 14 days (`retention-days: 14`). [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md) treats retention as a privacy rule as well.

### Backups multiply bytes

Backups are the quiet multiplier. Chapter 10 put saved code at about 100 GB. Compare two backup schemes that both give 30 days of recovery points, at an assumed $0.02 per GB-month:

```text
30 daily full copies:            30 × 100 GB = 3,000 GB × $0.02 ≈ $60 a month
Weekly full copies plus daily changes
(5 full copies across the window, 2 GB changed a day, both assumptions):
                                 5 × 100 GB + 30 × 2 GB = 560 GB × $0.02 ≈ $11 a month
```

The scheme matters more than the price of the disk. And deletion must reach backups too, or "deleted" data lives on in every copy until that copy expires.

## Hidden lines

Some costs are in nobody's design doc, because no feature owns them.

### Telemetry

Logs, metrics and traces are a data system with their own bill, usually priced by bytes ingested and days kept. [Observability at scale](22-observability-at-scale.md) covers how to control them with sampling and cardinality budgets. The arithmetic alone is a warning. At chapter 10's 8.4 million syncs a day, one 1 KB log line per request is:

```text
8,400,000 × 1 KB × 30 ≈ 252 GB a month × $0.50 ≈ $126 a month
```

That is already more than ten times chapter 10's gzipped search-index egress. Leave debug logging on so each request writes five lines, and telemetry costs about $630 a month, more than option A's whole bill. Put telemetry volume in every cost model, and alert on it like any other line.

### Continuous integration

**Continuous integration** (CI) runs checks on every change. Its machines are billed by the **runner-minute**: one minute of one CI machine. `.github/workflows/ci.yml` runs three jobs on every push to `main` and on every pull request update: `ci` (lint, typecheck, unit tests and content validation), `build` (a production build and the size budgets) and `e2e` (the Playwright suite). Their timeouts are 20, 20 and 60 minutes. A newer push to the same branch cancels the run in progress.

Assume typical durations of 8, 7 and 25 minutes (measure yours from the run history), 20 runs a working day, 22 working days a month, and $0.01 per runner-minute (an assumption; many providers include a free allowance, ignored here):

```text
Runs a month:      20 × 22                = 440
Typical minutes:   440 × (8 + 7 + 25)     = 440 × 40  = 17,600 → $176 a month
Ceiling:           440 × (20 + 20 + 60)   = 440 × 100 = 44,000 → $440 a month
```

The end-to-end job uses more than 60% of the minutes. The workflow also repeats setup: `npm ci` runs in all three jobs, and `npx playwright install --with-deps chromium` in two. If setup takes two minutes a job, six of every 40 minutes go on getting ready.

### Developer time is the largest line

Now price the people waiting. Suppose someone waits for the end-to-end job on a quarter of runs:

```text
440 × 25% × 25 minutes = 2,750 minutes ≈ 46 hours × $100 ≈ $4,600 a month
```

That is about 26 times the runner bill. The cost lever in CI is speed: splitting the end-to-end suite across several machines, caching the browser install, running the slow job only when it can fail. Faster CI often uses more runner-minutes and still costs less money overall. The same logic sits under the Studio example, where people were 99% of the cost. Before you spend an engineer-hour to save a dollar of servers, compare the two costs.

## Making cost visible

A cost nobody can see cannot be managed. Four habits make it visible.

**Tag everything.** A **tag** is a label on a cloud resource, such as `feature=studio-sync`, `team=learning` or `env=production`. Most providers can split the bill by tag. Make tags a deploy-time requirement, for example a check in your [infrastructure as code](../05-delivery/10-infrastructure-as-code.md) that refuses an untagged resource.

**Allocate shared costs by a driver.** Some resources serve everyone: the database, the CDN, telemetry. Split them by a measured driver, such as each feature's share of database time or of bytes served, and say which driver you used. **Showback** reports each team's share to them. **Chargeback** bills it to their budget. Start with showback. It changes behaviour without starting arguments about accounting. [Multi-tenant SaaS architecture](23-multi-tenant-saas-architecture.md) applies the same idea per tenant.

**Alert on anomalies.** An **anomaly alert** fires when spend departs from its usual pattern. A simple rule: alert when a day's spend on a tag is more than 1.5 times the average of the same weekday over the last four weeks, and also more than a fixed amount, so tiny lines do not alert anyone. Send it as a ticket, not a page. A log level left on debug should be found within a day, not at the end of the month.

**Put a cost line in every design doc.** Use the structure from "Building a cost model". One sentence is the minimum: "This adds about $X a month at 300,000 MAL, $Y per MAL, and the dominant driver is Z." A reviewer can challenge one number far more easily than a feeling.

## What I would choose for Hoist

**Protect the two largest levers already chosen.** Learner code runs in the browser (SPEC section 4: "Learner code never reaches the server"), which avoids chapter 10's runner at about $2,016 a month and its security work. Lessons are prerendered: `PROGRESS.md` records a build of 910 static pages, which the CDN can serve without touching the origin. Any proposal that moves execution to a server, or turns a static page dynamic, should state its cost per MAL before it is discussed.

**Treat the byte budgets in CI as cost gates.** They already fail the build. Record in `DECISIONS.md` that raising a budget is a cost decision as well as a speed decision, and price it with the arithmetic above.

**Require a cost-per-MAL line in every system design doc.** Use the seven headings. Include people time and telemetry, because those are the lines that surprise.

**Buy no commitments until usage has been stable for three months.** Hoist's load is seasonal, and its architecture may still step from A to B. A one-year commitment to option A's machine could outlive option A.

The trade-off: this asks every design author for an extra half hour of arithmetic. In exchange, the team stops discovering its costs from the bill, and the expensive decisions, such as server-side execution, are argued with numbers.

## Key takeaways

- Cost is a design property: estimate it before building, as total and unit cost, and know which costs are fixed, variable or step costs, because step costs hide design decisions.
- A cost model is drivers times unit prices; a sensitivity check that doubles one assumption at a time shows which assumption to measure first.
- For a feature like Studio history sync, infrastructure is about 1% of the cost and engineering time is the rest; the design choice that matters (append attempts rather than rewrite the whole document) changes write volume by thousands of times.
- Right-size from the distribution at a named peak and from the resource that binds; treat floors as the price of availability, and commit only to usage that has been stable.
- Data transfer, backups, telemetry and CI are hidden lines; byte budgets, retention rules and tags turn them into controls, and developer time is the largest line of all.

## Try it

Build a one-page cost model for one Hoist feature of your choice: for example the "progress changed" stream from [Real-time systems](17-real-time-systems.md), version history for saved code, or downloadable certificates. List the drivers, one row each, with value, unit and source. Label every price as an assumption. Compute the compute, storage, transfer, telemetry, operations and people lines, and give the cost per MAL at 10,000, 100,000 and 1,000,000 MAL. Double each assumption once and name the single driver that dominates. End with one sentence on the design decision that driver implies. Keep it under an hour. The [capacity plan template](../templates/capacity-plan.md) is a useful frame if you want more structure.

## Senior signals

- They give the cost of a proposal as a cost per learner with labelled assumptions, and they include people time, telemetry and CI, not only servers.
- They find the step costs in a growth plan and design to push them further out, rather than treating the next bigger machine as inevitable.
- They turn cost rules into checks, such as byte budgets in CI, retention in code and required tags, so cost stays visible without anyone remembering to look.

---

Next: [Migrating between systems](25-migrating-between-systems.md)
