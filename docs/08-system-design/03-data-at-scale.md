# Data at scale

> **Reading time:** 18 minutes
> **Prerequisites:** [From one box to many](02-from-one-box-to-many.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md)
> **Summary:** Choose storage models, index structures, partitioning and replication for data that outgrows one machine, and say exactly which consistency guarantees each reader gets.

## When one machine is no longer enough

[Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) covered one database on one machine. This chapter covers what changes when the data, or the work done on it, is spread over several machines. There are four decisions, taken in order: the **storage model** (what shape of database holds each kind of data), the **index structure** (how it lays data out on disk), **partitioning** (how data is split across machines) and **replication** (how many copies exist and how they stay in step). Then comes the question users actually feel: what is each reader guaranteed to see?

Hoist today is one Node.js process with one SQLite file (`lib/db/client.ts` opens `./data/hoist.db` with write-ahead logging and foreign keys on). `SPEC.md` section 7 lists nine tables; `lib/db/schema.ts` now has eleven, because later work added `code_deletions` (tombstones for deleted code) and `reveals` (a "show solution" record that halves XP later). [From one box to many](02-from-one-box-to-many.md) plans the move to Postgres. This chapter plans what comes after that.

### How big does Hoist have to get?

First check whether one machine really is too small. [Approaching a system design](01-approaching-a-design.md) estimated Hoist at 1 million registered learners: about 300 sync requests a second at peak, and about 100 KB of stored data per learner. Scale the number of learners in that estimate by 50, to 50 million registered learners, and keep every other ratio the same.

| Step | Arithmetic | Result |
|---|---|---|
| Daily learners | 50,000,000 × 10% | 5,000,000 |
| Signed in (only they sync) | 5,000,000 × 70% | 3,500,000 |
| Sync requests a day | 3,500,000 × 120 | 420,000,000 |
| Average rate | 420,000,000 ÷ 86,400 s | about 4,900 a second |
| Peak rate | 4,900 × 3 | about 14,600 a second |
| Writer time at 2 ms per sync transaction | 14,600 × 2 ms | about 29 seconds of work per second |
| Stored data | 50,000,000 × 100 KB | 5 TB |
| Time to restore from a backup at 500 MB/s | 5,000,000 MB ÷ 500 MB/s | 10,000 s, about 2.8 hours |

Every input is an assumption carried over from chapter 1, as is the restore speed. Two results matter. 5 TB fits on one large disk, so storage alone does not force a split. But the writes need about 29 seconds of single-writer time every second, which no single writer can do. The pressure to spread Hoist's data comes from writes and from recovery time, not from size, and that decides most of the choices below.

## Storage models

A **storage model** is the shape a database gives your data and the questions it answers cheaply. Six are common.

- **Relational.** Tables with fixed columns, joined by keys, queried with SQL, protected by constraints and transactions. Postgres and SQLite.
- **Document.** Each record is a nested object, such as JSON, fetched whole by id. Good for data read and written as one unit and rarely joined.
- **Key-value.** A map from a key to an opaque value: get, put and delete by key, nothing more, which makes it fast and easy to spread.
- **Wide-column.** Rows grouped under a partition key and sorted inside it by a second key. Built for very high write rates, such as time series.
- **Search index.** An **inverted index**: a map from each word to the documents containing it, with scores for ranking.
- **Object storage.** A flat store of large, unchanging files ("objects") addressed by name, cheap per gigabyte, read and written whole over HTTP.

Here is where each Hoist dataset belongs, and why.

| Dataset | Model | Why |
|---|---|---|
| `users` | Relational | Unique email must be enforced; joined by sessions and certificates; `ON DELETE CASCADE` deletes a whole account in one statement |
| `completions`, `review_cards`, `activity_days`, `achievements`, `reveals` | Relational | Small rows keyed by `(user_id, ...)`; the sync merge writes several of them in one transaction (`saveProgressDiff` in `lib/progress/server.ts`) |
| `saved_code` metadata (scope, step, name, times) | Relational | Read with the rest of a learner's progress in `loadProgress`; needs the cascade on account deletion |
| `saved_code` file bodies, when large | Object storage | A row may hold up to 50 files of 200,000 characters each (`lib/progress/limits.ts`): about 10 million characters. Large, written whole, never queried inside |
| `sessions` | Relational now; key-value is a candidate | Looked up only by token hash on every request, and carries an expiry time; a key-value store with built-in expiry fits that exactly |
| `certificates` | Relational | Few rows; the unique index on `(user_id, track)` stops a duplicate certificate even when two requests race |
| Search documents | Search index | Ranked text matching; never the source of truth, always rebuilt from content |

