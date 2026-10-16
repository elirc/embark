# Service boundaries and contracts

> **Reading time:** 16 minutes
> **Prerequisites:** [Domain modelling and boundaries](../02-design/07-domain-modelling-and-boundaries.md), [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md)
> **Summary:** When a modular monolith should become services and when it should not, and how to keep contracts between services stable: versioning, pagination, rate limits and idempotency keys.

## One app, many boundaries

A **service** is a program that is deployed, scaled and restarted on its own, and that other programs reach only over a network. A **contract** is everything one side may rely on about the other: the shapes of requests and responses, their limits, their meaning, the errors, and how often you may call. Inside one program, the compiler checks much of the contract for you. Across a network, nothing does unless you build the checks yourself.

[Domain modelling and boundaries](../02-design/07-domain-modelling-and-boundaries.md) ended with one idea: a service boundary is a bounded context with a network between its two sides. This chapter first asks when that step is worth taking, then covers what you must design once it is taken.

## Hoist is a modular monolith

A **monolith** is one deployable program. A **modular monolith** is a monolith split into modules with clear owners and narrow interfaces, so it has internal boundaries even though it ships as one unit.

That is Hoist. `SPEC.md`, section 4, says: "One Next.js app holds the site, the API and the content." There is one build, one server process and one SQLite file, opened by `lib/db/client.ts`. The modules are the folders in `lib/`: `progress`, `auth`, `runner`, `checker`, `search`, `mail`, `billing` and others. The route handlers in `app/api/` are thin: `app/api/progress/sync/route.ts` checks the request and hands it to `applySync` in `lib/progress/server.ts`.

The boundaries are kept by convention and a few guards, not by a network. `lib/auth/api.ts` and `lib/progress/server.ts` start with `import "server-only"`, so a client component that imports them fails to build. Mail sits behind a `Mailer` interface (`lib/mail/index.ts`), billing behind `BillingProvider` (`lib/billing/provider.ts`), and the rate limiter behind `RateLimiter` (`lib/auth/rate-limit.ts`). No lint rule stops one folder importing another; reviewers do that job.

This shape buys a lot:

- **Calls cost almost nothing.** `applySync` calls `loadProgress`, `mergeProgress` and `saveProgressDiff` as plain functions, with no serialisation, timeouts or partial failure.
- **One request can update several modules against one database.** Progress rows are written in a `db.transaction`, and certificates are issued in the same request through the `afterWrite` callback the sync route passes in.
- **The compiler checks the contracts.** Rename a field in `SyncEvent` and every caller fails to type-check in the same commit.
- **One deploy.** Nothing on the server can be half-upgraded, and moving a boundary is a pull request, not a migration project.

The price is that every module shares one process, one deploy and one **failure domain**: the set of things that go down together. A memory leak in any module takes down all of them.

## Reasons to extract a service

Extract a service when the shared process, deploy or failure domain is itself the problem. There are four common reasons.

**Independent scaling.** One part needs far more of some resource than the rest. A module that needs 16 CPU cores while the rest needs two should not force every copy of the app onto a 16-core machine.

**Isolation of risk.** One part could hurt everything else if it fails or misbehaves: running untrusted code, parsing hostile files, calling a slow third party. A separate service gives it its own memory, its own crashes and its own permissions.

**A separate team.** When two teams share one deployable, every release needs both to be ready. A service lets each team release on its own schedule, as long as the contract holds.

**A different runtime.** Some work wants another language, another operating system image, or hardware such as a GPU.

"The folder is large" is not on the list. As [Domain modelling and boundaries](../02-design/07-domain-modelling-and-boundaries.md) said inside one program, size alone is not a boundary.

## What it costs

The costs arrive on the first day, before any of the benefit.

**Network calls.** A function call in a process takes well under a microsecond. A request to another service in the same data centre takes roughly half a millisecond in the common case, plus serialisation, and sometimes far longer. Every call needs a timeout and a plan for when it fires; [Resilience patterns](09-resilience-patterns.md) covers those plans.

**Partial failure.** In one process, a call returns or throws. Across a network there is a third outcome: you do not know. The other side may have done the work and lost the response. That is why the last section of this chapter exists.

**Distributed data.** Each service should own its data and be its only writer, so you lose transactions that span two services. If certificates lived in a separate service, issuing one after a completion would need the outbox pattern from [Asynchronous work](05-asynchronous-work.md), and [Consistency and coordination](06-consistency-and-coordination.md) to reason about what readers see in between.

**More deploys.** Each service has its own pipeline, dashboards, alerts and patches. Releases stop being atomic: for a while, a new consumer talks to an old provider, or the other way round.

