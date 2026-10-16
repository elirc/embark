# From one box to many

> **Reading time:** 18 minutes
> **Prerequisites:** [Approaching a system design](01-approaching-a-design.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md)
> **Summary:** Scale a web app from a single server to many: find hidden state, make app servers stateless, add load balancing, move static work to the edge, and plan Hoist's move from SQLite to Postgres.

Most web apps start on one machine, and most should stay there longer than their engineers expect. The move to many machines is not one step. It is a series of small steps, each triggered by a number you can measure. This chapter walks that path with Hoist: what it looks like today, what would break first, and the order in which to fix things.

Three terms first. **Scaling up** (vertical scaling) means giving the one machine more power: a faster processor, more memory, a faster disk. **Scaling out** (horizontal scaling) means running more copies of the app on more machines. An **instance** is one running copy of the app server.

This chapter stays on the application tier. Splitting and copying data across database machines is in [Data at scale](03-data-at-scale.md), and caching in detail is in [Caching layers and invalidation](04-caching-and-invalidation.md).

## Where Hoist is today

Hoist is one Next.js process. Every page, every API route and every database query runs inside it.

The database layer is `lib/db/client.ts`. It is short; read it once. It:

- opens `data/hoist.db` (or the path in `HOIST_DB_PATH`) with better-sqlite3, a SQLite driver for Node.js;
- sets `journal_mode = WAL` and `foreign_keys = ON` on the connection;
- keeps **one connection per process** on `globalThis`, under the key `__hoistDb`, so it survives hot reloads in development;
- runs Drizzle's `migrate` on the first call to `getDb()`, so a fresh clone needs no database setup.

The build is mostly static. The "Full end-to-end run" section of `PROGRESS.md` records a production build of **910 static pages in 115 seconds**. Those pages are **prerendered**: Next.js renders them to HTML once, at build time, instead of on every request. The dynamic parts are the API routes under `app/api/` (auth, progress sync, saved code, certificates, billing) and server components that read the session.

| Part | Where it lives | Shared by |
|---|---|---|
| Static pages and assets | `.next/` output and `public/` on the same machine | Every request |
| Sessions, progress and saved code | `data/hoist.db`, a file on the local disk | The one process |
| Rate-limit counters | A `Map` in process memory | The one process |
| Running learner code | The learner's browser, in a sandboxed iframe or worker | Nobody; it never reaches the server |

The last row matters most. Hoist never runs learner code on the server, so the most expensive work in the product happens on the learner's device. That decision keeps the server's job small, and it is why one box carries so much.

## Scale up before you scale out

Scaling out has a fixed cost: a load balancer, a shared database, deploys that coordinate several machines, and a hunt for every piece of state that assumed one process. Scaling up costs money and a restart. So the first question is always "can a bigger box carry us for another year?"

One machine can do a lot. Providers rent single machines with dozens of cores and hundreds of gigabytes of memory, and a database that fits in memory serves most reads without touching the disk. But "bigger" helps different parts of Hoist differently:

- **Node.js runs your JavaScript on one thread.** One Hoist process uses about one core. A faster core helps it; more cores do not.
- **More processes on the same box** use the extra cores, behind a local proxy. They can all open the same SQLite file, because WAL mode works for processes on one host.
- **SQLite allows one writer at a time** for the whole file. Extra processes spread page rendering and reads, but every write waits in one line. Because better-sqlite3 is synchronous, a process waiting for the write lock is blocked completely, for up to the 5,000 ms busy timeout.

### A worked estimate: how far one box goes

[Approaching a system design](01-approaching-a-design.md) estimated sync traffic for a Hoist with 100,000 daily learners: about 300 sync requests a second at peak and, at an assumed 2 ms per write transaction, a SQLite writer busy 600 ms of every second. Add page traffic. The inputs are assumptions to replace with measurements:

- Each daily learner loads 30 pages that reach the server. *Assumption.*
- Peak traffic is 3 times the average. *Same assumption as chapter 1.*
- Serving one prerendered page costs about 1 ms of the Node.js thread. *Assumption; measure it with a load test.*

