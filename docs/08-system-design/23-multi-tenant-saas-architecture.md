# Multi-tenant SaaS architecture

> **Reading time:** 17 minutes
> **Prerequisites:** [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md), [Data at scale](03-data-at-scale.md), [Service boundaries and contracts](07-service-boundaries-and-contracts.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)
> **Summary:** Serving organisations as tenants: pool, bridge and silo models, carrying tenant context end to end, noisy neighbours, per-tenant limits and quotas, tenant lifecycle and partitioning by tenant versus by user.

[Security and multi-tenancy at scale](11-security-and-multi-tenancy.md) treated each learner as a tenant and asked one question: how do you stop one learner reading another's rows? This chapter asks what changes when the customer is an organisation: a school, a bootcamp or a company that buys Hoist for its learners.

The short answer is that tenancy stops being an access check and becomes an **architectural axis**, a dimension that every other decision has to take a position on. Where data lives, how limits are counted, what a release costs, how incidents are contained and what the contract promises all start to depend on which organisation a request belongs to.

Everything in this chapter is a hypothetical extension. Today Hoist has no organisations. Each account in the `users` table in `lib/db/schema.ts` has a `plan` column that is either `free` or `pro`, and `canAccess` in `lib/access/entitlement.ts` decides what that one account may open. Read the rest as a design exercise built on that real starting point.

## What a tenant is

In chapter 11 a tenant was "a unit whose data must be kept apart from every other unit". For an organisation that definition is still true, but it is no longer enough. An organisation tenant is a bundle of six things.

- **Members.** The people who belong to it: learners, teachers and staff.
- **Admins.** Members who can change the tenant itself: invite people, buy seats, change settings. An admin is not a Hoist employee. Their powers stop at their own tenant's edge.
- **Settings.** Choices the organisation makes for all its members, such as which tracks are visible, whether learners may use the public playground share links, or a display name on certificates. Today settings exist only per learner (`settings` on `users`).
- **Entitlements.** What the organisation has paid for: a number of seats, a plan, perhaps a subset of the content.
- **Billing.** One invoice for the organisation, usually on a yearly contract, instead of one card per learner.
- **A data boundary.** What the organisation may see about its members, and what it may never see.

The last item hides the hardest product question in this chapter: **can one learner belong to two organisations?** A student studies at a school and also joins a weekend bootcamp. A teacher works at two schools. A learner had a personal Hoist account for a year before their school bought seats.

There are two ways to model this.

- **Tenant-owned accounts.** Each organisation has its own users. The same email can exist once per tenant, and the learner has two separate accounts with two separate histories. This is simple to isolate and simple to delete, and it is what much business software does.
- **Global accounts with memberships.** One account per person, as today, plus a **membership** row that links an account to an organisation with a role. The learner keeps one history, and organisations see a slice of it.

For Hoist, the second model fits the product. A learner's progress is personal: it follows them between devices through the merge in `lib/progress/merge.ts`, and it should follow them between schools too. But it moves the boundary question into the membership. You must decide, in writing, what a school sees about a member. A sensible rule is: progress on content the school assigned, from the day the learner joined, with the learner told this when they accept the invitation. The school does not see the personal snippets the learner saved before joining, and it loses access when the membership ends.

## Tenancy models

There are three classic ways to lay out tenant data. The names below are common in the industry, but you will see others.

- **Pool.** All tenants share the same tables. Every organisation-scoped row carries a `tenant_id` column, and every query filters on it.
- **Bridge.** One database, but one **schema** per tenant. A schema here means a named set of tables inside a database, such as `tenant_0042.memberships`. The application picks the schema per request.
- **Silo.** Each tenant gets its own database, or its whole own deployment of the application.

Today Hoist runs on SQLite, which has neither schemas in this sense nor row-level security. The comparison below assumes the move to Postgres that [From one box to many](02-from-one-box-to-many.md) plans.

