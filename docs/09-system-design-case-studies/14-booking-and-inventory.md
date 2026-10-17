# Case study: a booking and inventory system

> **Reading time:** 27 minutes
> **Prerequisites:** [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Case study: a payments ledger](13-payments-ledger.md)
> **Summary:** Sell limited things without selling any twice: concurrency control for the last unit, holds that expire, a waiting room for on-sale spikes, and availability you may show stale but must recheck.

A **booking system** sells units that run out: seats at a concert, rooms in a hotel on a given night, places on a course. **Inventory** is the record of how many of those units exist and who has each one. The rule that defines the whole system is short: never sell the same unit twice.

On a normal day this is easy. A hotel chain takes a few bookings a second, and any relational database can refuse a double booking with one well-written statement. The hard day is the **on-sale**: the moment tickets for a popular event go on sale, when far more people arrive than there are units to sell. When 2 million people want 50,000 seats, most of them will leave with nothing, and they will all arrive in the same minute. This case argues that the design is then mostly about **admission**, deciding who gets to try and when. The database has one narrow job: refuse the second sale of a unit, quickly and cheaply.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The service sells two kinds of inventory for many sellers.

- **Event tickets.** An arena with 45,000 numbered seats and a standing floor of 5,000 places. Buyers can pick seats on a map or ask for "best available".
- **Hotel rooms.** Many hotels, each with a few **room types** (for example "double, sea view"). A guest books a room type for a range of nights, not a specific room number.

Functional requirements:

- Search availability, place a **hold** on units (a temporary claim that stops anyone else buying them), pay, and receive a confirmed booking.
- A hold expires on its own if the buyer does not pay in time, and the units go back on sale.
- A buyer can release a hold early and cancel a confirmed booking, within the seller's rules.
- Per-buyer limits, such as at most 6 tickets per account per event.

Non-functional requirements:

- **Correctness first.** No unit is ever sold twice, even under retries, crashes and the worst minute of the year.
- **Survive the on-sale.** The site stays up and responsive for everyone in it, including the people who will not get tickets.
- **Fairness that people can explain.** Arriving earlier should count. Running a thousand scripts should not.
- A hold succeeds or fails within 500 ms at the 95th percentile for admitted buyers.

Non-goals: the payment ledger itself, which [Case study: a payments ledger](13-payments-ledger.md) covers; resale and ticket transfer; dynamic pricing; and the hotel's own room-assignment system, which decides which physical room a guest gets on arrival.

## Estimates

Every number here is an **assumption** unless it cites a file.

| Input | Value | Source |
|---|---|---|
| Seats and places | 45,000 numbered seats + 5,000 floor places = 50,000 | Assumption |
| People in the first minute | 2,000,000 | Assumption |
| Refresh interval while waiting for seats | Every 3 seconds | Assumption |
| Share of refreshes that try a hold | 10% | Assumption |
| Share of holds aimed at the floor | 30% | Assumption |
| Tickets per order | 2.5 on average | Assumption |
| Holds that end in payment | 75% | Assumption |
| Hold timeout | 10 minutes | Assumption, and a choice the design makes |
| Time one row lock is held for a short update | About 1 ms | Assumption; measure it |

### The on-sale with no waiting room

```text
Arrivals:          2,000,000 people ÷ 60 s                     ≈ 33,000 new visitors a second
Refreshes:         2,000,000 people ÷ 3 s                      ≈ 670,000 seat-map requests a second
Hold attempts:     670,000 × 10%                               ≈ 67,000 write attempts a second
Floor attempts:    67,000 × 30%                                ≈ 20,000 a second, all on one counter row
One row's limit:   1 update per ms of lock time                ≈ 1,000 a second
Shortfall:         20,000 ÷ 1,000                              = 20 times what that row can take
```

The numbered seats spread their writes across 45,000 rows, but people do not choose seats evenly. Most aim for the same few hundred near the stage, so those rows see the same pile-up on a smaller scale. Everything waits behind the busiest row: connections, threads, and in the end the whole site.

### The same on-sale with a waiting room

A **waiting room** is a queue in front of the shop. People wait there, cheaply, and are let in at a rate the inventory service can take. Work backwards from the busiest row.