Two rows need a closer look.

**Search.** Hoist already has a search index, but not on a server. `scripts/build-search-index.ts` turns content into MiniSearch documents at build time (`lib/search/build.ts`) and writes `public/search-index.json` (895,553 bytes on disk today), which the browser downloads and queries (`lib/search/client.ts`). For content every learner shares, changed only on deploy, that is right: no search server to run. A server-side search engine earns its cost only if search must cover per-learner data, such as a learner's own snippets, or the file grows too large to download. Either way the engine holds a copy that can be rebuilt; the source of truth stays in content files and tables.

**Code bodies.** When a learner edits one file, the device sends the whole file set, and the whole `files` JSON column is rewritten: a 2 MB project row for a one-character change. A proposal worth recording: store each file body above some size, say 64 KB, in object storage under a name made from a hash of its content, and keep only that name in the row. An unchanged file keeps its name and is not uploaded again. The cost is a second system to back up, and account deletion must now delete objects too, which no database cascade does for you.

The trade-off to choose for Hoist: relational for everything keyed by a learner, object storage only for large code bodies, and no document store. Hoist's merge, constraints and one-statement deletion all depend on relational features. Keep the number of systems small until a measurement says otherwise.

## Index structures at scale

The databases chapter explained the **B-tree**: a wide, shallow tree of fixed-size pages, updated in place. At scale there is a second design you will meet, the **log-structured merge tree**, or **LSM tree**. Many key-value and wide-column stores use it.

An LSM tree never updates data in place. A write goes to an append-only log on disk (so a crash loses nothing) and to a sorted table in memory called the **memtable**. A full memtable is written to disk in one sequential pass as a sorted file that never changes afterwards. A background job called **compaction** merges these files into fewer, larger ones, dropping overwritten and deleted values. A read checks the memtable, then the files from newest to oldest. To skip most files, each keeps a **Bloom filter**: a small bit array that answers "definitely not here" or "might be here".

Three ratios of what the disk does to what you asked for compare the two designs.

- **Read amplification:** how many disk reads one logical read costs.
- **Write amplification:** how many bytes reach the disk for each byte your application writes.
- **Space amplification:** how many bytes the disk holds for each byte of live data.

| | B-tree | LSM tree |
|---|---|---|
| Write path | Find the page, change it in place, log the change | Append to a log, insert into memory, flush later in large sequential writes |
| Write amplification | High for small rows: a whole page is written to change one row | Lower per write, but compaction rewrites each byte several times over its life |
| Read amplification | Low and predictable: one page per tree level | Higher: memory, then possibly several files; Bloom filters rule out most of them |
| Space amplification | Pages are partly empty after splits | Old versions and deleted values stay on disk until compaction removes them |
| Best at | Reads, range scans, transactions | Very high rates of small writes |

A worked example makes the write column concrete. A `completions` row is about 100 bytes: a 36-character user id, an item type, an item id, XP, a flag and a time. In a B-tree with SQLite's 4,096-byte pages, changing it means eventually writing a whole page: 4,096 ÷ 100 is about 40 bytes on disk per byte changed, before the log. Postgres uses 8,192-byte pages, so about 80. Because the database changes a page many times in memory before writing it once, these are worst cases. An LSM tree writes those 100 bytes to its log, then rewrites them in each compaction they pass through. Totals in the low tens are common, but as large sequential writes, which disks handle well.