| | Pool | Bridge (schema per tenant) | Silo (database or deployment per tenant) |
|---|---|---|---|
| Isolation | Logical only: a missing filter can leak across tenants unless row-level security backs it up | Better: a query names one schema, but all schemas share one server, its memory and its disks | Strongest: separate storage, and with a separate deployment, separate processes too |
| Cost per tenant | Lowest: a new tenant is a few rows | Low to medium: a new tenant is a set of empty tables | Highest: every tenant pays a fixed floor for a database or a deployment, even with ten learners |
| Migration effort | One migration per release | One migration per schema per release: N runs | One migration per database, plus a deploy per tenant if the code is separate |
| Noisy-neighbour risk | Highest: shared tables, indexes, connections and caches | High: shared server, buffers and connections | Low: the tenant has its own resources |
| Data residency | Hard: every row lives wherever the shared cluster lives | Hard: same server as everyone else | Easy: put the silo in the region the contract names |
| Onboarding a tenant | Insert a row | Create a schema and run every migration on it | Provision a database or a deployment |

**Data residency** is a requirement that certain data be stored, and sometimes processed, only inside a named country or region. [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md) covers it as a constraint on the whole system. Here it matters because it is the requirement that most often forces a silo.

### The migration estimate

The bridge model looks like a cheap middle path until you count releases. Hoist applies database migrations with `npm run db:migrate` (`scripts/db-migrate.ts`), from the SQL files in `drizzle/`, three so far. In a pool, a release runs each new migration once. In a bridge, it runs it once per schema.

| Step | Arithmetic | Result |
|---|---|---|
| Tenants | Assumption | 2,000 |
| Time to migrate one schema, including the lock wait | Assumption | 3 s |
| One release, one schema at a time | 2,000 × 3 s | 6,000 s, about 100 minutes |
| One release, eight at a time | 6,000 s ÷ 8 | 750 s, about 12.5 minutes, with eight migrations competing for the same server |
| Tables in the catalogue | 2,000 schemas × the 11 tables in `lib/db/schema.ts` | 22,000 tables, before indexes |

The time is not the worst part. During those 100 minutes some tenants are on the new schema and some on the old, so the application code must work with both, for every release. If the run fails at schema 1,317, you have 1,316 migrated tenants and 684 that are not, and a recovery script that must know which is which. The expand, migrate and contract discipline from [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) stops being good practice and becomes the only way a release can work.

### Hybrids

Real systems rarely pick one model. The common shape is **pool by default, silo by exception**. Every new tenant starts in the shared pool, because it costs almost nothing to add one there. A tenant moves to a silo only when something specific demands it: a contract that requires residency in a country where the pool does not run, a customer or regulator that requires hard isolation, or a tenant so large that its load shapes everyone else's. The silo runs the same code, and ideally the same schema, so it is "the pool, with one tenant in it". That makes moving a tenant a data migration, not a rewrite.

## Tenant context end to end

**Tenant context** is the answer to "which organisation is this request for?", carried with the request through every layer that touches data. Getting it wrong is the multi-tenant version of the forgotten `WHERE user_id = …` filter.

### Resolving the tenant

There are two common sources, and you usually need both.

- **The host name.** `northside.hoist.example` names the tenant before anyone logs in, so the log-in page can show the school's name and its single sign-on button. Hoist's session cookie is set with no `domain` attribute (`setSessionCookie` in `lib/auth/api.ts`), so browsers treat it as **host-only**: a session made on one subdomain is not sent to another. That is the right default here. A cookie shared across all subdomains would send every session to every tenant's subdomain.
- **The session.** A teacher at two schools has one account. The session says who they are; a chosen "active organisation", stored server-side with the session, says which tenant they are acting for right now.

The host name or a URL segment says which tenant the request *claims* to be for. It is input from the client, like the scope id in a URL. The server must then check that the signed-in account has an active membership in that tenant with the needed role. Chapter 11's rule, take the user id from `auth.session.user.id` and never from the request, extends naturally: take the tenant id from a membership the server looked up, never from the URL alone.

