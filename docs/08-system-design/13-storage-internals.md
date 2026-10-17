# Storage internals an engineer must know

> **Reading time:** 18 minutes
> **Prerequisites:** [Data at scale](03-data-at-scale.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md)
> **Summary:** What happens below the query: write-ahead logs and fsync, MVCC and bloat, compaction strategies, write stalls and object-store semantics, and which of them shape Hoist's storage choices.

## What happens after "committed"

When a database says a write is committed, it has made a promise. To choose a database well you need to know two things about that promise: where the bytes are at that moment, and what work the database has scheduled for later. The first decides what a crash loses. The second decides your latency weeks after launch, when the background work starts to fall behind.

[Data at scale](03-data-at-scale.md) compared B-trees, which update fixed-size pages in place, with LSM trees, which append to a log and a memtable and merge files later by compaction, and measured both by read, write and space amplification using a 100-byte `completions` row. This chapter does not define those terms again. It goes one level down: the log and the disk, old row versions, merge strategies, background debt, and the object store beside the database.

Hoist is the example throughout. It runs on SQLite through `better-sqlite3` 13.0.3, which bundles SQLite 3.53.4 (see `node_modules/better-sqlite3/package.json` and the `SQLITE_VERSION` line in `node_modules/better-sqlite3/deps/sqlite3/sqlite3.c`). [From one box to many](02-from-one-box-to-many.md) plans a move to Postgres, so both engines appear below. For a book-length treatment, read *Database Internals* by Alex Petrov.

## The durability path

A **durable** write is one that survives a crash. Which crash, though? The Node.js process can crash while the operating system keeps running, the operating system can crash, or the power can go. A write can pass the first test and fail the third.

Four mechanisms decide the result.

- **Write-ahead log (WAL).** Before changing its main data file, a database appends a description of the change to a separate log, and replays the log on restart if it crashed halfway. Appending is cheap: one place, in order.
- **OS page cache.** When a program calls `write()`, the operating system usually copies the bytes into its own memory, returns at once, and writes them to disk later. A process crash cannot lose those bytes; a power cut can.
- **fsync.** A system call that pushes a file's cached bytes to the device and waits until the device says they are stored. It is what makes a write survive a power cut, and it is slow: from tens of microseconds on a drive with power-loss protection to several milliseconds on cheap hardware.
- **Checkpoint.** A point at which every change in the log so far is in the main data file, so older log entries are no longer needed for recovery and their space can be reused.

### Where a write can be, and what each crash loses

Follow one commit through these steps.

| Stage | Where the bytes are | Process crash | Operating system crash or power cut |
|---|---|---|---|
| 1. Before commit | The database's own memory | Lost, and the caller never heard "committed" | Lost, same |
| 2. Log appended with `write()` | OS page cache | Safe | May be lost, even if the caller already heard "committed" |
| 3. Log fsynced | The device | Safe | Safe |
| 4. Data page changed in memory | Database or OS cache; the log already has it | Safe, replayed from the log | Safe if stage 3 happened |
| 5. Checkpoint written and fsynced | The main data file | Safe | Safe; the log up to here can be reused |

The dangerous row is stage 2. If the database answers "committed" before stage 3, a power cut can lose a write the application already acknowledged. That can be a sound design choice, but it must be a choice, not an accident.

### Group commit

If every commit waits for its own fsync, fsync speed caps your commit rate. At an assumed 1 ms per fsync, one writer commits at most 1,000 transactions a second. **Group commit** lets transactions that finish at about the same time share one fsync: append all their log records, fsync once, answer all of them. If 20 commits share each fsync, the cap becomes 20,000 a second. Postgres does this for concurrent sessions. SQLite has a single writer, so each commit that asks for an fsync pays for its own. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) measured about 0.6 ms of fsync per commit on a scratch file (750 ms at FULL against 145 ms at NORMAL for 1,000 inserts; both settings are explained next).

### What Hoist's SQLite actually does

`openDb` in `lib/db/client.ts` runs two pragmas, `journal_mode = WAL` and `foreign_keys = ON`. It never sets `synchronous`, the setting that decides when SQLite calls fsync, so a default applies, and it is not SQLite's usual one. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) named the result; this section traces where it comes from and what it costs.