```text
Floor budget:      keep the floor counter at 50% busy          = 500 floor holds a second
All holds:         floor is 30% of holds → 500 ÷ 0.3           ≈ 1,670 holds a second
Per buyer:         about 2 hold attempts (the first often loses)
Admit rate:        1,670 ÷ 2 ≈ 830 a second; choose 600 for headroom
Inside the shop:   600 a second × 240 s spent shopping          = 144,000 people at once
Seat-map reads:    144,000 ÷ 5 s per refresh                    ≈ 29,000 a second, from a cache
Writes:            600 × 2 holds + 600 × 50% confirms           = 1,500 a second
Floor writes:      (1,200 holds + 300 confirms) × 30%           = 450 a second, 45% of the row
Queue polls:       2,000,000 ÷ 30 s                             ≈ 67,000 a second, from the CDN
```

The waiting room turns 67,000 write attempts a second into 1,500, a factor of about 45. It turns 670,000 dynamic reads into 29,000 cached ones. The 67,000 queue polls remain, but they can be answered by a **CDN** (content delivery network: servers near users that cache responses), because, as the deep dive shows, every poll asks the same question.

### How long the sale lasts

```text
Holds to fill it:    50,000 ÷ 2.5 tickets per hold            = 20,000 holds
Holds a second:      600 admitted × 2/3 who get a hold        = 400 a second
Time to fully held:  20,000 ÷ 400                             = 50 s of admissions, plus up to 4 minutes of shopping
Paid in first wave:  20,000 × 75% that pay                    = 15,000 orders, 37,500 seats
Holds that expire:   20,000 − 15,000                          = 5,000, returning 12,500 seats
When they return:    holds placed in minutes 1 to 3, timeout 10 minutes → back in minutes 11 to 13
Sweeper rate:        5,000 ÷ 120 s                            ≈ 42 releases a second
```

The event is sold or held within about five minutes, and about 1.9 million people never leave the waiting room, so tell them early. Then, ten minutes later, 12,500 seats that people held and did not pay for come back. If the site said "sold out" and sent everyone home, those seats sell slowly or not at all. The sweeper's write rate is trivial; its timing is not.

### The normal day: hotels

```text
Inventory items:   5,000 hotels × 5 room types                = 25,000
Inventory rows:    25,000 × 365 nights on sale                ≈ 9.1 million rows
Bookings:          100,000 a day ÷ 86,400 s                   ≈ 1.2 a second; peak × 3 ≈ 3.5
Searches:          200 searches per booking                    ≈ 230 a second; peak ≈ 700
Row updates:       3.5 bookings × 3 nights each               ≈ 10 a second at peak
```

The hotel side is small and steady: searches dominate, and contention appears only for a popular hotel on a popular night. Both workloads can share one inventory service, as long as an on-sale cannot starve the hotels, which is why each large on-sale gets its own partition.

## API

*Illustrative sketch of the API.*

```text
GET    /events/<id>/availability?section=104        → 200 { asOf, seats: [...] }       cached, may be stale
GET    /hotels/<id>/availability?type=dbl&from=2026-12-18&nights=3
                                                     → 200 { asOf, available, price }   cached, may be stale
POST   /holds        Idempotency-Key: <uuid>
                     { eventId, seats: ["104-F-12", "104-F-13"] }
                   | { eventId, area: "floor", quantity: 2 }
                   | { hotelId, roomType, from, nights, quantity }
                     → 201 { holdId, expiresAt, units } | 409 { reason: "taken", alternatives }
POST   /holds/<id>/confirm   Idempotency-Key: <uuid>  { paymentMethodToken }
                     → 202 { bookingId, status: "pending" } | 410 { reason: "expired" }
GET    /bookings/<id>                                → 200 { status: "pending" | "confirmed" | "failed" }
DELETE /holds/<id>                                   → 204   release early
POST   /bookings/<id>/cancel  Idempotency-Key: <uuid> → 202   refund under the seller's rules
```

Three choices in this API matter later. Availability responses carry `asOf`, the time the data was read, because they are allowed to be stale. Every write carries an **idempotency key**, a value the client chooses so that a repeated request does nothing the second time. A buyer on a slow connection presses "Hold" twice; the second press must return the first hold, not create another. And `confirm` returns `202 Accepted` with a booking id to poll, because payment can take seconds and its outcome can be unknown for a while.

On the event routes, every request must also carry an **admission token** from the waiting room. Without one, the request goes back to the queue.

## High-level design

