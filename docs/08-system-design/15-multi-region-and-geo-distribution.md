# Multi-region and geo-distribution

> **Reading time:** 18 minutes
> **Prerequisites:** [Consensus and replication in practice](14-consensus-and-replication-in-practice.md), [Consistency and coordination](06-consistency-and-coordination.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [Data at scale](03-data-at-scale.md)
> **Summary:** Why and when to run in several regions: latency physics, active-passive versus active-active, home regions, data that must stay global, conflict handling, data residency and failover drills.

## Three reasons, three designs

A **region** is a group of data centres in one part of the world, such as western Europe or the east coast of the United States, that a cloud provider runs as one unit. Data centres inside a region are a few milliseconds apart. Regions are tens or hundreds of milliseconds apart. Running **multi-region** means your system serves traffic, or stands ready to serve it, from more than one region.

Teams often say "we need to go multi-region" as if it were one decision. It is three, because there are three separate reasons, and each one leads to a different design.

| Reason | The question it answers | What it pushes you to build |
|---|---|---|
| **Latency** | Can a user far away get a fast answer? | Copies of data and code near users, and writes accepted near users |
| **Availability** | Can the product survive losing a whole region? | A second region with a current copy of the data, and a way to move traffic to it |
| **Data residency** | Must some data stay inside a country or legal area? | Each person's data pinned to one region, and nothing copied out of it |

The designs pull against each other. Latency wants data everywhere. Residency wants each person's data in exactly one place. Availability wants at least two copies, far apart. So before you draw anything, write down which of the three reasons you actually have, with a number or a legal text behind each one. "We might need it" is not a reason.

Hoist is a useful case because its design has already removed most of the latency reason. Look at what a learner far from the server actually waits for:

| Action | Does it reach the origin server? | Does the learner wait for that trip? |
|---|---|---|
| Open a lesson | No. The 910 prerendered pages can be served by a CDN (content delivery network: caching servers in many places), as [From one box to many](02-from-one-box-to-many.md) plans | No |
| Run code | No. `console` mode runs in a Web Worker and `dom` and `canvas` modes in a sandboxed iframe, all in the browser (`SPEC.md` section 4) | No |
| Finish an exercise | Yes, later. The change is written to IndexedDB first, then queued and sent one second after the last change (`SYNC_DEBOUNCE_MS = 1000` in `lib/progress/sync.ts`) | No. The dashboard reads the device's own store (`lib/progress/dashboard.ts`) |
| Sign up or log in | Yes: `createUser` and `authenticate` in `lib/auth/accounts.ts` | Yes, but a session lasts 30 days (`SESSION_DAYS` in the same file) |
| Pages that read the session cookie | Yes. They cannot be cached for everyone | Yes |

The learner waits for the server only at log-in and on a few dynamic pages. That result shapes every choice below. For a **local-first** app (one where the device's copy is the copy the user works with, synced to the server in the background), the latency reason for multi-region is weak. Availability and residency are what remain.

## The physics

Light in optical fibre travels at about 200,000 km a second, roughly two thirds of its speed in a vacuum, because glass slows it. That is 5 microseconds per kilometre, or 1 millisecond per 200 km. No engineering removes this. You can only move the two ends closer together.

Work it out for three real city pairs, using rounded **great-circle distances** (the shortest path over the surface of the Earth). Real cables are longer than that path, so these are floors, not predictions.

| City pair | Great-circle distance | One way at 200,000 km/s | Round trip, best case |
|---|---|---|---|
| London to New York | about 5,600 km | 5,600 ÷ 200,000 = 28 ms | about 56 ms |
| Frankfurt to Singapore | about 10,300 km | 10,300 ÷ 200,000 = 51.5 ms | about 103 ms |
| London to Sydney | about 17,000 km | 17,000 ÷ 200,000 = 85 ms | about 170 ms |

A **round-trip time** (RTT) is the time for a message to reach the other side and for the reply to come back. Measured RTTs are often 30% to 100% above the floor, because cables follow coastlines and seabeds and pass through routers. [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) made the same correction for Lisbon to Virginia: a 60 ms floor, about 100 ms in practice.

Now multiply. That chapter counted the round trips a fresh HTTPS request pays before the server does any work: one for the TCP handshake, one for the TLS 1.3 handshake and one for the request itself, so three, plus DNS. HTTP/3 merges the first two, so two. A connection that is already open needs only one.

| City pair | Fresh HTTPS over TCP (3 RTT) | Fresh HTTP/3 (2 RTT) | Reused connection (1 RTT) |
|---|---|---|---|
| London to New York | 168 ms | 112 ms | 56 ms |
| Frankfurt to Singapore | 309 ms | 206 ms | 103 ms |
| London to Sydney | 510 ms | 340 ms | 170 ms |

A learner in Sydney logging in to a server in London waits at least half a second, plus DNS and server time, and in practice closer to a second. That is noticeable. But sessions slide (each use in the second half of the 30 days extends them), so log-in happens only on a new device, after a log-out, or after 30 days away. A sync from the same learner takes just as long, but it runs in the background a second after the learner stopped typing, so nobody watches it.

Two cheaper fixes come before a second region. First, if a CDN server near the learner ends the TLS connection and keeps a warm, already open connection to the origin, the handshakes cross a short distance and only the request crosses the ocean: about 170 ms, plus a few short trips to the nearby CDN server, instead of 510 ms for Sydney. [API gateways and the edge](16-api-gateways-and-the-edge.md) covers what that layer can do. Second, cut round trips from the screens that wait. Neither fix needs a second copy of your data.

## Topologies

A **topology**, in this chapter, is a choice of where data lives and which region accepts writes. Two numbers decide between topologies, so define them first.

- The **recovery point objective** (RPO) is how much recent data you accept losing when something fails, measured in time. An RPO of 5 seconds means writes confirmed in the last 5 seconds before a failure may be gone.
- The **recovery time objective** (RTO) is how long you accept being unable to serve, from the failure until service is back.

Both are targets you choose and then test. They are not properties a vendor gives you.

| Topology | Who accepts writes | RPO if a region is lost | RTO if a region is lost | Write latency for a far user | Cost (rough multiple of one region) | Complexity |
|---|---|---|---|---|---|---|
| **Single region plus CDN** | One region | Everything since the last backup copied out of the region: often hours | Hours to days: build a new region and restore (03 estimated 2.8 hours just to restore 5 TB) | One long round trip | 1× | Low |
| **Active-passive (warm standby)** | One primary region. A second region runs a replica and a small app tier, ready to take over | The replication lag: seconds | Minutes: detect, promote the replica, move traffic | One long round trip | About 1.5× to 2× | Medium |
| **Active-active, home region per user** | Every region, but each user's data is written only in that user's **home region** | The lag, for users homed in the lost region, if each region has a standby elsewhere | Minutes, and only for users homed in the lost region | Short for users near home; global data still goes to one place | About 2× to 3× | High |
| **Multi-leader everywhere** | Every region, for every user; regions exchange changes | The lag of writes the lost region accepted but had not yet sent | Near zero: traffic goes to another region | Short everywhere | 3× or more | Very high. Every table needs a conflict rule, and some data cannot have one |

A **replica** is a copy of a database that applies the primary's changes. A **warm standby** is a second setup that runs and stays current but takes no user traffic. A **cold standby** would be backups and a script, which is roughly the first row.

Read the table by column. Only the last two rows improve write latency, and Hoist's learners do not wait for writes. Every row after the first improves RPO and RTO, and that is where Hoist would gain. Complexity grows fastest in the last row, because there two regions can accept conflicting writes to the same row. [Consistency and coordination](06-consistency-and-coordination.md) explains why that forces a choice between consistency and availability during a network partition, so this chapter does not repeat it.

## Routing users to a region

With two or more regions, something must decide which region each request goes to. There are three common tools, and they work at different layers.

**GeoDNS.** The DNS server answers the same name with a different address depending on where the question came from. The weakness is that it sees the location of the learner's DNS **resolver** (the server that looks names up on the learner's behalf), not the learner. A learner in Sydney using a public resolver that answers from Singapore may be sent to the wrong region. An extension called EDNS Client Subnet passes part of the learner's address along, and not every resolver sends it. GeoDNS also inherits DNS caching, covered below.

**Anycast.** Many sites announce the same IP address to the internet's routing system, and each packet goes to the site that is nearest in network terms, which is often, but not always, nearest on a map. CDNs and public DNS services use it. Failover is fast: a site that stops announcing the address stops receiving traffic as routes update, usually within seconds to a few minutes. Anycast suits the edge layer, which holds no user data. It does not know who the user is.

**Home-region lookup at the edge.** When each user has a home region, the edge must send that user's requests there, wherever the user is today. It can read the region from a signed cookie or token set at log-in, or look it up in a small global directory. [Data at scale](03-data-at-scale.md) proposed a session token that carries the user id, so a request can find its partition without a lookup; adding the region to that token does the same job one level up. [API gateways and the edge](16-api-gateways-and-the-edge.md) covers the edge side of this.

### DNS TTL arithmetic for failover

If failover moves traffic by changing a DNS record, the record's **TTL** (time to live: how long resolvers may cache the answer) sets a floor on your RTO. Add up the steps for a primary region that becomes unreachable:

| Step | Assumption | Time |
|---|---|---|
| Detect | Health checks every 10 s; fail after 3 misses | 30 s |
| Decide | A person confirms it is a real regional outage, not a flaky check | 5 minutes |
| Promote | Turn the standby replica into the primary; scale up its app tier | 3 minutes |
| Move traffic | Change the DNS record; caches expire after a TTL of 60 s | 60 s |
| **Total for most clients** | 0.5 + 5 + 3 + 1 minutes | **about 9.5 minutes** |

Some resolvers and clients keep answers longer than the TTL says, so a tail of traffic keeps going to the dead region for longer. With a TTL of 3,600 s, the last row alone becomes an hour. Lower the TTL on records you may need to move days before you need it, because resolvers already hold the old TTL. The cost of a low TTL is more DNS queries, which is cheap. Hoist's sync client adds its own delay on top: after failures it backs off up to 60 seconds (`MAX_BACKOFF_MS` in `lib/progress/sync.ts`), so an idle tab may take up to one more minute to notice that the new region answers. A tab where the learner is working retries sooner, because each new change resets the timer to the 1-second debounce (`schedule` in the same file).

## Data that must be global

Some data cannot be split by region, because its whole purpose is to be the same everywhere. Hoist has three kinds. [Data at scale](03-data-at-scale.md) met them as the lookups that do not carry a `user_id`. Here the problem is distance rather than partitions.

**Email uniqueness.** `createUser` in `lib/auth/accounts.ts` first calls `findUserByEmail`, then inserts. If two sign-ups race, the unique index on `users.email` decides, and the loser gets `EmailTakenError`. That works because there is one database. With two regions each accepting sign-ups, two people could claim the same email in both regions at the same moment, and both would succeed locally. Chapter 3's `email_directory (email, user_id)` table must therefore have exactly one writer in the world, or be held by a cross-region **consensus group** (a set of replicas that agree on each write by majority; [Consensus and replication in practice](14-consensus-and-replication-in-practice.md) explains what that costs). Either way, a sign-up from Sydney pays at least one long round trip to wherever the directory's writer lives.

**Sessions.** `validateSession` runs on every signed-in request. It reads the session by the hash of its token, and it also writes: when less than half of the 30-day life is left, it extends the expiry. The harder part is **revocation**, ending a session before it expires. `deleteUserSessions` runs when a learner changes a password (`app/api/auth/password/route.ts`) or completes a reset (`app/api/auth/reset-confirm/route.ts`). The learner expects every other device to be signed out at once. If each region reads sessions from a local replica that lags by a few seconds, a stolen session keeps working in another region for those seconds. You can accept that with a stated bound ("revocation takes effect everywhere within 5 seconds"), or send every session check to the user's home region. You cannot have both zero lag and local reads.

**Public certificate ids.** `newCertificateId` in `lib/progress/certificates.ts` draws 10 random base32 characters, which is 50 bits. `maybeIssueCertificates` inserts with `onConflictDoNothing`, so in one database an id that already exists is skipped, and the certificate is issued with a fresh id on a later sync. Across independent regions there is no such check. How likely is a clash? By the **birthday bound**, the chance of at least one shared id among *n* random ids is about *n*² ÷ (2 × 2⁵⁰), and 2 × 2⁵⁰ is about 2.25 × 10¹⁵.

- 1 million certificates: 10¹² ÷ (2.25 × 10¹⁵) is about 0.04%.
- 10 million certificates: 10¹⁴ ÷ (2.25 × 10¹⁵) is about 4.4%.

A 4% chance that two learners share a printed certificate id is too high, and printed ids can never change. So new certificate ids need a global check: chapter 3's `certificate_directory`, written in one place. Certificates are rare, so its write rate is tiny.

The pattern for all three: data that enforces "only one" across all users needs one global writer or a consensus group. Adding regions cannot make that data faster, so know its write rate. For Hoist it is low: sign-ups, log-ins, password changes and certificates, not the thousands of syncs a second.

## Conflict handling

If two regions can both write the same row, the system needs a rule for combining the two versions. Hoist already has those rules for most of a learner's progress, because every device is already a place that accepts writes while offline.

`mergeProgress` in `lib/progress/merge.ts` is commutative, associative and idempotent: the order of merges does not matter, and merging the same thing twice changes nothing. Its rules come in a few kinds:

- **Union:** completions, reveals and achievements keep every key from both sides.
- **Maximum and minimum:** a completion keeps the highest XP and the earliest `completedAt`.
- **Per-device counters:** each `activity_days` row keeps a `sources` map with one counter per device, takes the larger value per device, then sums. Two regions that both saw the same device's counter cannot count it twice.
- **Newest copy:** saved code keeps, per file, the version with the newer `fileUpdatedAt`; a review card keeps the copy answered most recently.

Deletes need extra care, because a union brings deleted things back. `lib/progress/server.ts` keeps **tombstones** (records that say "deleted at time T") in the `code_deletions` table for 90 days (`CODE_DELETION_TTL_MS`), and `applySync` drops any saved code that is not newer than its tombstone. Device times are clamped: `FUTURE_SLACK_MS` is 10 minutes, so an activity event, a deletion time, or code saved through `putCode` cannot claim to be more than 10 minutes ahead of the server. Code inside a sync batch keeps the device's times. [Consistency and coordination](06-consistency-and-coordination.md) covers these clock rules.

So per-learner progress could tolerate multi-leader writes. Two regions merging the same learner's batches in different orders would reach the same state, as long as tombstones replicate with the rows they delete and both regions' clocks stay accurate. That property was earned by careful work, and it is tempting to conclude "Hoist is ready for active-active". It is not, because several things a learner touches are outside the merge:

| State | Where | Why multi-leader breaks it |
|---|---|---|
| Unique email | `createUser`; unique index on `users.email` | No merge rule can turn two accounts with one email into one. Somebody has to lose, after both were told they won |
| Sessions and revocation | `validateSession`, `deleteUserSessions` | A revocation in one region and a renewal in another can combine into "still valid" |
| Settings | `mergeSettings` in `lib/progress/server.ts` | Keeps the stored copy when `stored.updatedAt >= incoming.updatedAt`, so on a tie the first copy to arrive wins, and arrival order differs by region |
| Plan | `setPlan` in `lib/auth/accounts.ts` | A "pro" from billing and a stale "free" from another region: whichever applies last wins, and a paying learner may lose access |
| Rate limits | `lib/auth/rate-limit.ts` | Buckets are counters in one process's memory. With two regions, an attacker gets the full log-in rate in each |
| Certificate ids | `maybeIssueCertificates` | Unique only inside one database, as computed above |

The general rule: data whose rules are union, maximum or per-source counters can be written in many places. Unique constraints, counters that are not merged, money and security state cannot. [Exercise 18](../07-practice/18-design-sync-across-regions.md) asks you to design the cross-region sync for the mergeable part and prove it with a partition simulation. This chapter leaves that design out on purpose.

## Data residency as a constraint

**Data residency** is a requirement that certain personal data be stored, and sometimes processed, only inside a given country or legal area. It usually arrives from a contract (a school district that requires student data to stay in its country) or from a regulation. Unlike latency, it is not a goal you trade against cost. It is a constraint: either the design meets it or the product cannot be sold there.

The design that meets it is the home region. Each learner gets a home region at sign-up, and every row keyed by that learner's `user_id` lives only there. Hoist's schema makes this unusually easy. As chapter 3 showed, every progress table in `lib/db/schema.ts` has a primary key that starts with `user_id`, and `sessions` and `certificates` carry a `user_id` column, so "partition by learner" and "pin a learner to a region" are the same cut.

Two problems remain.

**The global directory holds personal data.** Log-in must map an email to a user and a region before it knows the region. A single global `email_directory` therefore stores every learner's email outside their home region. A common reduction is to store a keyed hash of the email (an **HMAC**, a hash computed with a secret key) instead of the email itself. That reduces what the global copy reveals, but many laws still treat it as personal data, so decide it with whoever owns your legal position, and write the decision down.

**Copies leak.** The primary rows are the easy part. Residency also covers every other copy: backups and their off-site copies, replicas used for failover (a standby in another country breaks residency), logs that include emails or user ids, analytics exports, error reports, and support tools that show a learner's record to an agent abroad. Each of these needs an owner and a region. [Privacy, compliance and the data lifecycle](26-privacy-compliance-and-data-lifecycle.md) covers how to find every copy. A practical test: for one learner, list every system that holds anything about them, and write the region next to each.

Residency also changes the availability design. If a learner's data may not leave the European Union, that learner's warm standby must be in a second EU region, not in the United States.

## Failover and fail-back

**Failover** moves service from a failed primary to the standby. **Fail-back** moves it back afterwards. Both must be practised, because a failover plan that has never run will fail in ways nobody predicted: an expired credential in the standby region, a DNS record with a one-hour TTL, a missing environment variable, a migration that ran in one region only.

### What is lost: the RPO estimate

With **asynchronous replication**, the primary confirms a write before the standby has it. If the primary region disappears, everything inside the replication lag is gone. Estimate it at the scale [Data at scale](03-data-at-scale.md) used, 50 million registered learners:

| Step | Arithmetic | Result |
|---|---|---|
| Peak sync rate (from 03) | | about 14,600 requests a second |
| Replication lag at peak | Assumption | 1 second |
| Acknowledged sync batches at risk | 14,600 × 1 s | about 14,600 batches |
| Events at risk, upper bound | 14,600 × 200 (`SYNC_BATCH_SIZE` in `lib/progress/sync.ts`) | about 2.9 million events |

Most batches hold a handful of events, not 200, so the real count is far below the upper bound. Each lost batch belongs to a different learner, so up to about 14,600 learners lose a few recent changes.

That sounds small until you check what the client does. In `lib/progress/sync.ts`, the server lists the ids it applied, and the device deletes exactly those events from its queue. On the next page load, `signInMerge` sees that the device already belongs to this account, so it sends only the events still queued, not a full snapshot. The lost completion stays in this device's IndexedDB, because `signInMerge` merges the server's answer with the device's current data, so the learner's own device still shows it. But nothing sends it again. The learner's other devices never see it, and if the learner logs out on that device, `signOutLocal` clears the device copy and the change is lost permanently.

There are two ways to close the gap. **Synchronous replication** to the other region removes it, at the cost of a long round trip on every commit (at least 56 ms from London to New York, against a transaction of about 2 ms), and writes stall if the link to the standby breaks. The other way is to make the client resend: every event carries a whole state and the merge is idempotent, so sending a learner's full snapshot again after a failover is harmless and recovers everything the device still holds. Chapter 3 suggested an occasional full snapshot for the same reason. How the server tells devices to do this after a failover is part of [Exercise 18](../07-practice/18-design-sync-across-regions.md).

### What it costs: the replication transfer estimate

Cross-region replication sends every change between regions, and providers charge for that traffic per gigabyte. Use the average rate, not the peak, because the bill counts the whole month.

| Step | Arithmetic | Result |
|---|---|---|
| Sync requests a day (from 03) | | 420,000,000 |
| Average sync body | Assumption from [Approaching a system design](01-approaching-a-design.md) | 6 KB |
| Replicated log bytes per sync | Assume 2 × 6 KB: the database log also carries index changes and whole rewritten rows (a saved-code row is rewritten whole) | 12 KB |
| Bytes a day | 420,000,000 × 12 KB | about 5 TB |
| Bytes a month | 5 TB × 30 | about 150 TB |
| Cost at an assumed $0.02 per GB between regions | 150,000 GB × $0.02 | about $3,000 a month |

Every input is an assumption, including the price, which varies by provider and by region pair; check your provider's current price list. Compressing the replication stream could cut the bytes. The standby's database server and storage usually cost more than the transfer, which is why the topology table puts active-passive at 1.5× to 2×. [Cost engineering](24-cost-engineering.md) covers how to present a number like this to the people who decide.

### The reconnect wave

When the primary fails, every signed-in tab's sync starts failing. Hoist's backoff doubles from 1 second to 60 seconds and has no **jitter** (random spread in retry times), as [Resilience patterns](09-resilience-patterns.md) pointed out. When traffic moves to the standby, the waiting tabs all return within about a minute: a tab where the learner is working retries one second after the next change (a new change resets the timer), and an idle tab when its 60-second backoff ends.

Estimate the size. Assume each active tab syncs about once a minute while the learner works. At 14,600 syncs a second, that is about 14,600 × 60 = 876,000 active tabs. After an outage of several minutes, almost every one of them has a queued batch, and all of them arrive within that minute. That is the full peak of about 14,600 requests a second at once, but each request now carries minutes of queued events instead of seconds, and every tab that was reloaded during the outage sends a `full: true` sync from `signInMerge`, which returns the learner's whole state. All of it lands on a standby whose app tier was kept small to save money. Plan for it: scale the standby's app tier up before moving traffic, add full jitter to the backoff, and shed low-priority work first, as chapter 9 describes.

### Why fail-back is the risky half

Failover happens under pressure, but its steps are simple: promote the replica, move traffic. Fail-back is harder, for four reasons.

1. **The old primary has a different history.** The writes inside the lag window were confirmed by the old primary and never reached the new one. The old database cannot simply rejoin as a replica, because its log has gone a different way. It must be rewound or rebuilt, and its unsent writes either thrown away or carried over. For merged progress, carrying them over is safe: replay them through the merge. For the `users` table it is not: an email registered in the lost window may since have been registered again in the new region.
2. **It moves all the data back.** Rebuilding the old region's database from the new primary copies every byte between regions. At 5 TB and an assumed 200 MB/s, that is 5,000,000 MB ÷ 200 MB/s = 25,000 s, about 7 hours, before the old region is even current.
3. **It is a second failover with fewer rehearsals.** Teams drill failover and assume fail-back is the same steps in reverse. It is not, because the two regions are no longer alike.
4. **Nobody is in a hurry,** so it is often done late, tired, and by different people from those who ran the failover.

A safer default is to skip fail-back: once the new region is primary, keep it there and rebuild the old region as the new standby. Fail back only when there is a reason, such as residency or cost, and then do it as a planned drill at a quiet hour with a written runbook ([the runbook template](../templates/runbook.md)).

### Drills

A **failover drill** is a planned exercise in which you fail over on purpose and measure what happens. Run one on a schedule, for example every quarter, and record three numbers each time: the real RTO (from the start of the drill to the first successful sync in the new region), the real RPO (writes confirmed by the old primary and missing from the new one), and the size of the reconnect wave. Compare them with the targets. A drill that misses its targets has done its job, because it found the gap before a real outage did. [Load and chaos testing](../03-quality/11-load-and-chaos-testing.md) covers how to run this kind of test safely.

## What I would choose for Hoist

Start from the three reasons. Latency: Hoist's design already removes most of it, because lessons can come from the CDN, code runs in the browser, and progress is written locally and synced in the background. Availability: a regional outage today means rebuilding from backups, which takes hours. Residency: there is no requirement yet.

So the choice is:

- **One primary region plus the CDN.** Put the primary in the region nearest most learners. The CDN serves the prerendered pages, the sandbox runtime and the search index everywhere, and ends TLS near the learner.
- **A warm standby in a second region (active-passive).** Asynchronous streaming replication from the primary database, plus a small app tier kept running and tested. Targets: **RPO under 5 seconds** of confirmed writes, with an alert when replication lag passes 2 seconds, and **RTO under 15 minutes** for the API, with a person confirming the failover. During those 15 minutes learners keep reading lessons, running code and saving progress on their devices; only sign-up, log-in and dynamic pages fail. A person confirms because automatic failover between regions over an unreliable link risks two primaries at once ([Consensus and replication in practice](14-consensus-and-replication-in-practice.md) explains why).
- **Recover the lag window from devices.** After a failover, devices send a full snapshot once, so writes inside the RPO window come back from every device that still has them. This reuses the merge Hoist already has.
- **Home regions only when a residency requirement appears.** The schema already partitions cleanly by `user_id`, so this is a planned extension, not a rewrite. The email and certificate directories stay in one place.

And reject global active-active. Its gain is write latency, which Hoist's learners do not feel, because sync runs in the background. Its cost is that sign-up uniqueness, session revocation, settings, plan changes, rate limits and certificate ids all need either a global writer or new conflict rules, which brings back the cross-region round trip that active-active was meant to remove. About $3,000 a month of replication plus a second database server is a fair price for turning a regional outage from hours into minutes. Paying several times that for a latency gain nobody notices is not.

The trade-off, stated plainly: Hoist accepts a long round trip at log-in and a few seconds of possible loss on failover, in return for one writer for everything that must be unique, and a design a small team can drill.

## Key takeaways

- There are three reasons to go multi-region (latency, availability and data residency), and each leads to a different design. Write down which ones you actually have before you draw anything.
- Light in fibre costs about 1 ms per 200 km each way, and a fresh HTTPS request pays three round trips, so London to Sydney costs at least half a second. A CDN and fewer round trips are cheaper fixes than a second copy of the data.
- Data that enforces "only one" (unique emails, session revocation, public ids) needs one global writer or a consensus group, whatever topology the rest of the system uses.
- Merged data (union, maximum, per-device counters, tombstones) can be written in several regions; unique constraints, unmerged counters, money and security state cannot.
- Asynchronous replication loses the lag window on failover, and Hoist's client does not resend acknowledged events, so measure the lag, plan how devices recover it, and treat fail-back as the riskier half.

## Try it

Choose three regions, for example London, Virginia and Singapore. Look up approximate great-circle distances between each pair and compute the round-trip floor for each at 200,000 km a second. Then choose one topology from the table above, and for a learner homed in each of the three regions, compute two waits: a log-in, which must reach the global `email_directory` in whichever region you place it (count three round trips for a fresh HTTPS connection), and a sync, which goes to the learner's home region over an open connection (one round trip). Put the six numbers in a table, mark which ones the learner actually waits for, and write two sentences on whether your topology was worth it. Keep it to one page and an hour. For the full design, [Exercise 18](../07-practice/18-design-sync-across-regions.md) takes sync to three regions with a partition simulation, and [Exercise 34](../07-practice/34-design-a-multi-region-deployment.md) takes the whole application there.

## Senior signals

- They ask "which of latency, availability or residency is the reason?" before discussing topologies, and ask for the number or the legal text behind it.
- They find every piece of data that must be unique or revocable before anyone chooses active-active, and state its write rate and where its single writer lives.
- They state RPO and RTO as numbers, check what the client does with acknowledged writes, and run failover and fail-back as drills with measured results.

---

Next: [API gateways and the edge](16-api-gateways-and-the-edge.md)