The SQLite source sets `SQLITE_DEFAULT_SYNCHRONOUS` to 2 (FULL, an fsync at every commit) unless the build overrides it. This build overrides the WAL case: `node_modules/better-sqlite3/deps/defines.gypi` contains `SQLITE_DEFAULT_WAL_SYNCHRONOUS=1`. When SQLite reads a database header that says WAL mode, it moves any connection that has not set `synchronous` itself to that default. A scratch run confirmed it: a connection to a new file reported `2`, then `1` (NORMAL) once it had switched to WAL and run its first statement, and a second connection to the same file reported `1` from the start.

In WAL mode at NORMAL, a commit writes its pages to the `-wal` file with `write()` and returns. It does not fsync. SQLite calls fsync on the `-wal` file just before each checkpoint, and on the main file after the checkpoint. Map that to the table:

- **Process crash:** nothing committed is lost. The bytes were in the page cache.
- **Power cut or operating system crash:** commits since the last WAL fsync may roll back. The database is not corrupted. Each record in the WAL carries a checksum and the last record of each commit is marked, so on restart SQLite discards any incomplete or damaged tail and keeps a consistent earlier state.

How much is "commits since the last fsync"? The window is measured in pages, not seconds, because checkpoints happen every 1,000 pages by default (`SQLITE_DEFAULT_WAL_AUTOCHECKPOINT` in the same source; the scratch run reported `wal_autocheckpoint` as 1000). At the peak of about 300 sync requests a second from [Approaching a system design](01-approaching-a-design.md), and assuming about 6 pages per sync commit, 1,000 pages fill in about half a second. At 3 a.m., with one sync a minute, they could take hours. A power cut in a quiet period can lose more time's worth of commits than one at peak. In practice the operating system also writes cached pages back on its own, within about 30 seconds on a default Linux setup, so the usual loss is smaller; but nothing guarantees that, and only an fsync makes the promise.

This matters for Hoist because after a successful sync the device deletes the events the server confirmed (`lib/progress/sync.ts`), so a commit lost to a power cut is lost for good. [Data at scale](03-data-at-scale.md) found the same gap for replica failover and proposed an occasional full snapshot from each device, which closes this one too.

### The -wal file and checkpoints

In WAL mode a SQLite database is three files. `hoist.db` is the main file. `hoist.db-wal` holds **frames**: each is one whole 4,096-byte page plus a 24-byte header, so 4,120 bytes, appended in commit order after a 32-byte file header. `hoist.db-shm` is a small shared-memory index that lets readers find the newest copy of a page in the WAL without scanning it.

A reader in WAL mode takes a **snapshot**: it records how far the WAL reached when its transaction started and ignores later frames, which is how readers and the single writer avoid blocking each other. That sets a rule for checkpoints: a checkpoint cannot copy frames past the point an active reader relies on, and cannot restart the WAL from the beginning while a reader might still need its early frames.

So a long-running reader makes the WAL grow. In a scratch test, a table took 5,000 one-page updates while a second connection held a read transaction open. The `-wal` file reached 20,612,392 bytes, five times the roughly 4.1 MB plateau it keeps when checkpoints can run. After the reader finished, the file stayed at 20.6 MB: SQLite reuses the WAL from the start after a checkpoint but does not shrink it, because the default `journal_size_limit` is -1, no limit. Only `PRAGMA wal_checkpoint(TRUNCATE)` brought it back to zero.

Hoist has one connection per process, and `better-sqlite3` runs each statement to completion, so a request cannot hold a snapshot open for long. Long readers would come from outside the request path: a hand-run query in the `sqlite3` shell, a backup from a second connection, or a second process on the same machine, which [From one box to many](02-from-one-box-to-many.md) allows.

## Versions of a row: MVCC, vacuum and bloat

**Multi-version concurrency control (MVCC)** means a database keeps more than one version of a row at once, so that a reader can see the version that was current when its transaction started while a writer creates a newer one. Postgres and SQLite both give readers snapshots, but they keep the old versions in different places, and that changes what you pay.

### Postgres: dead tuples and vacuum