The arithmetic:

1. Page loads a day: 100,000 learners × 30 = 3,000,000.
2. Average rate: 3,000,000 ÷ 86,400 seconds ≈ 35 a second. Peak: 35 × 3 ≈ 105 a second.
3. Thread time for pages at peak: 105 × 1 ms ≈ 105 ms of every second.
4. Thread time for sync at peak: 300 × 2 ms = 600 ms of every second.
5. Total for one process: about 705 ms of every second, so the thread is about 70% busy.

[Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) explains why you plan for about 50%: waiting time climbs steeply as a server nears full use. One process is already past its comfortable limit. Now try the scale-up levers:

- **A faster core**, say 1.3 times the speed, brings 70% down to about 54%. Helpful, not a cure.
- **Four processes on one box** split the page work: 105 ms ÷ 4 ≈ 26 ms each. The 600 ms of writing does not split. It still runs on one writer, now with processes blocking each other on the lock.
- **A CDN for static pages** (below) removes most of the 105 ms.

The writer is the limit a bigger box cannot move. If you let it be busy up to 70% of the time, the ceiling is 100,000 × (70 ÷ 60) ≈ 117,000 daily learners. Past that you need cheaper writes (measure that 2 ms first) or a database built for many concurrent writers.

### Availability is often the real trigger

One box is a **single point of failure**: if it dies, Hoist is down. Take a target of 99.9% availability. A 30-day month has 30 × 24 × 60 = 43,200 minutes, and 0.1% of that is about 43 minutes. A 20-second restart for each deploy, twice a week, uses about 3 minutes a month. Fine. A dead disk that needs a new machine and a restore from last night's backup takes an hour or more and loses every write since the backup. Not fine. If the business needs 99.9%, it needs a second instance and a database that survives one machine, long before traffic does. [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) turns targets like this into budgets.

## Hunting for hidden state

**Process-local state** is data that lives in one process (in memory, on `globalThis`, or on that machine's disk) and that a request can change. With one instance it is invisible. With two, each instance has its own copy, the copies drift apart, and the answer depends on which instance a request reaches.

Before adding a second instance, list every such piece. Here is Hoist's list:

| State | Where | What breaks with two instances | Fix |
|---|---|---|---|
| Rate-limit buckets | `authLimiter()` in `lib/auth/rate-limit.ts`, on `globalThis.__hoistRateLimiter` | N instances allow N times the rate; a restart forgets every bucket | A shared store behind the `RateLimiter` interface |
| The database file | `data/hoist.db` (plus `-wal` and `-shm`), opened by `lib/db/client.ts` | On two machines, each opens its own file: an account created on one does not exist on the other | One database server that every instance reaches over the network |
| Development outbox | `devOutbox()` in `lib/mail/index.ts`, a `Map` on `globalThis.__hoistOutbox`, read by `app/api/dev/outbox/route.ts` | A test asks instance A to send a reset email, asks instance B for it, and gets 404 | Run test harnesses against one instance, or store the outbox in the database |
| Read-then-write in `applySync` | `lib/progress/server.ts` | Two syncs for one learner in two processes both read old rows, and the later write drops the earlier one's changes | Read inside the write transaction, after taking the lock |
| Server function key | `app/review/actions.ts` (`"use server"`) | Next.js makes an encryption key per build, so instances from different builds cannot decode each other's server function calls | Build once and deploy the same output everywhere, or set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` |

The rate limiter's header comment says it plainly: buckets "live in the memory of one server process, so several instances each allow the full rate and a restart forgets them". `DECISIONS.md` ("Request checks") agrees. One detail of the fix: `RateLimiter.take` is synchronous, but a store across the network answers asynchronously. So `take` must return a promise, `guardMutation` in `lib/auth/api.ts` becomes async, and every route that calls it must `await`. The interface was a good choice; its shape just needs one change.

The `applySync` row is not memory, but it is the same one-process assumption. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) shows why the read before the transaction is safe in one process and unsafe in two, even two on the same box.

