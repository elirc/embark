# Case study: a rate limiter as a service

> **Reading time:** 24 minutes
> **Prerequisites:** [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [From one box to many](../08-system-design/02-from-one-box-to-many.md), [Case study: a URL shortener](01-url-shortener.md)
> **Summary:** A shared rate-limiting service for many APIs and teams: algorithms and their memory cost, a sub-millisecond decision path, failure policy, and limits that span regions.

A **rate limiter** decides whether a caller may do one more thing now. Inside one app it is a data structure: a map from a key to a little state, and a function that reads and updates it. Hoist has exactly that, about a hundred lines in `lib/auth/rate-limit.ts`.

Offer the same idea to 200 services owned by 40 teams and it becomes a different system. Every request to every API waits for its answer, so the limiter sits on the **hot path**, the code every request runs. Its latency is added to everyone's latency, and its outages become everyone's outages unless you design them not to. This case study designs that system: a low-latency, highly available decision system whose own failure must not take every API down.

The client side is already covered. [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md) explains how to choose the key, how to tell clients their limits, why a refusal is a 429 with a `Retry-After` header, and why a fleet needs a shared store. How a refused client should retry is in [Resilience patterns](../08-system-design/09-resilience-patterns.md). Neither is repeated here.

Try the design for 20 minutes before reading on, then compare.

## Requirements and non-goals

A **tenant** is a customer account of the API platform, such as one company or one internal team. A **rule** says what to count and how much to allow, for example "tenant `acme`, route `POST /search`, per API key: 100 requests, then 20 a second". A **decision** is one answer to "may this request go ahead?".

Functional requirements:

- Teams define rules per tenant, per route and per key (a user id, an API key, a client address or the tenant itself). A request can match several rules, such as a per-user rule and a per-tenant rule, and must pass all of them.
- A decision returns `allowed`, `remaining` and, when refused, the time until a retry would succeed.
- A rule change takes effect within seconds, without a deploy of the calling service.
- A rule can run in **shadow mode**: it records what it would have refused, but refuses nothing.
- A rule can charge a weight per request, such as 10 for an export and 1 for a read.

Non-functional requirements:

- A decision takes under 1 ms at the 99th percentile (**p99**, the value 99% of decisions fall under), inside one region.
- If the limiter is slow or down, no API goes down with it.
- Limits hold across all instances of a calling service, and across regions where a rule says so, each within a stated error.

Non-goals:

- **Long-period quotas**, such as "1,000,000 calls a month". A quota is an accumulated total that must survive restarts and feed billing, so it belongs in a durable database. [Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md) covers quotas.
- **Flood protection at the edge.** Coarse per-address limits at the CDN are a separate layer ([API gateways and the edge](../08-system-design/16-api-gateways-and-the-edge.md)). This service enforces the exact limits behind it.
- **Queuing excess requests.** The service answers yes or no and never holds a request.

## Estimates

| Input | Value | Source |
|---|---|---|
| Calling services | 200, owned by about 40 teams | Assumption |
| Decisions at peak | 2,000,000 a second | Assumption |
| Peak to average ratio | 3 to 1 | Assumption |
| Active keys | 50,000,000 | Assumption |
| Counters checked per decision | 1.5 on average | Assumption |
| Counter checks on coarse keys (per tenant or per route) | One third | Assumption |
| Rules | 200 services × 50 = 10,000, about 1 KB each | Assumption |
| Instances of calling services | 20,000, about 100 per service | Assumption |
| One store node | 100,000 atomic operations a second | Assumption; measure with your store and script |
| Round trip inside a region | 0.3 ms at p50, 0.7 ms at p99 | Assumption; measure, including across zones |

```text
Decisions a day:    2,000,000 ÷ 3 ≈ 670,000 a second on average
                    670,000 × 86,400 ≈ 5.8 × 10^10, about 58 billion a day
Counter operations: 2,000,000 × 1.5 = 3,000,000 a second at peak
Store nodes:        3,000,000 ÷ 100,000 = 30 nodes at 100% busy
                    kept at 50% busy → 60 primaries; with 2 replicas each → 180 nodes
Network:            about 200 bytes per counter check and answer
                    3,000,000 × 200 B = 600 MB/s ≈ 4.8 Gbit/s across the fleet
Per instance:       2,000,000 ÷ 20,000 = 100 decisions a second
Rules:              10,000 × 1 KB = 10 MB in total; one service's 50 rules = 50 KB
```

Two results stand out. The store is sized by operations per second, not memory: the algorithm deep dive shows 50 million keys need only a few gigabytes. And the latency budget is tight. A p99 round trip of 0.7 ms leaves 0.3 ms for everything else, so one extra network hop, such as a central limiter service in front of the store, would spend the whole budget.

## API (illustrative)

The **data plane** answers decisions and must be fast. The **control plane** manages rules and must be correct, but can be slow.

*Illustrative sketch of the API.*

```text
Data plane: the limiter agent on the caller's host (described below)
  POST /v1/check   { tenant: "acme", route: "POST /search", key: "apikey:7f3a", cost: 1 }
    → 200 { allowed: true,  remaining: 41, retryAfterMs: 0,    rule: "acme-search-per-key@v7" }
    → 200 { allowed: false, remaining: 0,  retryAfterMs: 1200, rule: "acme-search-per-key@v7" }
    → 200 { allowed: true,  degraded: "fallback", ... }   the store did not answer in time

Control plane
  PUT  /v1/tenants/acme/rules/acme-search-per-key
       { match: { route: "POST /search", keyType: "apiKey" },
         algorithm: "tokenBucket", capacity: 100, refillPerSecond: 20,
         onStoreFailure: "open" | "closed" | "localFallback",
         mode: "enforce" | "shadow" }                         → 200 { version: 8 }
  GET  /v1/usage?tenant=acme&rule=acme-search-per-key          → allowed, refused, fallback counts per minute
```

A refusal is a successful decision, so it returns 200 with `allowed: false`; an error status means the limiter itself failed. Keeping them apart lets the failure policy apply only to real failures. The `rule` field names the rule and version that refused, which is the first thing a team asks when a customer complains.

## High-level design

```text
calling service instance
   │  localhost, about 0.05 ms
   ▼
limiter agent (one per host, a sidecar)
   ├─ rule cache: this service's rules, versioned, pushed by the control plane
   ├─ lease cache: tokens borrowed for hot coarse keys
   ├─ refusal cache: keys refused until their retry time
   └─ fallback buckets: in memory, used only when the store fails
   │  one atomic call, in the region, about 0.3 ms
   ▼
counter store: 60 shards, keys spread by hash, each a primary plus 2 replicas in other zones

control plane: rules API + rules database ──(stream of versioned rule sets)──> every agent
usage pipeline: agents send counts every 10 s ──> metrics, dashboards, shadow-mode reports
```

A **sidecar** is a small process that runs next to each service instance, on the same host, and is reached over a local connection. It holds the decision logic, so services in several languages share one implementation. A **shard** is a slice of the store that owns some of the keys; a **replica** is a copy that can take over if it fails.

The path of one decision:

1. The service sends `check` to its local agent.
2. The agent finds the matching rules in its rule cache. All must allow the request.
3. If the key is in the refusal cache and its retry time has not passed, the agent refuses with no network call.
4. If the key is a hot coarse key with a lease, the agent spends a leased token in memory.
5. Otherwise it sends one atomic operation to the shard that owns the key. The store refills the bucket by its own clock, spends `cost` tokens if it can, and answers. Calls for two rules on different shards go out in parallel.
6. The agent waits at most 0.8 ms. If the store has not answered, the rule's failure policy decides.
7. The service answers 429 with `Retry-After` when refused.
8. The agent adds the decision to in-memory counts and ships them every 10 seconds. Nothing writes a log line per decision.

| Step | p99 time (assumed) |
|---|---|
| Service to agent over localhost | 0.05 ms |
| Rule match and caches | 0.02 ms |
| Store round trip, including the script | 0.70 ms |
| Agent back to service | 0.05 ms |
| **Total** | **0.82 ms**, under the 1 ms budget |

If you measure calls between zones in one region near 1 ms at p99, the budget breaks for keys whose shard is in another zone. Then treat zones as small regions and use the multi-region techniques below.

## Data model

**Rules** live in the control plane's database, which is small and needs consistency, not speed: `rule_id`, `tenant`, `service`, `route_pattern`, `key_type`, `algorithm`, `capacity`, `refill_per_second`, `on_store_failure`, `mode`, `version`, `updated_by`, `updated_at`. Every change writes a new version and an audit row, because a rule change can stop a customer's traffic and someone will ask who made it.

**Counter state** lives in the in-memory store, keyed by rule id plus key value, such as `acme-search-per-key:apikey:7f3a`. For a token bucket the value is two numbers: tokens left and the time of the last update. Each entry gets a **time to live** (TTL, a time after which the store deletes it) equal to the time a bucket takes to refill from empty: `capacity ÷ refillPerSecond`, 5 seconds for the rule above. By then the bucket is full, and a full bucket carries no information, because a missing bucket is treated as full. So the store holds only *active* keys. Hoist's limiter prunes on the same principle.

The rule version is not part of the store key. When a team changes a rule's capacity, buckets keep their state and are clamped to the new capacity on next use. A version in the key would reset every bucket to full on each change, handing every caller a fresh burst at the moment someone was tightening a limit.

**Leases** are store records: which agent holds how many tokens for which key, until when. **Usage counts** go to the metrics system per rule and minute, never per decision.

## Deep dive: algorithms and what they cost per key

Each common algorithm defines "100 requests a minute" a little differently. L is the limit per window.

**Fixed window.** Count requests in the current calendar minute and reset to zero when it changes. One counter per key. The flaw is at the boundary: 100 requests at 12:00:59.9 and 100 at 12:01:00.0 are both within their minute's limit, so 200 get through in a tenth of a second. In any 60-second interval, a fixed window allows up to 2 × L.

**Sliding log.** Store the time of every allowed request; drop those older than 60 seconds and count the rest. Exact, but memory grows with the limit: a key limited to 1,000 a minute holds up to 1,000 timestamps.

**Sliding window counter.** Keep the current and previous window's counts, and estimate the last 60 seconds as `current + previous × (1 − f)`, where f is the fraction of the current window that has passed. Example: limit 100, the previous minute had 80, and 15 seconds in (f = 0.25) there have been 30. The estimate is 30 + 80 × 0.75 = 90, so the request is allowed. The estimate assumes the previous window's requests were spread evenly; when they were, it is exact. If all 80 came in its last second, the true count is 110 and the estimate says 90. The worst case approaches 2 × L, but spread over a window: just after a boundary the previous window still counts almost in full, so no double burst gets through at once.

**Token bucket.** A bucket holds up to `capacity` tokens and gains them at a steady rate; a request spends one or is refused. Two numbers per key. In any interval of length T, at most `capacity + rate × T` requests get through. So "100 a minute" written as capacity 100 allows 100 at once after a quiet period and 100 more over the next minute: 200 in 60 seconds, like the fixed window. The difference is that the burst is a parameter you chose and can see. With capacity 20, the worst minute is 20 + 100 = 120.

**Leaky bucket.** A bucket drains at a steady rate, each request adds one unit, and a request that would overflow is refused. Used this way, as a meter, it mirrors the token bucket, with the same two numbers and guarantee. Used as a queue it delays requests to smooth them, which a decision service cannot do. The **generic cell rate algorithm** (GCRA) is a compact meter that stores one timestamp per key: the earliest time the next request is allowed.

For memory, assume each store entry costs about 100 bytes before its value, for the key, the hash table slot and the expiry (*assumption; measure your store*). For the sliding log, assume L = 100, full keys, and 8 bytes per bare timestamp or about 64 bytes as an entry in a sorted structure (*assumption*).

| Algorithm | State per key | Bytes per key | 50 million keys | Worst case in one window |
|---|---|---|---|---|
| Fixed window | 1 counter | 100 + 8 = 108 | 5.4 GB | 2 × L, in an instant at the boundary |
| Sliding log, bare timestamps | Up to L timestamps | 100 + 100 × 8 = 900 | 45 GB | L (exact) |
| Sliding log, sorted structure | Up to L entries | 100 + 100 × 64 = 6,500 | 325 GB | L (exact) |
| Sliding window counter | 2 counters and a window start | 100 + 24 = 124 | 6.2 GB | Near L for even traffic; up to 2 × L spread over a window |
| Token bucket | Tokens and last update | 100 + 16 = 116 | 5.8 GB | capacity + rate × window, chosen by you |
| Leaky bucket as a meter | Level and last update | 100 + 16 = 116 | 5.8 GB | As the token bucket |
| GCRA | 1 timestamp | 100 + 8 = 108 | 5.4 GB | As the token bucket |

For the token bucket: 50,000,000 × 116 bytes ≈ 5.8 GB, about 17 GB with two replicas, or about 100 MB on each of the 180 nodes.

Two lessons. Among counter algorithms, per-entry overhead dominates, and the choice moves memory by 15% at most. The sliding log is 8 to 60 times larger and grows whenever someone raises a limit, so a self-service platform cannot offer it.

Make the token bucket the default: two numbers, a visible burst parameter, an exact bound for any interval, and one atomic update. Offer the fixed window for coarse rules where a boundary double burst is harmless, such as "a tenant's exports per hour", since its atomic step is the cheapest: an increment and an expiry.

## Deep dive: the decision path

A count shared by many instances has to sit behind a sub-millisecond answer. Two techniques do it, and the key decides which.

**One atomic round trip per decision.** The agent sends a small script to the key's shard, which runs it with nothing else in between: read the bucket, refill it, spend if possible, write it back. Because the shard runs one script at a time, two agents can never both spend the last token. Over-admission beyond the algorithm's bound is zero, except at a failover: writes not yet copied to the replica are lost. With 1 ms of replication lag on a shard doing 50,000 operations a second, about 50 decisions' worth of spending is forgotten once. That is a bound you can state and accept.

The script must read the store's clock. If 20,000 agents each passed their own time, an agent running 2 seconds fast would refill every bucket it touched 2 seconds early.

The cost is one round trip per decision, with every decision on a key landing on one shard. That suits fine-grained keys, such as one user, where traffic is spread over millions of keys. It fails for coarse keys. A per-tenant rule of 10,000 requests a second sends 10,000 operations a second to one shard, a tenth of its assumed capacity; ten such tenants fill it. This is a **hot key**, a single key with a large share of the traffic, and more shards do not help, because one key cannot be split. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) meets the same problem.