Which should Hoist pick? Learners read progress from IndexedDB on the device, so the server sees mostly writes, which points toward LSM. But each learner's data is small, each sync is a transaction across several tables, and every server read is "all rows for this learner", a range scan on the primary key. Those point to a B-tree. The trade-off to choose: stay with Postgres and its B-trees, and spread write load by partitioning. Consider an LSM store only for pure-append data that is never joined, such as a raw event log for analytics, if Hoist ever keeps one.

## Partitioning

**Partitioning**, also called **sharding**, splits one logical dataset across machines so that each machine holds and writes only part of it. Each part is a **partition**. The **partition key** is the column that decides which partition a row lives in.

There are two main ways to map keys to partitions.

| | Key range | Hash |
|---|---|---|
| How | Each partition owns a sorted range of keys, such as `a` to `f` | A hash function turns the key into a number; ranges of that number map to partitions |
| Range queries on the key | Cheap: neighbouring keys sit together | Lost: neighbouring keys scatter |
| Even spread | Only if keys are spread evenly | Yes, for almost any keys |
| Danger | A key that grows over time, such as a date, sends every new write to the last partition | A query that is not by key must ask every partition |

### The learner is the partition key

Open `lib/db/schema.ts` and look at the primary keys. `completions` is `(user_id, item_type, item_id)`. `saved_code` and `code_deletions` are `(user_id, scope, scope_id)`. `review_cards` is `(user_id, card_id)`, `activity_days` is `(user_id, day)`, `reveals` is `(user_id, item_type, item_id)`, and `achievements` is `(user_id, achievement_id)`. Every one starts with `user_id`.

That makes the learner a natural partition key. Hash `user_id` and put all of one learner's rows, in every table, on the same partition. Then `loadProgress` in `lib/progress/server.ts` reads from one partition; `saveProgressDiff`, which writes a learner's changed rows in one transaction, stays a single-machine transaction (a transaction across machines is much harder, as [Consistency and coordination](06-consistency-and-coordination.md) explains); and deleting an account stays one cascade. Hash rather than range, because `user_id` is a random UUID with no useful order.

### The exceptions

The hard part of partitioning is the queries that do not carry the partition key. Search the code for lookups that start from something other than a user id. There are four.

| Lookup | Where | Starts from |
|---|---|---|
| Log-in, sign-up check, password reset request | `findUserByEmail` in `lib/auth/accounts.ts`, called by `createUser`, `authenticate` and `app/api/auth/reset-request/route.ts` | Email |
| Every signed-in request | `validateSession` in `lib/auth/accounts.ts`, which joins `sessions` to `users` | SHA-256 of the session token |
| Following a reset link | `consumeResetToken` in `lib/auth/accounts.ts` | SHA-256 of the reset token |
| A public certificate page | `getPublicCertificate` in `lib/progress/certificates.ts`, joined to `users` for the display name | The certificate's public id |

None of these knows the learner's id in advance, so each would have to ask every partition and combine the answers, called **scatter-gather**. With 64 machines, every log-in would cost 64 queries. This is the problem of **secondary indexes** (indexes on anything other than the partition key) across partitions. A **local** secondary index covers only its own partition's rows: writes stay on one machine, but reads ask every partition. A **global** one is partitioned by the indexed value: reads go to one place, but writes touch two partitions.

Each Hoist exception gets its own fix.

**Email.** Keep a global directory table, `email_directory (email, user_id)`, partitioned by a hash of the email. Log-in reads it, then goes to the user's partition. Sign-up claims the email in the directory first, and its primary key makes the claim unique; today the unique index on `users.email` does that job, and `createUser` relies on it when two sign-ups race. If the claim succeeds and creating the user then fails, the entry points at nothing, a gap that needs a cleanup job or the coordination covered in chapter 6.

**Sessions.** The session lookup runs on every request, so a directory would add a query to every request. Cheaper: make the token carry its own route. The cookie holds the user id, a dot and a random secret; the server routes by the user id, then looks up the hash of the whole token on that partition. The user id grants nothing on its own; the random part still does all the security work.

*Illustrative sketch, not code from the repository.*

