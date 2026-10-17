# Template: capacity plan

**How to use.** A capacity plan answers one question on a schedule: when do we run out of what, and what do we do first? Write one every quarter, and again before any known peak, such as a launch, the start of a term or a marketing push. It is not the same as the "Capacity, SLOs and cost" section of a [system design doc](system-design-doc.md). That section justifies a design once; this plan checks, each time, that the design still carries the load coming next. The owner writes it; reviewers are the people who would carry out the actions and the person who approves the spending. Read [Approaching a system design](../08-system-design/01-approaching-a-design.md) for how to make estimates, [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) for Little's law, utilisation, load tests and error budgets (this template does not repeat them), and [Observability for frontend engineers](../04-systems/06-observability.md) for where measured numbers come from. If the plan shows that nothing short of a redesign will do, stop and write a [system design doc](system-design-doc.md). Copy everything below the line and replace the italic guidance.

---

# Capacity plan: <system>, <period>

| Field | Value |
|---|---|
| Owner | *Your name* |
| Period covered | *For example: November 2026 to January 2027, including the January term start* |
| Status | *Draft, In review, Approved, or Superseded* |
| Reviewers | *Names, and what you want from each (for example "check the growth rate against sign-up data")* |
| Date | *Date of the current revision* |
| Previous plan | *Link. Say which of its forecasts came true, so readers can judge how far to trust this one* |

## Summary

*Three sentences: the first resource to run out, the date it does so under the expected scenario, and the action you recommend starting now.*

## Demand today

*Measured numbers only, each with its source: a dashboard, a log query or a file path. Include peak requests per second by endpoint (name the peak hour), storage used, and growth over the last period.*

## Demand forecast

*At least three scenarios: expected, high, and the known spike (launch, term start). Label every input "measurement" or "assumption". Show the arithmetic, one line per step, so a reviewer can redo it and disagree with a single input.*

## Resource inventory

*One row per resource that could run out: processor, the database writer, memory, disk, connections, bandwidth. Utilisation is current peak use divided by current capacity. The safe ceiling is below 100% because waiting time rises steeply as a resource gets busy (chapter 10 shows how fast). Say why you chose each ceiling.*

| Resource | Current capacity | Current peak use | Utilisation | Safe ceiling and why |
|---|---|---|---|---|
| *...* | *...* | *...* | *...* | *...* |

## Limiting resource and runway

*Runway is the time left before a resource reaches its safe ceiling. For each scenario, name the resource that gets there first and the date.*

## Evidence

*The load tests behind each capacity figure: what was run, when, and how the test environment differs from production (machine, disk, data volume, build). A capacity figure with no test behind it is an assumption; say so. See [Load and chaos testing](../03-quality/11-load-and-chaos-testing.md).*

## Thresholds and triggers

*A trigger is a measured value that starts an action. The lead time is how long the action takes from decision to done. The trigger must fire earlier than the lead time: if an action takes ten weeks, its trigger must fire at least ten weeks before the ceiling at your forecast growth rate.*

| Metric | Warning level | Action level | Lead time of the action | Owner |
|---|---|---|---|---|
| *...* | *...* | *...* | *...* | *...* |

## Actions

*Each action with its cost, effort, lead time, and what it buys (runway in weeks, or requests per second). Order them by runway bought per unit of effort.*

## Cost

*Cost per unit of work, such as per thousand daily learners, today and at the end of the period. Use your own quotes and bills, and state each price as an input with its source. Never present a vendor's list price from memory as fact. See [Cost engineering](../08-system-design/24-cost-engineering.md).*

## Risks and unknowns

*What would make this plan wrong: an untested capacity figure, a growth rate taken from one month of data, a feature launch that changes the request mix. Give each an owner and a date to resolve it.*

## Decision log

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| *Date* | *What was decided* | *Why* | *Who* |

---

## Example excerpt (illustrative, for Hoist)

*The learner numbers, growth rates, timings and lead times are invented, and each is labelled. The file paths, constants and limits are real.*

**Summary.** The first limit is the single SQLite writer, which also blocks the Node.js process while it writes. Under the expected scenario it passes its 50% ceiling in the first week of the January term. We recommend cutting the write time per sync request now (three weeks of work), and starting the Postgres move only if November growth runs above 15%, toward the high scenario.