### Carrying it through every layer

Once resolved, the tenant id has to reach everything below the route handler without each function remembering to pass it.

| Layer | What carries the tenant |
|---|---|
| Route handler | A request context built once from the session and the membership, for example `{ userId, tenantId, role }` |
| Data access | Scoped repository helpers that take the tenant id first, and row-level security keyed by tenant as the backstop, built exactly as [chapter 11](11-security-and-multi-tenancy.md) describes for the learner |
| Caches | The tenant id in every cache key for organisation data, so one school's roster is never served to another; [Caching layers and invalidation](04-caching-and-invalidation.md) covers key design |
| Background jobs | The tenant id in every job payload, re-checked when the job runs, because the membership may have ended since it was queued |
| Logs and traces | A `tenant_id` field on every log line and span |

On Node.js, `AsyncLocalStorage` (in the `node:async_hooks` module) can hold the context for the length of one request, so deep code can read it without a parameter. It is convenient, but explicit parameters are easier to test and harder to lose across a queue. Use the implicit store for logging, and explicit arguments for anything that decides which rows a query can see.

### Tenant id in telemetry

When a school says "Hoist was slow for us this morning", you need to filter every log and trace by that school in one step. That means `tenant_id` as a field on every record. With 2,000 tenants it is a fine field for logs and traces. As a label on a metric it multiplies every time series by 2,000, which is the cardinality problem that [Observability at scale](22-observability-at-scale.md) works through. A common compromise is per-tenant metrics for the largest few tenants and one "other" bucket for the rest.

## Noisy neighbours

A **noisy neighbour** is one tenant whose load degrades service for others on shared resources. Chapter 11 met it for CPU on a code runner. With organisation tenants it appears in places that per-learner limits never covered, because one organisation can move thousands of learners at once.

### The term-start spike

Picture the largest school on the first Monday of term. `SESSION_DAYS` is 30 in `lib/auth/accounts.ts`, so after a summer break most learners' sessions have expired, and they all log in during the same ten minutes.

| Step | Arithmetic | Result |
|---|---|---|
| Learners logging in | Assumption: 40% of a 50,000-learner school | 20,000 |
| Window | 8:55 to 9:05 | 600 s |
| Password-hash CPU, at chapter 11's assumed 50 ms per argon2id check | 20,000 × 0.05 s ÷ 600 s | about 1.7 cores, for ten minutes |
| Learners behind each school network address | Assumption: 20 shared addresses | 1,000 |
| Wait for the last learner on one address, under the log-in rule of 10 then one every 30 s | (1,000 − 10) × 30 s | 29,700 s, over 8 hours |

The CPU is affordable. The rate limit is the outage. [Service boundaries and contracts](07-service-boundaries-and-contracts.md) showed 30 learners on one network waiting ten minutes; at school scale the per-address key locks out a whole school for the day. The fix is to choose keys that match what you protect: a bucket per account against password guessing, a bucket per tenant against a tenant-wide flood, and a much looser per-address rule for address ranges a tenant has registered.

### Per-tenant limits behind the existing interface

Hoist already has the right seam. `RateLimiter` in `lib/auth/rate-limit.ts` has one method that matters, `take(key, rule, now?)`, and the rule is passed in on each call. A per-tenant limit is just a new key and a rule computed from the tenant's size.

*Illustrative sketch, not code from the repository.*

```ts
import type { RateLimitRule } from "@/lib/auth/rate-limit";

// Allow every seat one sync every 15 seconds, sustained, with a burst of one per seat.
// Normal use (one sync every 30 s per active learner) never reaches it.
function tenantSyncRule(seats: number): RateLimitRule {
  return { capacity: Math.max(100, seats), refillMs: 15_000 / Math.max(1, seats) };
}

const result = limiter.take(`sync:tenant:${ctx.tenantId}`, tenantSyncRule(tenant.seats));
```

