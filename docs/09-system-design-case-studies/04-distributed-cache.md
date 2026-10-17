# Case study: a distributed cache

> **Reading time:** 26 minutes
> **Prerequisites:** [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Case study: a distributed key-value store](03-key-value-store.md)
> **Summary:** A shared in-memory cache tier in front of a database: sharding and routing, memory and eviction, keeping it consistent with the source of truth, hot keys, and surviving a cold start.

[Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) taught where caches sit, how to wire one to a database, how to invalidate, and how one hot entry can cause a stampede. That chapter treats "the application cache" as one box. This case opens the box. You are the team that runs the cache itself: a fleet of machines that hundreds of application servers depend on for nearly every read.

Most of what goes wrong here does not exist on one cache server. One server cannot be resharded, cannot disagree with itself about who owns a key, and cannot restart while its neighbours stay full. A fleet can do all three, and the deep dives are about those problems.

Try the design yourself for 20 minutes before you read on ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The product is a large read-heavy service, such as a catalogue or a profile page, where each page view reads many small records. The database can serve only a fraction of the reads. The cache absorbs the rest.

**Functional:** get a value by key, get many values in one call, set a value with a time to live (TTL), and delete a value. Any application server can read or write any key. Values can be up to 1 MB, though most are far smaller.

**Non-functional, as numbers:**

- 1,000,000 reads a second at peak, from about 500 application servers.
- A hit rate of at least 95%. The **hit rate** is the share of reads the cache answers; the rest are **misses**, which fall through to the database.
- 500 GB of hot data, counted as the bytes of the values.
- Reads under 1 ms at the 99th percentile (p99), measured at the application server, inside one availability zone.
- Losing one cache machine must not overload the database.
- After a delete, readers see the new database value within seconds, never indefinitely.

**Non-goals:**

- **Not a database.** The cache may lose any entry at any time, and every value can be rebuilt from the source of truth. Durable in-memory storage is the store in [Case study: a distributed key-value store](03-key-value-store.md).
- **No cross-key transactions.** Two values from one multi-get may come from different moments.
- **No privacy rules inside the cache.** What must never be cached is the application's decision, as [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) explains.
- **One region.** The section on evolution returns to this.

## Estimates

Every input is an **assumption** unless it cites a requirement.

| Input | Value | Source |
|---|---|---|
| Peak reads | 1,000,000 a second | Requirement |
| Writes to the database | 20,000 a second, each followed by a cache delete | Assumption |
| Hot data (values only) | 500 GB | Requirement |
| Average value | 1 KB | Assumption |
| Average key | 50 bytes | Assumption |
| Per-item metadata | about 56 bytes | Assumption: pointers, expiry time, sizes, flags, a version |
| Slab rounding waste | about 10% on average | Assumption, explained in the memory deep dive |
| Cache memory per machine | 96 GB of a 128 GB machine | Assumption |
| Operations a machine can serve | 150,000 a second, with headroom | Assumption; measure with a load test |
| Database read capacity | 60,000 a second at peak | Assumption |

### Memory: 500 GB of values is not 500 GB of RAM

Every item stores a key and **metadata**, the bookkeeping the cache keeps per item: pointers for the eviction list and the hash table, an expiry time, sizes, and often a version.

```text
Items:               500 GB ÷ 1 KB                             = 500,000,000 items
Bytes per item:      56 (metadata) + 50 (key) + 1,000 (value)  = 1,106 bytes
With slab waste:     1,106 × 1.10                              ≈ 1,217 bytes
Item memory:         500,000,000 × 1,217 bytes                 ≈ 608 GB
Hash table:          500,000,000 × 8-byte bucket pointer       ≈ 4 GB
Total used:                                                    ≈ 612 GB
Kept at 80% full:    612 ÷ 0.8                                 ≈ 765 GB of cache memory
```

So 500 GB of values needs about 765 GB of memory. The overhead depends on value size. With 100-byte values, 5 billion items at (56 + 50 + 100) × 1.1 ≈ 227 bytes each come to about 1.13 TB: more than twice the data. For small values, key length matters: cutting keys from 50 to 20 bytes saves 5 billion × 30 bytes = 150 GB.

### Machines and network

