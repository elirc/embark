# Case study: a distributed key-value store

> **Reading time:** 27 minutes
> **Prerequisites:** [Data at scale](../08-system-design/03-data-at-scale.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Case study: a URL shortener](01-url-shortener.md)
> **Summary:** A partitioned, replicated key-value store: consistent hashing with virtual nodes, quorums you can tune, versions and conflicts, a log-structured storage engine, and repair.

A **key-value store** keeps a map from keys to values and offers three operations: get a value by its key, put a value under a key, and delete a key. A **distributed** key-value store spreads that map over many machines, keeps several copies of every value, and keeps working when some machines fail. The interface is the simplest in all of storage. The machinery behind it is not.

Say this plainly first: product teams almost never build one. Mature stores exist, open source and managed, each with years of fault-injection testing that a product team cannot repeat. So why study the design? Because it makes you face every distributed-data trade-off at once: where data lives, how many copies to wait for, what to do when copies disagree, how one machine stores bytes, and how machines repair their differences. Know those well and you can read a real store's documentation and see which choices it made for you and what each will cost. That is the senior answer: understand the design well enough to choose an off-the-shelf store knowing exactly what you are getting.

The design follows the leaderless, quorum-based family, because it exposes the trade-offs as settings. The leader-based family appears at the end of the replication deep dive. Every number below that does not cite a source is an **assumption**. Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The store serves many product teams inside one company. Each team creates tables and reads and writes values by key.

- **Get, put and delete by key.** Keys up to 1 KB. Values are opaque bytes up to 1 MB; the median value is 2 KB.
- **Tunable consistency.** Each request says how many copies must answer: one, a majority, or all. A team can trade freshness for speed per request.
- **Durable once acknowledged.** A put acknowledged at the majority level survives the loss of any single machine.
- **Always writable.** Writes keep working when one replica of a key is down, and when a whole rack of machines is down.
- **Latency.** Within one region, gets in under 10 ms and puts in under 20 ms at the 99th percentile (p99, the time within which 99% of requests finish).
- **Grows without downtime.** Adding or removing a machine moves only the data it must, while traffic continues.

Non-goals matter as much, because each one removes a hard problem:

- **No range scans or secondary indexes.** No "all keys starting with `user:42`". [Data at scale](../08-system-design/03-data-at-scale.md) explains what secondary indexes cost across partitions.
- **No transactions across keys.** Changing two keys together needs another store, or a saga ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md)).
- **One region.** Cross-region replication belongs to [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) and [Exercise 18](../07-practice/18-design-sync-across-regions.md).
- **No large objects.** Anything above 1 MB goes to an object store; the key-value store holds its name.

## Estimates

The inputs are 20 TB of live data, 300,000 gets and 100,000 puts a second at peak, and three copies of every value. The median value is 2 KB, but a few values near 1 MB pull the mean up, so assume a mean of 4 KB.

```text
Keys
  Count:                20 TB ÷ 4 KB                                  = 5 × 10^9 keys

Nodes by storage
  Replicated:           20 TB × 3 copies                              = 60 TB
  Engine overhead:      60 TB × 1.1 (space amplification, see below)  = 66 TB
  Free-space headroom:  keep disks under 70% full: 66 ÷ 0.7           ≈ 94 TB
  Nodes:                94 TB ÷ 4 TB of disk per node (assumption)    ≈ 24 nodes

Nodes by throughput
  Replica reads:        300,000 gets × 2 copies asked (R = 2)         = 600,000 a second
  Replica writes:       100,000 puts × 3 copies written (N = 3)       = 300,000 a second
  Total:                                                                = 900,000 a second
  Nodes:                900,000 ÷ 30,000 per node (assumption; measure) = 30 nodes
  With headroom:        run at 75% of measured capacity: 30 ÷ 0.75     = 40 nodes

Per node, at 40 nodes
  Live data:            66 TB ÷ 40                                    ≈ 1.65 TB (41% of the disk)
  Keys held:            5 × 10^9 × 3 ÷ 40                             ≈ 3.75 × 10^8
  Incoming writes:      300,000 ÷ 40 = 7,500 a second × 4 KB          = 30 MB/s
  Network:              30 MB/s in + 15,000 reads × 4 KB = 60 MB/s out ≈ 0.7 Gbit/s of a 10 Gbit/s link

Cross-check
  Bytes put a day:      100,000 × 4 KB × 86,400 s                     ≈ 35 TB
  Compared with:        20 TB stored                                   → most puts overwrite existing keys
```