```ts
import { createHash, randomBytes } from "node:crypto";

const sha256Hex = (s: string) => createHash("sha256").update(s).digest("hex");

export function newSessionToken(userId: string): string {
  return `${userId}.${randomBytes(32).toString("base64url")}`;
}

/** Which partition to ask, and the id to look up there. Null for a malformed token. */
export function routeSession(token: string): { userId: string; id: string } | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  return { userId: token.slice(0, dot), id: sha256Hex(token) };
}
```

Reset tokens can use the same approach, because the server creates them.

**Certificates.** Printed ids must never change (see [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md)), so the existing ten-character ids cannot gain a routing prefix. Use a small global directory, `certificate_directory (id, user_id)`. Certificates are rare and their pages can be cached, so it stays quiet.

### Hot partitions

A **hot partition** is one that receives far more traffic than the others, so its machine is overloaded while the rest sit idle. Hashing spreads keys evenly, but not load: if one key is very busy, its partition is busy too.

A real learner cannot generate much load: sync waits for a second of quiet (`lib/progress/sync.ts`), and each request is bounded by body caps and the 200-event batch limit. The dangers are elsewhere. A script flooding the sync endpoint from one account makes that partition hot, so per-account rate limits protect partitions as well as servers. And if anyone proposes partitioning `activity_days` by `day` so old days can be archived, refuse: every learner writes today's row, so today's partition would take every write.

### Rebalancing and consistent hashing

**Rebalancing** is moving data between machines when you add or remove one. The naive scheme, `partition = hash(user_id) mod N`, moves far too much. Going from 10 machines to 11, a key stays put only when its hash gives the same remainder for both divisors, which happens for 1 key in 11. So about 10 ÷ 11, or 91%, of all data moves. On 5 TB that is about 4.5 TB copied across the network to add one machine.

**Consistent hashing** places both machines and keys on a ring of hash values; each key belongs to the next machine going clockwise. Adding a machine takes keys only from its neighbours on the ring, about 1 ÷ 11 of the data in the example above, or roughly 9%.

A simpler scheme gives the same benefit: create many more partitions than machines from the start, and move whole partitions. Suppose Hoist creates 1,024 hash partitions over 16 machines, 64 each, about 5 TB ÷ 1,024 = 4.9 GB per partition. Adding a 17th machine moves about 60 partitions to it, each taking 4.9 GB ÷ 100 MB/s, about 49 seconds, at an assumed copy speed. No key ever changes partition; only partitions change machines. The trade-off to choose for Hoist: this fixed-partition scheme, because it is easy to reason about and to operate.

## Replication

**Replication** keeps copies of the same data, called **replicas**, on several machines, to survive failures, spread reads and sit closer to users. Each of Hoist's 1,024 partitions would have, say, three replicas.

| Design | Who accepts writes | Strength | Weakness |
|---|---|---|---|
| Leader and followers | One **leader** per partition; **followers** copy its log | Simple; one order of writes; no conflicts | Writes limited by one machine per partition; failover is needed |
| Multi-leader | Several leaders, often one per region, that exchange changes | Writes stay fast in every region and survive a region going offline | Two leaders can change the same row; conflicts must be resolved |
| Leaderless | Any replica; the client writes to several | No failover step at all | Reads and writes must reach a **quorum**, and conflicts still need rules |

A **quorum** is a minimum number of replicas that must answer. With `n` replicas, writes waiting for `w` of them and reads asking `r` of them, choosing `w + r > n` (for example 2 + 2 > 3) means every read set overlaps every write set in at least one replica.

Hoist already has a multi-leader system, though nobody calls it that: every device accepts writes offline into IndexedDB and later merges with the server, which is why `lib/progress/merge.ts` has merge rules and `code_deletions` exists. [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) covers that side, and chapter 6 covers conflict resolution. For the server, choose leader and followers.

### Synchronous and asynchronous

With **synchronous replication**, the leader confirms a write only after a follower has it. No confirmed write is lost if the leader dies, but every write waits a network round trip, and the leader stalls if that follower does. With **asynchronous replication**, the leader confirms at once and followers catch up later; the gap is called **replication lag**. A common middle ground is one synchronous follower and the rest asynchronous.