```text
For memory:          765 GB ÷ 96 GB per machine                ≈ 8 machines
For operations:      1,000,000 reads + 20,000 deletes + 50,000 sets on miss
                     = 1,070,000 a second ÷ 150,000            ≈ 7.1 → 8 machines
Chosen:              12 machines (about 89,000 operations a second and 64 GB each)

Bytes per read:      1,000 value + 50 key + about 50 protocol  ≈ 1.1 KB
Cluster total:       1,000,000 × 1.1 KB                        ≈ 1.1 GB/s ≈ 8.8 Gbit/s
Per machine (12):    8.8 ÷ 12                                  ≈ 0.73 Gbit/s
```

Both limits say 8. Choose 12, because keys never spread perfectly, some keys are far hotter than others, and the cluster must survive losing a machine or two. The network is comfortable on a 10 Gbit/s card, except for large values: one 1 MB value read 1,000 times a second is 8 Gbit/s from one machine.

### The database: why the hit rate is a capacity number

```text
Misses at 95%:       1,000,000 × 0.05                          = 50,000 database reads a second
Misses at 90%:       1,000,000 × 0.10                          = 100,000 database reads a second
```

Dropping from 95% to 90% sounds like losing 5 points. It doubles the miss rate, and so doubles the database load. At 95% the database runs at 83% of its 60,000; at 90% it is overloaded by two-thirds. The hit rate is the number that keeps the database alive, and every deep dive below is about protecting it.

The latency target is tight too. [Approaching a system design](../08-system-design/01-approaching-a-design.md) puts a round trip inside one data centre at about 0.5 ms, as an order of magnitude. A 1 ms p99 leaves room for one network round trip and little else.

## API

*Illustrative sketch of the client library's interface, not any real product's API.*

```ts
interface CacheClient {
  get(key: string): Promise<Uint8Array | null>;
  getMany(keys: string[]): Promise<Map<string, Uint8Array>>; // missing keys are absent
  set(key: string, value: Uint8Array, ttlSeconds: number, lease?: string): Promise<boolean>;
  delete(key: string): Promise<void>;
}
```

- **`set` always takes a TTL.** Every entry expires, which bounds how long any bug can leave a wrong value in place.
- **`set` can be refused**, and can carry a lease token. The consistency deep dive explains why.
- **`getMany`** groups keys by owning machine and sends one request per machine in parallel, so a 100-key page costs at most 12 requests. The page then waits for the slowest of up to 12 machines, which is why one slow machine hurts the whole site.
- **There is no update.** Writers delete; only readers set.

## High-level design

```text
           application servers (about 500)
   ┌──────────────────────────────────────────────┐
   │ app code                                     │
   │   └─ cache client library                    │
   │        ├─ near cache (small, in-process)     │
   │        ├─ ring: key → cache machine          │ ← ring version from a config service
   │        └─ connection pool per machine        │
   └──────┬───────────┬─────────────┬─────────────┘
          │ get/set   │             │ on miss: read the database, then set
          ▼           ▼             ▼
   ┌────────┐  ┌────────┐ ... ┌────────┐     ┌──────────────┐
   │ cache 1│  │ cache 2│     │cache 12│     │ gutter pool  │ ← used only while a
   └────────┘  └────────┘     └────────┘     │ (2 machines) │   machine is down
          ▲                                  └──────────────┘
          │ delete key (from the change stream)
   ┌──────┴────────┐       ┌───────────────────────┐
   │ invalidation  │ ◄──── │ database (primary +   │
   │ workers       │  CDC  │ replicas)             │
   └───────────────┘       └───────────────────────┘
```

1. The client library checks a small in-process **near cache**, then hashes the key to find the owning cache machine.
2. A hit returns in one round trip.
3. A miss returns "not found" plus a **lease**, a short-lived token that grants permission to fill this key. The application reads the database and sets the value with the lease.
4. Writes go to the database. The application deletes the cache key, and invalidation workers reading the database's change stream delete it again.
5. A config service holds the list of cache machines and their ring positions, with a version number.

Each cache machine is just a hash table, an eviction list and a network loop. It never talks to other cache machines or to the database. The cleverness lives in the client library, the config service and the invalidation workers, so the hot path stays short and a machine can be replaced without coordination.