**Local token leases.** For a hot key, the agent borrows a batch of tokens and spends them in memory. A **lease** is a grant of k tokens that expires at a set time. The store deducts the k tokens when it grants the lease, so the shared count stays correct. The agent asks for the next lease when half is used and returns leftovers on expiry or shutdown.

Size the lease from local traffic. A tenant rule of 10,000 a second called from 50 instances gives each about 200 a second; a lease covering 100 ms is 200 × 0.1 = 20 tokens.

```text
Store operations without leases:   10,000 a second on one shard
Store operations with leases:      10,000 ÷ 20 = 500 a second
Tokens sitting in leases at worst: 50 agents × 20 = 1,000 tokens = 0.1 s of the tenant's limit
                                   (up to 1.5 times that while next leases are in flight)
```

Leases turn over-admission into under-admission. Tokens idle in one agent's lease cannot be spent by another, so a tenant whose traffic shifts between instances can be refused while 1,000 tokens sit elsewhere, for at most one lease period. Over-admission appears only if an agent keeps spending past expiry, for example after a long process pause; check the expiry before each spend and keep leases short.

Leases do nothing for fine-grained keys. A user at 1 request a second across 50 instances gives each agent one request every 50 seconds. So the design uses both:

| | Atomic round trip | Local lease |
|---|---|---|
| Suits | Fine-grained keys: per user, per API key, per address | Coarse keys: per tenant, per route |
| Store operations | One per decision | One per k decisions |
| Decision latency | One round trip, about 0.3 ms | Memory only, microseconds |
| Error | None beyond the algorithm, except a failover's lost writes | Under-admission up to agents × k tokens, for one lease period |
| Hot key | Saturates one shard | Removes the problem |