Three results matter. First, throughput, not storage, sets the size of the cluster: 40 nodes, each only 41% full. Second, the write count is per replica, not per request: every put is written three times whatever the consistency level, because the level changes only when the coordinator replies, not how many copies are made. Third, the cross-check. A day of puts is larger than the whole dataset, so most puts replace an existing value. That fact will shape the storage engine, because old versions become garbage quickly. Estimates that contradict or constrain each other are the most useful kind; always multiply the rate by a day and compare it with what you store.

## API

*Illustrative sketch of the API.* The operations are the requirements, plus a **context**: an opaque token that carries version information from a read to the write that follows it.

```text
get(table, key, { consistency: "one" | "quorum" | "all" })
    → { values: [bytes, ...], context }        one value normally; several if copies conflict

put(table, key, value, { consistency, context? })
    → { context }                              context from the get this put is based on

delete(table, key, { consistency, context? })
    → { }                                      writes a tombstone, not an absence
```

Two details come from the deep dives below. A get can return several values, because when two writes conflict the store can hand both to the application. And a delete is a write, because a missing value on one replica tells the others nothing. `quorum` means 2 of 3 replicas; `one` and `all` mean 1 and 3; each table defaults to `quorum`.

## High-level design

```text
                                 n1
                       n40               n2
                  n39                         n3   ← hash("cart:42") lands just before n3
                n38            the ring         n4     home replicas: n3, n4, n5
                  n37     (2^64 hash values)  n5      (the next 3 distinct nodes clockwise,
                       n36               n6            on 3 different racks)
                                 ...

   client ── put("cart:42", v, quorum) ──► any node: the coordinator
                                             1. hashes the key, finds n3, n4, n5
                                             2. sends the write to all three
                                             3. replies after W = 2 acknowledge
                                             4. if one is down, writes a "hint" to n6 instead
```