The Next.js self-hosting guide (`node_modules/next/dist/docs/01-app/02-guides/self-hosting.md`, "Multi-Server Deployments") adds framework items: the server function key above, and a `deploymentId` setting that stops browsers mixing assets from two builds during a rolling deploy. Hoist uses no incremental static regeneration and no `revalidateTag`, so the guide's shared cache handler is not needed yet.

### State that is safe to keep

Some module-level variables are fine. `cached` in `lib/content/loader.ts` holds all lesson content in production. `cached` in `lib/progress/server-index.ts` holds an index built from it. `dummyHash` in `lib/auth/password.ts` holds a hash that makes failed logins take a constant time. Lesson prose is read from disk at runtime (`lib/content/core.ts`), and `next.config.ts` ships `./content/**/*` with the build.

Each is **derived from the build** and never changed by a request, so every instance computes the same value. The test for any state is two questions: can a request change it, and must two instances agree on it? If both answers are yes, it must move out of the process.

## Stateless app servers

A **stateless** app server keeps nothing between requests that another instance would need. Any instance can answer any request, so you can add, remove or restart instances freely.

Hoist got the hardest part right early: **sessions**. Log-in creates a random token, sends it in the `hoist_session` cookie, and stores only its SHA-256 hash in the `sessions` table (`createSession` in `lib/auth/accounts.ts`). Each authenticated request runs `validateSession`, which looks up that hash. Any instance that can reach the database can validate any cookie.

| Session design | Any instance can validate? | Can end a session at once? | Cost per request |
|---|---|---|---|
| In-memory session map | No; only the instance that created it | Yes, on that instance | None |
| Signed token in the cookie (for example a JWT) | Yes, with the shared signing key | No, unless you add a deny list, which is a database again | A signature check |
| Session row in the database (Hoist) | Yes | Yes: delete the row | One indexed read |

Hoist needs the third design. `DECISIONS.md` ("Ending sessions") says a password change ends every other session of the user, and a reset or account deletion ends all of them. `deleteUserSessions` does that with one `DELETE`. The cost is small: the read uses the primary key, and the sliding expiry writes only when less than half of the 30-day life is left, so a busy session causes about one write every 15 days.

## Load balancing

A **load balancer** receives every request and forwards it to one of several instances. [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) covered proxies and the client IP. Here are the choices that matter once there is more than one instance.

### Layer 4 versus layer 7

The names come from the layers of the network model. A **layer 4** (L4) balancer works with TCP connections. A **layer 7** (L7) balancer understands HTTP.

| | L4 | L7 |
|---|---|---|
| Sees | IP addresses and ports | Methods, paths, headers, cookies |
| Balances | Connections | Requests |
| TLS | Usually passes it through | Usually ends it |
| Can route `/api/*` and static paths differently | No | Yes |
| Can set `X-Forwarded-For` | No | Yes |
| Cost | Very low | Higher, rarely the bottleneck |

Hoist needs L7, for two reasons. First, `clientIp` in `lib/auth/request.ts` trusts the first `X-Forwarded-For` entry, and only an L7 proxy can overwrite that header. Second, a browser keeps one HTTP/2 connection open and sends many requests over it. An L4 balancer pins that connection to one instance, so a learner with a tab open all evening loads one instance only. An L7 balancer spreads the individual requests.

### Health checks

A **health check** is a request the balancer sends to each instance on a timer. If an instance fails a few in a row, the balancer stops sending it traffic. Hoist has no health route today. A useful one checks the database too, because an instance that cannot reach it is no use to a learner.

*Illustrative sketch, not code from the repository.*

```ts
// app/api/health/route.ts
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

let draining = false;
process.on("SIGTERM", () => {
  draining = true; // fail checks so the balancer stops sending new requests
});

const noStore = { "cache-control": "no-store" };

export async function GET() {
  if (draining) return Response.json({ status: "draining" }, { status: 503, headers: noStore });
  try {
    getDb().get(sql`select 1`);
    return Response.json({ status: "ok" }, { headers: noStore });
  } catch {
    return Response.json({ status: "db_unavailable" }, { status: 503, headers: noStore });
  }
}
```

