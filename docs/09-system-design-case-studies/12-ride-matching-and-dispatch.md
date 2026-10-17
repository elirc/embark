# Case study: ride matching and dispatch

> **Reading time:** 27 minutes
> **Prerequisites:** [Data at scale](../08-system-design/03-data-at-scale.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Case study: a chat system](07-chat-system.md)
> **Summary:** Match riders to nearby drivers in seconds: high-rate location ingestion, a geospatial index in memory, matching by arrival time, a trip state machine that assigns exactly one driver, and regional failure.

A rider taps "request". A few seconds later one driver's phone shows an offer, the driver accepts, and both apps show the same trip. Behind that, the system must know where every available driver is, pick a good one, and give the trip to exactly one.

The whole case follows from one observation. **Dispatch handles two kinds of data with opposite needs.** Driver locations arrive by the hundreds of thousands every second, are out of date within seconds, and losing some does no harm, because a fresh one arrives soon. Trips are few and small, live for years, and must never be assigned twice or lost. One system that stores both serves one of them badly. Keep them in different systems.

The numbers in this case are **assumptions** unless they cite a file. Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The product is a ride-hailing service in a few hundred cities on several continents.

- **Location.** Every online driver's app reports its position every 4 seconds.
- **Match fast.** After a rider requests a ride, an offer reaches a suitable driver within 5 seconds at the 95th percentile.
- **Good matches.** "Suitable" means the driver who can reach the pickup soonest, not the one closest in a straight line.
- **Offer and accept.** The driver sees the offer for a limited time and can accept or decline; otherwise the next driver gets it.
- **Exactly one driver.** A trip is never assigned to two drivers, and a driver never holds two trips at once. This is the hard requirement.
- **Trip lifecycle.** After acceptance the trip moves through arriving, arrived, in progress and completed; either side can cancel at allowed points.
- **Regional failure.** Losing one data centre affects only its cities, and only for seconds to minutes.

Non-goals: maps, routing and how arrival times are computed (a routing service answers "how many seconds from A to B"); payments, which [Case study: a payments ledger](13-payments-ledger.md) covers; and pricing. Surge pricing, which raises prices where riders outnumber drivers, changes demand, not the mechanics of matching, so this sentence is all it gets.

## Estimates

| Input | Value | Source |
|---|---|---|
| Drivers online at peak, worldwide | 1,000,000 | Assumption |
| Location interval | One ping every 4 seconds | Assumption |
| Ride requests at peak | 50,000 a minute | Assumption |
| Share of all traffic in the busiest city | 10% | Assumption |
| Size of one ping on the wire | About 100 bytes | Assumption |
| Memory per driver in the live index | About 200 bytes, all overheads included | Assumption; measure it |
| CPU per index update, parsing included | About 5 µs | Assumption; measure it |
| Chance a driver accepts an offer | 60% | Assumption |
| Offer timeout | 10 seconds | Assumption |
| Average traffic over a day compared with peak | One third | Assumption |

```text
Location updates:
  worldwide:            1,000,000 ÷ 4 s                 = 250,000 a second
  busiest city:         250,000 × 10%                   = 25,000 a second
  bandwidth in:         250,000 × 100 B                 = 25 MB/s ≈ 200 Mbit/s

Live index memory:
  every online driver:  1,000,000 × 200 B               = 200 MB worldwide
  busiest city:         100,000 × 200 B                 = 20 MB

Index CPU:
  worldwide:            250,000 × 5 µs                  = 1.25 s of CPU each second ≈ 1.25 cores
  busiest city:         25,000 × 5 µs                   = 125 ms each second ≈ 12.5% of one core

Ride requests:
  worldwide:            50,000 ÷ 60 s                   ≈ 833 a second
  busiest city:         833 × 10%                       ≈ 83 a second

Offers per request (each driver accepts with p = 0.6, at most 3 offers before widening):
  expected offers:      1 + 0.4 + 0.4² = 1 + 0.4 + 0.16 = 1.56
  no driver after 3:    0.4³                            = 6.4% of requests widen the search
  offers worldwide:     833 × 1.56                      ≈ 1,300 a second

If every ping were stored durably:
  pings a day:          250,000 × ⅓ × 86,400 s          ≈ 7.2 billion
  storage a day:        7.2 × 10⁹ × 60 B a stored row   ≈ 430 GB, every day, for data that is stale in 4 seconds
                        (60 B: driver, position, time, no wire overhead; assumption)
```

