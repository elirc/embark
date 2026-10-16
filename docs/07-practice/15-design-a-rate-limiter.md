# Exercise 15: Design a rate limiter for the Hoist API

> **Level:** 4 Design
> **Time:** 6 to 10 hours
> **Draws on:** [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [From one box to many](../08-system-design/02-from-one-box-to-many.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md)
> **Summary:** Replace the in-memory token bucket with a design that holds across many instances, write the design doc, and prototype the core with a simulator.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for rate limiting every Hoist API route when the app runs as N instances. Back the doc with a small prototype behind Hoist's `RateLimiter` interface and a deterministic simulator. The simulator replays bursty traffic across simulated instances, with time you control, and proves the limit holds.

## Background

A **rate limiter** decides whether a client may make another request now. Hoist's, in `lib/auth/rate-limit.ts`, is a **token bucket**: each key has a bucket that holds up to `capacity` tokens, refills one token every `refillMs`, and spends one token per request. An empty bucket means a refusal. The key is `` `${route}:${clientIp(request)}` ``, built in `guardMutation` in `lib/auth/api.ts`. A refusal is a 429 response with code `rate_limited` and a `Retry-After` header in whole seconds, never less than 1.

The rules are in `AUTH_RATE_LIMITS` and in `DECISIONS.md` under "Request checks":

| Route key | Burst (`capacity`) | Then one per (`refillMs`) |
|---|---|---|
| `login` | 10 | 30 s |
| `signup` | 5 | 2 min |
| `reset-request` | 5 | 5 min |
| `reset-confirm`, `password`, `account` | 10 | 30 s |

The file's header comment names the limits: buckets live in one process's memory, so N instances allow N times the rate, and a restart forgets every bucket. It also names the way out: a shared store (Redis or the database) behind the same `RateLimiter` interface.

Three more facts shape this exercise:

- **The client IP comes from a header.** `clientIp` in `lib/auth/request.ts` takes the first `X-Forwarded-For` entry, then `X-Real-IP`. Without a proxy that overwrites those headers, a client can pick a new bucket for every request. `SECURITY.md` records the recommended fix: a per-email log-in bucket next to the per-IP one, and a `HOIST_TRUST_PROXY` flag.
- **Most routes have no limit.** Sync (`app/api/progress/sync/route.ts`), code saves (`app/api/code/[scope]/[id]/route.ts`), billing, logout and `PATCH /api/account` call `guardMutation` without a route name, so only the Origin check runs. The GET routes do not call it at all.
- **The sync client ignores `Retry-After`.** In `lib/progress/sync.ts`, `flush()` treats a 429 like any other failure and backs off from 1 second, doubling to 60 seconds. [Resilience patterns](../08-system-design/09-resilience-patterns.md) points out that this is harmless only because sync has no limit today. Your design changes that, so it must account for it.

`take` is synchronous today. A store across the network answers asynchronously, so `take` must return a promise and `guardMutation` must become async, as [From one box to many](../08-system-design/02-from-one-box-to-many.md) explains. That is the one change to the interface's shape you may make.

## Constraints

- Keep the `RateLimiter` contract: `take(key, rule, now?)` returns `{ ok, remaining, retryAfterMs }`, and `reset()` clears state. Returning a promise is allowed. Keep the 429 response, its `rate_limited` code and the `Retry-After` header unchanged.
- Cover every route under `app/api/`. For each one, either give it a rule or write down why it has none.
- Choose keys for each rule (client IP, account, email, or more than one) and justify them. One case must be explicit: a school where 30 learners share one public IP address through **NAT** (network address translation, where many devices appear to the internet as one address).
- Compare at least four algorithms in a table: fixed window, sliding log, sliding window counter and token bucket.
- Say what each route does when the shared store is slow or down. **Fail open** means allowing the request without a check. **Fail closed** means refusing it. Give a reason for each route.
- Set a **latency budget** for the limiter: the most time it may add to one request, measured at the 99th percentile (p99, the value 99% of checks fall under).
- The sync route must never lock a learner out of an offline replay. A learner who reconnects after a week offline must get every queued event to the server without doing anything.
- The prototype and simulator use injected time. No real clock and no real sleeps in tests. The whole simulator suite runs in under 5 seconds.

## Steps

1. **Requirements and estimates.** Fill in the template's requirements, constraints and estimates first, showing the arithmetic. The next paragraph is a starting point; redo it with your own assumptions.

   Assume 100,000 daily learners, 70% signed in, as in the template's example excerpt (all assumptions). That excerpt estimates about 97 sync requests a second on average and about 300 at peak. Add the other API calls: say 50 a day per signed-in learner, covering session checks, code saves and progress reads (an assumption). That is 70,000 × 50 = 3,500,000 a day, and 3,500,000 / 86,400 s ≈ 41 a second, or about 120 at a peak factor of 3. So the limiter must answer about 300 + 120 = 420 checks a second at peak. Then estimate state: 70,000 accounts × 3 keyed rules × about 100 bytes per bucket ≈ 21 MB. Neither number is large, which tells you the hard parts are correctness across instances and behaviour under failure, not raw load.

2. **Size the sync rule from the replay.** The sync client sends batches of at most 200 events (`SYNC_BATCH_SIZE` in `lib/progress/sync.ts`), one after another with no pause. Suppose a learner returns from a week offline with 1,500 queued events (an assumption; measure a real queue if you can). That is ⌈1,500 / 200⌉ = 8 requests in a few seconds. A rule with a burst below 8 makes that learner wait for refills, and the client's doubling backoff stretches the wait further. Choose the sync key (the account, not the IP, so a classroom reconnecting together does not share one bucket) and a burst that covers the largest replay you expect. Note that `guardMutation` runs before `requireSession` in the sync route today, so an account key means moving the check after the session lookup. Then decide whether the client should honour `Retry-After`, and list that change as a separate piece of work.

3. **Compare algorithms.** Build a table like this one, then extend it with your own columns: memory per key, cost per check in your chosen store, and behaviour at a window edge.

   | Algorithm | State per key | Accuracy | Bursts | One atomic store call? |
   |---|---|---|---|---|
   | Fixed window | One counter and the window's start | Up to twice the limit across a window edge | The whole limit at once, twice at an edge | Yes: increment, set expiry |
   | Sliding log | One timestamp per request in the window | Exact | Exactly the limit in any window | Yes, but memory grows with the limit |
   | Sliding window counter | Two counters | Close; assumes the previous window was evenly spread | Smooth | Yes |
   | Token bucket | Tokens and last update time | Exact for its rule | A burst of `capacity`, then a steady rate | Needs read, compute and write as one step |

   The current rules are written as token buckets ("10, then one every 30 s"), so a token bucket keeps their meaning. That is a reason, not the answer. Choose, and say what you give up.

4. **Choose the store.** Compare at least two options. One is Redis with a script that reads, refills, spends and writes in one step. Redis runs a script without running other commands in between, so two instances cannot both spend the last token. The other is a database row with a conditional update: one `UPDATE` statement that refills and spends in its `SET` clause and whose `WHERE` clause fails when the refilled count is below 1, so the affected-row count says whether the request was allowed. A `SELECT` followed by a separate `UPDATE` is not atomic and lets two instances spend the same token. Hoist today has one SQLite file opened through better-sqlite3 (`lib/db/client.ts`), which other machines cannot share. Say which store each stage of the roadmap in [From one box to many](../08-system-design/02-from-one-box-to-many.md) offers, and what an extra write per request costs.

5. **Handle clocks.** If each instance passes its own `Date.now()` as `now`, a server whose clock runs ahead refills buckets early, and one that runs behind computes negative elapsed time. Decide whose clock counts. Options: the store's clock (Redis can read its own time inside a script; a database has `now()`), or the instance's clock with elapsed time clamped at zero. Keep the `now` parameter for tests.

6. **Prototype behind the interface.** Write an async `RateLimiter` over a small store interface, plus an in-memory fake store that is atomic in the same way your real store's script would be.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import type { RateLimitResult, RateLimitRule } from "@/lib/auth/rate-limit";

   export interface AsyncRateLimiter {
     take(key: string, rule: RateLimitRule, now?: number): Promise<RateLimitResult>;
     reset(): Promise<void>;
   }

   /** One atomic step: refill, spend if possible, store. A Redis script or a conditional UPDATE. */
   export interface BucketStore {
     spend(key: string, rule: RateLimitRule, now: number): Promise<RateLimitResult>;
     clear(): Promise<void>;
   }
   ```

   Wrap the store call in a timeout equal to your latency budget. When it expires, apply the route's failure policy from step 8.

7. **Write the simulator.** It runs N simulated instances that share one fake store, driven by a virtual clock and a seeded random number generator. Generate bursty traffic: quiet periods, then many requests within a few hundred milliseconds, spread across instances at random. Add optional store latency and per-instance clock skew. Record each allowed request at the virtual clock's time, not the skewed time an instance passed in. Then check the bound a token bucket promises: in any interval of length T, the number of allowed requests for one key is at most `capacity + floor(T / refillMs)`.

   *Illustrative sketch, not code from the repository.*

   ```ts
   /** The most allowed requests in any window of `windowMs`. `allowedAt` must be sorted. */
   function maxAllowedIn(allowedAt: number[], windowMs: number): number {
     let best = 0;
     let start = 0;
     for (let end = 0; end < allowedAt.length; end++) {
       while (allowedAt[end] - allowedAt[start] >= windowMs) start++;
       best = Math.max(best, end - start + 1);
     }
     return best;
   }
   // For each T tested:
   // expect(maxAllowedIn(times, T)).toBeLessThanOrEqual(rule.capacity + Math.floor(T / rule.refillMs));
   ```

   Run the same traffic against today's limiter, one per instance, and show the check fails: with 4 instances and the log-in rule, up to 40 requests get through the first burst instead of 10. A simulator that has never caught a broken limiter has proven nothing.

8. **Write the failure-mode table.** Use the template's columns. Cover at least: store down, store slow (above budget), store errors for one key, a network split between some instances and the store, clock skew, a store restart that loses buckets, and a proxy that stops overwriting `X-Forwarded-For`. One row, to show the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Store slow on `login` | Limiter p99 above budget; timeout count | Log-in waits up to the budget, then carries on | Timeout, then fall back to an in-memory bucket with `capacity` divided by N | Each instance enforces its share, so the total stays near the intended limit; argon2id still costs each guess about 50 ms (`SECURITY.md`) |

   For each route, say which way it fails and why. Ask what an attacker gains while the check is off, and what a learner loses while the route is refused.

## Acceptance criteria

- [ ] The design doc follows the template, and its estimates show the arithmetic with every invented input marked as an assumption.
- [ ] Every route under `app/api/` has a rule, or a written reason for having none.
- [ ] Keys are chosen per rule, and the shared-NAT classroom is worked through with numbers.
- [ ] An algorithm table compares at least four algorithms, and the choice names what it gives up.
- [ ] The store choice explains how two instances are stopped from spending the same last token.
- [ ] The doc decides whose clock counts, and negative elapsed time cannot add or remove tokens.
- [ ] The prototype keeps the `RateLimiter` result shape and the 429, `rate_limited` and `Retry-After` contract.
- [ ] The simulator runs N instances on injected time, checks the bound over several window lengths, and fails against the per-process limiter.
- [ ] A sync replay of your largest expected queue completes in the simulator without a refusal, or with a bounded delay you state.
- [ ] The latency budget is a number, and the failure-mode table gives each route's fail-open or fail-closed choice with a reason.

## Stretch goals

- **Per-user quotas for a future server runner.** Suppose Hoist one day runs learner code on a server. A quota counts something heavier than requests, such as CPU seconds a day per account and per plan. Extend your design so one check can spend more than one token, and say how a run that ends early gets back what it did not use.
- **Global versus regional limits.** With instances in three regions, one global store adds a cross-region round trip to every check. Compare one global count with a per-region count of `limit / 3` that is reconciled from time to time. How far over the limit can a client get, and for how long? [Exercise 18](18-design-sync-across-regions.md) takes Hoist's sync to three regions.
- Add the **generic cell rate algorithm** (GCRA), which keeps one timestamp per key and behaves like a token bucket, to your table and prototype.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Requirements and estimates | No numbers, or numbers without working | Checks per second and state size estimated | Arithmetic shown, assumptions marked, and the doc says which number drove which decision |
| Algorithm trade-offs | One algorithm, no comparison | Four compared in a table | Choice tied to Hoist's rules, edge behaviour and store cost, with what it gives up |
| Correctness across instances | Per-process counters, or a read followed by a separate write | One atomic step in the shared store | Simulator proves the bound under bursts, skew and latency, and was seen failing against the old limiter |
| Failure behaviour | Not addressed | Fail open or closed chosen | Per-route choice with reasons, a timeout equal to the budget, and a fallback that keeps a partial limit |
| Fairness and keys | IP only | IP plus account or email where it matters | Classroom NAT, header spoofing and offline replay each worked through with numbers |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Your limiter answers most checks in 1 ms and a few in 40 ms. Which of those numbers did your latency budget protect, and why that one?
2. Which route did you let fail open? Describe the worst thing an attacker can do during a ten-minute store outage.
3. A school says 30 learners always share one address. What did your key choice cost a lone attacker with one address, and what did it give the school?
4. The sync client ignores `Retry-After` today. If you change that, what else must change with it, and in what order would you ship the two changes?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