With a third of the 3,000,000 counter operations on coarse keys and leases averaging 25 tokens: 2,000,000 + 1,000,000 ÷ 25 = 2,040,000 operations a second, about 41 primaries at 50% busy instead of 60.

The **refusal cache** handles the other hot key: an abuser. A client sending 50,000 requests a second on one key costs 50,000 store operations a second, almost all refusals. When a key is refused with `retryAfterMs: 1200`, the agent refuses locally until then, so the store sees at most one operation per agent per retry period, however hard the client pushes.

**Rule distribution.** Rules must already be in the agent's memory. The control plane pushes each service's rule set, about 50 KB, to its agents over a long-lived stream with a version number. Agents also poll every 30 seconds in case a push was missed, and report the version they hold, so stragglers show up. A change normally reaches every agent within a few seconds; the worst case is the poll interval. If the control plane is down, agents keep the last good rule set and never fall back to "no rules".

A rule can stop a customer's traffic, so treat a change like a deploy: confirm a capacity or rate of 0 explicitly, start new rules in shadow mode with a report of what they would have refused, and roll changes to a few agents first.

## Deep dive: failure policy

This is where the chapter's argument lives. A limiter that fails by refusing everything takes down every API; one that fails by allowing everything protects nothing. Neither is right for every rule, so each rule chooses. **Fail open** allows the request without a check. **Fail closed** refuses it. **Local fallback** decides with an in-memory bucket on the agent.