Keep the check cheap and local. If it calls other services, one slow dependency marks every instance unhealthy at once, and the balancer has nowhere to send traffic.

### Connection draining

**Connection draining** means that when an instance is about to stop, the balancer sends it no new requests but lets running ones finish. The Next.js self-hosting guide says the server finishes in-flight requests on `SIGTERM`, and recommends a drain period of 10 to 30 seconds.

Is 30 seconds enough for Hoist? The sync route accepts bodies up to 8 MiB (`DECISIONS.md`, "Request checks"). That is 8 × 1,048,576 × 8 ≈ 67 million bits, so on a 1 Mbit/s upload link the upload alone takes about 67 seconds. A 30-second drain cuts it off. That is acceptable only because sync is idempotent and the client queue in `lib/progress/sync.ts` retries with backoff, sending the batch again to another instance. On a write path that is not idempotent, a cut-off request is a bug.

### Avoid sticky sessions

**Sticky sessions** (session affinity) mean the balancer sends every request from one client to the same instance, by cookie or by hashing the client IP. It is tempting because it makes in-memory state appear to work; hashing by IP would even keep each client's rate-limit bucket on one instance. Avoid it:

- **It hides the bug.** When an instance dies or you add one, clients move and their state is lost.
- **It spreads load unevenly.** A school where hundreds of learners share one IP lands on one instance.
- **It slows deploys.** Draining a sticky instance waits for its clients, not just its requests.

Hoist does not need it, because sessions are in the database. Keep it that way.

## Moving static work out

A **content delivery network** (CDN) is a set of caching servers in many locations. A learner's request goes to a nearby CDN server, which answers from its cache when it can and asks your **origin** server only when it cannot. Most of Hoist's traffic fits:

- **The 910 prerendered pages.** The self-hosting guide says fully static pages are sent with `Cache-Control: public`, so a CDN may cache them. Pages that use dynamic APIs, such as reading cookies, are marked `private` and go to the origin.
- **Content-hashed assets** under `/_next/static/`. Their names change when their content changes, so they can be cached for a year. [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md) explains why.
- **`public/sandbox/runtime.js`** (the sandbox runtime, about 90 KB) and **`public/search-index.json`** (about 900 KB). Their names carry no hash, so browsers revalidate them. On a CDN, give them a short cache time or a versioned URL. A versioned runtime URL must change in three places: `DEFAULT_RUNTIME_URL` in `lib/runner/frame-transport.ts`, `RUNTIME_URL` in `lib/offline/caching.ts`, and `scripts/build-sandbox.ts`.

You can put the CDN in front of the whole site on the same domain, or serve assets from a separate domain with Next.js's `assetPrefix` setting. For Hoist, choose the first. The Content-Security-Policy in `next.config.ts` allows script files only from `'self'` (plus `blob:`), so a separate domain would mean changing it, and the guide notes it costs an extra DNS lookup and TLS handshake.

Back to the estimate: the CDN removes most of the 105 ms of page work per second at peak. What still reaches the origin is mostly sync, which is mostly writes. The CDN makes the box last longer, but it moves the problem to the database rather than solving it. One warning: some static pages read `BILLING_ENABLED` at build time (`PROGRESS.md`), so after a deploy the CDN must drop old copies. [Caching layers and invalidation](04-caching-and-invalidation.md) covers how.

## From SQLite to Postgres

### Why move

SQLite suits Hoist today. Its limits shape the next step: **one writer**, and **one machine**. WAL mode needs every process to share memory on one host, so SQLite cannot be the shared database for instances on different machines. A database server such as Postgres accepts network connections from many instances, runs many writing transactions at once, and can keep a standby copy on another machine. [Exercise 7](../07-practice/07-adr-sqlite-driver.md) has you write the decision record for the driver; this is the decision that would one day replace it.

### What changes in the code