Availability shows the cost plainly. Suppose a page must call three services in a row, each available 99.9% of the time:

| Step | Arithmetic | Result |
|---|---|---|
| One service's downtime in a 30-day month | 30 × 24 × 60 × 0.001 | 43.2 minutes |
| Chance that all three are up | 0.999 × 0.999 × 0.999 | 0.997 (99.7%) |
| Combined downtime in a 30-day month | 43,200 × (1 − 0.997) | about 130 minutes |

Three dependencies give the page about three times the downtime, unless it can still do something useful when one is down. The 99.9% is an assumption; the multiplication is not.

## Candidate services in Hoist

Four parts of Hoist look like services at first sight. Here is each, checked against the four reasons and the costs.

| Candidate | What exists today | Reasons for extracting now | Reasons against now |
|---|---|---|---|
| Server-side code execution | Nothing. `SPEC.md` lists it as out of scope: "All learner code runs in the browser." `lib/runner/` uses a sandboxed frame and worker | If it existed, it would meet all four reasons: heavy CPU, untrusted code, a different runtime (containers or small virtual machines), its own security owners | There is nothing to extract. Building it adds new risk. [Four worked case studies](12-case-studies.md) designs it |
| Search | `scripts/build-search-index.ts` writes `public/search-index.json` (about 875 KiB on disk when this was written); `lib/search/client.ts` loads it in the browser on the first Ctrl+K | None today. The index changes only at build time and costs the server almost nothing | A service would add a network call and an outage to a feature that works offline. [Caching layers and invalidation](04-caching-and-invalidation.md) lists three cheaper levers to pull first: shrink each document, hash the file name, split the file |
| Mail | `Mailer` in `lib/mail/index.ts`. Only password-reset emails exist; they are printed to the console, or dropped in production until a provider is configured | Sending is slow and can fail; isolation would protect request latency | The first step is a third-party provider behind the existing `Mailer`, sent from a queue. That provider is already a separate service |
| Billing | `BillingProvider` in `lib/billing/provider.ts`, whose default answers "billing is not configured". `BILLING_ENABLED` is off | Payment code carries legal and security risk | The provider's header comment plans a hosted checkout, so Hoist never sees card data. The only new server code is a webhook that calls `setPlan` |

Each candidate is already someone else's service, a static file, or not built yet. Only code execution is worth designing as a service now, because isolation of risk is its whole point.

## Contracts as schemas

Whether or not you extract anything, write each contract as a schema that both sides check. Hoist has two.

**The sync contract.** `lib/progress/sync-schema.ts` defines `SyncRequestSchema`: an optional guest `snapshot`, up to `MAX_EVENTS_PER_BATCH` (500) `events` in a discriminated union of eight types, optional `settings`, the learner's `today` and a `full` flag. `app/api/progress/sync/route.ts` checks it at the edge with `readBody(request, SyncRequestSchema, MAX_SYNC_BYTES)`, an 8 MiB cap. The client, `lib/progress/sync.ts`, builds events from the same module's types (`SyncEventInput`), and uses `codeFitsSync` from `lib/progress/limits.ts`, a small file without Zod, to keep oversized code on the device. Without that check, one large file would make the server reject a whole batch.

**The runner contract.** `lib/runner/types.ts` defines the host and sandbox protocol; every message carries `v: PROTOCOL_VERSION`. The host validates what it receives with `parseSandboxMessage` in `lib/runner/frame-transport.ts`. The sandbox validates with `validateHostMessage` in `lib/runner/sandbox/validate.ts`, written by hand, because Zod would add weight to the bundle and probes `new Function`, which the frame's Content Security Policy forbids.

That second case holds the lesson: the contract is the schema, not the library. One contract has two validators, written differently, and they can drift apart. Hoist guards against that with tests. `tests/unit/runner-sandbox-parts.test.ts` checks that well-formed host messages pass `validateHostMessage` and malformed ones (including `v: 2`) fail. `lib/runner/constants.ts` keeps dependency-free copies of the limits, and a unit test keeps them equal to those in `types.ts`.

Between real services you are usually in that second situation: different languages, different teams. The schema moves into a neutral format such as JSON Schema, OpenAPI or Protocol Buffers, and each side builds its validator from it.

One gap is worth noticing. The sync response is not validated: `lib/progress/sync.ts` describes it with a hand-written `SyncResponse` interface and trusts it. Inside one deploy that is a fair shortcut. Between services, validate responses too, so a change on the other side fails with a clear message instead of three functions later.

## Evolving contracts between separately deployed services

When two sides deploy separately, one is always newer for a while, and the contract must work both ways during that time.