In Postgres, a row version on disk is called a **tuple**. An `UPDATE` never changes a tuple in place. It writes a complete new tuple and marks the old one with the id of the transaction that replaced it. Once no running transaction could still need the old tuple, it is a **dead tuple**: it takes up space, but nothing will ever read it again.

**Vacuum** finds dead tuples and marks their space free for future rows of the same table. Postgres runs it automatically (**autovacuum**) when a table's dead tuples pass a threshold, by default 50 rows plus 20% of the table. Ordinary vacuum rarely returns space to the operating system; the file keeps its size and fills its holes over time. `VACUUM FULL` rewrites the table compactly but locks it against reads and writes while it runs. **Bloat** is the space taken by dead tuples and empty holes; it makes every scan read more pages and every cached page hold fewer live rows.

Two more Postgres details matter for Hoist.

- **TOAST.** When a row is larger than about 2 KB, Postgres compresses its large values and, if they are still too big, moves them to a side table in chunks. Updating a large JSON value leaves the old chunks dead, so the side table bloats too and is vacuumed separately.
- **Heap-only tuple (HOT) updates.** If an update changes no indexed column and the new version fits on the same 8 KB page, Postgres skips updating the indexes. Leaving free space on each page, through the table's **fillfactor** setting, makes this more likely.

One long-running transaction stops vacuum from removing any tuple it might still need to see. This is the same rule as the SQLite reader that pins the WAL: an old snapshot pins old data, whatever the engine.

### SQLite: one writer, snapshot readers

SQLite keeps no row versions inside its tables. The single writer changes pages, the changed pages go to the WAL as new frames, and a reader with an older snapshot reads the older copy of a page. Old versions live in the WAL until a checkpoint, so there are no dead tuples to vacuum. Pages a row no longer needs go on a free list and are reused. SQLite's cost appears as WAL bytes instead. A row larger than a page spills into **overflow pages**, a chain of extra pages holding the rest of the value, and a change rewrites every page it touches.

### Worked estimate: rewriting saved_code whole

`saved_code.files` is a JSON column (`files: text("files", { mode: "json" })` in `lib/db/schema.ts`). When a sync changes a saved-code row, `saveProgressDiff` in `lib/progress/server.ts` finds the changed rows with `changed()` and calls `writeCode`, which runs an insert with `onConflictDoUpdate` whose `set` includes the whole `files` object. A one-character edit to one file rewrites every file in the row. `lib/progress/limits.ts` caps a row at 50 files (`MAX_FILES`) of 200,000 characters each (`MAX_FILE_CHARS`), so the worst case is about 10 million characters.

Here is what that costs at chapter 1's scale of 1 million registered learners.

| Step | Arithmetic | Result |
|---|---|---|
| Sync requests a day | From chapter 1 | 8,400,000 |
| Share that change a saved-code row | Assumption | 50% |
| Saved-code rewrites a day | 8,400,000 × 0.5 | 4,200,000 |
| Average saved-code row | Assumption, in line with chapter 1's 6 KB average sync body | 5 KB |
| Postgres: dead bytes a day before compression | 4,200,000 × 5 KB | 21 GB |
| Postgres: with an assumed 2:1 compression of large values | 21 GB ÷ 2 | about 10 GB |
| Whole database | From chapter 1 | 100 GB |
| SQLite: WAL frames per rewrite of a 5 KB row | Measured in a scratch file | 4 frames, 16,480 bytes |
| SQLite: WAL bytes a day | 4,200,000 × 16,480 bytes | about 69 GB |
| SQLite: WAL bytes per byte changed, one-character edit | 16,480 ÷ 1 | about 16,000 |

Every input marked "assumption" is a guess to replace with a measurement. The point survives any reasonable guess: on Postgres, Hoist would leave dead bytes equal to 10 to 20% of its whole database every day, and on SQLite it would write about 70% of it to the WAL, almost all of it code that did not change. In Postgres that load lands on vacuum. With 2 million saved-code rows (assumed: two per registered learner), the default threshold waits for about 400,000 dead rows, roughly 2 GB, before autovacuum starts.