```text
                     ┌───────────────────── CDN ─────────────────────┐
buyer's browser ───> │ waiting room page, "now serving" number (1 s)  │
     │               └───────────────────────────────────────────────┘
     │  signed admission token (when the buyer's number is reached)
     v
  API gateway ── verify token, per-account limits, shed load
     │                                   │
     │ reads                             │ writes (hold, confirm, release, cancel)
     v                                   v
 availability cache  <── rebuilt ──  inventory service ── inventory database
 (seat maps, counts,    every 1 s     conditional updates    partitioned by event or hotel
  marked with asOf)                      │
                                         ├── hold store: holds with expires_at
                                         │      └── sweeper: releases expired holds
                                         │
                                         └── booking saga: hold → authorise payment → confirm
                                                │                    │
                                                │          payments service (see case 13)
                                                └── on failure: void payment, release hold
```

1. Before and during an on-sale, the waiting room hands each arrival a numbered place. The CDN serves one public "now serving" number that changes every second.
2. When a buyer's number is reached, the waiting room issues a signed admission token. The gateway checks it on every event request.
3. Reads come from the availability cache, which the inventory service rebuilds about once a second per section.
4. A hold is a conditional update in the inventory database plus a hold row with an expiry time, written in one transaction.
5. The sweeper finds expired holds and releases them, also with conditional updates.
6. Confirm runs a **saga**: a sequence of local steps, each with a compensating step that undoes it ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#sagas) teaches the pattern).

Hotels use the same path without the waiting room.

## Data model

The key choice is how to represent a unit. There are two models, and a single venue can need both.

**Unit-level inventory** gives every unit its own row. Seat F-12 in section 104 is a row with a status. This is right when units are distinct and the buyer cares which one they get.

**Counted inventory** keeps one row per pool of identical units, holding a capacity and a count. "Floor, standing" is one row with capacity 5,000. "Double, sea view, night of 18 December" at one hotel is one row with capacity 40. This is right when units are **fungible**: any one is as good as another, so only the count matters.

| | Unit-level (numbered seats) | Counted (floor places, hotel room types) |
|---|---|---|
| Row per | Unit | Pool, per night for hotels |
| A hold changes | The unit's status from `available` to `held` | `held` up by the quantity, if it fits |
| Contention | Spread across units, except popular ones | Every buyer of the pool hits one row |
| Stale-map problem | The buyer picks a seat someone just took | Rare; any unit will do |
| Overbooking possible | No: two people cannot share seat F-12 | Yes, as a deliberate policy |
| Row count | 45,000 per event | 1 per pool, or 1 per pool per night |

*Illustrative sketch of the tables.*

```text
seats         (event_id, seat_id) primary key, section, row, number, price_tier,
              status: available | held | sold, hold_id, version
pools         (pool_id, night) primary key, capacity, held, sold, overbook_limit
holds         hold_id primary key, account_id, idempotency_key unique, status:
              active | confirming | confirmed | released | expired,
              expires_at, created_at; index on (status, expires_at)
hold_units    hold_id, then either (event_id, seat_id) or (pool_id, night, quantity)
bookings      booking_id primary key, hold_id unique, payment_ref, status
tickets       (event_id, seat_id) unique, booking_id
```

Two constraints carry the correctness. The unique key on `tickets (event_id, seat_id)` is a **backstop**: even if a bug let two holds claim one seat, the database would refuse the second ticket. The unique key on `bookings.hold_id` means one hold becomes at most one booking, however many times confirm is retried. Neither replaces the conditional updates in the next section. They are the last line, not the first.

For counted pools the invariant is `held + sold <= capacity + overbook_limit`. Many databases can also state it as a **check constraint**, a rule on the row that the database enforces on every write. Declare it. A rule the database enforces survives the next engineer's new code path.

## Deep dive: the last unit

Every design question in this section is about one moment: two buyers try to take the last unit at the same time. There are three standard ways to make exactly one of them win. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md#isolation-and-sqlites-model) explains isolation levels and anomalies such as the lost update; this section only says which level each method needs.

First, the version that fails. The application reads `held` and `sold`, sees one place left, and writes the new count back.

```sql
-- Illustrative sketch: the broken read-check-write. Do not do this.
SELECT capacity, held, sold FROM pools WHERE pool_id = 'floor' AND night = '2027-03-01';
-- application: 4999 + 0 < 5000, so one place is free
UPDATE pools SET held = 5000 WHERE pool_id = 'floor' AND night = '2027-03-01';
```