Three cautions. The per-tenant limit is a ceiling on top of per-account limits, not a replacement: one script inside a school should hit its own account's limit long before the school's. Today's limiter is in memory and per process, as its header comment says, so a fleet needs the shared store and the promise-returning `take` that [From one box to many](02-from-one-box-to-many.md) describes. And a refusal must cost the learner nothing. Sync already makes this true: the client queue in `lib/progress/sync.ts` keeps its events on failure and retries with backoff, from one second up to `MAX_BACKOFF_MS` (60 seconds), so a 429 delays a sync and loses no work.

### Fair queuing for background jobs

The second spike comes from admins. A district admin uploads a file of 50,000 learners. That becomes 50,000 jobs: create the membership, then send an invitation email. Hoist has no server-side job queue today (mail goes through the `Mailer` interface in `lib/mail/index.ts`), so this is the design you would add, following [Asynchronous work](05-asynchronous-work.md).

With one first-in, first-out queue and workers that finish, say, 50 jobs a second, the import occupies the queue for 50,000 ÷ 50 = 1,000 seconds, about 17 minutes. Any other school's password-reset email queued during that time waits behind it. That is **head-of-line blocking**: one tenant's backlog delays everyone queued after it.

**Fair queuing** fixes it. Give each tenant its own logical queue and let workers take jobs from the tenants in turn, round-robin. A school with one job waits at most one turn per tenant that has work, not behind 50,000 jobs. Two refinements are common: **weights**, so a tenant that pays for more capacity gets more turns, and a **per-tenant concurrency cap**, so one tenant never holds every worker at once. Many queue products do not do this for you; you build it with one queue per tenant, or with a shared queue plus a scheduler that walks the tenants.

## Per-tenant limits and quotas

Be precise about what Hoist's current limits bound. `lib/progress/limits.ts` sets `MAX_FILES` to 50 and `MAX_FILE_CHARS` to 200,000, with caps on id, path and name length. Those bound **one request**: one saved file set must fit, or `codeFitsSync` keeps it on the device. Nothing bounds an account's total, and nothing bounds a tenant's. Chapter 11 already noted that one account could fill a disk in hours. An organisation multiplies that by its seats.

A **quota** is a limit on an accumulated total, such as storage used or seats filled, as opposed to a rate limit, which bounds how fast something happens. Organisations need three kinds.

- **Seats.** The count of active learner memberships may not exceed the seats bought. Check it when a membership is created, inside the same transaction that inserts it, or two admins inviting at once will both get the last seat.
- **Storage.** A per-tenant byte budget, for example seats × a per-seat allowance. Keep a running total on the tenant row, updated with each saved-code write. An exact counter on one row is itself a hot spot for a large tenant, so many systems accept an approximate counter updated every few seconds and enforce it softly.
- **Expensive features.** If Hoist ever runs code on servers or adds model-backed help, those get per-tenant budgets too, because their cost grows with use rather than with seats.

Decide what happens at the limit before you build it. Hoist's local-first design suggests a good answer for storage: as with oversized code today, work that does not fit the server stays on the device, and the learner sees a notice rather than a failed lesson. Warn the admin at 80%, enforce at 100%, and never let a quota stop a learner mid-lesson.

### Extending entitlements per tenant

Today `canAccess(item, user, billing)` asks one question about the user: is `plan` equal to `pro`? Keep that function pure and unchanged, and compute the plan it receives from more facts.

*Illustrative sketch, not code from the repository.*

```ts
import type { Plan } from "@/lib/access/entitlement";

interface Membership { tenantId: string; status: "active" | "ended" }
interface TenantPlan { plan: Plan; seats: number }

// A learner is Pro if their own account is, or any active organisation they belong to is.
export function effectivePlan(
  user: { plan: Plan },
  memberships: readonly Membership[],
  tenants: ReadonlyMap<string, TenantPlan>,
): Plan {
  if (user.plan === "pro") return "pro";
  const viaTenant = memberships.some(
    (m) => m.status === "active" && tenants.get(m.tenantId)?.plan === "pro",
  );
  return viaTenant ? "pro" : "free";
}

// canAccess(item, { plan: effectivePlan(user, memberships, tenants) }) stays as it is.
```