| Rule protects | If it fails open | If it fails closed | Choice |
|---|---|---|---|
| Log-in attempts per account (brute force) | An attacker gets extra guesses for the outage | Nobody can log in | Local fallback: never fully open, never a log-in outage |
| A tenant's spend on a paid downstream, such as an SMS provider | Spending has no ceiling | The feature waits; callers can queue and send later | Closed, or a fallback with a small share |
| Fair use of a read API | The backend gets more load; it sheds its own | The whole API is down | Open |
| A deny rule for one abusive tenant | Not affected | Not affected | Held in the rule cache; needs no store |

The cost limit shows why. A runaway client sends 2,000 messages a second against a limit of 100, during a 10-minute store outage. Failing open sends 2,000 × 600 = 1,200,000 messages instead of 100 × 600 = 60,000: twenty times the budget, in real money. For a read API, failing closed in the same outage refuses every customer. One infrastructure failure needs opposite answers.

**Slow is worse than down.** A store that refuses connections is noticed at once. A store that answers in 200 ms makes every decision wait. A calling service with 10,000 requests a second at 50 ms each has, by Little's law (requests in flight = arrival rate × time each takes), 10,000 × 0.05 = 500 in flight. Add 200 ms of limiter wait and it has 10,000 × 0.25 = 2,500, five times what its connection pools and memory were sized for. It falls over, and so do the other 199. The limiter has taken every API down without being down.