The scratch runs gave more numbers. A 1 KB row cost one frame per edit; a 50 KB row cost 15 frames, 61,800 bytes. An edit that kept the length the same cost one frame even for a 200 KB row, because SQLite then rewrites only the overflow pages whose bytes changed. Real edits change length, so do not plan on that.

Three responses follow, in order of cost: give `saved_code` its own lower autovacuum threshold, a per-table setting in Postgres; alert on its dead tuples; and stop rewriting unchanged bodies, which the object store section prices.

## Compaction strategies

An LSM store has the opposite problem. It never rewrites in place, so its debt is overlapping files full of stale values, and compaction pays it. How it pays decides the amplifications.

### Leveled

Level 0 holds freshly flushed files, which may overlap. Each level below holds non-overlapping files and is a fixed multiple larger than the one above; that multiple is the **fan-out**. When a level grows past its limit, the engine merges one of its files into the files of the next level that cover the same key range.

Take a fan-out of 10 and four levels below level 0: L1 at 256 MB, L2 at 2.56 GB, L3 at 25.6 GB and L4 at 256 GB. The next level is 10 times larger over the same key range, so moving one file down merges it with about 10 files' worth of data, and each byte moved down causes about 10 bytes to be written.

| Write | Bytes written per byte the application wrote |
|---|---|
| Append to the log | 1 |
| Flush the memtable to L0 | 1 |
| Merge L0 into L1 | about 1 to 2 |
| L1 to L2, L2 to L3, L3 to L4, about 10 each | about 30 |
| Total | about 33 |

Real engines often beat this upper bound, because many values are overwritten or deleted before they reach the bottom. The payoff is space and reads. L4 holds 256 ÷ (256 + 25.6 + 2.56 + 0.256), about 90% of the data, so stale copies in the upper levels add at most about 11%: space amplification near 1.1. A read checks at most one file per level, plus the level 0 files.

### Size-tiered

Files are grouped by size. When enough files of a similar size exist, say 4, they merge into one file about 4 times larger. Each byte is rewritten once per tier it climbs.

With 64 MB flushes and 256 GB of data, there are 256 GB ÷ 64 MB = 4,096 flush-sized units, and 4,096 = 4⁶, so data climbs about 6 tiers. Write amplification is about 1 for the log, 1 for the flush and 6 for the tiers: about 8, a quarter of the leveled figure.

The price is space and reads. Merging the four largest files needs room for the new file while the old ones exist, so the disk must briefly hold up to about twice the live data. The same key can sit in several tiers, and reads may check many overlapping files, leaning on Bloom filters.

### Time-window

For data that arrives in time order and expires, such as metrics kept for 30 days, files are grouped into time windows, say one per day. Inside the current window, files merge size-tiered; a closed window is merged once and never touched again; an expired window's file is deleted whole, with no per-row deletes. It breaks when data arrives late or old rows are updated: those writes land in today's window, and the old window cannot be dropped until everything it holds has expired. [Metrics and monitoring](../09-system-design-case-studies/18-metrics-and-monitoring.md) is its natural home.

| | Leveled | Size-tiered | Time-window |
|---|---|---|---|
| Write amplification, examples above | About 33 at most | About 8 | Low; each window settles once |
| Space amplification | About 1.1 | Up to about 2, more with duplicates | Low, if data expires on schedule |
| Read amplification | Low: one file per level | Higher: overlapping files | Low for recent time ranges |
| Suits | Read-heavy key lookups, frequent updates | Write-heavy loads with spare disk | Time series with fixed retention |
| Hurts | Sustained very high write rates | Disks near full; point reads | Late data, updates to old rows |

### Tombstones

An LSM store cannot delete a value inside a file it never changes. It writes a **tombstone** instead, a marker saying "this key is deleted as of now", and reads that meet it treat the key as absent. The tombstone must survive until compaction has merged it with every older file that might hold the key, usually until it reaches the bottom level; otherwise the old value reappears. Replicated stores also keep tombstones for a grace period, so a replica that missed the delete does not copy the value back ([Consensus and replication in practice](14-consensus-and-replication-in-practice.md) covers why replicas disagree).