This keeps the property that [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) relies on: one pure function decides, and the server enforces. If a tenant may restrict content, for example a school that shows only two tracks, add that as a separate visibility rule, not a change to entitlement. "May open" and "is shown" are different questions, and mixing them makes both harder to test.

## Partitioning by tenant or by user

[Data at scale](03-data-at-scale.md) chose `user_id` as the partition key, because every progress table's primary key starts with it and every sync transaction stays inside one learner. Organisations add a reader that does not start from one learner: the teacher.

A teacher dashboard needs, at minimum, the class roster, each learner's progress on the assigned lessons, and a summary across the class. The roster is naturally keyed by tenant. The progress lives under each learner's `user_id`. So with the current key, "progress for my class of 30" asks up to 30 partitions and combines the answers: **scatter-gather**, as chapter 3 defined it. Note that today's dashboard does none of this: `lib/progress/dashboard.ts` builds the learner's own dashboard from the device's store. A teacher view is new server-side reading.

### Side one: keep the learner as the key

Here is what scatter-gather costs a teacher, assuming 64 hash partitions.

| Step | Arithmetic | Result |
|---|---|---|
| Distinct partitions a class of 30 touches | 64 × (1 − (63 ÷ 64)^30) | about 24 |
| Chance one partition read is slower than its 99th percentile | Definition | 1% |
| Chance the class query waits for at least one slow read, if reads are independent | 1 − 0.99^24 | about 21% |
| The same for a whole-school report over 2,000 learners, which touches all 64 | 1 − 0.99^64 | about 47% |

A query is as slow as its slowest part, so a fifth of class views and half of school reports see the tail latency of some partition. Fan-out also multiplies load: one teacher refresh becomes 24 queries.

### Side two: let the tenant lead the key

Make the key `(tenant_id, user_id, …)` and hash on `tenant_id`. Now a class lives on one partition and the dashboard is one query. But the partitions now reflect tenant sizes, and tenant sizes are very uneven.

Assume 2,000 tenants whose sizes follow a **power law**: the tenant ranked *r* has 50,000 ÷ *r* learners. A power law here means a few very large tenants and a long tail of small ones.

| Step | Arithmetic | Result |
|---|---|---|
| Total learners | 50,000 × (1 + ½ + ⅓ + … + 1/2,000) ≈ 50,000 × 8.18 | about 409,000 |
| Smallest tenant | 50,000 ÷ 2,000 | 25 learners |
| Largest tenant's share of learners | 1 ÷ 8.18 | about 12% |
| Tenants with fewer than 100 learners (rank above 500) | Their share: (8.18 − 6.79) ÷ 8.18 | 1,500 tenants holding about 17% of learners |
| Syncs per active learner | Assumption: chapter 3's 120 a day, sent during about an hour of use | 1 every 30 s |
| Normal peak, all tenants (15% active at once, assumed) | 409,000 × 0.15 ÷ 30 | about 2,050 syncs a second |
| Largest tenant at term start (40% active) | 50,000 × 0.40 ÷ 30 | about 670 syncs a second |
| Everyone else at the same moment | 359,000 × 0.15 ÷ 30 | about 1,800 syncs a second |
| Largest tenant's share of peak writes | 670 ÷ (670 + 1,800) | about 27% |
| One partition's writer, at chapter 3's 2 ms per sync transaction | 1,000 ms ÷ 2 ms | 500 a second at 100% busy |
| Largest tenant on one partition at term start | 670 ÷ 500 | 134% busy: it does not fit |
| The same load hashed by `user_id` over 64 partitions | 2,470 ÷ 64 ≈ 39 a second; 39 ÷ 500 | about 8% busy each |