Two rules prevent this. The agent's store timeout equals the budget, 0.8 ms, not a network default measured in seconds, so a slow store adds under a millisecond to any request. And when many calls time out, the agent stops calling the store for a short while and decides locally, probing for recovery: a **circuit breaker**, described in [Resilience patterns](../08-system-design/09-resilience-patterns.md). No retries on the decision path: they add load to a struggling store and cannot fit in the budget.

**The local fallback limiter.** Each agent keeps in-memory buckets for keys it has seen recently, with the rule's capacity and rate divided by N, the number of instances of its service, which the control plane sends with the rule set. If traffic is spread evenly, the total stays near the limit. The errors go both ways. A client whose traffic all reaches one instance gets 1/N of its limit. A service that scales from 50 to 100 instances during the outage, with agents still dividing by 50, allows twice the limit. Both errors are bounded and last only as long as the outage. Cap the fallback's memory with a maximum bucket count, dropping full buckets first.

Make degraded decisions visible: the `degraded` field lets services tag them, and per-rule fallback counts let a dashboard say "this rule ran on fallback for 7 minutes".

## Deep dive: limits across regions

Now run three regions. Most rules should be per region anyway, since a rule protecting a regional backend should count only traffic that reaches it. Some limits are global, such as a tenant's contracted 30,000 requests a second. A round trip between regions takes tens to hundreds of milliseconds ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) explains why), 100 times the budget or more, so no decision can wait for another region. Two approaches remain.

**Split the quota and rebalance.** Give each region a share in proportion to recent traffic, and let a coordinator move shares every 10 seconds. With traffic split 50%, 30% and 20%, the shares are 15,000, 9,000 and 6,000, each enforced exactly by that region's store. The coordinator lowers one share and waits for confirmation before raising another, so shares never sum past 30,000. Over-admission is zero. The cost is under-admission when traffic moves faster than the rebalance. If the 20% region fails and its traffic moves to the 50% region, that region receives 21,000 a second against a share of 15,000 and refuses 6,000 a second, about 29% of its traffic, for up to 10 seconds.

**Exchange counts and accept drift.** Each region enforces the whole limit using its own count plus the others' latest counts, exchanged every second. In steady traffic this is accurate. When traffic jumps, each region can spend the whole remaining budget before hearing that the others are spending it too. With capacity B = 30,000, a rate of 30,000 a second, and 1.1 s from a burst starting to the counts arriving:

```text
One global counter, first 1.1 s of a burst:  B + rate × 1.1 = 30,000 + 33,000 = 63,000
Three regions before they hear each other:   3 × 63,000                    = 189,000
Over the limit:                              189,000 − 63,000              = 126,000 requests
```