This is why queue-shaped tables hurt on an LSM store. Picture a jobs table where producers insert 500 jobs a second, workers delete each job when done, and each worker asks for "the 10 oldest jobs". Every finished job leaves a tombstone at the front of the key range. If tombstones survive an hour, the front of the queue holds 500 × 3,600 = 1,800,000 of them, and every "10 oldest" read steps over all of them before it finds a live job. Reads slow down as throughput rises. Use a store built for queues, as [Asynchronous work](05-asynchronous-work.md) discusses, or a B-tree table, where a delete removes the row.

Hoist's `code_deletions` table in `lib/db/schema.ts` is an application-level tombstone: one small row per deleted piece of code, so a merge from an offline device does not bring the code back. That is a deliberate, small record in a B-tree, not a storage engine's hidden debt.

## Background debt and write stalls

Every engine above accepts a write quickly by promising work for later: checkpoints in all of them, vacuum in Postgres, compaction in LSM stores. Call that promised work **background debt**. While the background keeps up, you never see it. When writes arrive faster than it can work, the debt grows, and the engine eventually protects itself by slowing your writes. That slowdown is a **write stall**, and it shows up first in p99 latency, the time within which 99% of requests finish.

What falling behind looks like, by engine:

- **LSM stores.** Level 0 files pile up, so each read checks more files. Past a configured file count the engine delays each write; past a higher one it stops accepting writes until compaction catches up. Latency jumps from milliseconds to seconds with no error to explain it.
- **Postgres.** If vacuum falls behind, bloat grows and latency drifts up over weeks. Worse, transaction ids are 32 bits, so vacuum must mark old rows "frozen" before the ids wrap around. If a forgotten open transaction holds that back long enough, Postgres forces an aggressive vacuum and, in the extreme, refuses writes until it is done. Checkpoints cause spikes too: they write many changed pages at once, and the first change to each page after a checkpoint puts a full copy of the page in the WAL.
- **SQLite.** The automatic checkpoint runs inside the commit that pushes the WAL past 1,000 pages, on that same connection. In Hoist, `better-sqlite3` is synchronous, so the checkpoint runs on the Node.js event loop inside one sync request while every other request waits.

### Worked estimate: the checkpoint inside a request

| Step | Arithmetic | Result |
|---|---|---|
| Peak sync requests | From chapter 1 | 300 a second |
| WAL frames per sync commit | Assumption: 4 for a saved-code row, 2 for the other tables | 6 |
| Frames a second at peak | 300 × 6 | 1,800 |
| Automatic checkpoints a second | 1,800 ÷ 1,000 | about 2 |
| Requests that run a checkpoint | 1 in (1,000 ÷ 6) | about 1 in 170, or 0.6% |
| Cost of one checkpoint | Assumption: up to 4 MB of pages and two fsyncs | about 10 ms |

About 0.6% of requests pay an extra 10 ms, and so do the requests queued behind them on the event loop. Normal sync work is about 2 ms, so the median stays put while p99 moves from a few milliseconds to over 10. Nothing is broken, which is why this is easy to miss.

The fix is to move checkpoints off the request path: turn off automatic checkpoints on the request connection, and run them on a timer from a worker thread with its own connection. A `PASSIVE` checkpoint copies what it can without blocking the writer; a `TRUNCATE` checkpoint in a quiet hour also shrinks the file.

*Illustrative sketch, not code from the repository.*

```ts
// checkpoint-worker.ts, started with new Worker(...) from the server process.
import Database from "better-sqlite3";
import { DB_PATH } from "@/lib/db/client";

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

setInterval(() => {
  // One row: busy flag, frames in the WAL, frames copied back to the main file.
  const [r] = db.pragma("wal_checkpoint(PASSIVE)") as { log: number; checkpointed: number }[];
  if (r && r.log > 50_000) console.warn("WAL backlog", r); // a metric, not a log line, in real code
}, 1_000);

// And in openDb, on the request connection: sqlite.pragma("wal_autocheckpoint = 0");
```

This design creates its own risk: if the worker stops, nothing checkpoints and the WAL grows without limit. Watch the WAL size, not just the worker.

### What to monitor