| Area | Today (SQLite) | With Postgres |
|---|---|---|
| Config | `drizzle.config.ts` sets `dialect: "sqlite"` | `dialect: "postgresql"` and a connection URL |
| Tables | 11 `sqliteTable` definitions in `lib/db/schema.ts` | `pgTable` with Postgres column builders |
| Timestamps | Integers in milliseconds (`mode: "timestamp_ms"`) | `timestamp with time zone` |
| JSON | `text` with `mode: "json"`: `users.settings`, `saved_code.files`, `saved_code.file_updated_at`, `activity_days.sources` | `jsonb`, which the database parses and validates |
| Booleans | `integer` with `mode: "boolean"` (`completions.solution_revealed`) | `boolean` |
| Migrations | `drizzle/0000_init.sql` to `0002_code_deletions.sql`, in SQLite's dialect | A new baseline migration generated for Postgres |
| Driver | better-sqlite3, **synchronous** | An async driver; every query returns a promise |
| Connections | One per process on `globalThis` | A pool per instance |
| Tests | `openDb(":memory:")` per test | A real Postgres server for the test run |

The driver row is the largest. There are 42 synchronous query calls (`.get()`, `.run()`, `.all()`) in four files: `lib/auth/accounts.ts` (17), `lib/progress/server.ts` (21), `lib/progress/certificates.ts` (3) and `lib/access/session.ts` (1). Each becomes an `await`, each function containing one becomes `async`, and so does every caller, up through `currentSession` and `requireSession` in `lib/auth/api.ts` into the route handlers. Fourteen files in `app/` and `lib/` call `getDb()`, plus two scripts. The change is mechanical, but it touches every server path that reads data.

It also has a hidden cost. Today `applySync` is safe in one process because there is no `await` between its read and its write. With an async driver there are awaits everywhere, so two syncs for one learner can interleave even on one instance. The async change must come with a transaction that locks the learner's rows before reading. [Consistency and coordination](06-consistency-and-coordination.md) covers the options.

**Connection pooling.** Each Postgres connection costs the server real memory, and the default limit is 100 connections. A **pool** keeps a few connections open and lends them to requests. Multiply: 6 instances × a pool of 10 = 60 connections, plus a few for migrations and admin. That fits. Twenty instances would not, and then you put a connection pooler service between the instances and Postgres.

### Migrations become a release step

Today every process migrates on its first `getDb()` call. With N instances starting at once, that is a race. Drizzle's SQLite migrator (`node_modules/drizzle-orm/sqlite-core/dialect.js`) reads the newest applied migration *before* it opens its transaction. Two processes starting together against an older database both decide the same migrations are pending. One applies them. The other waits for the write lock, then runs the same statements again; a `CREATE TABLE` or `ADD COLUMN` that already happened fails, the migrator rolls back and throws, and that instance's first request errors.

So move migrations into a **release step**: one job runs `npm run db:migrate` once, before any new instance starts. Every migration must then work with both old and new code, because old instances keep serving while new ones start. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) shows how.

### Moving the data

| | Maintenance-window copy | Dual write |
|---|---|---|
| How | Stop writes, copy everything, check it, switch the app over | Write to both databases, backfill old rows, compare, then switch reads |
| Downtime for writes | The length of the window | None |
| Code to write | A copy script and checks | Two write paths, a backfill, a comparison job, and their later removal |
| Risk | Overrunning the window | The two databases drifting apart in ways that are hard to see |

Estimate the window. Suppose the database is 10 GB at the time (*assumption*) and the copy, with type conversion, runs at 20 MB/s (*assumption; rehearse on a copy to measure*). Then 10,000 MB ÷ 20 MB/s = 500 seconds, a little over 8 minutes. Allow as long again for building indexes, plus time for checks. A 45-minute window is a safe plan.

For Hoist, choose the maintenance window, because Hoist absorbs one unusually well. The CDN keeps serving lessons, code still runs in the browser, and progress is saved in IndexedDB first. The sync queue in `lib/progress/sync.ts` retries with backoff that doubles from 1 second up to `MAX_BACKOFF_MS`, 60 seconds, so progress arrives within about a minute of the window ending. Only sign-up, log-in and password reset are unavailable. One detail is critical: during the window the API must answer **503**, not 401. The sync client treats 401 as "signed out" and pauses the queue (`stopOn` in `lib/progress/sync.ts`), but retries a 503. Dual write would remove the window, but for Hoist it gains little and costs weeks of careful work.