Two buyers both read 4,999, both see a free place, and both write 5,000. Two holds now exist for one place. This is the lost update, and at the common default isolation level, read committed, nothing stops it.

**A row lock.** Read the row with `SELECT ... FOR UPDATE`, which locks it until the transaction ends. The second buyer's read waits until the first commits, then sees 5,000 and gives up. This works at read committed. The cost is that the lock is held across round trips between the application and the database, so a slow or paused application server makes every other buyer of that row wait. Under on-sale load, lock time sets the throughput.

**An optimistic version check.** Read the row with its `version` column, decide in the application, then write with the version as a condition.

```sql
-- Illustrative sketch: optimistic concurrency on one seat.
UPDATE seats SET status = 'held', hold_id = :hold, version = version + 1
WHERE event_id = :event AND seat_id = '104-F-12' AND version = :version_read;
-- 1 row changed: you won. 0 rows: someone else changed the seat first.
```

**Optimistic concurrency** assumes conflicts are rare, takes no lock while the application thinks, and detects a conflict at write time. It works at read committed, because a single-row `UPDATE` checks its condition against the newest committed row before writing. It is a good fit for a seat whose hold involves application logic, such as checking that it is next to the buyer's other seat. It is a bad fit for a hot counter: with 360 buyers a second on the floor row, most version checks fail, and every failure is a wasted round trip and a retry.

**A conditional decrement.** Put the rule in the write itself.

```sql
-- Illustrative sketch: one statement decides.
UPDATE pools SET held = held + :qty
WHERE pool_id = 'floor' AND night = '2027-03-01'
  AND held + sold + :qty <= capacity + overbook_limit;
-- 1 row changed: hold placed. 0 rows: not enough left.
```

There is no read before the write, so there is nothing to go stale. The database takes the row lock only for the statement, re-checks the condition against the newest value, and either applies the change or matches no row. In the common relational databases this is safe at read committed. At repeatable read, some databases abort the second writer with a serialisation error instead of re-checking; the result is still correct, but the application must retry. For numbered seats the same idea is `UPDATE seats SET status = 'held' ... WHERE seat_id IN (...) AND status = 'available'`, followed by a check that the number of changed rows equals the number of seats asked for. If it does not, roll back, so a pair of seats is held together or not at all.

| Method | Lock held | Isolation needed | Under heavy contention | Best for |
|---|---|---|---|---|
| Read-check-write | None | Serialisable, or a level that aborts the second writer of a row; otherwise it oversells | Oversells | Nothing that can run out |
| Row lock (`FOR UPDATE`) | Across application round trips | Read committed | Throughput falls as lock time grows | Multi-step logic on a quiet row |
| Optimistic version | Only during the write | Read committed | Most attempts fail and retry | Unit seats with application checks |
| Conditional decrement | Only during the statement | Read committed; retry on abort at higher levels | Losers fail fast, no retry needed | Counted pools, hot rows |

This design uses the conditional decrement for pools and conditional status changes for seats, with the version column kept for the rare multi-step case. One more step matters for the hot row: refuse with a read when you can. Once the floor is fully held, the cached count says so, and the API answers "none left" without touching the database. The conditional write is for the moments when units remain, which is exactly when the answer is uncertain.

## Deep dive: holds, the sweeper and the booking saga

A buyer cannot keep the last seat while deciding for as long as they like. A hold therefore has an expiry time, `expires_at`. A hold has a small life cycle, a **state machine**: a fixed set of states and the allowed moves between them.

```text
active ──confirm starts──> confirming ──payment ok──> confirmed
  │                            │
  ├──buyer releases──> released └──payment fails or stays unknown too long──> released (payment voided)
  └──expires_at passes──> expired (units returned by the sweeper)
```

Every move is a conditional update on the hold row, for example `UPDATE holds SET status = 'expired' WHERE hold_id = :id AND status = 'active' AND expires_at < :now`. In the same transaction, the units go back: `held = held - :qty` on the pool, or `status = 'available'` on the seats. Because the move is conditional on the current state, transitions cannot collide. If the sweeper and a confirm both reach a hold at its expiry instant, exactly one update changes a row, and the other sees zero rows and stops. If two sweepers run, or one runs twice after a crash, the second finds nothing to do. Use the database's clock for `:now`, not each server's, so a server with a fast clock cannot expire holds early. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#clocks) explains why server clocks disagree.