### Additive changes

An **additive change** adds something optional and changes nothing that exists. Hoist's code labels them. `RunRequestSchema` gained `storage`, `animate` and `animationSpeed`, each marked "Milestone 2 (additive)", and `RunResultSchema` gained `trace` in milestone 7. The sync response gained `codeDeletes`: the `SyncResult` comment in `lib/progress/server.ts` says "Optional: older clients ignore it", and the client's `SyncResponse` notes it is "absent from older servers".

| Change | Old client, new server | New client, old server |
|---|---|---|
| Add an optional request field | Safe | Safe if the old server ignores unknown fields |
| Add a response field | Safe if the client ignores unknown fields | Safe if the new client treats it as optional |
| Add a required request field | Breaks: old clients never send it | Breaks |
| Remove or rename a response field | Breaks readers of that field | Safe |
| Add an enum value or a new event type | Breaks strict readers | Breaks: the old server rejects it |
| Change a field's meaning or unit | Breaks silently | Breaks silently |

The last row is the dangerous one. If `completedAt` changed from milliseconds to seconds, every reader would keep working and be wrong.

### Tolerant readers

A **tolerant reader** accepts what it understands and ignores the rest. Zod's `z.object` strips unknown keys by default, so Hoist's server already ignores extra fields in a sync body.

Unions are stricter. An event with a new `type` fails `SyncEventSchema`, and since the body is parsed whole, the whole batch is rejected. The client copes by retrying a rejected batch one event at a time (described in the header of `lib/progress/sync.ts`). Between services, write the rule down: unknown event types are logged and skipped, not fatal. And deploy **readers before writers**: ship the consumer that understands the new type, wait until every instance runs it, then ship the producer that sends it.

### Deprecation windows

A **deprecation window** is the time between announcing a removal and doing it. Your slowest consumer sets its length. For Hoist's browser clients, that is a tab left open for days or a page served from the service worker's cache. For another team's service, it is their release cycle. Log which clients still use the old shape, tagged with their version, and remove it only when those logs go quiet. The `Sunset` response header (RFC 8594) can also tell clients the date after which a resource may stop working.

### Consumer-driven contract tests

A **consumer-driven contract test** is written by the consumer and run in the provider's build. The consumer records the requests it sends and the response fields it reads; the provider's continuous integration replays them against its real handlers and checks those fields are still there, with the same types. Tools such as Pact automate this. The provider learns which fields are in use, and a breaking change fails before deploy. Hoist's `runner-sandbox-parts.test.ts` is a small version of the idea.

## Pagination at scale

[API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) argued that Hoist should not paginate yet. Here is what changes when lists grow.

### Offset versus cursor or keyset

**Offset pagination** asks for "items 200 to 299", as `?offset=200&limit=100`. It is easy, and it can jump to page 7. At scale it has two problems. The database still walks past the first 200 rows, so deep pages get slower. And if a row is inserted or deleted while a client pages, later rows shift by one: the client skips an item or sees one twice.

**Keyset pagination** asks for "the next 100 after this one", where "this one" is given by the values of the sort columns. A **cursor** is an opaque token carrying those values, so clients cannot depend on its contents. The database seeks straight there through an index, and inserts elsewhere shift nothing.

*Illustrative sketch, not code from the repository.*

```sql
-- Next page of completions for one learner, after the last row of the previous page
SELECT item_type, item_id, xp, completed_at
FROM completions
WHERE user_id = ?
  AND (completed_at, item_type, item_id) > (?, ?, ?)
ORDER BY completed_at, item_type, item_id
LIMIT 100;
```

### Stable ordering

Keyset pagination needs a **stable ordering**, in which every row has exactly one position. `completed_at` alone is not stable: two completions can share a millisecond, and a page boundary between them loses one. Add tie-breaker columns until the key is unique. In the sketch, `(completed_at, item_type, item_id)` is unique per learner, because the `completions` table's primary key in `lib/db/schema.ts` is user, item type and item id.

For sync, a server-assigned change number per learner beats any device time. Device clocks can be wrong, which is why `lib/progress/server.ts` clamps times more than ten minutes in the future. A cursor meaning "everything after change 18,204" cannot be disturbed by a clock.

| | Offset | Keyset with a cursor |
|---|---|---|
| Jump to page N | Yes | No; only next and previous |
| Cost of a deep page | Grows with the offset | Constant, with an index |
| Inserts during paging | Skips or repeats items | No effect on later pages |
| Needs a unique sort key | No | Yes |
| Good for | Small admin lists | Feeds, sync, exports, any large list |

### When the full snapshot stops working