## Data model: key naming and versioned keys

A cache is a map from bytes to bytes, so the design work is in the keys. Use a fixed layout, `{service}:{entity}:{id}:{shape}`, for example `catalog:item:84712:v3`.

| Part | Example | Why it is there |
|---|---|---|
| Service | `catalog` | Two teams sharing a cluster cannot collide by accident |
| Entity | `item` | Readers and deleters agree on which record this is |
| Id | `84712` | The database primary key, never a display name that can change |
| Shape version | `v3` | The format of the value: which fields, which encoding |

**The shape version protects deploys.** During a rollout that adds a field, old and new servers run side by side. With one shared key, an old server can set a value without the field and a new server can read it and fail. With `v3` and `v4` in the key, neither reads the other's values. The cost is a hit-rate dip while `v4` fills, so roll out gradually.

**A namespace version invalidates millions of keys at once.** To discard a whole group, such as every price after a currency table changes, keep a counter `ns:prices` (stored in the database so it survives) and put it in every key of the group: `prices:v17:item:84712`. Incrementing it to 18 makes every reader miss and refill; the `v17` entries are never read again and age out. This is the content-hashed file name idea from [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), applied to keys. It costs one extra counter read per request, which the near cache can hold for a second. And it is a load event: bumping a namespace that covers 10% of reads adds up to 1,000,000 × 0.10 = 100,000 database reads a second at first, more than the database can serve. Bump large namespaces gradually, as you would reshard.

**Keep keys short and values compact:** ids rather than long strings, a binary encoding, and compression above about 1 KB.

## Deep dive: sharding and routing

A **shard** is the part of the key space one machine owns. Each request must reach its key's owner, and the decision can live in every application server or in a tier of proxies.

**Client-side routing** puts it in the client library, using consistent hashing with **virtual nodes** (many ring positions per machine, so load spreads evenly). [Case study: a distributed key-value store](03-key-value-store.md) explains both. What is new here is that the ring lives in 500 application servers at once. **A proxy tier** is a fleet of stateless routers: the application sends every request to any proxy, which holds the ring and forwards it.

| | Client-side routing | Proxy tier |
|---|---|---|
| Network hops per read | One | Two |
| Fits a 1 ms p99 | Easily | Only if the proxy adds little, often 0.1 to 0.3 ms (assumption) |
| Ring changes | Must reach 500 servers, which briefly disagree | Reach a few dozen proxies |
| Connections to each cache machine | 500 servers × 8 processes × a pool of 4 = 16,000 | 20 proxies × a pool of 4 = 80 |
| Client library | Needed in every language the company uses | One thin protocol client |
| Extra machines | None | A proxy fleet, with its own failures |
| Hot-key detection | Each client sees only its own slice of traffic | Each proxy sees a much larger share |

Client-side routing wins on latency and on having fewer components to run. Proxies win with many languages, many teams, or connection counts in the tens of thousands. Large systems often run both.

**The danger in client-side routing is disagreement.** A new ring version reaches servers over several seconds. Meanwhile server A thinks key K lives on machine 5 and server B thinks it lives on machine 13. A writer on A deletes K on machine 5; a reader on B reads an old copy of K from machine 13. Each acted correctly by its own view, and the reader still saw stale data. Three rules prevent it:

- The ring carries a version, and clients report which one they use, so you can see the rollout finish.
- During a change, deletes go to **both** the old and the new owner.
- New owners start empty and fill on demand; they never receive a bulk copy that might already be stale.

### Resharding without a hit-rate cliff

A moved key is a miss on its new owner. How many move?

```text
Modulo hashing (hash(key) mod N), 12 → 13 machines:
  keys that move = 12/13                       ≈ 92%
  hit rate during refill ≈ 95% × 8%            ≈ 8%    → about 920,000 database reads a second

Consistent hashing, 12 → 13 machines:
  keys that move = 1/13                        ≈ 7.7%
  hit rate ≈ 95% × (1 − 0.077)                 ≈ 87.7% → about 123,000 database reads a second
```