Three results come out of this. The live index is small: every online driver fits in 200 MB, and the busiest city needs an eighth of one core. Sharding it is a choice for **blast radius** (how much breaks when one machine fails) and for locality, not a necessity of size. Making locations durable is the expensive mistake: 250,000 database writes a second and 430 GB a day, to remember where cars were seconds ago. And the trip side is small, under 10,000 writes a second in total (the data model below counts them). It needs care, not size.

## API

*Illustrative sketch of the API.*

```text
Driver app, over its long-lived connection (HTTP when the connection is down):
  → location   { driverId, seq, lat, lng, heading, speedMps, accuracyM, sentAt,
                 status: "available" | "on_trip" | "off" }
                 no reply; a lost ping is replaced by the next one
  ← offer      { offerId, tripId, pickup, etaSeconds, expiresAt }

POST /v1/offers/{offerId}/accept    { driverId }          → 200 { trip } | 409 { reason: "expired" | "taken" }
POST /v1/offers/{offerId}/decline   { driverId, reason }  → 204

Rider app:
POST /v1/trips          Idempotency-Key: <uuid>
                        { pickup, dropoff, product }       → 201 { tripId, state: "searching", version }
GET  /v1/trips/{tripId}                                    → 200 { state, version, driver?, driverLocation? }
POST /v1/trips/{tripId}/cancel     { expectedVersion }     → 200 { trip } | 409 { trip }

Driver app, after acceptance:
POST /v1/trips/{tripId}/transitions
                        { to: "arriving" | "arrived" | "in_progress" | "completed", expectedVersion, at }
                                                           → 200 { trip } | 409 { trip }
```

Four choices are already visible. A ping has no reply and carries a sequence number, `seq`, so the server can drop one that arrives after a newer one. Creating a trip takes an **idempotency key**, a unique id the client chooses so that a resent request does nothing new. Accepting targets an *offer*, not a trip, so a late accept can be refused precisely. And every later change names the `expectedVersion` the client last saw, so two changes based on the same old state cannot both succeed.

## High-level design

```text
driver app ── long-lived connection ──> location gateway (many; holds connections)
   ^                                         │ drop out-of-order pings (seq); route by city
   │                                         v
   │                              geospatial index, one shard per city (memory only, no disk)
   │                                 cell → drivers, with position, status hint, last-seen time
   │                                         ^
   │                                         │ "available drivers near this pickup"
   │                                         │
   │       rider app ── POST /v1/trips ──> trip service <──── create offer ──── matcher, one per city
   │                                         │    (compare-and-set)             (holds a lease)
   │                                         │                                    ├─ asks the index for candidates
   │                                         │                                    ├─ asks the routing service for ETAs
   │                                         v                                    └─ chooses a driver
   │                       trip database, partitioned by city (durable, replicated)
   │                          trips · offers · driver_dispatch · trip_transitions · outbox
   │                                         │ outbox relay
   │                                         v
   └──────── offer ─────────────── notification path ── also a push notification as a fallback
```

1. The gateway drops any ping older than the last one it saw from that driver and forwards the rest to the city's index shard.
2. The trip service writes a new trip in state `searching` and tells the city's matcher.
3. The matcher asks the index for available drivers near the pickup, asks the routing service how long each would take to arrive, and picks one.
4. The trip service reserves the driver and records the offer in one transaction, with an **outbox** row: a message written in the same transaction as the change it describes, so the two cannot disagree ([Asynchronous work](../08-system-design/05-asynchronous-work.md)). Only after the commit is the offer delivered.
5. The driver accepts by calling the trip service, not the matcher. The trip service checks that the offer is still current and unexpired, and assigns the trip.
6. On a timeout or a decline, the trip goes back to `searching` and the matcher tries the next driver.

The matcher decides *who should* get the trip. Only the trip service decides *who has* it. That split is what lets the matcher crash, restart or run twice without breaking the hard requirement.

## Data model

| Property | Driver locations | Trips |
|---|---|---|
| Volume at peak | 250,000 writes a second | About 833 new trips a second, about 7,600 writes |
| Size of one record | About 100 bytes | About 1 KB plus a few hundred bytes per transition |
| Useful for | About 4 seconds | Years: receipts, support, disputes, tax |
| If some are lost | The next ping replaces them | A rider with no driver, or a driver with no record of a trip they drove |
| Concurrency risk | None worth guarding; the latest ping wins | Two matchers or two drivers acting on one trip |
| Store | Memory in a per-city index shard, no disk | A replicated database, partitioned by city |
| Consistency needed | None; a slightly old position is fine | Compare-and-set on every state change |