`GET /api/progress` returns a learner's whole progress, settings and certificates (`app/api/progress/route.ts`). The app gets the same whole state another way: `signInMerge` in `lib/progress/sync.ts` runs on every signed-in page load and posts to the sync route with `full: true`. And every sync, full or not, starts with `loadProgress(db, userId)` in `applySync`, which reads every row the learner has.

The curriculum alone is bounded. But `README.md` lists 18,000 practice challenges that use the same saved-code and progress system, so one learner's history can grow far past the curriculum. Here is a dedicated learner after two years. Every count and row size is an assumption; measure before deciding.

| Data | Arithmetic | Size |
|---|---|---|
| Completions | 3,000 rows × 120 bytes | 360 KB |
| Saved code | 1,200 rows × 2.5 KB | 3,000 KB |
| Review cards | 800 rows × 160 bytes | 128 KB |
| Activity days | 600 rows × 80 bytes | 48 KB |
| Total per full response | 360 + 3,000 + 128 + 48 | about 3.5 MB |
| Time on a 10 Mbit/s link | 3.5 × 8 ÷ 10 | 2.8 seconds |
| Same, if gzip shrinks it four times | 2.8 ÷ 4 | 0.7 seconds |
| Rows read per sync | 3,000 + 1,200 + 800 + 600 | 5,600 rows |

Two limits appear. The learner may wait almost three seconds on every signed-in page load. And the server, at one sync per 15 seconds as [Approaching a system design](01-approaching-a-design.md) assumed, reads 5,600 rows to apply a few events. The contract also has a hard edge: `ProgressDataSchema` caps a guest snapshot at 2,000 saved-code rows, 500 achievements and 20,000 rows in each other list, and beyond that the server rejects the whole request.

Set a budget and watch it: say, the 99th-percentile learner's full response stays under 1 MB compressed, and a sync reads at most a few hundred rows. When either is crossed, do not page the snapshot by offset. Make two changes. Add a pull of "changes since this cursor", keyed on the server change number, so a page load fetches only what changed. And send saved code as metadata only, letting the editor fetch each file set when it opens through the `GET /api/code/[scope]/[id]` route that already exists. Saved code is most of the bytes, so that change removes most of the cost.

## Rate limits as part of the contract

A client that does not know a limit cannot respect it, so limits belong in the contract. Rate-limiting algorithms are out of scope here; this section is about what the client sees.

Hoist's contract is simple and correct. `guardMutation` in `lib/auth/api.ts` takes a token from a bucket keyed by route and client IP (`` `${route}:${clientIp(request)}` ``). An empty bucket gives 429 with code `rate_limited`, a message such as "Too many attempts. Try again in 30 seconds.", and a `Retry-After` header in whole seconds, at least one. `AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts` covers six account routes: log-in, sign-up, reset request, reset confirm, password change and account deletion. Sync and code saves have no limit.

### Choosing the key

The key decides who shares a limit. Many people can share one IP. Picture 30 learners on one school network, all logging in at 9:00, under the log-in rule of 10 attempts and then one every 30 seconds:

| Step | Arithmetic | Result |
|---|---|---|
| Logged in at once | Bucket capacity | 10 learners |
| Left waiting | 30 − 10 | 20 learners |
| Wait for the last one | 20 × 30 s | 600 s, ten minutes |

Ten minutes is a lost lesson. The opposite problem exists too: `DECISIONS.md` records that `clientIp` trusts `X-Forwarded-For`, so without a proxy that overwrites it, a client can choose a fresh bucket per request. Its recommended fix is a log-in bucket per email address alongside the IP bucket, plus a flag that trusts the header only behind a known proxy. Choose the key from what you protect: the account against password guessing, the IP or network against sign-up floods, and the caller's API key between services, so each consumer gets its own share.

### Telling clients their limits

`Retry-After` helps after a refusal; better to warn before one. `take()` already computes `remaining`, but no response sends it. Many APIs send `X-RateLimit-Limit` and `X-RateLimit-Remaining` on every response, and an IETF draft standardises `RateLimit` and `RateLimit-Policy` headers. Whichever you pick, also publish the limits per key and route in the contract's documentation, so consumers can size their batches and retries.

### Why a fleet needs a shared store

The limiter's header comment says it: buckets "live in the memory of one server process, so several instances each allow the full rate and a restart forgets them". Four instances give an attacker four times the log-in attempts. [From one box to many](02-from-one-box-to-many.md) covers the fix, including why `take` must then return a promise. Until then, the published limits hold only for one instance.

## Idempotency keys for non-idempotent operations