1. **Any node can coordinate**, but a client library that knows the ring sends each request straight to one of the key's replicas, saving a hop.
2. **The coordinator writes to all three replicas and waits for W**; for a read it asks R of them and compares versions.
3. **Membership travels by gossip**, and **background repair** copies what replicas are missing ([the last deep dive](#deep-dive-the-storage-engine-repair-and-membership)).

## Data model

Each replica stores a record per key, or one per sibling when writes conflict. *Illustrative sketch, not code from the repository.*

```ts
type StoredRecord = {
  key: Uint8Array;                 // up to 1 KB
  value: Uint8Array | null;        // up to 1 MB; null when this record is a tombstone
  version: Record<string, number>; // version vector: replica id → counter (or one timestamp, under last-writer-wins)
  tombstone: boolean;              // true for a delete
  deletedAt?: number;              // when the delete was written; purged after a grace period
  expiresAt?: number;              // optional time-to-live set by the team
};
```

A **tombstone** is a record that says "this key was deleted". It must outlive every copy of the older value, or a replica that missed the delete will copy the old value back. The store purges tombstones only after a **grace period**, say 10 days (assumption), within which every replica must be repaired at least once. Hoist's `code_deletions` table, with its 90-day `CODE_DELETION_TTL_MS` in `lib/progress/server.ts`, is the same idea ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md)). A three-entry version vector is a few dozen bytes: small next to a 2 KB value, large next to a 50-byte one.

## Deep dive: partitioning with virtual nodes

[Data at scale](../08-system-design/03-data-at-scale.md) introduced hash partitioning, showed that `hash(key) mod N` moves 91% of the data when 10 machines become 11, and explained the ring. This section adds what a store at 40 nodes needs: virtual nodes, the real cost of a join, and hot keys.

With one position on the ring per node, two things go wrong. The arcs between random positions vary widely, so some nodes own several times more keys than others. And when a node joins, it takes its whole share from the few nodes next to it on the ring. A **virtual node** fixes both: each physical node takes many positions, called **tokens**, say 256, spread around the ring. A node then owns many small arcs instead of one large one.

Compare the three schemes when a 41st node joins the 40-node cluster from the estimate.

```text
Replicated live data:   60 TB on 40 nodes; one node joins

mod-N placement:        a key stays only if hash mod 40 = hash mod 41: about 1 key in 41
                        moved ≈ 60 TB × 40/41                         ≈ 58.5 TB

Ring, any token count:  the new node ends with its fair share
                        moved ≈ 60 TB ÷ 41                             ≈ 1.46 TB

1 token per node:       sources: the ~3 nodes that held those ranges
                        throttled to 100 MB/s per source (assumption) → 300 MB/s
                        time: 1.46 TB ÷ 300 MB/s                       ≈ 4,900 s ≈ 1.4 hours
                        and the arc is random, so the share may be several times more or less

256 tokens per node:    sources: all 40 nodes, 1.46 TB ÷ 40            ≈ 37 GB each
                        limit: the new node's 10 Gbit/s link           ≈ 1.25 GB/s
                        time: 1.46 TB ÷ 1.25 GB/s                      ≈ 1,170 s ≈ 20 minutes
                        each source sends 1.25 GB/s ÷ 40               ≈ 31 MB/s for those 20 minutes

Evenness of load:       spread between nodes ≈ 1 ÷ √(tokens per node)
                        1 token → about 100%;  256 tokens → 1 ÷ 16     ≈ 6%
```

The surprise is the middle line: virtual nodes do not reduce how much data moves. Any ring moves about one forty-first. What they change is where it comes from: 37 GB from each of 40 nodes is about 31 MB/s each for 20 minutes, a light load, while 1.46 TB from 3 nodes is a heavy load on those 3, which are serving live traffic, for over an hour. When a node fails, the same arithmetic runs in reverse: all 40 nodes help rebuild its data.

Virtual nodes have costs. Each token is a range that repair must compare and membership must describe: 256 tokens on 40 nodes is 10,240 ranges. Rack-aware placement also gets harder. Many stores now use fewer tokens, such as 16, chosen to balance load rather than at random. The fixed-partition scheme from [Data at scale](../08-system-design/03-data-at-scale.md) reaches the same goal by another route.

**Hot keys.** Hashing spreads keys evenly. It does not spread load, because load follows popularity.

```text
Average key:           300,000 gets ÷ 5 × 10^9 keys        = 0.00006 gets a second
A viral key:           40,000 gets a second                (assumption)
At R = 2:              80,000 replica reads on 3 replicas  ≈ 27,000 each, nearly all of a 30,000 budget
At R = 1:              40,000 ÷ 3                          ≈ 13,000 each
```

No number of virtual nodes helps, because one key lives on exactly three nodes. The fixes work on the key. Put a cache in front of read-hot keys ([Case study: a distributed cache](04-distributed-cache.md)). Read a hot key at `one`, spreading reads over all three replicas and accepting slightly stale values. Split a write-hot counter into sub-keys (`likes:post9#0` to `likes:post9#15`), write to a random one and sum them on read: 16 ordinary keys at the price of 16 reads.

## Deep dive: replication and quorums

Each key has **N** replicas, here 3. A write waits for **W** of them to acknowledge and a read asks **R** of them. [Data at scale](../08-system-design/03-data-at-scale.md) showed that when R + W > N, every set of replicas a read asks overlaps every set a write reached, so a read meets at least one replica that has the latest acknowledged write. This section asks what that overlap is worth and what it costs.

**What the numbers cost.** The coordinator waits for the W-th or R-th fastest reply, which sets both availability and tail latency. Suppose each replica is unreachable 1% of the time and slower than its own p99 1% of the time, independently.

| Wait for (N = 3) | Fails when | Chance it fails | Chance the request is slower than one replica's p99 |
|---|---|---|---|
| 1 of 3 | All 3 are down | 0.01³ = 1 in a million | 0.01³ ≈ 0.0001% |
| 2 of 3 | 2 or more are down | ≈ 3 × 0.01² ≈ 0.03% | ≈ 0.03% |
| 3 of 3 | Any 1 is down | 1 − 0.99³ ≈ 3% | ≈ 3% |

Waiting for all three makes a request about 100 times more likely to fail, and to be slow, than waiting for two. The weak point is independence: replicas in one rack share a switch and a power feed. Placing the three replicas on three racks is what makes the table roughly true.

| R, W | R + W > N? | Suits |
|---|---|---|
| 1, 1 | No | Data you can lose or rebuild: caches, view counters, session hints |
| 2, 2 | Yes | The default |
| 1, 3 | Yes | Read-heavy data written rarely: fast reads, but one replica down blocks every write |
| 3, 1 | Yes | Rare; any replica down blocks every read |

**What the overlap does not buy.** R + W > N is often described as "strong consistency". It is not **linearizability**, the guarantee that the system behaves as if there were one copy and every operation took effect at one instant. Here is a timeline with replicas A, B and C, R = 2 and W = 2.

| Time | What happens | A | B | C |
|---|---|---|---|---|
| t0 | All replicas hold version 1 | 1 | 1 | 1 |
| t1 | A writer puts version 2; A stores it, the messages to B and C are delayed | 2 | 1 | 1 |
| t2 | Reader 1 asks A and B, sees 2 and 1, returns the newer: 2 | 2 | 1 | 1 |
| t3 | Reader 2 starts after reader 1 has finished, asks B and C, sees 1 and 1, returns 1 | 2 | 1 | 1 |
| t4 | The delayed messages arrive; the writer finally hears two acknowledgements | 2 | 2 | 2 |

Reader 2 saw an older value than reader 1, although it started later. No acknowledged write was lost, since the write was not acknowledged until t4, but no single copy could behave like this. One fix is for reader 1 to write version 2 back to a majority before it answers. Attiya, Bar-Noy and Dolev's paper "Sharing Memory Robustly in Message-Passing Systems" showed that reads which write back like this do behave like one copy, for a value with one writer at a time. The price is a second round trip on every read that finds replicas disagreeing.

Three more cases break the guarantee, even with that fix:

- **Concurrent writes.** Two clients put different values at the same moment. Each reaches two replicas, in different orders. Both succeed. Which value survives depends on the conflict rule in the next deep dive, not on the quorum.
- **A failed write is not undone.** A put reaches one replica and then times out, so the client hears "failed". Nothing removes that value. Repair may later copy it to the others, and a write the client was told had failed becomes the current value. Treat a timeout as "unknown outcome", as [Resilience patterns](../08-system-design/09-resilience-patterns.md) advises, and retry with the same value.
- **A replica that forgets.** A node whose disk is replaced and rebuilt from an older copy rejoins and counts towards quorums while missing recent writes.

**Sloppy quorums and hinted handoff.** "Always writable" means a write must succeed when a home replica is down. A **sloppy quorum** counts acknowledgements from any healthy nodes, not just the home replicas. The coordinator writes the missing copy to the next healthy node with a **hint**: "this belongs to n4; give it back when n4 returns". This is **hinted handoff**. It keeps writes available and breaks the overlap: a read of two home replicas can miss a write held by one home replica and one stand-in. Keep hints for a bounded time, say 3 hours (assumption), and bring a node back after longer outages by full repair. Many stores let a team turn sloppy quorums off per table, failing the write rather than weakening the read.

**Read repair.** When a read sees replicas disagree, the coordinator writes the newest version to the stale ones, before answering (as in the fix above) or after. It fixes keys that are read often; the rest need the background repair in the last deep dive.

**The other family.** Many newer stores split the key space into ranges, each with a leader that orders writes through a replicated log, using an algorithm such as Raft. That gives linearizable operations per key and no conflicting versions, at the cost of routing every write through one node per range and pausing a range's writes for a few seconds while a new leader is elected. [Consensus and replication in practice](../08-system-design/14-consensus-and-replication-in-practice.md) explains the log and what majorities cost. Data that needs compare-and-set or uniqueness, such as "claim this username", belongs in that family.

## Deep dive: versions and conflicts

When two replicas hold different values for one key, the store must decide whether one is newer or whether they conflict. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) covers clocks and merge algebra in general; this section applies them inside a store.

**Last-writer-wins (LWW)** stamps each put with the coordinator's wall-clock time and keeps the highest stamp. Its metadata is one number, and its failure is silent. Suppose node X's clock runs 80 ms behind node Y's. A client puts `plan = pro` through Y at 10:00:00.000 true time, stamped 10:00:00.000. Fifty milliseconds later another client puts `plan = free` through X, stamped 09:59:59.970. Both puts were acknowledged. Every replica keeps `pro`, because its stamp is higher, and the later write is gone with no error anywhere. In general, LWW drops an acknowledged write whenever two writes to the same key arrive closer together than the clock skew between their coordinators. A hybrid logical clock fixes the case where the second writer had already seen the first value, because it never stamps an effect earlier than its cause. It does not fix the deeper problem: of two truly concurrent writes, one is still lost.

LWW is the right choice for keys written once and never changed, for data where any recent value is acceptable, such as "last seen at", and for values the application always rewrites whole from a source of truth.

**Version vectors** record history instead of time. A version vector is a map from replica id to a counter. Each time a replica coordinates a write to the key, it increments its own entry. Compare two vectors entry by entry: if every entry of one is less than or equal to the other's, the second is newer and the first can be discarded. If each has an entry larger than the other's, neither saw the other, and they are **concurrent**. The store keeps both as **siblings** and returns both on the next get.

Walk through one key, `user:42:saved`, holding a set of saved lesson ids.

| Step | Who | Writes | Vector |
|---|---|---|---|
| 1 | Phone, through n3 | `{lesson-3}` | `{n3: 1}` |
| 2 | Phone reads (context `{n3: 1}`), adds lesson-7, writes through n3 | `{lesson-3, lesson-7}` | `{n3: 2}` |
| 3 | Laptop, during a network split, also read at step 1 (context `{n3: 1}`), adds lesson-9, writes through n5 | `{lesson-3, lesson-9}` | `{n3: 1, n5: 1}` |
| 4 | Next get compares `{n3: 2}` with `{n3: 1, n5: 1}`: each is ahead in one entry | Both values returned | Context `{n3: 2, n5: 1}` |
| 5 | The application merges by union and writes with that context, through n3 | `{lesson-3, lesson-7, lesson-9}` | `{n3: 3, n5: 1}`, newer than both siblings |

No write was lost and no clock was consulted. The cost moved to the application, which must know how to merge. Union works for adding but not removing: had the laptop removed lesson-3, the union would bring it back, the resurrection problem from [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md). The value must carry its own removal markers.

Two rules keep vectors under control. Use replica ids, not client ids, so a vector usually holds just the three home replicas. Make sure two clients that write through the same replica from the same context still become siblings: a plain per-replica counter would let the second write silently replace the first, which is why stores tag each value with the exact write that made it ("Dotted Version Vectors: Logical Clocks for Optimistic Replication" by Nuno Preguiça and colleagues). And cap siblings, with an alert, because an application that never merges lets them pile up until every get returns a megabyte of conflicts.

| | Last-writer-wins | Version vectors with siblings | Merge types built into the store |
|---|---|---|---|
| Metadata per value | One timestamp | One counter per coordinating replica, usually 3 | Depends on the type: per-writer counters, removal markers |
| Two concurrent puts | One is silently lost | Both kept; the application merges on the next read | Merged by the type's rule |
| Depends on clocks | Yes: skew picks winners | No | No |
| Work for the application | None | Merge siblings and write back with the context | Fit the data into the store's types |
| Suits | Write-once keys, caches, "any recent value" | Data where a lost write is a bug | Counters, sets, flags |

The third column is the **CRDT** approach (conflict-free replicated data type): the store offers counters, sets and maps whose merge is commutative, associative and idempotent, so it can merge siblings itself. The application gives up arbitrary values in return.

## Deep dive: the storage engine, repair and membership

**The engine on one node.** [Data at scale](../08-system-design/03-data-at-scale.md) introduced the log-structured merge tree (LSM tree) and the B-tree, and [Storage internals](../08-system-design/13-storage-internals.md) worked through compaction strategies. Here they meet this workload. An LSM write appends to a write-ahead log, inserts into the in-memory **memtable**, and later flushes the memtable as an immutable sorted file; compaction merges files and drops old versions. A read checks the memtable, then each file's **Bloom filter**, a small bit array that answers "definitely not here" or "might be here".

```text
Per node:              7,500 puts a second × 4 KB = 30 MB/s in; 15,000 replica reads a second
Memtable of 256 MB:    fills in 256 ÷ 30 ≈ 8.5 s → a new sorted file about every 9 seconds

Write amplification
  Leveled (upper bound ≈ 33, chapter 13):      30 MB/s × 33 ≈ 1 GB/s of disk writes
  Size-tiered (≈ 8):                           30 MB/s × 8  = 240 MB/s
  Drive endurance at 1 GB/s:                   1 GB/s × 86,400 s ≈ 86 TB a day
                                               ÷ 4 TB ≈ 21 full drive writes a day
                                               (data-centre drives are often rated for 1 to 3; assumption)

Reads
  Bloom filters at 10 bits a key:              3.75 × 10^8 × 10 bits ≈ 470 MB of memory
  False positives:                             about 1% per file checked
  Leveled, 5 levels:                           1 disk read + 5 × 1% wasted ≈ 1.05 reads per get
```

The leveled bound is alarming, but the estimates' cross-check softens it: most puts overwrite a key, so many old versions die in the upper levels. Real engines beat the bound for that reason; measure before buying disks.

Large values are the bigger problem: compaction rewrites a 1 MB value each time it moves down a level, only to keep keys sorted. **Key-value separation** stores only the key and a pointer in the tree and appends values to a separate value log, which is cleaned when, say, half of a segment is stale. "WiscKey: Separating Keys from Values in SSD-conscious Storage" by Lanyue Lu and colleagues describes the approach. Cleaning a segment when half of it is stale copies one live byte for each byte freed, so each value byte is written about twice: once to the log, and once more on average when cleaned. Add the small tree of keys and pointers and call it 3: 30 MB/s × 3 = 90 MB/s, or about 7.8 TB a day, near 2 drive writes a day. The price is a second disk read on each get, to follow the pointer, and slow range scans, which this store does not offer anyway.

| Per node, this workload | LSM, leveled | LSM with key-value separation | B-tree, 16 KB pages |
|---|---|---|---|
| Write amplification | Up to about 33 | About 3 for values | About 5 at worst: a 16 KB page rewritten for a 4 KB value, plus the log |
| Disk reads per get | About 1.05 | About 2 | About 1, if the upper levels fit in memory |
| Space amplification | About 1.1 | Up to about 2 in the value log | About 1.3 to 1.5, from part-empty pages (assumption) |
| Sending data to a new node | Stream whole immutable files | Stream files and log segments | Read pages and rebuild |
| Weak at | Sustained writes of large values | Range scans | Very small values; bursts of random writes |

For 4 KB values, the B-tree is not the loser the usual story suggests: its write cost per byte falls as values grow, and NVMe drives handle 7,500 random page writes a second easily. LSM engines still dominate this family for other reasons: immutable files are easy to stream to a joining node, to snapshot and to compare during repair. Measure on your own value sizes rather than repeating that LSM trees are "for writes". [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) covers B-tree indexes if you need the background.

**Anti-entropy with Merkle trees.** Keys that are rarely read need **anti-entropy**: a background process that compares replicas and copies what is missing, without sending every key. A **Merkle tree** makes that cheap. Each leaf holds a hash of the keys and versions in a small slice of the range, each parent a hash of its children. Two replicas compare roots; if they differ, they descend only where hashes differ.

```text
One token range:       5 × 10^9 keys ÷ (40 nodes × 256 tokens)  ≈ 4.9 × 10^5 keys
Tree:                  2^14 = 16,384 leaves                     ≈ 30 keys a leaf, 14 levels

In sync:               compare 2 roots                          = 64 bytes
100 keys differ:       hashes on 100 paths × 14 levels × 2 × 32 bytes  ≈ 90 KB
                       then 100 leaves × 30 keys × 60 bytes            ≈ 180 KB
Comparing every key:   4.9 × 10^5 × 60 bytes (key and version)         ≈ 29 MB

Building the trees:    read every byte the node holds: 1.65 TB ÷ 200 MB/s (throttled) ≈ 2.3 hours per node
```

The exchange is cheap; building the trees is not, because hashing means reading everything. That cost sets the repair schedule, and the schedule is tied to the tombstone grace period: if a range is not repaired within it, a replica that missed a delete still holds the old value after the tombstone is purged, and repair copies it back. Repairing one node at a time takes 40 × 2.3 ≈ 92 hours, about 4 days, which fits inside 10 days with room for retries.

**Membership by gossip.** Every node needs the ring: which nodes exist, their tokens, and which seem down. Rather than run a central registry, each node, about once a second, swaps tables with a random peer. Each row carries a node's address, tokens, status and a **heartbeat counter** that only that node increments; higher counters win. A change reaches everyone in roughly log₂(40) ≈ 5 rounds, plus a few for unlucky picks: about 10 seconds.

A node whose heartbeat stops rising is marked down locally, and coordinators send its writes to stand-ins with hints. Removing it is a separate decision: a node restarting for an upgrade is gone for minutes, and removing it would move 1.46 TB for nothing. So "down" is automatic and cheap, while "gone for good" is an operator decision, or automation with a long timeout.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| One node crashes | Its keys still have 2 live home replicas | Quorum reads and writes continue; hints cover its writes; on return, hints replay; after more than the hint window, full repair |
| A slow node (compaction burst, pause, failing disk) | Requests that wait for it are slow | Waiting for 2 of 3 hides one slow node; send a second read to the third replica if the first has not answered by about the p95 (a **hedged request**); route away from nodes with rising latency |
| A whole rack of 13 nodes lost | Rack-aware placement keeps 2 copies of every key | Correctness holds, but 900,000 ÷ 27 ≈ 33,000 operations a second per remaining node exceeds the 30,000 budget; either size for it (about 60 nodes) or shed load and allow `one` reads |
| Network split | Each side holds some replicas of each key | Strict quorums refuse writes on the side without W replicas; sloppy quorums accept on both sides, and the conflicts surface later as siblings or LWW losses |
| Clock skew under LWW | Later writes silently lose | Alert on skew above a few milliseconds; use version vectors for any table where a lost write is a bug |
| Deleted data returns | A node down longer than the grace period rejoins with old values after tombstones are purged | Never let such a node rejoin with its data; wipe and rebuild it; repair every range within the grace period |
| Compaction falls behind | Files pile up, reads check more of them, then the engine stalls writes | Alert on pending compaction bytes; throttle background streaming first ([Storage internals](../08-system-design/13-storage-internals.md)) |
| Disk fills | Compaction needs scratch space and fails first | Keep disks under 70%; alert at 60%; add nodes before, not during, the emergency |
| Hot key | Its 3 replicas overload while 37 nodes idle | A cache tier, `one` reads for that key, or split the key |
| Burst of 1 MB values | Large values block small ones on the network and in compaction | Enforce the 1 MB cap; send bigger objects to object storage; consider key-value separation |

## Evolution over time

1. **No store at all.** Until data reaches several terabytes or writes reach tens of thousands a second, a key-value table in the relational database you already run is simpler, transactional and backed up. Most teams stay here.
2. **An off-the-shelf store, managed if possible.** When data outgrows one database and access is truly by key, adopt one. The work is choosing settings: N, default R and W, the conflict rule per table, sloppy quorums, the grace period. Each is a deep dive above.
3. **Operating it.** Capacity planning ([the capacity plan template](../templates/capacity-plan.md)), repair schedules, compaction tuning, rolling upgrades one node at a time, and backups, which immutable files make simpler.
4. **Splitting by need.** Data that needs compare-and-set moves to a leader-based store; data that tolerates loss moves to `one`-level tables or a cache.
5. **More regions.** Out of scope; see [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md).

Building your own is justified only for a storage or infrastructure team at a scale no product fits, with funding for years of fault-injection testing. [Consensus and replication in practice](../08-system-design/14-consensus-and-replication-in-practice.md) makes the same argument, and the Jepsen analyses by Kyle Kingsbury, which have found safety bugs in many shipped stores, are the evidence.

## What an interviewer probes

| Probe | Weak answer | Strong answer |
|---|---|---|
| "How do you place keys?" | "Consistent hashing" and nothing more | The ring, why `mod N` moves almost everything, virtual nodes, and the 1.46 TB join from 40 sources versus 3 |
| "Is R + W > N strongly consistent?" | "Yes" | It guarantees overlap with the last acknowledged write, not linearizability; the t0 to t4 timeline; concurrent writes; failed writes that later win |
| "Two clients write the same key at once. What happens?" | "The later one wins" | LWW with a skew example, versus version vectors with siblings, and which data suits each |
| "A node is down for a day. Walk me through it." | "Another node takes over" | Marked down by gossip, hints until the window ends, then repair by Merkle trees; removal is a separate decision; the grace period |
| "How does one node store data?" | "On disk" | Log, memtable, sorted files, compaction, Bloom filters, with write amplification in numbers and the large-value problem |
| "Would you build this?" | "Yes, here is my design" | No: here are the settings I would choose on an existing store and why; build only as an infrastructure team with no product that fits |

## How Hoist would do it

Hoist does not have this problem. Chapter 1's assumptions put Hoist at 1,000,000 learners at about 100 GB of data and about 300 sync writes a second at peak ([Approaching a system design](../08-system-design/01-approaching-a-design.md)): this case has 200 times the data and over 300 times the writes. Hoist's server store is one SQLite file opened by `better-sqlite3`; `openDb` in `lib/db/client.ts` sets `journal_mode = WAL` and `foreign_keys = ON`, applies migrations and keeps one connection per process. On the device, `lib/progress/local.ts` keeps progress in IndexedDB through `idb-keyval`, a key-value store in the plain sense: keys such as `completion:<type>:<id>` and `activity:<YYYY-MM-DD>` map to whole records, and every write is keyed by the row's natural key, so a replay changes nothing.

Hoist's data is already partitioned by learner: every progress table in `lib/db/schema.ts` has a primary key starting with `user_id` ([Data at scale](../08-system-design/03-data-at-scale.md)). If Hoist outgrew one database, the roadmap in [From one box to many](../08-system-design/02-from-one-box-to-many.md) moves first to managed Postgres; if a dataset outgrew that, the learner key would map straight onto a managed key-value store as `<user_id>/<table>/<row key>`. Hoist would buy that store, not build it.

The deeper link is that Hoist already resolves conflicts the way a version-vector store asks its applications to. Each device is a replica that accepts writes while cut off, as if every write used W = 1, and the server merges whatever arrives later. `mergeProgress` in `lib/progress/merge.ts` is commutative, associative and idempotent, and `tests/unit/merge-properties.test.ts` checks those properties on seeded random snapshots. A store that returns siblings needs exactly such a function, and `mergeAll(...copies)` in the same file already takes any number of them.

The activity counter is the closest match. `activity_days.sources` in `lib/db/schema.ts` holds one counter per device, `{ [deviceId]: { minutes, xp, items } }`. `recordActivity` in `lib/progress/local.ts` only increments its own device's entry, and `mergeActivity` takes the larger value per device, then sums. That is the version vector's rule: each writer owns one entry, so "larger per entry" is safe, and replaying a batch never double counts. Saved code, by contrast, uses LWW per file on `fileUpdatedAt` with a fixed tie-break, a loss Hoist accepts on purpose ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md)). And `code_deletions`, kept for 90 days, is a tombstone with a grace period and a store's failure: a device away longer can bring a deleted snippet back.