Modulo hashing empties the cluster. Consistent hashing is far better, yet 123,000 reads a second is twice the database's capacity. Even the good scheme overloads the database if you add a machine at peak in one step. Two techniques remove the cliff:

1. **Add weight gradually.** Give the new machine 10% of its virtual nodes, let it fill, then add 10% more. Each step moves about 0.77% of keys: 1,000,000 × 0.95 × 0.0077 ≈ 7,300 extra misses a second for a few minutes, inside the database's 10,000 of headroom.
2. **Fill from the old owner.** During the change, a miss on the new owner is retried on the old owner before the database. Most moved misses become a second cache read.

Treat every ring change as a database load event, and watch the miss rate while it runs.

## Deep dive: memory and eviction

When memory is full, the cache must remove something to store something new. That is **eviction**, and its policy decides the hit rate a fixed amount of memory buys.

| Policy | Removes | Strength | Weakness | Fits |
|---|---|---|---|---|
| LRU (least recently used) | The item read longest ago | Simple; adapts quickly to what is popular now | One large scan pushes out the whole hot set | General traffic with no big scans |
| LFU (least frequently used) | The item read the fewest times | Resists scans; keeps steady favourites | Counts must decay, or yesterday's favourite never leaves | Stable popularity, mixed with batch reads |
| TTL only | Nothing until items expire | No list to maintain | When full, new writes fail or something is removed at random | Data whose total size is known and bounded |
| Segmented LRU | From a probation segment first; a second read promotes an item | Most of LFU's scan resistance with LRU's simplicity | Two segment sizes to tune | A strong default |

**The scan problem.** Exact LRU moves an item to the front of a list on every read. If a nightly job reads every item of a 40 GB table once through the cache, each becomes "most recent" and pushes out the real hot set, and the next morning's hit rate is low. Segmented LRU puts new items in probation and promotes them only on a second read, so the scan's items are evicted first.

**Exact LRU is also expensive** at a million reads a second, because every read writes shared list pointers. Common shortcuts: move an item at most once a minute, or, when memory is needed, sample a few random items and evict the least recently read. Both trade exactness for throughput; measure the hit rate before and after.

**Slab allocation.** An allocator that hands out exactly the bytes requested leaves, after hours of mixed sizes, many small holes no new item fits. That waste is **fragmentation**. Many caches use a **slab allocator** instead: memory is split into pages, say 1 MB, and each page is assigned to a **size class** and cut into equal chunks, each class about 1.25 times the last. Counting up from 96 bytes gives a class of about 1,118 bytes. A 1,106-byte item lands there and wastes 1%; a 900-byte item lands in the same class and wastes about 20%. Across varied sizes the waste averages roughly 10%, the figure in the estimate. The waste is predictable, and free memory never splinters into holes too small to use.

Slabs have their own failure, sometimes called **calcification**. Pages go to size classes as traffic arrives. If the cache spent a week storing 200-byte values and a release starts caching 4 KB values, the 4 KB class has few pages and evicts constantly, while small classes sit full of cold items. The fix is **slab rebalancing**, a background task that moves pages to the classes that are evicting. Make sure it is on, and graph evictions per size class.

**Large values** hurt three ways: one takes a whole page, a popular one fills the network card, and small requests on the same connection wait behind it. In order of preference: keep large objects in blob storage and cache a pointer; cap values at, say, 100 KB in the client and log who tried; split them into chunks read with one `getMany`, accepting that one missing chunk loses the whole value; or compress them, which helps text and not already-compressed data.

## Deep dive: consistency with the database

Cache-aside, defined in [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), has a race that a single test never shows and a fleet shows every day.

```text
time  reader R                           writer W              cache        database
 1    get(K) → miss                                             (empty)      v1
 2    SELECT … → v1
 3    (R pauses: garbage collection,
       slow network, busy thread)
 4                                       UPDATE … → v2                       v2
 5                                       delete(K)              (empty)
 6    set(K, v1)                                                v1 ← stale
 7    every reader now gets v1 until the TTL expires
```

Each step is correct alone. The reader stored a value that was true at step 2 after the writer's delete at step 5, and nothing will delete it again. Rare per key, it happens somewhere in a fleet of this size every day. The fixes come in layers.