The client got three times its limit for about a second. If buckets may go negative, each region sees the debt at the next exchange and refuses until it is repaid: 126,000 ÷ 30,000 ≈ 4.2 seconds. The average over a minute is right; over a second it is three times too high. A partition is worse: each region enforces the full limit alone for as long as it lasts. So a region that misses three exchanges from a peer should assume the peer is using its last known share and fall back to the split.

A hybrid bounds both errors: exchange counts, but cap each region at 1.5 times its share. The worst case is 1.5 × 30,000 = 45,000 a second rather than 90,000, and the failover above (21,000 against a cap of 22,500) passes with no refusals.

| | Split and rebalance | Exchange counts | Exchange with a cap per region |
|---|---|---|---|
| Added latency | None | None | None |
| Over-admission | None | Up to R times the limit until the next exchange, and through a partition | Up to 1.5 times the limit |
| Under-admission | When traffic shifts faster than the rebalance | None | Only for shifts beyond 1.5 times a share |
| Suits | Spend and cost limits | Contracts that tolerate a brief overshoot | Most global limits |

R is the number of regions. Use the split for limits that cost money and the capped exchange for the rest.

## Failure modes

| Failure | Detection | Effect | Response |
|---|---|---|---|
| A store shard down | Connection errors from agents | Its keys are decided by policy | Replica promoted in seconds; each rule's policy until then |
| Store slow | Agent timeout rate; store p99 | Each decision waits up to 0.8 ms | Circuit breaker in the agent; alert on fallback rate |
| Primary failover | Store reports a promotion | The last moment's writes are lost | Accept: a few keys get a few extra requests once |
| A hot coarse key | Store operations per key | One shard saturated | Leases for that rule |
| An abuser floods one key | Refusals per key | Store load from refusals | Refusal cache in the agent |
| Random keys from an attacker | Active keys per rule grow | Store memory grows | TTL equal to refill time; a cap on keys per rule; a per-tenant rule behind it |
| A bad rule (rate 0 on a busy route) | Refusals jump after a rule version | A customer's traffic is refused | Validation on write; shadow mode first; roll back by version |
| Control plane down | Agents report stale versions | No rule changes | Agents keep the last good rule set |
| Agent crashes | Health check | The service has no agent to ask | The service's thin client (the small library that calls the agent) applies the service's default, usually open, after a short timeout; the agent restarts; its unspent leased tokens are lost until the buckets refill |
| Clock skew between agents | Agent metrics disagree | None | Time is read inside the atomic script |
| Partition between regions | Missed count exchanges | Global limits drift | After three missed exchanges, fall back to the split |

## Evolution over time

Nobody builds the full version first. A realistic path:

1. **A library with in-memory buckets in each service.** Each instance enforces the full limit, so the real limit is N times the written one. Correct for one instance. Hoist is here.
2. **A shared store per region and a client library**, with rules in each service's config. Limits now hold across instances, but rule changes need a deploy and every language needs a library.
3. **A control plane** with versions, an audit log, shadow mode and dashboards. Teams change limits without deploying.
4. **The sidecar agent, leases and the refusal cache.** One implementation for all languages; hot keys stop saturating shards. This usually follows the first incident where one tenant filled a shard.
5. **Global limits and weighted costs**, when the business sells global contracts or needs spend limits.

Each step answers a measured problem. [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) shows how to turn measurements into that decision.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| Why not an increment with an expiry? | "It is fast and simple." | That is a fixed window, 2 × L at a boundary; fine for coarse hourly rules, wrong as the default |
| Memory for 50 million keys? | "A counter per key." | Overhead dominates; about 6 GB for a token bucket, 45 GB or more for a sliding log; TTL keeps only active keys |
| The store is down? | "It is highly available." | Per-rule policy; slow is worse than down; timeout equal to the budget; a local fallback with its error stated |
| One tenant sends 100,000 a second | "Add shards." | One key cannot be split; leases for coarse keys, a refusal cache for abusers |
| How fast does a rule change apply? | "Instantly." | A versioned push in seconds, polling as backstop, last good rules kept, shadow mode first |
| A global limit across three regions? | "One global counter." | Cross-region trips are 100 times the budget; split or exchange, with the overshoot computed |
| How do you know it works? | "We test it." | Per-rule allowed, refused and fallback counts; observed against configured rates; a simulator with injected time |