The durable side has four main tables, all partitioned by city:

| Table | Key | Columns | Why |
|---|---|---|---|
| `trips` | `trip_id` | rider, city, pickup, dropoff, `state`, `version`, `driver_id`, `current_offer_id`, timestamps | The record of truth for the trip |
| `offers` | `offer_id` | trip, driver, `expires_at`, outcome, `matcher_token` | One row per offer, kept for analysis and disputes |
| `driver_dispatch` | `driver_id` | `reserved_offer_id`, `current_trip_id`, `city` | Whether the driver is free, as the trip service knows it |
| `trip_transitions` | (`trip_id`, `version`) | from, to, actor, time | An append-only log of every change |

The driver's position is *not* durable. The index keeps a status next to each position, but it is only a hint copied from the last ping. The answer to "is this driver free?" lives in `driver_dispatch`. The matcher uses the hint to choose; the trip service uses the truth to decide.

```text
Trips a day:       833 a second × ⅓ × 86,400 s       ≈ 24 million
Bytes per trip:    1 KB + 8 transitions × 200 B       ≈ 2.6 KB
Storage a day:     24 × 10⁶ × 2.6 KB                  ≈ 62 GB, about 23 TB a year before compression
Writes at peak:    833 × (1 create + 1.56 offers × 2 + 1 accept + 4 later transitions)
                   = 833 × 9.1                         ≈ 7,600 a second worldwide
Busiest city:      7,600 × 10%                         ≈ 760 a second
```

The receipt's route does not need the live pings: the driver app uploads the trip's path once at the end, and the gateway can sample pings onto a log stream for analytics ([Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md)), away from matching.

## Deep dive: the geospatial index

The index answers one question many times a second: "which available drivers are near this point?" A plain database index on latitude answers it badly: it finds every driver in a thin band of latitude around the world, then filters by longitude. You need a structure in which near on the map means near in the structure.

### Three ways to divide the map

**Geohash.** A geohash turns a latitude and longitude into a short string by halving the map again and again, alternating longitude and latitude, five bits per character. Points that share a longer prefix are usually close, so "near here" becomes "starts with this prefix". The cells are rectangles, with two problems. Two points a metre apart across a cell edge can share almost no prefix, so every search also reads the eight surrounding cells. And a cell's east-west width shrinks away from the equator, so cells differ in size between Singapore and Oslo.

**Hexagonal cells.** A hexagonal grid covers the map with cells of nearly equal area, each with six neighbours whose centres are the same distance away, so "everything within k steps" is a clean ring. The number of cells within k rings is 1 + 3k(k + 1): 7 for one ring, 19 for two. Open-source libraries provide such grids; pick the resolution from the library's own table.

**Quadtree.** A quadtree splits any square that holds too many points into four smaller squares, so dense city centres get small squares and farmland gets large ones. That suits points that rarely move. Drivers move constantly, and each move across a boundary can split or merge nodes, so the tree keeps changing shape under heavy writes.

| | Geohash | Hexagonal cells | Quadtree |
|---|---|---|---|
| Cell shape | Rectangle; width varies with latitude | Near-equal hexagons | Squares of varying size |
| Neighbour search | Own cell plus 8 neighbours | Rings: 7 or 19 cells | Walk up and across the tree |
| Adapts to density | No; choose one precision | No; choose one resolution | Yes |
| Cost of a moving point | Recompute a string | Recompute a cell id | May split or merge nodes |
| Shard boundary | Prefix ranges | Sets of cells | Subtrees |
| Fits dispatch | Yes | Yes, with simpler rings | Better for points that rarely move |

This case uses hexagonal cells with edges about 500 metres long, which makes each cell about 0.65 km² and about 900 metres across (assumption). Geohash works too. The important choice is fixed cells with a cheap id, not the shape of the cells.

### What one update costs

Each shard holds two maps in memory: driver to `{ cell, position, statusHint, lastSeen }`, and cell to the set of drivers in it. A ping looks up the driver, overwrites the position and time, and, only if the cell id changed, moves the driver from one cell's set to another.

```text
Driver speed in town:   10 m/s (36 km/h)                 assumption
Distance per ping:      10 m/s × 4 s = 40 m
Cell width:             about 900 m
Pings per cell change:  900 m ÷ 40 m ≈ 22
```