**Delete, do not update.** If writers set new values, two writers can set in the opposite order to their commits, and the older value wins. Two deletes in any order leave the same empty entry. So writers delete and readers fill.

**Leases on fill.** On a miss, the cache creates a random token for that key and returns it. The reader must present it to set. A delete cancels any outstanding lease, so in the race above step 5 cancels R's lease and step 6 is refused. Leases also stop a stampede on one key: while a lease is outstanding, other readers who miss are told to retry in a few milliseconds instead of getting their own lease, so 5,000 simultaneous misses cost one database read. Leases and the gutter pool below are both discussed in the paper "Scaling Memcache at Facebook" by Rajesh Nishtala and colleagues.

*Illustrative sketch, not a real product's code:* the server side of a lease.

```ts
interface Entry { value: Uint8Array; expiresAt: number }
interface Lease { token: string; expiresAt: number }

const entries = new Map<string, Entry>();
const leases = new Map<string, Lease>();
const LEASE_MS = 10_000;

type GetResult = { value: Uint8Array } | { lease: string } | { retry: true };

function get(key: string, now: number): GetResult {
  const entry = entries.get(key);
  if (entry && entry.expiresAt > now) return { value: entry.value };
  const held = leases.get(key);
  if (held && held.expiresAt > now) return { retry: true }; // someone else is filling it
  const token = crypto.randomUUID();
  leases.set(key, { token, expiresAt: now + LEASE_MS });
  return { lease: token };
}

function set(key: string, value: Uint8Array, ttlMs: number, token: string, now: number): boolean {
  const held = leases.get(key);
  if (!held || held.token !== token || held.expiresAt <= now) return false; // cancelled or expired
  leases.delete(key);
  entries.set(key, { value, expiresAt: now + ttlMs });
  return true;
}

function remove(key: string): void {
  entries.delete(key);
  leases.delete(key); // a slow reader's later set will now be refused
}
```

**Version tokens.** If every row carries a version that rises with each write, the cache can store it with the value and accept a set only with a higher version. After a delete there is nothing stored to compare with, so pair it with a **tombstone**, a small marker that holds the deleted version for a few seconds and refuses any set at or below it. Choose versions when the database already has them; leases need nothing from the database.

**A short TTL as the backstop.** A lease can expire while the reader is still paused, a delete can be lost, a code path can forget to delete. The TTL bounds all of them. Set it per kind of data: minutes for prices, perhaps a day for display names.

### Invalidation from the change stream

Application deletes miss every write that bypasses the application: migrations, backfills, a support engineer fixing a row by hand. **Change data capture** (CDC), explained in [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), reads committed changes from the database's own log. Invalidation workers map each changed row to its cache keys and delete them.

Keep the application's delete too. It arrives a millisecond after the commit; the CDC delete arrives 100 ms to a few seconds later but cannot be forgotten. This **double delete** also cleans up a stale set that slipped in between. Two details decide whether it works: the mapping from rows to keys must be complete (an item built from three tables must be deleted when any of them changes, so keep the mapping next to the code that builds the value, and test it), and you must alert on the age of the oldest unprocessed change, bumping the namespace version if the workers fall far behind.

## Deep dive: hot keys and failure at scale

### Hot keys

A **hot key** receives a large share of all reads: a celebrity profile, the home page configuration, a flash-sale item. Consistent hashing puts it on one machine, so its load cannot spread. Give one key 50,000 reads a second on a machine already doing 89,000 operations, and that machine is at 139,000 of its 150,000. Its p99 rises, and so does that of every page whose `getMany` touches it. Adding machines does not help.

**A near cache** in each application server, with a very short TTL, is the cheapest defence.

```text
Hot key reads:                50,000 a second
Per application server:       50,000 ÷ 500                = 100 reads a second
With a 1-second near cache:   each server asks the cache at most once a second
Load on the owner:            500 reads a second instead of 50,000   (99% less)
Memory per server:            10,000 hot keys × 1.2 KB    ≈ 12 MB
Cost:                         up to 1 second of extra staleness, for those keys only
```

Deletes do not reach near caches, so a hot key can be a second stale. That suits configuration or a popular product page, not a stock count in a flash sale.