So with the tenant leading the key, the largest school overloads its partition on the morning that matters most, while with the learner as the key no partition comes close. Even on an ordinary day the largest school would send 250 syncs a second to one partition, half of one writer, which [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) explains is already where queueing delay starts to climb. This is a **hot tenant partition**. The second-largest tenant, at about 330 syncs a second at term start, keeps its partition two-thirds busy. Only the top few tenants are a problem, but they are the customers you can least afford to fail.

There is a second, quieter cost. A learner can belong to two tenants or to none. Which tenant leads the key for their progress? Leading with the tenant would split one person's history, or force a "home tenant" that breaks when they change school, and the single-learner transaction in `saveProgressDiff` (`lib/progress/server.ts`) would no longer have one obvious home.

### The usual answer: a read model per tenant

Keep the source of truth keyed by `user_id`, and build a separate **read model**, a table shaped for one reader and derived from the source, keyed by `(tenant_id, class_id)`. When a sync commits a completion for a learner with active memberships, an outbox row (see [Asynchronous work](05-asynchronous-work.md)) records it, and a worker updates each relevant class summary. The dashboard reads one partition. The cost is a few seconds of staleness, which a teacher will not notice, and one more pipeline to run, which [Event-driven architecture and streaming](08-event-driven-architecture.md) discusses under CQRS (command query responsibility segregation). The summaries do not create a hot partition either: a class summary changes at the rate of one class's syncs, and if the largest tenant's summaries are still too busy for one partition, hash them by `(tenant_id, class_id)` rather than by tenant alone, since no single class is large.

## Tenant lifecycle

A tenant is not just created. It moves through stages, and each one needs a design.

**Onboarding.** Create the organisation and its first admin, record the seats and plan from the contract, and let the admin invite members. Invitations should create memberships, not accounts: a learner who already has a Hoist account accepts and keeps their history. Make onboarding a script or an admin screen from the first tenant, because doing it by hand in a database console is how cross-tenant mistakes start.

**Configuration.** Tenant settings belong in one validated object, as `UserSettings` in `lib/db/schema.ts` is for a learner today, with defaults for every field. Read them through the request context, never from a global, and cache them with the tenant id in the key.

**Single sign-on.** Schools and companies will want their people to log in with the identity system they already run, through a standard such as SAML (Security Assertion Markup Language) or OpenID Connect. The organisation's **identity provider** (the system that holds their accounts and passwords) vouches for the person, and Hoist matches them to an account and membership, creating one on first log-in if the tenant allows it. Single sign-on replaces only the password check; Hoist still issues its own opaque session afterwards. The harder part is the end: when the school removes someone, Hoist must learn of it, either through a provisioning protocol such as SCIM (System for Cross-domain Identity Management) or through sessions short enough to force a fresh check.

**Export.** An organisation will ask for "all our data". Because progress is keyed by learner, this is a job that walks the tenant's memberships and reads each member's progress on assigned content, under the data boundary you chose at the start. Run it in the background, with the tenant's fair share of workers.

**Offboarding and deletion.** When a contract ends, decide two things in advance and write them into the contract. First, what happens to the learners: with global accounts, they keep their personal accounts and fall back to their own plan. Second, what happens to organisation data: class lists, assignments and summaries are deleted after a stated grace period. Deletion must reach every copy, including replicas, backups, caches and analytics exports, which [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md) treats in full. This is much easier when organisation-scoped rows all carry `tenant_id`: one delete per table filtered by the tenant, run by a role with its own audit trail.

**Moving between models.** A tenant that grows, or signs a residency clause, may move from the pool to a silo while its learners keep working. That is a live migration: copy, keep in step, verify, cut over, keep a way back. [Migrating between systems](25-migrating-between-systems.md) covers the method. Prepare for it early by keeping the silo on the same schema as the pool, so the move copies rows and does not transform them.

## Cost per tenant