### Failover, and what can be lost

**Failover** is promoting a follower to leader when the leader dies. With asynchronous replication, the new leader lacks whatever the old one had not yet sent. Estimate it: 14,600 sync requests a second at peak across 1,024 partitions is about 14 commits a second per partition. With 200 ms of lag, about 3 confirmed sync batches are lost when a partition fails over. That sounds small, so check what Hoist's client does about it.

The device deletes exactly the queued events the server confirmed (`lib/progress/sync.ts`). On the next page load, `signInMerge` sees the device already belongs to this account, so it sends only queued events, not a full snapshot. The lost completion stays in this device's IndexedDB, but nothing sends it again, and the learner's other devices never see it.

So for Hoist, choose one synchronous follower in the same data centre. The cost is one round trip, about 0.5 ms in chapter 1's table, on a transaction that already takes about 2 ms. As a second defence, have each device send a full snapshot now and then, say once a day, so any write the server lost reaches it again.

## Consistency from the reader's point of view

Replication lag is invisible until someone reads. These are the guarantees a reader can get, from strongest to weakest:

- **Linearizable:** every read sees the latest confirmed write, as if there were only one copy. Expensive, because it needs the leader or a quorum on every read.
- **Read-your-writes:** you always see your own writes, though maybe not other people's recent ones.
- **Monotonic reads:** once you have seen a value, you never later see an older one. Time does not go backwards for you.
- **Eventual:** if writes stop, all replicas eventually agree. It says nothing about what you see before then.

### A concrete failure

Every signed-in page load runs `signInMerge` (`lib/progress/sync.ts`), which posts to `/api/progress/sync` with `full: true` and replaces the device's rows with the server's full state, merged with the device's own data. Picture Hoist after a team, to take load off the leaders, changes that endpoint to read the returned state from a follower. A learner finishes a lesson on a laptop, and the leader commits the completion. Ten seconds later the learner opens the dashboard on a phone, whose page load reads from a follower 30 seconds behind. The completion is missing, the progress ring has not moved, and the "Continue" card points at the lesson just finished.

Two details of the real code matter. First, the same-device case is already safe: `lib/progress/dashboard.ts` says the dashboard reads the device's store, for guests and signed-in learners alike. Local-first design gives read-your-writes on one device at no cost to the server; the failure appears only across devices.

Second, the read inside `applySync` that feeds the merge must never go to a follower. `saveProgressDiff` writes merged values with `onConflictDoUpdate` and `set: values`, not "the larger of stored and incoming". From a stale read, the merge could compute a lower XP than the leader holds and write it over the higher one. A read that feeds a write belongs on the leader.

### Fixes

**Read from the leader for a short window after a write.** Record the time of each learner's last write, and for a period longer than the worst replication lag you observe, send that learner's reads to the leader. In Hoist the write happened on the laptop and the read comes from the phone, so a cookie set on the laptop does not help. The marker must live on the server, keyed by user id, for example on the learner's partition leader or in a shared cache.

**Carry a version.** Postgres numbers every change in its write-ahead log with a **log sequence number** (LSN), a position that only grows. In this design, the sync response would return the leader's LSN after the commit, and the device would send it with its next read. A follower serves the read only if it has replayed the log past that position; otherwise the read waits briefly or goes to the leader. For the cross-device case, store the latest LSN per learner on the server, as above.

*Illustrative sketch, not code from the repository.*

```ts
interface Replica { name: string; replayedLsn(): Promise<bigint> }

/** Pick a replica that has every write this learner has made; fall back to the leader. */
export async function replicaFor(
  learnerLsn: bigint | undefined, followers: Replica[], leader: Replica,
): Promise<Replica> {
  if (learnerLsn === undefined) return followers[0] ?? leader;
  for (const f of followers) if ((await f.replayedLsn()) >= learnerLsn) return f;
  return leader;
}
```

**Pin each learner to one follower**, chosen by hashing the user id, for monotonic reads. Otherwise two page loads could hit a fresh follower then a stale one, and a completion would appear then vanish. The device merge hides this for completions, which merge by union, but not for deletions: a deleted file could come back.