The **sweeper** is a background job that runs every few seconds, claims a batch of rows from the `(status, expires_at)` index, and releases them. Keep it off the correctness path where you can. For numbered seats, the update that takes a seat can treat a hold whose time has passed as free even before the sweeper reaches it, by accepting a seat that is `available` or `held` by an expired hold. If you do this, confirm must also require `expires_at` to be in the future, and the sweeper must free a seat only where it still carries that hold's id, or a late confirm or a late sweep can take a seat that now belongs to someone else. Counted pools cannot do this so easily, because the count was already changed. For them the sweeper is required, and its lag is a direct loss of sellable stock. Alert on the age of the oldest hold that is past its expiry but still `active`.

### Confirm as a saga

Confirming a booking crosses a boundary the inventory database does not control: the payment provider. The saga orders the steps around a **pivot**, the step after which the saga only moves forward.

| Step | Undo if a later step fails | Notes |
|---|---|---|
| 1. Move the hold from `active` to `confirming`, and extend `expires_at` by the payment timeout | Move it back, or release | Stops the sweeper releasing seats while the provider is still deciding |
| 2. Authorise the payment with the hold id as the idempotency key | Void the authorisation | The outcome can be unknown for a while; see [Case study: a payments ledger](13-payments-ledger.md) |
| 3. Pivot: mark the hold `confirmed`, mark seats or counts `sold`, insert the booking and tickets, in one transaction | None needed | The unique keys on `tickets` and `bookings.hold_id` refuse any duplicate |
| 4. Capture the payment and send the tickets | Retry until it succeeds | Idempotent by booking id |

The extension in step 1 is the detail most designs miss. Without it, a buyer can be charged for seats the sweeper has just given to someone else. The extension must be bounded, say 5 minutes, so a stuck payment cannot hold seats indefinitely. If the payment outcome is still unknown when it runs out, the saga releases the units and voids the payment, and the payments system reconciles any charge that went through anyway.

### How long should a hold last?

| Hold timeout | Effect on buyers | Effect on stock |
|---|---|---|
| 3 minutes | Slow payers, and buyers whose bank asks for a second check, lose their seats | Unpaid seats return quickly, while the queue is still there |
| 10 minutes | Almost everyone who means to pay can pay | A quarter of the venue reappears in minutes 11 to 13, as the estimate showed |
| 20 minutes | Comfortable | Seats show as gone long after their holders gave up, and scripts can hold stock to resell |

Choose the timeout from data: the time real buyers take to pay, at the 95th or 99th percentile. Show a countdown so honest buyers know the rules. For on-sales, a shorter hold is usually right, because the people who want the returned seats are in the queue now.

## Deep dive: the spike and the waiting room

The waiting room is the main part of the on-sale design. It has four jobs: hold people somewhere cheap, let them in at a safe rate, prove at the gateway that they were let in, and be fair.

**Somewhere cheap.** The waiting page is static and served from the CDN. On arrival, the waiting room gives the buyer a signed number. The page then polls one public value, "now serving", which is the same for everyone and is cached for one second. Two million buyers polling every 30 seconds is about 67,000 requests a second, but the origin sees only about one a second from each CDN location, as it refreshes its copy. Each browser compares the public number with its own and shows its place.

**A safe rate.** The admission controller raises "now serving" by the admit rate each second, 600 in the estimate. It should not be a fixed number. It is a feedback loop driven by what the inventory service reports: the 99th-percentile hold latency, the error rate and the lock waits on the floor row. If they rise, admit fewer. When the inventory is fully held, stop admitting and tell the queue, with a message that some held seats may come back. When the sweeper returns seats, admit again.

**Proof at the gateway.** When a buyer's number comes up, the waiting room issues a signed **admission token**. The signature is an **HMAC**, a short code computed from the token's contents and a secret key, so the gateway can check it without calling anyone. The token holds the account id, the event id, an expiry of 15 minutes and a token id. The gateway verifies the signature and the expiry on every event request, and records the token id against the session the first time it is used, so that one token cannot serve many sessions. Use a separate key per event, so a leaked key admits people to one sale, not all of them. [API gateways and the edge](../08-system-design/16-api-gateways-and-the-edge.md) covers checks of this kind at the edge.