About one ping in twenty changes a cell, and the rest overwrite a few fields. That is why the estimate of 5 µs per update, parsing included, is believable, and why the whole world's updates fit on a couple of cores.

### Searching neighbouring cells

To find candidates for a pickup, compute its cell, collect the drivers in the 19 cells within two rings, and keep those whose status hint is "available", whose last ping is recent, and whose vehicle fits the product the rider asked for.

```text
Busiest city:             100,000 drivers over about 1,000 km²       (assumption)
Cell area:                (3√3 ÷ 2) × 0.5² ≈ 0.65 km² for a hexagon with 500 m edges
Drivers per cell:         100 a km² × 0.65 ≈ 65
Drivers in 19 cells:      19 × 65 ≈ 1,240
Of those available:       40% (assumption) → about 500 candidates
```

The matcher sorts those 500 by straight-line distance and keeps the nearest 20 for the expensive step, an arrival-time estimate. If two rings hold fewer than a handful of available drivers, it widens to three or four rings before giving up.

### Sharding by region and city

Give each city its own shard, and split the largest cities into zones of neighbouring cells. Cities are natural partitions: almost no trip crosses from one to another. A shard lives in the data centre nearest its city, which keeps each ping's journey short ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)).

Borders need one rule, because a rider 200 metres from a zone edge has good drivers on the other side. Draw zone borders along cell edges, and have the gateway send each ping to its own shard and to any shard whose border lies within two rings of it. Each shard then holds a read-only band of its neighbours' drivers, enough for a two-ring search.

### No durability, on purpose

The index writes nothing to disk and has no replica. If a shard process dies, a new one starts empty, and every connected driver in the city pings within 4 seconds. After one interval the index is nearly complete.

Compare [Case study: a leaderboard](05-leaderboard.md), where a partly filled board gives *wrong* answers, because a rank needs every higher score present. A partly filled location index gives *worse* answers: the matcher might pick the second-best driver because the best has not pinged yet. A few seconds of worse matches after a rare crash is a fair price for never writing 250,000 rows a second.

## Deep dive: matching

### Arrival time, not distance

The nearest driver in a straight line is often not the fastest. A driver 300 metres away across a river, or heading the wrong way on a divided road, might need nine minutes; one 1.2 km away on the same street might need three. Riders feel arrival time, so match on **ETA** (estimated time of arrival): the routing service's estimate of how long a driver needs to reach the pickup from where they are, in the direction they are heading. An ETA lookup costs far more than distance arithmetic, which is why the index step narrows 500 candidates to 20 first.

```text
ETA lookups at peak:   833 requests a second × 20 candidates   ≈ 16,700 a second worldwide
Busiest city:          83 × 20                                  ≈ 1,700 a second
```

Plan the routing service's capacity with the matcher's, and decide in advance what happens when it is slow; the failure modes table gives the fallback.

### Greedy versus batched

**Greedy matching** gives each request, the moment it arrives, the best driver free at that moment. It is simple and fast, and it can be poor for the city as a whole.

A worked example. Rider R1 requests, then rider R2 half a second later. Two drivers are free:

| | ETA to R1 | ETA to R2 |
|---|---|---|
| Driver A | 2 min | 3 min |
| Driver B | 4 min | 10 min |

Greedy gives R1 driver A (2 minutes), because A is best for R1, which leaves R2 with driver B (10 minutes). Riders wait 12 minutes in total. If the matcher had waited half a second and looked at both requests together, it would give R1 driver B (4 minutes) and R2 driver A (3 minutes): 7 minutes in total, and nobody waits 10.

**Batching** collects the requests in a zone for a short window, such as 2 seconds, and assigns all of them at once to keep the total ETA low. Assigning a set of requests to a set of drivers at the lowest total cost is a well-studied problem, **minimum-cost bipartite matching**, with standard algorithms such as the Hungarian method.

```text
Requests per batch, busiest city:   83 a second × 2 s          ≈ 166
Candidate pairs:                    166 requests × 20 drivers  = 3,320
```

A problem of that size solves in milliseconds, so the cost of batching is the waiting window, not the CPU. The 5-second budget can afford it:

| Step | Time at the 95th percentile (assumption) |
|---|---|
| Request reaches the trip service and the matcher | 0.2 s |
| Batch window | up to 2.0 s |
| Index search, then 20 ETA lookups in parallel | 0.4 s |
| Solve the batch | 0.05 s |
| Create the offer in the trip database | 0.05 s |
| Deliver the offer to the driver's phone | 1.0 s |
| **Total** | **about 3.7 s** |