**Replicate the hot key** under `K#1` to `K#8`, which hash to different machines. Readers pick one at random; deletes remove all eight. Proxies do this well because they see enough traffic to spot hot keys.

**Coalesce requests.** When 200 requests for one key arrive at one server in the same millisecond, send one and share the answer. Leases already do this for misses; the client library should do it for hits.

### When a cache machine dies

```text
Reads that went to the dead machine:  1,000,000 ÷ 12        ≈ 83,000 a second
If they all fall through to the database:
  database reads = 50,000 (normal misses) + 83,000 × 0.95   ≈ 129,000 a second
Database capacity:                                            60,000 a second
```

That is more than twice capacity, worse than the 90% case. As the database slows, readers time out and retry, and one dead cache machine becomes a site outage. Rehashing its keys onto the other 11 does not help much: the keys arrive empty, so the database still sees the misses, and the survivors take extra load at the worst moment.

A **gutter pool** is a small set of spare machines, here 2, that normally hold nothing. When a client cannot reach a cache machine, it sends that machine's reads and fills to the gutter pool instead. Gutter entries get a TTL of about 10 seconds, because deletes are not sent there. The pool fills within seconds, since the dead machine's hottest keys are read first, so the database sees a brief spike instead of a sustained doubling. When the machine returns, clients go back to it and gutter entries expire. The cost is two mostly idle machines and up to 10 seconds of staleness for one-twelfth of the keys during a failure.

This only works with short client timeouts, a few milliseconds, and a **circuit breaker** that skips a machine after a few failures in a row instead of waiting on it every time ([Resilience patterns](../08-system-design/09-resilience-patterns.md)).

### Cold start after a cluster restart

A bad configuration push, a power event or a careless upgrade can empty every machine at once.

```text
Database reads with an empty cache:   1,000,000 a second
Database capacity:                     60,000 a second
Overload:                              about 17 times
```

Retrying cannot fix that. What can:

- **Never restart everything at once.** Restart one machine at a time and bring it back with gradual weight. Make a full restart impossible in your tooling, not just discouraged.
- **Shift traffic gradually.** Send 5% of application servers to the empty cluster, while the rest shed load or serve a degraded page without touching the database: 50,000 reads a second, all misses at first, which the database can just absorb. As that slice's hit rate passes 90%, go to 25%, 50%, then 100%. The hottest keys fill first, so this usually takes minutes.
- **Warm from a peer.** If a warm cluster exists in another zone, read from it on a miss before the database.
- **Cap database fallbacks.** Give each application server a fixed number of concurrent database reads for misses, and fail fast or degrade beyond it. This **load shedding** serves fewer requests on purpose rather than losing all of them, and it must exist before you need it.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| One cache machine dies | One-twelfth of reads miss; database load more than doubles | Gutter pool with a 10-second TTL; short client timeouts; a circuit breaker per machine |
| A slow cache machine (not dead) | Every `getMany` touching it is slow; the whole site's p99 rises | Alert on per-machine p99; remove it gradually; treat a timeout as a miss, but cap database fallbacks |
| Whole cluster restarts | Hit rate is zero; database load about 17 times capacity | Rolling restarts only; gradual traffic shift; warm from a peer; load shedding |
| Ring versions disagree during a change | A reader on the new ring reads a value the writer's delete never reached | Ring version from the config service; deletes go to old and new owner |
| Stale value from the reader–writer race | Wrong value served until the TTL | Delete, not update; leases or versions; CDC double delete; TTL as the backstop |
| CDC workers fall behind | Deletes arrive minutes late | Alert on the age of the oldest unprocessed change; bump the namespace version |
| Hot key | One machine near its limit; site-wide p99 rises | Near cache; replicated copies; coalescing |
| Large values | Network card full; small requests wait behind big ones | Size cap; blob storage with a pointer; split or compress |
| Batch scan through the cache | Hot set evicted; next morning's hit rate low | Segmented LRU; run scans against a database replica |
| Slab calcification | Cold items hold memory while another size class evicts constantly | Slab rebalancing; evictions per size class on the dashboard |
| A deploy changes the value format | New code reads old values and fails | Shape version in the key |

## Evolution over time