**Load shedding behind it.** The waiting room is a promise about rate, and promises fail. A wrong setting, a retry storm or a client that skips the queue can still push past the safe rate. So the inventory service keeps its own **admission control**: a limit on requests in flight per partition, and a fast `503` with `Retry-After` above it ([Resilience patterns](../08-system-design/09-resilience-patterns.md#load-shedding-and-admission-control) builds this limit). Shed by priority.

| Priority | Request | If refused |
|---|---|---|
| Keep | Confirm and payment callbacks | Seats chosen by a paying buyer would otherwise be lost |
| Keep if possible | Place a hold | The buyer tries again in a second |
| Shed first | Availability refreshes | The cached map, a second older, is good enough |

**Fairness.** People who arrive before the sale opens should not be ranked by milliseconds, because that rewards whoever has the fastest connection and the most scripts. Give everyone who arrives in the 30 minutes before opening a random place, and everyone after the opening a place in arrival order. That rule is easy to explain and gains nothing from refreshing.

**Bots.** Ticket scripts open thousands of sessions to get many places in the queue and then resell what they buy. The defences stack, and no one of them is enough:

- One queue place per verified account, and an account check, such as a confirmed phone number, before a high-demand sale.
- The token bound to the account and the session, so it cannot be sold or shared.
- A challenge at queue entry when traffic from one network looks automated.
- The per-account ticket limit enforced in the database, not only in the page: a count per `(event_id, account_id)` checked in the same transaction as the hold.

Rate limits per client help, but a determined reseller has many addresses. [Case study: a rate limiter as a service](02-rate-limiter-service.md) covers what limits can and cannot do.

## Deep dive: availability reads

Most requests are reads, and almost all of them are allowed to be wrong for a second. A seat map that is one second old is still useful. A booking based on it must not be.

The rule is: **serve availability from a cache, and always recheck at commit.** The inventory service rebuilds each section's seat map about once a second and writes it to the cache with its `asOf` time. The browser shows that map. When the buyer presses "Hold", the conditional update decides, and if the seat went in the last second, the API returns `409` with nearby alternatives. The cache never makes a sale, so its staleness can never cause a double sale. It can only cause a failed click. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) covers how to choose a time-to-live; here the time-to-live is the length of the window in which a click may fail.

A failed click still costs something. During an on-sale, thousands of buyers see the same few free seats on the same stale map and all click them. Most fail, try again and fail again. Two changes reduce this:

- **Best available.** Instead of picking seats, the buyer picks a price and a quantity, and the server chooses the seats inside the hold transaction. The server always sees the current state, and it can spread buyers across different seats instead of sending everyone to the same ones. Make this the default during on-sales.
- **Fresher maps for the shop, none for the queue.** Push changes to the 144,000 admitted shoppers over a stream, and show people in the queue no map at all. Nobody needs to watch seats they cannot buy yet.

Hotels use the same rule over a date range. Search results come from a cache or a search index that may be minutes old. At booking time, the hold runs one conditional update per night of the stay, in one transaction, and rolls back if any night fails. A three-night stay is booked for all three nights or none.

### Overbooking as a policy

For fungible inventory, a seller may choose to sell more units than exist. **Overbooking** is that choice. A hotel knows from its history that about 5% of guests on a given night do not arrive. With 40 rooms of one type, selling exactly 40 leaves about 2 rooms empty on an average night. Selling 42 fills them, at the risk that on some nights 41 or 42 guests arrive and one must be moved to another hotel at the seller's cost.

```text
Rooms:                  40
No-show rate:           5% (assumption, from the hotel's own history)
Expected no-shows:      40 × 0.05 = 2
Overbook limit:         2, so up to 42 sold
Result:                 fewer empty rooms, at the price of an occasional guest moved at the hotel's cost
```

The important part is that overbooking is a number in a row, `overbook_limit`, chosen by the business per pool and per night. The conditional update still enforces a hard limit; it is only a different limit. Overbooking is never what happens when concurrency control fails. Numbered seats get an `overbook_limit` of zero, always, because two people cannot sit in seat F-12.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Two buyers, one last unit | Both send a hold at once | The conditional update changes one row; the other gets `409` with alternatives |
| Double click or client retry | The same hold or confirm is sent twice | The idempotency key returns the first result; `bookings.hold_id` is unique |
| Sweeper stops | Expired holds are not released; counted pools look sold out | Unit seats treat expired holds as free; alert on the oldest expired but active hold; any instance can run the sweeper |
| Hold expires during payment | Without care, the buyer pays for seats already resold | Step 1 of the saga moves the hold to `confirming` and extends it; a late success after release is voided and refunded |
| Payment provider slow or down | Confirms pile up | A circuit breaker fails confirm fast; holds stay `active` until they expire; the waiting room slows admissions |
| Inventory partition's primary fails mid-sale | Holds and confirms fail for that event | Fail over to a synchronous replica; pause admissions; every write is idempotent, so clients retry safely |
| Waiting room down | No new admissions | Fail closed for the on-sale: no tokens, no shop; hotels are unaffected |
| Signing key leaked | Anyone can make tokens for that event | Replace the event's key; the gateway refuses old tokens; per-account limits still bound the damage |
| Stale seat map | Buyers click seats already taken | Expected; `409` with alternatives; best available during on-sales |
| Bot swarm | Thousands of sessions join the queue | One place per verified account, challenges, per-account limits in the database |
| Clock skew between servers | One server expires holds early | Compare `expires_at` with the database clock |

## Evolution over time

Start small, and let a measured number trigger each step.

1. **Launch.** One relational database with a primary and a synchronous replica. Seats and pools as above, conditional updates, idempotency keys, holds with a sweeper, and confirm as a saga. No waiting room, but a rate limit per account. This handles the hotel workload and events of a few thousand seats.
2. **A waiting room per event** when a sale is expected to bring more than a few hundred hold attempts a second on one row. It is a mode an event is switched into, not a permanent gate.
3. **Partition inventory by event and by hotel** when one on-sale's writes begin to slow unrelated bookings. Put each large on-sale on its own partition, so its hottest row cannot slow anyone else's sale. [Data at scale](../08-system-design/03-data-at-scale.md) covers choosing a partition key.
4. **Pushed seat maps and best available by default** when failed holds per successful hold during an on-sale pass about 3.
5. **Several regions** when buyers far from the database see slow holds. Reads are served everywhere; each event's inventory keeps one home region that takes its writes, because the last unit needs one place where the decision is made. [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) covers the choices.

Rehearse each step before the sale that needs it. A load test that replays an on-sale's arrival curve against a copy of the system is the only way to find the real admit rate ([Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md)).

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Do the numbers for the on-sale." | Requests a second with and without a waiting room, writes on the busiest row, the time to sell out, and the conclusion that admission is the design |
| "Two people click the last seat." | Why read-check-write oversells; the three methods and the isolation each needs; why the conditional decrement suits a hot counter |
| "What is a hold, and what ends it?" | Expiry, the sweeper, conditional state changes so sweeper and confirm cannot both win, extending the hold during payment |
| "Payment fails after the hold." | A saga with a pivot, a compensating release and void, idempotency keys; the ledger as a separate system |
| "Two million people arrive at 10:00." | A waiting room on the CDN, signed tokens, an admit rate driven by back-end health, load shedding behind it |
| "Is it fair? What about bots?" | Random order for early arrivals, one place per verified account, limits in the database |
| "Can the seat map be stale?" | Yes, if every commit rechecks; best available to reduce failed clicks |
| "Should you ever sell more than you have?" | Overbooking as a per-pool policy for fungible stock, never for numbered seats |
| "What breaks first as you grow?" | Stages, each with a measured trigger, ending with one home region per event |

## How Hoist would do it

Hoist sells nothing scarce today. `/pricing` presents one plan that unlocks everything (SPEC 5.17), and `lib/billing/provider.ts` defines a `BillingProvider` interface whose only implementation, `NotConfiguredBillingProvider`, says that billing is not configured. A Pro plan is not a unit that runs out. But two parts of the codebase already do what the inventory database in this case does.

**Database-enforced uniqueness.** In `lib/db/schema.ts`, the `certificates` table has a unique index, `certificates_user_track_idx`, on `(user_id, track)`. `maybeIssueCertificates` in `lib/progress/certificates.ts` inserts a certificate with `.onConflictDoNothing()` and counts it as issued only when `result.changes > 0`. Run it twice, from two syncs or two processes, and the second insert changes nothing, so no learner gets two certificates for one track. That is the backstop role of the `tickets (event_id, seat_id)` key: the rule lives in the database, so no code path can break it.

**A single writer.** `lib/db/client.ts` opens one `better-sqlite3` connection per process on one SQLite file in WAL mode. SQLite allows only one writer at a time for the whole file, and `better-sqlite3` runs each statement synchronously, so writes are already serialised. A conditional update cannot oversell, because no other write can run between its check and its change. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md#isolation-and-sqlites-model) explains why that makes every transaction serialisable.

Now size a plausible feature: live workshops with limited places, included in Pro. Assume 20 sessions a month with 40 places each, announced in the app to Hoist's 100,000 daily learners (the assumption from [Approaching a system design](../08-system-design/01-approaching-a-design.md)), of whom 2% try to book in the first minute.

```text
Booking attempts:   100,000 × 2% = 2,000 in the first minute ≈ 33 a second
Writer cost:        33 × 2 ms per write = 66 ms of every second ≈ 7% of the single writer
Existing load:      sync at peak ≈ 60% of the writer (chapter 1's assumption)
Total:              ≈ 67%, and only while places remain; after that a cached "full" answers with a read
```

One table and one conditional update are enough. Create the 40 rows when the session is scheduled, and allow each learner at most one of them.

*Illustrative sketch, not code from the repository.*

```sql
CREATE TABLE workshop_places (
  session_id TEXT NOT NULL,
  place_no   INTEGER NOT NULL,
  user_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  booked_at  INTEGER,
  PRIMARY KEY (session_id, place_no)
);
-- SQLite treats NULLs as distinct in a unique index, so empty places never clash.
CREATE UNIQUE INDEX workshop_places_one_per_learner ON workshop_places (session_id, user_id);

-- Book: take the lowest empty place, in one statement.
UPDATE workshop_places SET user_id = :user, booked_at = :now
WHERE session_id = :session AND place_no = (
  SELECT MIN(place_no) FROM workshop_places WHERE session_id = :session AND user_id IS NULL
);
-- changes = 1: booked. changes = 0: full. A unique-index error: already booked.
```

There are no holds, because there is no payment step, and no waiting room, because the load is small. Cancelling sets `user_id` back to `NULL`, which releases the place. The single writer is the whole concurrency story.

The limit is the writer. At 2 ms per write, with sync using about 60% at peak, roughly 400 ms a second is spare: about 200 writes a second. A sale that brings more than about 200 booking attempts a second while places remain, roughly 12,000 people in the first minute and six times the estimate above, would slow sync and page requests for everyone. That is the number at which Hoist would need a waiting room, and a ticket-scale sale, with hundreds of thousands of arrivals a minute, is far past it. The cheaper first step is the read-first check, so attempts on a full session never become writes.

For the on-sale design, we chose a waiting room in front of conditionally updated inventory, giving up strict arrival order to the millisecond and a few minutes of waiting for every buyer, because it turns 2 million people refreshing into 600 admissions a second that the database can refuse cleanly. For Hoist, we chose one table and the single writer, giving up holds, payment and a queue, because 33 attempts a second fits inside the writer that already exists.

## Key takeaways

- Booking is a contention problem: easy on a normal day, brutal for the ten minutes of an on-sale, and the estimate shows that admission, not storage, is the design.
- The database's only job at the last unit is to refuse the second sale; a conditional update that puts the rule in the write does that at read committed, with no read to go stale.
- A hold is a state machine with an expiry; conditional state changes stop the sweeper and confirm from both winning, and the hold must be extended while payment is in flight.
- A waiting room serves one cached "now serving" number to the crowd, issues signed tokens at the rate the inventory service can take, and still needs load shedding and bot defences behind it.
- Show availability stale, always recheck at commit, and treat overbooking as a per-pool business number for fungible stock, never as a side effect of weak concurrency control.

## Try it

A stadium tour adds a second date with 80,000 places, all standing floor, sold as one counted pool. Expect 3 million people in the first minute. In under an hour, redo the estimate with the arithmetic shown: write attempts a second on the single floor row with no waiting room, a safe admit rate if one row takes 1,000 updates a second and you keep it at 50% busy, and the time to sell out. Then propose one way to spread the load across rows without ever overselling. One option is to split the pool into 16 sub-pools of 5,000 and send each buyer to one at random; work out what a buyer sees when their sub-pool is empty but others are not. Write under 300 words, label every number "assumption" or give its source, and end with one sentence of the form "we chose X, giving up Y, because Z".

## Senior signals

- They find the hottest single row in the design, compute its write rate, and size the admission rate backwards from it.
- They put each invariant in the database, as a conditional update, a check constraint or a unique key, so that no new code path can break it.
- They treat hold length, admission fairness and overbooking as product decisions with numbers attached, and bring those numbers to the people who own the product.

---

Next: [Case study: a collaborative editor](15-collaborative-editor.md)
