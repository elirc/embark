# Template: system design doc

**How to use.** Use this template instead of the ordinary [design doc](design-doc.md) when the design spans several components, needs numbers to justify it, or changes how Hoist scales, fails or costs. A new settings toggle needs the ordinary doc; moving sync writes off the process that serves pages needs this one. Read [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) and [Approaching a system design](../08-system-design/01-approaching-a-design.md) first, because the sections below follow that chapter's method. Copy everything below the line, replace the italic guidance, and fill in the requirements, constraints and estimates before you draw anything. A reviewer who disagrees with a number can say so in one comment. A reviewer who disagrees with a diagram often cannot say why.

---

# System design: <short name of the system or change>

| Field | Value |
|---|---|
| Author | *Your name* |
| Status | *Draft, In review, Approved, Implemented, or Abandoned* |
| Reviewers | *Names, and what you want from each (for example "check the write estimate")* |
| Date | *Date of the current revision* |
| Related | *Issue, milestone, `SPEC.md` sections, earlier docs or ADRs* |

## Problem and context

*What is true today, what is changing (more users, a new feature, a new limit), and why the current design will not cope. Link the incident, metric or spec section that started this.*

## Requirements

### Functional

*What the system does, each with an actor and a verb: "a signed-in learner can resume a project on a second device".*

### Non-functional

*How well it does it. Every line has a number and a way to measure it. A vague goal such as "fast" or "reliable" cannot be tested, so it cannot help you choose between designs.*

| Quality | Requirement | How to measure |
|---|---|---|
| Latency | *For example: p95 (the value 95% of requests fall under) below 300 ms for a sync request* | *Where the timing is recorded* |
| Availability | *For example: 99.9% of requests in a 30-day month get a non-5xx answer, which allows 43.2 minutes of failure* | *5xx responses over total requests* |
| Durability | *For example: no acknowledged event is ever lost* | *The test that proves it* |
| Freshness | *For example: a change on device A shows on device B at B's next page load* | *The test that proves it* |

## Constraints

*Rules this design inherits and cannot trade away. List them even when they feel obvious, because changing one is a project of its own. Hoist examples: learner code never reaches the server (`SPEC.md` section 4); one SQLite file, so one writer at a time (`lib/db/client.ts`); fonts are self-hosted, so no runtime calls to third-party font hosts (`SPEC.md` section 4); content a learner has already visited keeps working offline (`SPEC.md` section 5.18).*

## Estimates

*Back-of-envelope arithmetic: rough numbers, done by hand, that show which quantities are large. Label every invented input as an assumption, cite every real one, and show the arithmetic so a reviewer can redo it.*

| Quantity | Assumption | Value | Source |
|---|---|---|---|
| *Daily active learners* | *What you assumed and why* | *Number with units* | *"Assumption", or a file path, metric or log* |

## API and data model

*The requests, messages or events that cross component boundaries, and the tables or stores they touch. Name the files where the types live. See [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md).*

## High-level design

*A diagram of the components and the data that moves between them. Then the main request flow as numbered steps:*

1. *The client does ...*
2. *The server ...*
3. *...*

## Deep dives

*One subsection for each component that carries real risk, such as the single writer, a cache or a queue. Explain how it behaves under load and how it fails. Skip the routine parts.*

### <component>

*...*

## Data and consistency

*One row per dataset. The guarantee is what a reader can rely on: read-your-writes (you always see your own changes), eventual within N seconds, or always current. See [Data at scale](../08-system-design/03-data-at-scale.md) and [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md).*

| Dataset | Store | Partition key | Replication | Guarantee readers get |
|---|---|---|---|---|
| *For example: completions* | *SQLite table `completions`* | *`user_id`* | *None today; backups only* | *Read-your-writes on the same device* |

## Failure modes

*Each way a component or dependency can fail, and what users see. "Degraded behaviour" is what still works while the failure lasts. See [Resilience patterns](../08-system-design/09-resilience-patterns.md).*

| Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
|---|---|---|---|---|
| *What breaks* | *Metric, log or alert that notices* | *What a learner sees* | *What prevents or limits it* | *What keeps working* |

## Capacity, SLOs and cost

*Service level objectives (SLOs: the targets you hold yourselves to), the error budget each leaves (how much failure is allowed before you stop shipping risky changes), and the cost per unit of work, such as per thousand daily learners. See [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md).*

## Security and tenancy

*New trust boundaries, new data stored, input that must be validated, and tenancy: how one user's data is kept away from another's. Every query that reads user data should be scoped by the signed-in user's id. See [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) and [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md).*

## Scaling path

*What breaks at 10 times today's load, and what breaks at 100 times. Name the first limit you hit and the change it forces. You do not build for 100 times now; you check that nothing in this design blocks it.*

## Rollout and migration

*How the new design replaces the old one without downtime: schema changes in expand-and-contract steps, backfills, flags, the order of deploys, and how to roll back. See [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md).*

## Alternatives considered

*At least two real alternatives, each described at its strongest, compared against the requirements above. A table helps.*

## Open questions

*Each with an owner. Move answers to the decision log.*

## Decision log

*Record each settled choice here. Write an [ADR](adr.md) for any choice that is costly to reverse.*

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| *Date* | *What was decided* | *Why* | *Who* |

---

## Example excerpt (illustrative, for Hoist)

*A few sections, to show the level of detail. The user numbers are invented; the timers and file paths are real.*

**Estimates.** Assume 100,000 daily learners, 70% of them signed in, 30 active minutes each, and one sync request every 15 seconds while active (all assumptions; guests never call the sync API). The 1-second sync debounce (`SYNC_DEBOUNCE_MS` in `lib/progress/sync.ts`) makes that rate plausible. Requests: 70,000 × (1,800 s / 15 s) = 70,000 × 120 = 8,400,000 a day, and 8,400,000 / 86,400 s = about 97 a second. With a peak factor of 3 (assumption), about 300 a second. If one write transaction takes 2 ms (assumption; measure it), the single writer is busy 300 × 2 ms = 600 ms of every second: 60%.

**Failure modes (one row).**

| Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
|---|---|---|---|---|
| Sync endpoint returns 5xx | Rate of 5xx on `/api/progress/sync` | None visible at first | The client keeps its queue and retries with backoff, 1 s doubling to 60 s (`lib/progress/sync.ts`) | Learning continues from IndexedDB; other devices see the changes later |

**Decision.** Keep the one SQLite file and make each sync write cheaper before moving to a database server. At 60% of one writer, under assumed numbers, the limit is close but not reached, and the offline queue turns a short sync outage into a delay rather than a loss. The trade-off is less headroom in exchange for no new components to run. Revisit when measured writer time passes 50% at peak.