Two details keep batching fair. Minimising the total can leave one rider waiting far longer than the rest, so cap each rider's ETA and add time already waited to the cost. And in a quiet suburb a 2-second window only adds delay, so batch only where the request rate makes it worth it, and match greedily elsewhere.

### Offers, timeouts and fallbacks

An offer can go to one driver at a time, or to several with the first to accept winning. Several is faster, but every other driver who tapped "accept" sees "sorry, taken", drivers learn to ignore offers, and the race in the next deep dive happens on every trip. Send to one driver at a time.

Each offer expires 10 seconds out. On a decline or a timeout, the trip returns to `searching`, the matcher excludes that driver for this trip, and the next candidate gets an offer. For the 6.4% still unmatched after three offers, widen the search; if that fails, tell the rider plainly that no driver is free.

## Deep dive: exactly one driver per trip

### The trip is a state machine

A **state machine** is a fixed set of states plus a fixed list of allowed moves between them ([State machines and workflows](../02-design/09-state-machines-and-workflows.md) covers the idea in general). Write the trip's machine down, and enforce it in the trip service so that no other path can change a trip's state.

| From | To | Who | Guard |
|---|---|---|---|
| (new) | `searching` | Rider | Idempotency key not seen before |
| `searching` | `offered` | Matcher | Driver free; matcher's fencing token is current |
| `offered` | `accepted` | Driver | Offer is the trip's current offer and has not expired |
| `offered` | `searching` | Timeout or driver's decline | Offer id matches; driver's reservation released |
| `accepted`, `arriving`, `arrived`, `in_progress` | The next state in that order, ending at `completed` | Driver | `expectedVersion` matches |
| `searching`, `offered`, `accepted`, `arriving`, `arrived` | `cancelled` | Rider or driver | `expectedVersion` matches |
| `searching` | `no_driver` | Matcher | Search widened and still empty |

Every move is a **compare-and-set**: an update that succeeds only if the row still holds the value the writer expects, and reports whether it did. If two moves race, the database applies one, and the other finds the row changed and fails cleanly.

### Three races, one mechanism

**Two matchers pick the same driver.** This can happen at a zone border, or when a paused old matcher wakes after a new one has taken over. Creating an offer therefore reserves the driver in the same transaction that moves the trip.

*Illustrative sketch, not production code.*

```sql
BEGIN;
-- Reserve the driver only if nobody holds them.
UPDATE driver_dispatch
   SET reserved_offer_id = :offer_id
 WHERE driver_id = :driver_id AND reserved_offer_id IS NULL AND current_trip_id IS NULL;
-- If no row changed, roll back: someone else has this driver.

-- Move the trip only if it is still searching and this matcher's token is current.
UPDATE trips
   SET state = 'offered', current_offer_id = :offer_id, version = version + 1
 WHERE trip_id = :trip_id AND state = 'searching'
   AND :matcher_token >= (SELECT token FROM matcher_leases WHERE zone = :zone);
-- If no row changed, roll back.

INSERT INTO offers (offer_id, trip_id, driver_id, expires_at, matcher_token)
VALUES (:offer_id, :trip_id, :driver_id, :now + 10000, :matcher_token);
INSERT INTO outbox (kind, payload) VALUES ('send_offer', :offer_json);
COMMIT;
```

**A late accept after a timeout.** Driver A's offer expires, the trip goes back to `searching`, and driver B gets a new offer. Then A's accept arrives, delayed by a slow network. The accept is a compare-and-set on "the trip's `current_offer_id` is A's offer, and it has not expired". The trip now names B's offer, so A's accept changes nothing, and A sees "this offer has expired". Every offer has a fresh id, so an old one cannot come back to life.

**A repeated accept.** Driver B taps "accept", the reply is lost, and the app retries. The second compare-and-set fails, but the trip service sees the trip already `accepted` by this driver through this offer, and returns the same success. Otherwise the app would show an error for a trip the driver really has.

### Matchers under a lease

Each city zone has one matcher at a time, holding a **lease**: a lock that expires unless renewed. A matcher can pause past its expiry and then act as if it still holds it, so each new lease comes with a **fencing token**, a number that rises with every grant, and the trip service refuses an offer carrying a lower token than the current one: the `matcher_token` check in the sketch. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#locks-leases-and-fencing-tokens) explains both in full. What matters here is where the check lives: in the trip database, the one place that sees both the old matcher and the new.