An operation is **idempotent** if doing it twice has the same effect as doing it once. After a timeout, the client cannot tell whether the server did the work, so its only safe move is to retry, and the retry must be harmless.

Some Hoist operations are idempotent by nature. `PUT /api/code/[scope]/[id]` merges the upload per file, keeping the newer `fileUpdatedAt`, so the same body sent twice leaves the same row. Sync events describe states, not changes, and the merge ignores repeats; [Asynchronous work](05-asynchronous-work.md) explains why that needs no table of processed ids. The real sync code chose this over the per-batch key that [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) also sketched: event ids only tell the client which queue entries to delete.

Some operations cannot be made state-based. "Run this program on a server" spends CPU each time; "charge this card" moves money each time. For these, use an **idempotency key**: a unique value, usually a random UUID, that the client creates once per logical operation and sends in an `Idempotency-Key` header on the first attempt and every retry. The server's side has five parts.

1. **Store the key, scoped to the caller.** Two accounts that send the same key must never see each other's results.
2. **Store a fingerprint of the request**, a hash of method, path and body. The same key with a different fingerprint is a client bug: refuse it (the IETF draft for this header suggests 422) rather than return another request's response.
3. **Store the response.** On a repeat with the same fingerprint, return the stored status and body without redoing the work.
4. **Expire keys** after a published window, such as 24 hours. The contract must say so, because a retry after the window runs the operation again.
5. **Handle concurrent duplicates.** Before doing any work, insert the key as "in progress" under a unique constraint. A second attempt fails the insert and gets 409 with `Retry-After`. Give the row a lease, a time after which another attempt may take it over, in case the server crashes mid-operation.

*Illustrative sketch, not code from the repository.*

```ts
type IdempotencyRecord = {
  callerId: string;      // account or API key; primary key together with `key`
  key: string;           // from the Idempotency-Key header
  fingerprint: string;   // SHA-256 of method, path and body
  state: "in_progress" | "done";
  leaseUntil: number;    // ms; an in_progress row older than this may be taken over
  status?: number;       // the stored response, once done
  body?: string;
  expiresAt: number;     // created time + 24 hours
};
```

Write the record and local effects in one transaction. When the work calls another service, such as a payment provider, pass a key on to it too, or your record may say "done" while the provider charged twice.

A future Hoist code-execution service would take a key on `POST /runs`. A learner whose network drops mid-run would retry and get the stored result, instead of queueing another run of up to five seconds (`DEFAULT_TIMEOUT_MS` in `lib/runner/types.ts`).

## What I would choose for Hoist

Keep the modular monolith. None of the four reasons applies to code that exists today, and every cost would. Spend the effort on contracts, because good contracts make a later split cheap: validate the sync response on the client, write "readers before writers" next to `SyncEventSchema`, add a per-account log-in bucket and remaining-limit headers, and set a size budget for the full progress response with an alert before it is crossed. If Hoist ever needs remote code execution, make it the first real service, with idempotency keys, cursors and published limits from day one.

## Key takeaways

- A modular monolith gives cheap calls, shared transactions and compiler-checked contracts; extract a service only for independent scaling, isolation of risk, a separate team or a different runtime.
- Every service adds network calls, partial failure, split data and more deploys, and dependencies called in a row multiply their unavailability.
- A contract is a schema both sides check, including limits and meaning; when one contract has two validators, test them against each other.
- Change contracts additively, read tolerantly, deploy readers before writers, and remove old shapes only after measured usage stops.
- Page large lists with a cursor on a stable, unique sort key, and state rate limits and idempotency rules in the contract so clients can retry safely.

## Try it

Suppose Hoist's search moves into a standalone service, so the browser no longer downloads `public/search-index.json`. In under an hour, write its contract as a one-page document, covering:

- the endpoints (at least a query endpoint and a health endpoint), with request and response schemas in Zod or JSON Schema;
- the versioning policy: where the version lives, what counts as additive, and how long a deprecated version stays;
- pagination of results, with the cursor's sort key and why it stays stable when search scores tie;
- rate limits per key, the headers you send, and the 429 body;
- the error shape, reusing `{ error: { code, message } }` from `lib/auth/api.ts`.

Then name two things the browser can do today with the static index that it could not do through your service, such as searching offline, and say how the contract handles each.

## Senior signals

- They name which of the four reasons applies before agreeing to extract a service, and put the availability arithmetic in the design doc.
- They review contract changes against a written compatibility table, and for every new type or enum value they ask "which side deploys first?"
- They define retry behaviour for every non-idempotent endpoint: the idempotency key, its scope, its expiry, and what a concurrent duplicate gets back.

---

Next: [Event-driven architecture and streaming](08-event-driven-architecture.md)