## Choosing per dataset

Every dataset needs its own answer. Here is the decision for each Hoist table, assuming Postgres with 1,024 hash partitions and three replicas each, one of them synchronous.

| Table | Partition key | Readers | Guarantee needed | Why |
|---|---|---|---|---|
| `users` | `user_id`, plus `email_directory` by email | Log-in, settings, certificate pages | Linearizable for email claims; read-your-writes for settings | Two sign-ups for one email must not both win; a changed display name must show at once |
| `sessions` | `user_id`, routed by the token | Every signed-in request | Linearizable | A signed-out or deleted session must stop working everywhere at once; read from the leader |
| `password_resets` | `user_id`, routed by the token | Reset confirmation | Linearizable | Single use: a stale follower could accept a token that was already used |
| `completions` | `user_id` | Sync, second devices | Read-your-writes across devices; monotonic | The failure above; reads that feed the merge go to the leader |
| `saved_code` | `user_id`; large bodies in object storage | Sync, resuming on another device | Read-your-writes across devices | Resuming a project from an older copy of the code loses work |
| `code_deletions` | `user_id` | The sync merge | Linearizable | A stale read brings deleted code back |
| `review_cards` | `user_id` | Sync | Read-your-writes | The due list is computed on the device; a short lag only delays a card |
| `activity_days` | `user_id` | Sync, streaks | Eventual is enough | Per-device counters merged by maximum (`sources` in `lib/db/schema.ts`) tolerate lag |
| `reveals` | `user_id` | Sync | Read-your-writes | A reveal halves XP if the item is completed later on another device |
| `achievements` | `user_id` | Sync | Eventual is enough | A badge that arrives a few seconds late harms nobody |
| `certificates` | `user_id`, plus `certificate_directory` by id | Public page | Read-your-writes for the owner; eventual for the public | The owner expects the link to work at once; strangers can wait seconds |
| Search documents | None; one static file | Every browser | Eventual | Rebuilt on deploy; a slightly old index is harmless |

The pattern: security (sessions, resets, email claims, tombstones) needs the leader; anything a learner just did needs read-your-writes across devices; totals and badges can be eventual. Write it down per table; "the database is eventually consistent" is not a design.

## Key takeaways

- Estimate first: at 50 million learners Hoist's data still fits on one disk, but its writes need about 29 seconds of single-writer work a second, so writes and recovery time drive the split, not size.
- Keep few storage models: relational for everything keyed by a learner, object storage for large code bodies, and a search index only as a copy you can rebuild.
- Partition by the key that almost every query and transaction carries, `user_id` for Hoist, then find every lookup that lacks it and give each one a directory or a routable token.
- Asynchronous replication loses confirmed writes on failover, and Hoist's client does not resend confirmed events, so use one synchronous follower and an occasional full snapshot.
- Name the guarantee each reader needs, per table: leader reads for security and for any read that feeds a write, read-your-writes across devices for learner progress, eventual for totals and badges.

## Try it

Design a partitioning scheme for Hoist's nine `SPEC.md` tables at 50 million learners (add `code_deletions` and `reveals` if you want the full set from `lib/db/schema.ts`). For each table, name the partition key, hash or range, and the one query that becomes expensive, citing the function that runs it today (start in `lib/auth/accounts.ts`, `lib/progress/server.ts` and `lib/progress/certificates.ts`). For each expensive query, choose a fix (a directory table, a routable token, an accepted scatter-gather, or a cache) and say why. Finish with the arithmetic for one rebalancing step: partition count, data per partition, and how long adding one machine takes at a copy speed you state. Keep it to one page and an hour.

## Senior signals

- They list every query that does not carry the partition key before choosing the key, and find the ones that run on every request, such as the session lookup.
- They ask "which writes can be lost on failover, and does the client send them again?" and check the answer in the client code rather than assuming it.
- They state a consistency guarantee per reader and per table, and keep any read that feeds a write on the leader.

---

Next: [Caching layers and invalidation](04-caching-and-invalidation.md)