**Demand today.** Server load comes almost entirely from `POST /api/progress/sync` (`app/api/progress/sync/route.ts`). Guests never call it, because the route requires a session. Prerendered lesson pages and `public/search-index.json` are static files, so behind a CDN (content delivery network) they never reach the server. Each device waits one second after the last change (`SYNC_DEBOUNCE_MS`) and sends at most 200 events per request (`SYNC_BATCH_SIZE`), both in `lib/progress/sync.ts`. The route accepts bodies up to 8 MiB (`MAX_SYNC_BYTES`), sized for a guest snapshot with a lot of saved code. Invented for this example, but treated as measured: 50,000 daily learners, a peak of 150 sync requests a second on Sunday evening, and 2 ms of writer time per request.

**Forecast and runway.** Growth is 10% a month (expected) or 20% a month (high), both assumptions. The term-start week is 1.5 times a normal January day (assumption; the same factor chapter 10 uses).

```text
Expected, end of January:  150 × 1.1³ = 150 × 1.331 ≈ 200 requests a second
High, end of January:      150 × 1.2³ = 150 × 1.728 ≈ 259 requests a second
Term start, expected:      200 × 1.5 = 300 requests a second
Term start, high:          259 × 1.5 ≈ 389 requests a second
Writer utilisation:        requests a second × 2 ms
```

| Month | Expected | High |
|---|---|---|
| Today | 150/s, 30% | 150/s, 30% |
| November | 165/s, 33% | 180/s, 36% |
| December | 182/s, 36% | 216/s, 43% |
| January, normal day | 200/s, 40% | 259/s, **52%** |
| January, term-start week | 300/s, **60%** | 389/s, **78%** |

The safe ceiling is 50%. It comes from the stage 1 trigger in [From one box to many](../08-system-design/02-from-one-box-to-many.md): the Node.js thread busy more than 50% at peak. Because better-sqlite3 is synchronous, writer time is thread time, and page requests wait behind every write, so a writer at 50% means the thread is already at that trigger. Both scenarios cross it in January. The high scenario reaches 78% in the term-start week, past that chapter's 70% writer trigger for moving to Postgres (stage 3).

**Evidence.** `npm run perf` (`scripts/perf.ts`) measures one browser against an idle server, so it says nothing about server capacity, as chapter 10 points out. The 2 ms figure needs a separate load test of the sync route, with an open arrival model and seeded accounts ([Load-test the sync API](../07-practice/21-load-test-the-sync-api.md)). Record the disk type, because SQLite's commit cost depends on it.

**Thresholds and triggers.**

| Metric | Warning level | Action level | Lead time of the action | Owner |
|---|---|---|---|---|
| Measured writer time at peak | 40% | 50%: start cutting write cost | 3 weeks (assumption) | Sync owner |
| Writer time forecast for the next spike | 60% | 70%: start the Postgres move | 10 weeks (assumption) | Tech lead |
| p95 sync latency at peak | 150 ms | 300 ms: follow the [runbook](runbook.md) | Hours | On-call engineer |

Check that a measured trigger would also start the Postgres move early enough. If the move starts when measured writer time reaches 50% at peak, the climb to 70% takes ln(1.4) ÷ ln(1.1) = 0.336 ÷ 0.095 ≈ 3.5 months at expected growth, about 15 weeks, which covers a 10-week move. At high growth it takes 0.336 ÷ 0.182 ≈ 1.85 months, about 8 weeks, which does not. So under high growth, start the move when measured writer time passes 40% at peak: ln(1.75) ÷ ln(1.2) = 0.560 ÷ 0.182 ≈ 3.1 months, about 13 weeks.

**Actions compared.**

| Action | Effort | Lead time | What it buys | Cost |
|---|---|---|---|---|
| Cut writer time per request from 2 ms to 1 ms | Small | 3 weeks | High-scenario term start drops from 78% to 39% | Engineer time only |
| Move to a bigger machine | Small | 1 week | Little: extra cores do not help one writer, and a faster core or disk helps only in proportion to its speed | Higher monthly bill |
| Move to managed Postgres (stage 3) | Large | 10 weeks | Writes leave the Node.js thread; room for more app servers | A new monthly bill and more to operate |

**Decision.** Cut write cost first, because it is cheap, easy to undo and buys enough runway for January in both scenarios. The trade-off is that the database stays a single point of failure for one more quarter. If November grows faster than 15%, start the Postgres move at once.

**Cost.** One machine at your quoted price P a month serves 50,000 daily learners today, which is P ÷ 50 per thousand daily learners. At the expected January volume of about 66,500 daily learners (50,000 × 1.331) on the same machine, it falls to P ÷ 66.5.