*Illustrative sketch: `kv` is a hypothetical store client; `mergeActivity` is the real function.*

```ts
import { mergeActivity } from "@/lib/progress/merge";
import type { ActivityDay } from "@/lib/progress/types";

type Level = "one" | "quorum" | "all";
interface SiblingStore<T> {
  get(key: string, o: { consistency: Level }): Promise<{ values: T[]; context: string }>;
  put(key: string, value: T, o: { consistency: Level; context: string }): Promise<void>;
}

async function readActivityDay(kv: SiblingStore<ActivityDay>, userId: string, day: string) {
  const key = `${userId}/activity/${day}`;
  const { values, context } = await kv.get(key, { consistency: "quorum" });
  if (values.length < 2) return values[0];
  const merged = values.reduce(mergeActivity); // order does not matter: the merge is commutative and associative
  await kv.put(key, merged, { consistency: "quorum", context }); // the new version supersedes every sibling
  return merged;
}
```

So if Hoist ever stored progress in a weakly consistent store, its merge functions are what would make that safe. The store would not have to choose a winner; Hoist would.

For the store in this case study, we chose to run an existing leaderless store with N = 3, quorum reads and writes by default, 256 virtual nodes per node and version vectors for every table where a lost write is a bug, giving up linearizability and the freedom to tailor the engine to our values, because the hard parts (repair, compaction, membership and the tests that prove them) take years to get right and are not what the company sells. For Hoist, we chose to keep one database partitioned by learner and rely on merge functions, giving up a store that could scale writes past one machine, because Hoist is two orders of magnitude below needing one, and its merges would already make a weaker store safe if it ever does.