| Signal | Engine | What it tells you |
|---|---|---|
| Size of the `-wal` file | SQLite | Should stay near its plateau; growth means a long reader or a stopped checkpoint |
| Checkpoint duration and frames left behind | SQLite, Postgres | Whether background writes keep pace with incoming writes |
| fsync latency on the data disk | All | Whether the disk itself has slowed; everything else depends on it |
| Dead tuples and last autovacuum time per table (`pg_stat_user_tables`) | Postgres | Whether vacuum keeps up on hot tables such as `saved_code` |
| Age of the oldest open transaction (`pg_stat_activity`) | Postgres | The usual reason vacuum cannot clean up |
| Transaction id age (`datfrozenxid` in `pg_database`) | Postgres | Distance to forced freezing |
| Level 0 file count, bytes awaiting compaction, stall time | LSM stores | Compaction debt, before it becomes a stall |
| p99 latency per endpoint | All | Where users feel any of the above |

Put the latency next to the debt signals on the same dashboard. A p99 rise that lines up with checkpoint or compaction activity points at the cause in seconds. [Observability](../04-systems/06-observability.md) covers the metrics themselves, and [Observability at scale](22-observability-at-scale.md) covers alerting on them.

## Object stores

An **object store** holds named blobs of bytes, called objects, in flat namespaces called buckets, served over HTTP. It suits large values written whole and rarely changed. Its rules differ from a file system's:

- **Whole-object writes.** A put replaces the entire object. There is no in-place update and no append; to add a line to a log object you rewrite all of it. Reads, by contrast, can ask for a byte range.
- **Listing is slow and paged.** Listing names under a prefix returns one page at a time, typically up to about a thousand names. Never use it as an index; keep the names you need in your database.
- **Pricing has two parts.** You pay per gigabyte stored per month and per request, and usually for bytes sent out of the provider's network.
- **Multipart upload.** A large object can be uploaded in parts of several megabytes, each retried on its own, then joined by a final call. Parts of an unfinished upload are stored and billed until you abort it.
- **Storage classes and lifecycle rules.** Colder classes cost less per gigabyte but charge per retrieval and often bill a minimum storage period. A **lifecycle rule** is a policy the store applies itself: move objects to a colder class, delete them, or abort unfinished uploads after so many days.
- **Content-addressed names.** Naming an object by a hash of its bytes, such as SHA-256, means an unchanged body keeps its name and is not uploaded again, retries are safe, and readers can verify the bytes. The cost is that deletion must know whether anything still refers to the name.

### Worked estimate: one object per saved file

Why does [Data at scale](03-data-at-scale.md) propose moving only bodies above 64 KB? Suppose instead that every saved file became its own object. Use round assumed prices, not any provider's list price: $5 per million puts and $0.02 per gigabyte-month.

| Design | Puts a day | Puts a month (× 30) | Request cost a month |
|---|---|---|---|
| Every file in a changed row put again, 3 files a row (assumption) | 4,200,000 × 3 = 12,600,000 | 378,000,000 | $1,890 |
| Content-addressed, only the changed file put | 4,200,000 | 126,000,000 | $630 |
| Only bodies above 64 KB; assume 1% of rewrites change one | 42,000 | 1,260,000 | about $6 |

Storage for all of Hoist's saved code, generously 100 GB, costs about 100 × $0.02 = $2 a month, so in the first design requests cost almost a thousand times the storage. Each put also adds a round trip, assumed at tens of milliseconds, to a sync that takes about 2 ms, and one more thing that can fail. Small values belong in the database; large, rarely changed bodies belong in the object store, where one put saves rewriting a large row on every edit.

Two rules make the split safe. Upload the body before committing the row that names it; a crash in between then leaves an unreferenced object, never a row pointing at nothing. And put each learner's bodies under their own prefix, such as `code/<user_id>/<sha256>`, rather than sharing identical bodies across learners. You lose a little deduplication, but account deletion becomes "delete this prefix", and nobody can learn whether another learner has the same code. [Privacy, compliance and the data lifecycle](26-privacy-compliance-and-data-lifecycle.md) covers deletion that reaches every copy.

## Rows and columns, briefly