## How Hoist would do it

Hoist does not need this service. It has one app, one team and six rate-limited routes: log-in, sign-up, reset request, reset confirm, password change and account deletion, each calling `guardMutation(request, "<route>")` in its handler under `app/api/`. Its limiter is stage 1 of the evolution above, and a good one.

`lib/auth/rate-limit.ts` defines a `RateLimiter` interface with `take(key, rule, now?)` and `reset()`, implemented as a token bucket per key in a `Map` in process memory. `AUTH_RATE_LIMITS` holds the rules: `login` allows 10 attempts then one every 30 seconds, `signup` 5 then one every 2 minutes, `reset-request` 5 then one every 5 minutes. Each bucket stores the same two numbers as the service, `tokens` and `updatedAt`. When the map passes `MAX_BUCKETS` (50,000), `prune` deletes buckets that have refilled to capacity, stopping once the map is down to half the cap, because, as its comment says, full buckets "carry no information": the same reason the service sets a TTL equal to the refill time. If the map is still over the cap, it is cleared. The key is built in `guardMutation` in `lib/auth/api.ts` as `` `${route}:${clientIp(request)}` ``, and `clientIp` in `lib/auth/request.ts` reads the first `X-Forwarded-For` entry, then `X-Real-IP`.

The header comment names the limits plainly: buckets live in one process's memory, "so several instances each allow the full rate and a restart forgets them". `DECISIONS.md` records the same under "Request checks". That is the stage 1 trade-off, accepted on purpose.

The scale gap is large. At the cap, 50,000 buckets at 100 to 200 bytes each (*assumption*) is 5 to 10 MB. This chapter's service handles 2,000,000 decisions a second; Hoist's six routes see a handful (*assumption*). A service would add a network hop, a store, a control plane and an on-call schedule to protect six routes in one codebase.

What Hoist will need, once it runs more than one instance, is stage 2: limits that hold across instances. That Hoist-sized design, with its routes, keys, offline sync client and failure choices, is [Exercise 15: Design a rate limiter for the Hoist API](../07-practice/15-design-a-rate-limiter.md). Do it after this chapter. The ideas carry over; the numbers, and so most answers, do not.

For Hoist: we keep the limiter inside the app behind the `RateLimiter` interface, giving up central rule management and dashboards, because one app with six limited routes gains nothing from a network hop and a second system to run.

For the service: we chose one atomic store call per decision in the caller's region, with leases for coarse keys and a failure policy on every rule, giving up exact counts on hot keys and exact global limits, because a 1 ms budget and a limiter that must never take an API down leave no room for a cross-region call or a second network hop.

## Key takeaways

- A rate limiter for one app is a data structure; a limiter for many teams is a decision system on everyone's hot path, so its latency budget and failure behaviour matter more than its algorithm.
- Per-entry overhead dominates memory for counter algorithms; a token bucket with a TTL equal to its refill time stores two numbers per active key, while a sliding log grows with the limit and does not suit self-service rules.
- Use one atomic call per decision for fine-grained keys and local leases for coarse ones; leases turn over-admission into bounded under-admission and remove hot keys.
- Choose fail open, fail closed or local fallback per rule, set the store timeout equal to the decision budget, and treat a slow store as more dangerous than a dead one.
- A global limit cannot wait for another region; split the quota for limits that cost money, and exchange counts with a per-region cap for the rest, with the overshoot computed.

## Try it

Write a simulator, under 100 lines, that replays request traces through three limiters for "100 requests a minute": a fixed window, a sliding window counter, and a token bucket with capacity 100 refilling 100 a minute. Use injected time, not the real clock. Build three traces: steady traffic at 2 a second; 100 requests at second 59.9 then 100 at second 60.0; and 100 requests at the end of one minute followed by 2 a second through the next. For each limiter and trace, report the most requests allowed in any 60-second interval. Then set the token bucket's capacity to 20 and run it again. Finish with three sentences: which limiter you would make a shared service's default, what it gives up, and why.

## Senior signals

- They treat the limiter's own failure as a requirement, choose a policy per rule, and show with arithmetic what a slow store would do to a calling service.
- They state every limit with its error, such as "100 a minute, up to 120 in the worst minute, up to 1.5 times across regions", not just "100 a minute".
- They size the store by operations per second and hot keys, not by key count, and check the memory figure before trusting it.

---

Next: [Case study: a distributed key-value store](03-key-value-store.md)