## Key takeaways

- A distributed key-value store puts every distributed-data trade-off in one design; learn it to choose and configure an existing store, not to build one.
- Virtual nodes do not reduce how much data a join moves; they spread it over every node, which turns 1.4 hours of heavy load on 3 nodes into 20 minutes of light load on all of them.
- R + W > N gives overlap with the last acknowledged write, not linearizability: concurrent writes, failed writes, sloppy quorums and forgetful replicas all break it.
- Last-writer-wins silently drops acknowledged writes closer together than the clock skew; version vectors keep both and hand the merge to the application, which must then have a correct one.
- Background work sets the limits: compaction's write amplification against drive endurance, and Merkle-tree repair that must cover every range within the tombstone grace period.

## Try it

Take the 40-node cluster from this chapter and change one input: the median value falls to 200 bytes and the mean to 400 bytes, while the request rates stay the same. In under an hour, redo the estimates with the arithmetic shown: the key count, nodes by storage and by throughput, the Bloom filter memory per node at 10 bits a key, and the write amplification of a B-tree with 16 KB pages compared with leveled compaction. Then decide whether version vectors still make sense when a three-entry vector is a large share of each value, and what you would do instead for which tables. Write under 300 words and end with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They say "we should not build this" early, then show they could, by naming the settings of an existing store and the trade-off behind each one.
- They correct the common half-truths with a concrete counterexample: R + W > N is not linearizable, virtual nodes do not move less data, LSM trees do not always write less.
- They tie background work to correctness, not just performance: the repair schedule to the tombstone grace period, and the merge function to the conflict rule the store was configured with.

---

Next: [Case study: a distributed cache](04-distributed-cache.md)