Organisation pricing is usually per seat per year, but cost follows use. To know whether a contract makes money, you need **cost per tenant**: the share of the bill each tenant causes.

In the pool, most costs are shared, so you allocate them by measured use: sync requests, stored bytes, background jobs and emails, each tagged with `tenant_id`. A tenant whose use per seat is far above the average is a pricing conversation, not only an engineering one.

The silo shows why the default should be the pool. Assume, for illustration only, that the smallest database with a standby costs $60 a month.

| Step | Arithmetic | Result |
|---|---|---|
| Every tenant in its own silo | 2,000 × $60 | $120,000 a month in floors alone |
| Floor per learner, smallest tenant | $60 ÷ 25 learners | $2.40 per learner per month |
| Floor per learner, largest tenant | $60 ÷ 50,000 learners | about $0.001 per learner per month |

The floor is nothing to a large tenant and ruinous for a 25-learner tenant. So a silo should be priced into the contract that asks for it. [Cost engineering](24-cost-engineering.md) shows how to build these models and make them visible to the people who set prices.

## What I would choose for Hoist

Choose the pool model. Add an `organisations` table and a `memberships` table that links an existing `users` row to an organisation with a role and a status, and add `tenant_id` to every new organisation-scoped table: classes, class members, assignments and the class summary read model. Keep every learner progress table keyed by `user_id`, exactly as it is, so the merge in `lib/progress/merge.ts`, the sync transaction in `saveProgressDiff` and the partitioning from [Data at scale](03-data-at-scale.md) stay unchanged, and a learner in two schools, or in none, keeps one history. Serve teacher dashboards from a per-class read model fed by an outbox. Resolve the tenant from a checked membership, carry it in a request context, back it with row-level security keyed by tenant, and log it on every line. Add seat and storage quotas, and per-tenant rate limits behind the existing `RateLimiter` interface on top of per-account ones. Compute the plan for `canAccess` from the account and its active memberships, without changing the function. Offer a silo only when a contract demands residency or hard isolation, run the same code and schema there, and price it in.

## Key takeaways

- When the customer is an organisation, tenancy is an architectural axis: it shapes data layout, limits, cost, operations and contracts, not only access checks.
- Pool, bridge and silo trade isolation against cost per tenant and migration effort; pool by default and silo by exception is the common answer, because schema per tenant multiplies every release by the number of tenants.
- Resolve the tenant from a membership the server checked, never from the URL alone, and carry it into every query, cache key, job payload, log line and trace.
- Organisations move thousands of learners at once, so per-address keys and single first-in, first-out queues fail; use per-tenant rate limits on top of per-account ones, fair queuing for jobs, and seat and storage quotas checked on write.
- Leading the partition key with the tenant makes class views cheap but creates hot partitions for the largest tenants; keeping `user_id` as the key and adding a per-tenant read model keeps both writers and readers healthy.

## Try it

Take the pool model and, in under an hour, write illustrative schema changes for `organisations` and `memberships`, plus whatever class tables a teacher needs, in the style of `lib/db/schema.ts`. Decide which columns carry `tenant_id`, what the primary keys are, and how you stop two admins taking the last seat at once. Then write the three queries a teacher dashboard needs: the class roster, each learner's completions on the assigned lessons, and a class summary such as "how many finished lesson 3 this week". For each query, name the partition key it uses under chapter 3's `user_id` partitioning, and say which become scatter-gather. Propose a fix, and estimate how stale its answer may be. [Exercise 32: Design school tenancy](../07-practice/32-design-school-tenancy.md) extends this into a full design.

## Senior signals

- They ask "can one person belong to two tenants, and what does each tenant see?" before drawing any table, and write the answer into the design.
- They estimate the largest tenant's share of peak load against one partition, and one release's migration time across every tenant, before choosing a tenancy model.
- They give every limit a key that matches what it protects (account, tenant or network), and decide what the learner experiences at each limit before building it.

---

Next: [Cost engineering](24-cost-engineering.md)