### Parity tests

**Parity tests** prove the new database behaves like the old one:

1. **Run the existing unit tests against both.** The tests that call `openDb(":memory:")` describe the behaviour that matters; make the database a test parameter.
2. **Compare the copied data.** For each of the 11 tables, compare row counts and a checksum of the rows after converting types back. Check timestamps near a time-zone boundary, where a conversion from milliseconds can be off by hours.
3. **Replay real traffic.** Apply a sample of recorded sync requests, with personal data removed, to copies of both databases, and compare what `GET /api/progress` returns.

## A staged roadmap

Each stage has a trigger: a number that says "move on now". Without triggers, teams scale too early and pay for complexity they do not use, or too late and scale during an outage.

| Stage | Shape | Trigger for the next stage | Main work in this stage |
|---|---|---|---|
| 1. One box | One Next.js process, SQLite on local disk, nightly backup | The Node.js thread is busy more than 50% at peak, or the availability target needs more than one machine | Measure `applySync` time and thread use; fix the read-then-write in `applySync` |
| 2. Box plus CDN | CDN in front of the whole site; origin serves API and dynamic pages | The SQLite writer is busy more than 70% at peak, or a second instance is needed for availability | Cache headers, versioned runtime URL, purge on deploy |
| 3. N stateless servers plus managed Postgres | L7 balancer, health checks, draining; Postgres run by a provider, with a standby | Postgres CPU above about 60% at peak, mostly from reads | Async driver, shared rate limiter, migrations as a release step, maintenance-window move |
| 4. Plus read replicas | Read-only copies of Postgres serve some reads | Writes become the limit on the primary | Decide which reads may be slightly out of date ([Data at scale](03-data-at-scale.md)) |

The trade-off to choose for Hoist: stay at stage 1, and take stage 2 first because it is cheap and easy to undo. Make the hidden-state fixes (an async shared rate limiter and the locked read in `applySync`) while still on one box; they are small, and they make stage 3 safe. Move to stage 3 when either trigger fires, and expect availability, not traffic, to be the reason. Do not point several processes at one SQLite file as a shortcut: it brings the hidden-state problems of scaling out without the database that solves them.

## Key takeaways

- Scale up first: Hoist runs learner code in the browser and serves mostly prerendered pages, so one box carries a lot, and the single SQLite writer is the limit a bigger box cannot move.
- Hidden state is anything a request can change that lives in one process or on one disk; Hoist's list is the rate-limit buckets, the database file, the development outbox, the read-then-write in `applySync` and the per-build server function key.
- Hoist's sessions already live in the `sessions` table, so any instance can validate any cookie, and a password change can still end every session at once.
- Use an L7 balancer with cheap health checks and a drain period, avoid sticky sessions, and put a CDN in front of the whole site so prerendered pages and hashed assets rarely reach the origin.
- Moving to Postgres makes every query async, converts timestamps, JSON and booleans, needs pools sized against the connection limit, turns migrations into a release step, and for Hoist is best done in a maintenance window that the offline queue absorbs.

## Try it

List every piece of process-local state in `app/` and `lib/` that would break with two instances. Search for `globalThis`, module-level `let` and `new Map`, and `node:fs` outside `scripts/`. For each hit, ask the two questions from this chapter (can a request change it, and must two instances agree on it?) and write one line: what breaks, and the fix. Compare your list with the table in "Hunting for hidden state". Then read `app/api/` route by route for anything else that assumes it is alone, such as a timer or background work started inside a request. Allow 45 minutes.

## Senior signals

- Before proposing more servers, they show the measurement that says one bigger server will not do, and they name which limit (thread, writer, memory or availability) the next stage removes.
- They can list a system's process-local state, sort it into "derived from the build" and "changed by requests", and fix the second group before the first load balancer goes in.
- They plan a database move with an estimated window, a rehearsal, parity tests and a rollback, and choose the simplest data-move method that the product's offline behaviour and availability target allow.

---

Next: [Data at scale](03-data-at-scale.md)