No team starts with twelve machines, a gutter pool and CDC workers. Each stage has a trigger, in the style of the roadmap in [From one box to many](../08-system-design/02-from-one-box-to-many.md).

| Stage | Shape | Trigger for the next stage |
|---|---|---|
| 1. No shared cache | Database with read replicas; in-process caches for data that changes only on deploy | Replica CPU high at peak, and the same rows read many times between writes |
| 2. One cache machine | Cache-aside with TTLs, one machine plus a standby | Memory or operations above about 70% of one machine |
| 3. A cluster with client-side hashing | Consistent hashing, a ring in a config service, short timeouts | A machine failure overloads the database, or ring changes cause visible hit-rate dips |
| 4. A hardened cluster | Leases, gutter pool, near cache for hot keys, CDC invalidation, gradual resharding | Many teams and languages share it, or connections reach thousands per machine |
| 5. A cache platform | Proxy tier, per-team namespaces and quotas, hot-key detection in the proxy | More than one region needs the same data |
| 6. Several regions | One cluster per region; each region's CDC workers delete from its own cluster | None in this design |

At stage 6, invalidations must reach every region's cache. If each region's CDC workers read that region's database replica, deletes arrive after the data, everywhere. Sending deletes across regions straight from the writer is faster, but a delete can arrive before the replicated row, and a far reader refills the old value from a replica that has not caught up. [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) covers the wider problem.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| How much memory? | "500 GB, so five 100 GB machines" | Counts keys, metadata and slab waste, shows about 765 GB, and notes that small values can double the overhead |
| Why 95% and not 90%? | "Higher is better" | The miss rate doubles at 90%, and so does database load; the hit rate is a database capacity number |
| How do keys find machines? | "Hash mod N" | Consistent hashing with virtual nodes; compares client-side routing with a proxy tier, including connection counts and the 1 ms budget |
| What happens when you add a machine? | "Keys rebalance automatically" | Computes the moved fraction and the database load; adds weight gradually or fills from the old owner |
| Can the cache serve stale data forever? | "No, we delete on write" | Walks through the reader–writer race and fixes it with deletes, leases or versions, a CDC second delete and a TTL backstop |
| One key gets 50,000 reads a second | "Add more machines" | Explains why more machines do not help one key; near cache with its staleness cost, replicated copies, coalescing |
| A machine dies | "Clients rehash to the others" | Calculates the database spike; gutter pool, short timeouts, circuit breaker |
| The whole cluster restarts | Not considered | Rolling restarts, gradual traffic shift, warm from a peer, load shedding |

## How Hoist would do it

Hoist has no shared cache tier, and the reasons are in the code.

**Content is prerendered.** Lessons, projects, challenges and glossary pages are rendered at build time through `generateStaticParams` in route files such as `app/lessons/[track]/[lesson]/page.tsx`, and change only on deploy. The kind of data this case would put in a cluster, records read by thousands of people, Hoist turns into files before any learner arrives.

**Per-learner data is not shared between learners.** A cluster pays off when many readers read the same key. Hoist's dynamic data is progress, read only by its owner's devices, and read about as often as it is written. `applySync` in `lib/progress/server.ts` begins every sync with `loadProgress(db, userId)`, which reads the learner's completions, saved code, activity days, reveals, review cards and achievements, and then writes. Every signed-in page load asks for the full merged state, because `signInMerge` in `lib/progress/sync.ts` posts to `/api/progress/sync` with `full: true`, and `GET /api/progress` in `app/api/progress/route.ts` returns the same snapshot from `loadProgress`. A cached snapshot would be deleted after almost every read that filled it.

**The server already has a near cache, for data that changes only on deploy.** `getContentIndex` in `lib/progress/server-index.ts` builds the content index once and keeps it in a module variable, but only when `process.env.NODE_ENV === "production"`; in development it rebuilds on each call so edits show. `getContent` in `lib/content/loader.ts` does the same. It needs no TTL and no invalidation, because a deploy starts a new process.