### Keep the decision in one partition

The sketch updates `driver_dispatch` and `trips` in one transaction, which works only if both rows live in the same partition. Partition both by city, and keep each driver's `driver_dispatch` row in the partition of the city they are in. A driver who crosses into the next city moves partitions only while idle, with a compare-and-set that fails if they are reserved. Every match is then a local transaction, with none across partitions, which [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) shows is slow and fragile.

The cost is at borders: a rider in city A cannot get a driver whose record is still in city B, even the closest one. Accept it. Border trips are rare, and the record moves as soon as the driver is idle on the other side.

## Deep dive: failure and regions

**Stale locations.** A phone that loses signal stops pinging, but its last position stays in the index. Treat any position older than 15 seconds (three missed pings, assumption) as unusable, and delete it after a few minutes. An offer to a driver who has gone anyway times out in 10 seconds: the timeout is the safety net, and the staleness rule keeps it from being needed often.

**A matcher crash mid-offer.** If the matcher dies just after the trip service committed an offer, nothing is lost. The offer is a durable row, the outbox delivers it, and the driver's accept goes to the trip service, which never needed the matcher. A new matcher, on taking the lease, reads trips in `searching`, which it matches, and trips in `offered` whose offer has expired, which it returns to `searching`. If the matcher dies *before* the commit, the trip is still `searching` and is found by the same scan. A matcher keeps nothing in memory that matters after a crash.

**A city's index shard fails over.** The replacement starts empty and is nearly full after 4 seconds. Meanwhile matching sees fewer candidates. If it finds none at all, it waits one ping interval and retries, rather than telling riders no driver is free.

**The trip database fails over.** This store must not lose an accepted trip. Replicate it synchronously across two availability zones (separate buildings with separate power inside one region), so a committed acceptance survives losing one. Replication to a second region is usually asynchronous, because a synchronous write to another continent adds its round trip to every offer and accept ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)). If a whole region fails, the last second or two of trip changes may be missing in the other region. That is exactly the window in which a driver could be assigned twice: their acceptance committed in the lost region and is unknown in the new one.

Close that gap with the phone. A driver app holding an accepted trip reports it on reconnect, and the trip service treats the report as evidence: it rebuilds the trip and marks the driver busy before the matcher may offer them anything. Pause matching in the moved cities for one ping interval while these reports arrive. The phones hold the only copy of the latest state that survives the region.

**Phones on bad networks.** Drivers move between cell towers, through tunnels and into car parks. The gateway holds a long-lived connection per phone, with heartbeats, reconnection with backoff and jitter, and resume from the last confirmed message. [Case study: a chat system](07-chat-system.md) designs that layer, and [Real-time systems](../08-system-design/17-real-time-systems.md) covers its capacity. Three rules are specific to dispatch. After a gap, the app sends only its latest position, never a backlog, because old positions are worthless. Offers go out on the connection *and* as a push notification, both carrying the offer id so the app shows the offer once. And accepts are safe to repeat, because their replies can be lost.

**Too many pings.** If the gateway falls behind, pings are the right thing to drop ([Resilience patterns](../08-system-design/09-resilience-patterns.md) covers load shedding). Better, tell apps to ping every 8 seconds for a while. That halves the load at the cost of positions 2 seconds older on average, which matters far less than failed trip requests.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Index shard crashes | City's index empty for a few seconds | Restart empty; rebuilt from the next round of pings; matcher waits one interval if it finds nobody |
| Matcher crashes | No new offers in that zone | New matcher takes the lease with a higher token; resumes from `searching` and expired `offered` trips in the database |
| Paused old matcher wakes | It tries to create offers | Trip service rejects its lower fencing token |
| Driver phone goes silent | Stale position in the index | Ignore positions older than 15 s; an offer to a vanished driver times out in 10 s |
| Late or repeated accept | Could assign twice, or show a false error | Compare-and-set on the current offer id; a repeat from the winner returns the same success |
| Routing service slow or down | No ETAs | Time out after 200 ms (assumption); fall back to straight-line distance times a per-city road factor; match worse, not never |
| Gateway overloaded | Pings delayed | Drop pings first; ask apps to ping every 8 s; keep the offer and accept paths on separate capacity (a bulkhead) |
| Push provider slow | Offers arrive late | Offers go over the live connection first; the offer timeout bounds the damage |
| Trip database zone fails | Brief pause in writes | Synchronous replica in another zone takes over; no committed trip lost |
| Whole region fails | Moved cities lose seconds of trip changes | Pause matching one interval; apps report their accepted trips; rebuild before new offers |