Everything above stores data by row, which suits `loadProgress` in `lib/progress/server.ts`: it reads all of one learner's rows. A **column store** keeps each column together instead, which suits "average XP per lesson across all learners": it reads two columns of every row and compresses runs of similar values well, but handles single-row updates poorly. Keep Hoist's request path row-shaped, and copy data into a column store through a pipeline if analysis is ever needed; see [Data pipelines and analytics](20-data-pipelines-and-analytics.md).

## What I would choose for Hoist

1. **Stay on B-tree relational storage.** SQLite now, Postgres when [From one box to many](02-from-one-box-to-many.md) says so. Every sync is a read, a merge and a multi-table transaction for one learner, and every server read is a range scan on a key starting with `user_id`. B-trees are good at exactly that.
2. **Reject an LSM store for progress.** Its strength is a sustained flood of small writes. Hoist's writes are modest in number, dominated by large rewrites, and need transactions across tables. Compaction would rewrite those 5 KB rows again at each level, and code deletions and account deletions would add tombstones to carry.
3. **Keep WAL, and write the durability choice down.** Set `synchronous` explicitly in `openDb`, to NORMAL with a comment, so the choice is visible in `lib/db/client.ts` rather than inherited from a build flag. Pair it with the occasional full snapshot from devices.
4. **Schedule checkpoints.** Run them from a worker connection on a timer, truncate in a quiet hour, and alert when the `-wal` file grows past a few times its normal size.
5. **Watch saved_code.** Track WAL bytes per sync now. After the move to Postgres, give `saved_code` its own autovacuum threshold, alert on its dead tuples, and time out transactions left open and idle.
6. **Move only large bodies.** Bodies above 64 KB go to object storage under `code/<user_id>/<sha256>`, uploaded before the row commits. A sweeper tags objects that no row has referred to for a grace period, and a lifecycle rule deletes tagged objects after 30 days and aborts unfinished multipart uploads after one day.

The trade-off: one database engine plus one simple bucket, a small and stated power-cut risk, and a little operational work for checkpoints and vacuum. In return Hoist avoids a second engine whose compaction and tombstones the team would have to learn under pressure.

## Key takeaways

- "Committed" means different things in different engines; find out whether the commit waited for an fsync, and check the real default, as Hoist's build flag `SQLITE_DEFAULT_WAL_SYNCHRONOUS=1` shows.
- Any old snapshot pins old data: a long reader grows SQLite's WAL, and a long transaction blocks Postgres vacuum.
- Rewriting a large value whole is an expensive habit; Hoist's `saved_code` rewrite turns a one-character edit into about 16,000 bytes of WAL.
- Compaction strategy trades write, space and read amplification against each other; work the numbers for your fan-out and data size, and keep queue-shaped data off LSM stores because of tombstones.
- Object stores charge per request as well as per byte, so keep small values in the database and move only large, rarely changed bodies, under content-addressed names with a lifecycle rule.

## Try it

In a temporary folder, never in `data/`, write a short Node.js script that opens a new database file with `better-sqlite3`, sets `journal_mode = WAL` and `wal_autocheckpoint = 0` (so the WAL keeps every frame), creates a table shaped like `saved_code` in `lib/db/schema.ts`, and inserts one row whose `files` JSON holds two files totalling about 5 KB. Run `PRAGMA wal_checkpoint(TRUNCATE)` and record the sizes of the main and `-wal` files. Update the row 10,000 times, each time inserting or removing one character in the middle of a file. Record both sizes again, then after `PRAGMA wal_checkpoint(TRUNCATE)`, then after `VACUUM`. Report WAL bytes per update and per byte changed, and check the WAL size is a whole number of 4,120-byte frames plus a 32-byte header. If time remains, repeat with 1 KB and 50 KB rows, and once with same-length edits, and explain the differences. Allow about 45 minutes for the main task; the extra runs are optional.

## Senior signals

- They ask what a database has promised at the moment it says "committed", and read the actual setting and build flags rather than the general default in the documentation.
- They estimate the bytes written per byte changed for the hottest write in the system, and change the data layout when the ratio is in the thousands.
- They put background debt (WAL size, dead tuples, compaction backlog) on the same dashboard as p99 latency, so a stall is explained the moment it appears.

---

Next: [Consensus and replication in practice](14-consensus-and-replication-in-practice.md)