**Hoist's real cache tier runs on each device.** The service worker rules in `lib/offline/caching.ts` play the part of this case's client library. `strategyFor` returns `bypass` for `/api/**`, for non-GET requests and for the other requests that may carry account state. It returns `swr` (stale-while-revalidate) for content-hashed files under `/_next/static/` in production, the sandbox runtime at `/sandbox/runtime.js`, and `/search-index.json`. The caches are bounded by `MAX_PAGES` (60) and `MAX_ASSETS` (1500), and `trimCache` in `lib/offline/sw.ts` evicts the entries `cache.keys()` lists first, which its comment says is insertion order. That is simpler than any policy in the eviction table, and enough for 60 pages belonging to one person. Every device is its own cache machine, sized by one learner's browsing, at no cost to Hoist.

**What would change that.** A cluster becomes worth discussing only after the Postgres move in [From one box to many](../08-system-design/02-from-one-box-to-many.md), once snapshot reads dominate. Using the scaled numbers in [Data at scale](../08-system-design/03-data-at-scale.md):

```text
Sync requests at 50 million registered learners:  about 14,600 a second at peak
Each one begins with loadProgress:                 14,600 full snapshot reads a second
Snapshot size (assumption: up to 100 KB):          14,600 × 100 KB ≈ 1.46 GB/s read from Postgres
```

Even then, the first fix is not a cache. Most syncs carry a few events about a few items, so `applySync` could read only the rows they touch. That removes most of the load and adds no system. A per-learner snapshot cache earns its place only when two numbers hold together: Postgres read CPU stays above about 60% at peak even after a read replica has been added (the same 60% that chapter's roadmap uses as the trigger for replicas), and each snapshot is read at least about five times per write. Then this case applies, with `progress:snapshot:{userId}:v1` as the key, CDC on `completions`, `saved_code`, `activity_days`, `review_cards` and the other per-learner tables as the second delete, and no near cache, because a learner who has just finished a lesson must not see it unfinished on the next page.

The trade-off for Hoist: **we chose no shared cache tier, keeping the device caches and the in-process content index, giving up faster snapshot reads at a scale Hoist has not reached, because every hot read is either content that is identical for everyone until the next deploy, or one learner's own data, which is written about as often as it is read.**

For the general design: **we chose client-side consistent hashing with leases, a gutter pool and a 1-second near cache for detected hot keys, giving up a single shared view of hot keys and up to 1 second of staleness on them, because a 1 ms p99 leaves no room for a proxy hop, and the database cannot survive the misses a dead machine or a stampede would send it.**

## Key takeaways

- Memory is more than the values: count keys, per-item metadata and slab waste. 500 GB of 1 KB values needs about 765 GB with headroom, and small values can double the overhead.
- The hit rate is a database capacity number. Going from 95% to 90% doubles the miss rate and the database load; a dead machine or an empty cluster multiplies it far more.
- Every ring change is a database load event. Use consistent hashing, add weight in small steps or fill from the old owner, and send deletes to both owners while clients disagree.
- Cache-aside lets a slow reader store a stale value after a delete. Writers delete, readers fill with a lease or a version, CDC deletes again, and a TTL bounds what is left.
- Plan for failures only fleets have: hot keys (near cache, replicated copies, coalescing), a dead machine (gutter pool, short timeouts) and a cold start (rolling restarts, gradual traffic, load shedding).

## Try it

Redo the estimates for a different product in under an hour. Assume 300,000 reads a second, 200 GB of values averaging 200 bytes, 30-byte keys, and a database that serves 20,000 reads a second. Show the arithmetic for total cache memory (same metadata, slab waste and 80% fill as above), machines for memory and for operations, database load at 95% and at 90% hit rate, and database load when one machine dies, with and without a gutter pool. Then write under 300 words on what dominates this design and whether 95% is a high enough target, ending with "we chose X, giving up Y, because Z". Label every number as given or assumed, and compare your sheet with the [capacity plan template](../templates/capacity-plan.md).

## Senior signals

- They turn "we need a cache" into numbers first: memory with overhead, machines, bandwidth per machine, and database load at the target hit rate and at a lower one.
- They treat every ring change, restart and namespace bump as a planned database load event, with a gradual ramp and the miss rate watched while it runs.
- They can draw the reader–writer race on a whiteboard, name the fix they would choose for this system, and say how stale the data can get in the worst case.

---

Next: [Case study: a leaderboard](05-leaderboard.md)