## Evolution over time

Each stage starts when a measured number crosses a line, not when the service feels big.

1. **One city at launch.** One database with a geospatial extension holds locations and trips; greedy matching by distance. At 2,000 drivers that is 500 location writes a second: affordable, but already the largest write load in the system.
2. **Move locations to memory** when location writes pass about half the database's write capacity, or slow trip writes. This is the split this case argues for.
3. **Match by ETA** once the straight-line nearest driver is often not the fastest. Measure it: compare the picked driver's ETA with the best among the 20 candidates.
4. **One index shard and one matcher per city**, under a lease, when you add a second city, or when one process failing would take down more than you can accept.
5. **Batching in dense zones** when batches would hold more than a handful of requests and replaying past requests shows total ETA would drop.
6. **Regions**, with cities homed in the nearest one and the phone-report recovery above, once you operate on more than one continent.

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "How many location writes?" | 1,000,000 ÷ 4 = 250,000 a second, with the conclusion that they must not go to the trip database |
| "How do you find nearby drivers?" | Fixed cells (geohash or hexagons), search the cell plus its neighbours, and why a plain latitude index fails |
| "Does the index need to be durable?" | No; it rebuilds from the next pings in 4 seconds; a partial index gives worse matches, not wrong ones |
| "Nearest driver?" | Nearest by ETA, with a narrowing step so only about 20 candidates get an ETA lookup |
| "Greedy or batched?" | A worked two-rider example; the batch window inside the latency budget; a cap so no rider waits far longer than the rest |
| "Two matchers pick one driver." | Reserve the driver and move the trip in one transaction with compare-and-set; fencing tokens for matchers |
| "The driver accepts after the timeout." | Accept targets an offer id; the trip's current offer has changed, so the update fails |
| "The matcher crashes after sending an offer." | The offer is durable; the trip service, not the matcher, accepts; the new matcher scans the database |
| "A region goes down." | Synchronous replication within the region, asynchronous across; the phone's own record of its trip closes the gap |

## How Hoist would do it

Hoist has no matching product, and nothing in it resembles dispatch. It has no drivers, no locations and no live sessions between people. SPEC.md section 3 lists "Social features, forums and comments" as out of scope, so even the small version below is a scope change to record in `DECISIONS.md` before building, as the spec asks for any choice it does not settle.

What the handbook does have is the two patterns this case relies on. In [the worked case studies](../08-system-design/12-case-studies.md#case-2-streak-and-daily-goal-reminders), Case 2 has a scheduler claim due reminder rows under a lease, with a unique index on (user_id, local_day) so that if two scheduler runs reach the same learner, only one can decide. That is the "exactly one driver" guard in another setting: the store enforces the rule. [Case 3](../08-system-design/12-case-studies.md#case-3-a-collaborative-playground) maps each playground room to one server under a lease, with a fencing token so a paused old owner cannot overwrite a newer snapshot: the one-matcher-per-city pattern. Hoist's own code has the smallest compare-and-set: `consumeResetToken` in `lib/auth/accounts.ts` marks a reset token used with one `UPDATE` whose `WHERE` requires `used_at` to be empty and the token unexpired, so a link clicked twice works once.

Now size a Hoist-shaped version: matching a stuck learner with an available volunteer mentor for a live help session. SPEC 5.7 already makes the hint control more prominent after three failed attempts on one task, so "stuck" has a natural trigger. "Nearest" becomes "a mentor who knows this track and has waited longest".

```text
Daily learners:             100,000 (the assumption in Approaching a system design)
Ask for live help:          3% once a day → 3,000 requests a day             (assumption)
Peak rate:                  3,000 ÷ 86,400 s × 3 peak factor ≈ 0.1 a second
Mentors online at peak:     150                                               (assumption)
Mentor heartbeats:          150 ÷ 30 s = 5 a second
Writes per request:         1 create + 1.5 offers × 2 + 1 accept ≈ 5
SQLite writer time:         (0.1 × 5 + 5) writes a second × 2 ms ≈ 11 ms each second ≈ 1% of the one writer
```

The 2 ms per write transaction is the assumption in [Approaching a system design](../08-system-design/01-approaching-a-design.md), whose estimate already has sync using about 60% of the writer at peak. One per cent more fits. There is no geospatial index: a track is an exact match, and 150 mentors filter with a plain `WHERE`. There is no separate presence store either. At 5 heartbeats a second, a `last_seen_at` column costs less than a second system, so the split this case argues for is not worth making here. The numbers decide where data lives, not the principle. If presence ever moved to memory, `lib/auth/rate-limit.ts` shows the trade: its header says its in-memory buckets are correct only in one server process and are forgotten on restart.

*Illustrative sketch; `help_requests` and `mentors` are tables Hoist does not have, and `sqlite` stands for the better-sqlite3 handle in the `sqlite` field of the object that `openDb` in `lib/db/client.ts` returns.*

```ts
const assign = sqlite.transaction((requestId: string, mentorId: string, now: number) => {
  const mentor = sqlite
    .prepare(
      `UPDATE mentors SET status = 'busy', request_id = ?
        WHERE user_id = ? AND status = 'available' AND last_seen_at > ?`,
    )
    .run(requestId, mentorId, now - 60_000);
  if (mentor.changes === 0) return false; // gone, or taken by another request

  const request = sqlite
    .prepare(
      `UPDATE help_requests SET state = 'matched', mentor_id = ?
        WHERE id = ? AND state = 'waiting'`,
    )
    .run(mentorId, requestId);
  if (request.changes === 0) throw new Error("request no longer waiting"); // rolls back both updates
  return true;
});
```

Hoist runs one SQLite connection per process (the header of `lib/db/client.ts` says so), and SQLite runs one write transaction at a time, so these transactions never overlap today. The `WHERE` guards still matter: they catch state that changed between choosing a mentor and committing, such as a mentor who closed the tab, and they keep the logic correct on the day Hoist runs more than one process. The session itself, a shared editor and a conversation, belongs to [Case 3](../08-system-design/12-case-studies.md#case-3-a-collaborative-playground) and [Case study: a chat system](07-chat-system.md). One privacy rule carries over from `lib/workspace/assistant.ts`, whose header says learner code never leaves the browser unless a provider chooses to send it: a mentor sees the learner's files only after the learner chooses to share them.

For the ride service, we chose to keep driver locations in an in-memory index per city with no durability, giving up any record of where a driver was in the seconds before a crash, because the next round of pings rebuilds it within 4 seconds and storing 250,000 writes a second durably would cost more than the rest of dispatch. For Hoist, we chose one table and a conditional update inside one SQLite transaction, giving up any separate presence store or smarter routing, because 0.1 requests a second needs neither, and the same guard keeps "exactly one mentor" correct if Hoist ever runs more than one process.

## Key takeaways

- Dispatch handles two kinds of data with opposite needs: driver locations are huge in volume, short-lived and fine to lose; trips are small, long-lived and must never be assigned twice. Keep them in different systems.
- Do the arithmetic first: 1,000,000 drivers pinging every 4 seconds is 250,000 writes a second, but only about 200 MB of memory. The index is cheap in memory and ruinously expensive on disk.
- Fixed cells (geohash or hexagons) turn "near" into "same or neighbouring cell"; shard by city for blast radius and locality, and rebuild a lost shard from the next round of pings.
- Match by arrival time, not straight-line distance, and narrow the candidates cheaply before calling the expensive estimator; batch requests for a second or two where a zone is dense enough to gain from it.
- Let the matcher propose and the trip service decide: offers with fresh ids and expiry times, compare-and-set on every transition, and a fencing token so a paused matcher cannot assign anyone.

## Try it

The service adds shared rides, in which one car carries two riders whose routes overlap. In under an hour, write down what changes. Redo the offers-per-request and batch-size estimates for a city where 30% of requests are shared (assumption), with the arithmetic shown. Extend the trip state machine table so that one driver can hold two trips, and write the compare-and-set guard that stops a third rider being added to a full car. Then say whether the "keep the decision in one partition" rule still holds, and what you would do if it did not. Finish with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They sort a system's data by volume, lifetime and cost of loss before choosing stores, and they say out loud which data is allowed to be lost.
- They put the decision that must happen exactly once in the store that sees every contender, with compare-and-set and fencing, and they let every other component crash and retry freely.
- They size the simple version before the distributed one, and when the numbers say one table and one transaction are enough, they build that and write down the number that would make them change it.

---

Next: [Case study: a payments ledger](13-payments-ledger.md)
