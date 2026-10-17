# Case study: a file sync service

> **Reading time:** 26 minutes
> **Prerequisites:** [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Case study: a distributed key-value store](03-key-value-store.md)
> **Summary:** Keep folders identical across a person's devices: chunked, content-addressed uploads, a metadata journal with cursors, change notification, conflicts, deletes and restores.

A **file sync service** keeps one folder identical on every device a person owns. You save a file on your laptop, and a few seconds later the same bytes are on your phone and your desktop. You delete it on the phone, and it disappears from the laptop too, but you can still get it back for a while.

The argument of this chapter is that a file sync service is two very different systems joined by a protocol. One is a **metadata journal**: a small, strongly consistent record of which files exist, which version of each is current, and what changed in what order. The other is a **blob store**: a huge, simple store of opaque bytes that never change once written. Most of the hard design is in neither store. It is in the protocol between a client and the journal: how a client says what it has, learns what it lacks, and commits a change without losing someone else's.

Every number below that does not cite a source is an **assumption**. Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

- **One folder, many devices.** Each person has a root folder that appears on every device they sign in on. A change made on one device appears on the others within 10 seconds at the 95th percentile when all are online.
- **Offline edits.** A device that is offline keeps working, and its changes upload when it reconnects.
- **Files of any type, up to 10 GB.** The service treats file contents as opaque bytes. It does not understand documents, images or databases.
- **No silent loss.** If two devices change the same file at the same time, both versions survive.
- **Deletes are reversible for 30 days.** A deleted file, and every earlier version of a changed file, can be restored within that window.
- **Resumable.** An interrupted upload or download continues from where it stopped, not from the start.
- **Shared folders.** A folder can be shared with other people, and it appears inside each member's root folder.

Non-goals remove whole problems:

- **No merging of file contents.** Two people editing one spreadsheet at once get two files, not a merged one. Live co-editing is [Case study: a collaborative editor](15-collaborative-editor.md).
- **One region.** Placing data near users on several continents is [Exercise 18](../07-practice/18-design-sync-across-regions.md) and [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md).
- **No search inside files, no previews, no end-to-end encryption.** Each is a real feature with its own design, and each changes what the server can see.

## Estimates

The inputs: 50 million users with 3 devices each, 500 TB stored, files up to 10 GB, and 2% of files changing on a given day. To count files you need a mean size; assume 250 KB, because most files are small documents and photos while a few large ones pull the mean up.

```text
Files and changes
  Files:                  500 TB ÷ 250 KB                                = 2 × 10^9 files (40 per user)
  Changes a day:          2 × 10^9 × 2%                                  = 4 × 10^7
  Average rate:           4 × 10^7 ÷ 86,400 s                            ≈ 460 a second
  Peak (× 3):                                                            ≈ 1,400 commits a second

Upload bandwidth, whole file
  Bytes changed a day:    500 TB × 2% (changed files are typical size)   = 10 TB
  Average:                10 TB ÷ 86,400 s                               ≈ 116 MB/s ≈ 0.93 Gbit/s
  Peak (× 3):                                                            ≈ 2.8 Gbit/s

Upload bandwidth, 4 MB chunks
  Bytes in files under 4 MB:  30% (assumption) → re-sent whole either way = 3 TB a day
  Bytes in files over 4 MB:   70% → 7 TB whole-file
  An edit to a large file:    2 chunks of a 200 MB mean file → 8 ÷ 200    = 4% of its bytes
  Large-file bytes sent:      7 TB × 4%                                  = 0.28 TB
  Total:                      3 + 0.28                                   ≈ 3.3 TB a day (about 3 × less)

Deduplication at 25% (assumption: copies across folders and shared files)
  Upload after dedup:     3.3 TB × 0.75                                  ≈ 2.5 TB a day ≈ 0.23 Gbit/s
  Physical storage:       500 TB × 0.75                                  = 375 TB of unique chunks
  Raw disk, erasure code 1.5×:   375 × 1.5                               ≈ 560 TB (750 TB without dedup)

One person, one 10 GB file, a 20 Mbit/s home uplink (assumption)
  Whole file:             10,000 MB × 8 ÷ 20 Mbit/s                      = 4,000 s ≈ 67 minutes
  One 4 MB chunk:         4 MB × 8 ÷ 20 Mbit/s                           = 1.6 s

Journal
  Entries:                1,400 a second at peak (a rename may write 2)
  File version rows:      2 × 10^9 live + 4 × 10^7 a day × 30 days kept  ≈ 3.2 × 10^9
  Bytes per row:          path, ids, sizes, a chunk list (a 200 MB file = 50 hashes × 32 B) ≈ 500 B mean
  Metadata total:         3.2 × 10^9 × 500 B                             ≈ 1.6 TB (0.3% of the bytes)

Notification connections
  Devices:                50 × 10^6 × 3                                  = 1.5 × 10^8
  Online at peak:         30% (assumption)                               = 4.5 × 10^7 waiting connections
  Servers:                4.5 × 10^7 ÷ 100,000 per server (assumption; measure) = 450
  Renewals, 60 s long-poll:  4.5 × 10^7 ÷ 60                             = 750,000 requests a second
  Real wake-ups:          1,400 commits × 2 other devices                ≈ 2,800 a second
```

Four results shape the design. First, the two halves differ by a factor of about 300: 1.6 TB of metadata against 500 TB of bytes. The metadata fits on a few database shards that can afford transactions; the bytes go to a store built only for size and durability. That store uses **erasure coding**: it splits data into pieces plus extra parity pieces, so it survives lost disks at 1.5 times the raw size instead of 3 times for three full copies.

Second, chunking saves only about three times in aggregate, because most changed files are small and go whole either way. Its real value is per person: one 10 GB file goes from over an hour to under two seconds. Fleet totals alone would miss the user who needs it most.

Third, 1,400 commits a second is easy for a sharded database. The journal is small in throughput as well as size.

Fourth, the busiest tier by request count does nothing useful most of the time: 750,000 renewals a second keep devices waiting, while only 2,800 a second carry news. That ratio decides the notification design.

## API

*Illustrative sketch of the API.* All calls are authenticated, and every path is relative to a **namespace**: a tree of files with its own journal. A person's root folder is one namespace; each shared folder is another.

```text
POST /uploads/begin     { namespace, path, size, chunkHashes: [h1, h2, ...] }
                        → { uploadId, missing: [h2, h7] }        the server already has the rest
PUT  /chunks/<hash>     body: the chunk bytes (up to 16 MB)      → 201; 200 if already stored
POST /files/commit      { namespace, path, parentRev, chunkHashes, size, uploadId }
                        → { rev, seq }                           | 409 { conflict, latestRev }
GET  /changes?cursor=<c>&limit=1000
                        → { entries: [...], cursor: <c2>, hasMore } | 410 { reset: true }
GET  /longpoll?cursor=<c>&timeout=60
                        → { changes: true | false, backoff?: seconds }
GET  /chunks/<hash>     → the chunk bytes
POST /files/restore     { namespace, path, rev }                → { rev, seq }
```

Three details matter. Chunks are named by their content, so uploading one twice is harmless. A commit names the version it was based on (`parentRev`), so the server can tell an edit from a conflict. And the cursor is **opaque**: only the server knows what is inside, so it can change the contents later without changing clients.

## High-level design

```text
 device                                    servers
 ┌────────────────────────────┐
 │ watcher: OS file events    │  begin, commit, changes   ┌──────────────────────┐
 │ local index (SQLite):      │ ────────────────────────> │ metadata service     │
 │   path → rev, chunk hashes │ <──────────────────────── │  per-namespace       │
 │ chunker: split + hash      │                           │  journal, versions,  │
 │ chunk cache                │                           │  sharded by namespace│
 │ sync engine                │                           └──────────┬───────────┘
 └──────┬──────────────┬──────┘                                      │ "namespace 42 is now at seq 9,031"
        │              │ long-poll (cursor)           ┌──────────────▼───────────┐
        │              └────────────────────────────> │ notification service     │
        │                                             │ holds waiting requests   │
        │ PUT / GET /chunks/<hash>                    └──────────────────────────┘
        └───────────────────────────────────────────> ┌──────────────────────────┐
                                                      │ blob store: hash → bytes │
                                                      │ immutable, erasure-coded │
                                                      └──────────────────────────┘
```

A save on the laptop flows through it like this:

1. The **watcher** gets an event from the operating system that `report.docx` changed. It waits for the file to stop changing, because many programs write a file in several steps.
2. The **chunker** splits the file and hashes each chunk. The sync engine compares the hashes with the **local index**, its record of what it last synced, and sees which chunks are new.
3. It calls `begin`, uploads only the chunks the server says are missing, then calls `commit` with the full chunk list and the revision it started from.
4. The metadata service checks that every chunk exists, then in one transaction writes a new file version and appends an entry to the namespace's journal with the next sequence number. It then publishes "namespace 42 is at 9,031".
5. The **notification service** answers every waiting long-poll for namespace 42 whose cursor is behind 9,031.
6. The phone wakes, asks for changes since its cursor, gets the new entry, downloads the missing chunks, and replaces the file.

## Data model

*Illustrative sketch, not code from the repository.*

```ts
type Namespace = { id: bigint; ownerId: string; latestSeq: bigint };

type FileVersion = {
  namespaceId: bigint;
  rev: bigint;               // unique version id within the namespace
  fileId: bigint;            // stable identity that survives renames
  path: string;              // normalised key plus the original spelling
  size: number;
  chunkHashes: Uint8Array[]; // 32-byte SHA-256 per chunk, in order
  createdAt: number;         // server time
  deleted: boolean;          // true for a delete marker
  deviceId: string;          // which device committed it, for the conflict copy's name
};

type JournalEntry = {
  namespaceId: bigint;
  seq: bigint;               // rises by 1 per change in this namespace, no gaps
  path: string;
  rev: bigint;               // the FileVersion this entry points to
};

type Chunk = { hash: Uint8Array; size: number; touchedAt: number }; // last upload or commit
```

| Table | Key | Lives in | Notes |
|---|---|---|---|
| `namespaces` | id | Metadata shard | Holds `latestSeq`; one row per root or shared folder |
| `file_versions` | (namespace, rev) | Same shard as its namespace | Every version for 30 days, then pruned |
| `latest` | (namespace, path) | Same shard | The current rev for each path; what a listing reads |
| `journal` | (namespace, seq) | Same shard | Append-only; compacted, see below |
| `chunks` | hash | Its own sharded table | Global, because deduplication crosses namespaces |
| blobs | hash | Blob store | The bytes; never overwritten |

Everything about one namespace lives on one shard. A commit's transaction therefore runs in one database, and the sequence number has one writer. The one thing that crosses shards is the chunk table, which is why garbage collection gets its own deep dive.

## Deep dive: chunking and content addressing

A **chunk** is a piece of a file, and **content addressing** means naming each chunk by a hash of its bytes, such as SHA-256. The name then proves the content: anyone holding the bytes can recompute the name, and two identical chunks always get the same name. Three useful properties follow. The client can ask "which of these do you already have?" and send only the rest. A retried upload of the same chunk is harmless, because it writes the same bytes under the same name. And identical chunks in different files, or in different people's folders, are stored once.

### Fixed-size or content-defined boundaries

The simplest chunker cuts every 4 MB. Take a 10 GB file: 2,500 chunks. Change 100 bytes in the middle, and one chunk changes. Now insert 100 bytes at the start. Every byte after the insert moves 100 places, so every chunk boundary now falls on different content, every hash changes, and the client uploads all 10 GB again.

A **content-defined chunker** chooses boundaries from the content itself. It slides a small window, say 48 bytes, along the file and computes a **rolling hash**: a hash that can be updated in constant time as the window moves one byte. After a minimum chunk size of 2 MB, it cuts wherever the low 21 bits of that hash are all zero. The chance at any position is 1 in 2^21, so a cut comes on average about 2 MB after the minimum, and chunks average about 4 MB. A maximum of 16 MB stops unlucky content from making one enormous chunk.

Now insert 100 bytes at the start again. Each cut point depends only on the 48 bytes before it, so within a chunk or two the cuts land on the same content as before, and from there every chunk keeps its hash. The upload is one or two chunks, a few megabytes, instead of 10 GB. The technique was described for networked file systems by Athicha Muthitacharoen, Benjie Chen and David Mazières in "A Low-bandwidth Network File System", and a rolling hash is also at the heart of Andrew Tridgell's rsync.

| | Fixed 4 MB | Content-defined, about 4 MB mean |
|---|---|---|
| Edit in place | 1 chunk changes | 1 chunk changes |
| Insert at the start of a 10 GB file | All 2,500 change | 1 or 2 change |
| Client CPU | One hash per chunk | A rolling hash over every byte, plus the chunk hash |
| Chunk sizes | Equal, easy to schedule | Varied, between 2 MB and 16 MB |
| Deduplication across files | Only if data is aligned the same way | Finds shared runs at any offset |

The extra CPU is a fast rolling hash, cheap next to SHA-256 over the same bytes, so the choice is content-defined. Files under the minimum size are one chunk, which is why the estimate sends small files whole: for a 30 KB document there is nothing to save.

### Upload only what is missing

`begin` sends the full list of hashes and gets back the ones the server lacks. With 25% deduplication, a quarter of chunks are never sent. Across users, though, this answer leaks information. If anyone can ask "do you have the chunk with hash H?", they can learn whether someone else stored a known file, such as a leaked document. Two safer options:

- **Deduplicate per user for the "missing" answer.** The server answers from the chunks this person's namespaces already reference. Bandwidth savings shrink to one person's duplicates; storage can still be shared quietly after upload.
- **Ask for proof of possession.** Before treating a chunk as present, the server asks the client for a hash of the bytes at a random offset, which only a real holder can compute.

Choose per-user answers to start. The privacy cost of the global answer is hard to explain to users, and the bandwidth saving is the smaller part of the 25%.

### Never trust the client's hash

When a chunk arrives, the blob store recomputes its hash and rejects the upload if it does not match the name. Without that check, one client could upload garbage under the hash of a popular file, and with global deduplication, every later owner of that file would get the garbage. The same check runs on download: the client hashes what it receives before it writes a byte to the person's folder. Each file version also records its total size, and a commit fails if the chunk sizes do not add up to it.

### Resumable uploads

Content addressing makes resuming almost free. On reconnect the client calls `begin` again with the same hash list, gets a shorter `missing` list, and continues. A 4 MB chunk that failed halfway is sent again whole; at 20 Mbit/s that is 1.6 seconds, so byte offsets inside a chunk are not worth the bookkeeping.

## Deep dive: the metadata journal and cursors

### One journal per namespace

Every change to a namespace (a new file, a new version, a rename or a delete) appends one entry to that namespace's **journal** with the next **sequence number** (`seq`): 1, 2, 3, with no gaps. The journal is the namespace's history in the order the server accepted it, and it is the only order that matters. Device clocks never decide anything here.

A commit runs as one transaction on the namespace's shard. *Illustrative sketch.*

```text
before BEGIN, on the chunk shards:
  require every hash in chunkHashes to exist, verified; set its touchedAt = now  → else 400 missing
BEGIN
  latest = SELECT rev FROM latest WHERE namespace = n AND path = p FOR UPDATE
  if latest != parentRev                                                       → ROLLBACK, 409 conflict
  rev = new version id
  INSERT file_versions (n, rev, fileId, p, size, chunkHashes, deviceId, now)
  seq = UPDATE namespaces SET latestSeq = latestSeq + 1 WHERE id = n RETURNING latestSeq
  INSERT journal (n, seq, p, rev)
  UPSERT latest (n, p) = rev
COMMIT
publish (n, seq) to the notification service
```

The commit is **atomic over the chunk list**: either the new version, with all its chunks, becomes current, or nothing does. No device ever sees half a file. The `parentRev` check is a **compare-and-set**: write only if the current value is still the one I read. It turns "two devices saved at once" from a silent overwrite into an explicit conflict, which the next deep dive handles. The publish happens after the commit and may be lost; that is fine, as you will see.

### Cursors

A device asks "what changed since N?". The answer is every journal entry with `seq > N`, oldest first, up to a page limit, plus a new cursor and `hasMore`. The device applies the page, saves the new cursor in its local index in the same local transaction, and asks again until `hasMore` is false. If the device crashes between applying and saving, it asks again from the old cursor and applies some entries twice. That is harmless as long as applying an entry is **idempotent**: "make path P be rev R" can run twice with the same result. "Add 1 to a counter" could not.

A person's view is several namespaces: their root and every shared folder mounted inside it. The opaque cursor is really a small map, such as `{ root: 9031, shared-77: 412 }`, encoded by the server. When the person joins a new shared folder, the server adds an entry for it, and the device fills that folder with one full listing, the same path a reset takes (below).

### Keeping the journal small

The journal grows by 4 × 10^7 entries a day, and most old entries are superseded: if `notes.txt` changed 30 times, only the last change matters to a device that missed all 30. So the server **compacts**: entries older than, say, 30 days are dropped, because the `latest` table already holds the current state. A cursor older than that gets `410 reset`, and the device lists the whole namespace from `latest` and reconciles it against its local index, path by path. A reset is slow for a large folder, but correct, and rare if devices check in monthly.

### Waking the client

The cursor makes the protocol correct; notification only makes it fast. A device could poll `/changes` every 10 seconds, but 4.5 × 10^7 devices online at peak, each asking every 10 seconds, is 4.5 million mostly empty requests a second, each one touching a metadata shard. Instead the device opens a **long-poll**: a request the server holds open until something changes or a timeout passes. The notification service keeps, in memory, a map from namespace to waiting requests. When the metadata service publishes "namespace 42 is at 9,031", it answers each waiting request on 42 whose cursor is lower. The device then calls `/changes` on the metadata service.

| | Polling every 10 s | Long-poll, 60 s timeout | Push over a held connection |
|---|---|---|---|
| Delay to learn of a change | 5 s on average | Under 1 s | Under 1 s |
| Requests a second at 4.5 × 10^7 online | 4.5 × 10^6, all to metadata | 7.5 × 10^5, to notification only | Heartbeats only; at one per 5 minutes, 1.5 × 10^5 |
| Works through restrictive proxies | Yes | Yes | Usually; some proxies cut long-lived connections |
| Server state | None | One waiting request per device | One connection per device |

The notification service holds no durable state. If it restarts, devices reconnect with their cursors, and any change they missed is still in the journal. If a publish is lost, a device learns of the change at its next timeout: a delay, not a loss. That is the point of the design: correctness lives in the journal and the cursor, so the busiest tier can be the least careful. Start with long-poll, because it is plain HTTP and fits on a few hundred servers. Move to push when renewals are measured to dominate the cost. [Real-time systems](../08-system-design/17-real-time-systems.md) compares these transports in depth, and [Case study: a chat system](07-chat-system.md) uses the same cursor pattern with much higher wake-up rates.

## Deep dive: conflicts

### Three trees on every device

The client keeps three views of each namespace: the **local tree** on disk, the **remote tree** the journal describes, and the **synced tree** in its local index, which is the state both sides last agreed on. Comparing all three is what lets it tell who changed what.

| Local vs synced | Remote vs synced | Action |
|---|---|---|
| Same | Same | Nothing |
| Changed | Same | Upload, commit with `parentRev` = synced rev |
| Same | Changed | Download, replace, update synced |
| Changed | Changed, same content hash | Nothing to move; update synced |
| Changed | Changed, different content | Conflict |
| Deleted | Changed | Keep the remote version; the delete is dropped |
| Changed | Deleted | Re-upload the local version as a new file at the same path |

With only local and remote, a difference could mean "I edited" or "they edited", and the client would guess from timestamps. The synced tree removes the guess, like the common base in a three-way merge in version control.

The last two rows follow one rule: when a delete races an edit, the edit wins. An edit is new work, and a delete of a version the person has not seen is not an informed choice. Restoring a deleted file is easy; recovering an edit nobody kept is not.

### The conflicted copy

The service treats contents as opaque, so it cannot merge two versions of a spreadsheet or a photo. Say the laptop and the desktop both edit `budget.xlsx` offline. The desktop reconnects first and commits rev 18 with `parentRev` 17. The laptop then commits with `parentRev` 17 and gets `409`, because the latest is now 18. The laptop:

1. Downloads rev 18 and puts it at `budget.xlsx`.
2. Saves its own edit as `budget (conflicted copy, Laptop, 2026-10-16).xlsx`, and commits that as a new file.
3. Shows the person a notice naming both files.

Which side keeps the original name? The version the server accepted first, rev 18, for three reasons. Other devices may already have downloaded it, so renaming it would send a change to every device. The decision follows the journal's order, which every device agrees on, not clocks, which they do not. And only the losing device has its version, so it can create the copy without another round of coordination. The cost is that the person at the laptop sees their file replaced and must open the copy: a surprise, but not a loss, and the notice makes it visible.

Folders add cases of their own. A folder deleted on one device while another added a file inside it: the add wins, and the folder is recreated. A file renamed on one device while edited on another: if the rename carries the file's stable `fileId`, the edit follows it. If identity were only the path, both versions would survive under different names, which is why stable file ids are worth the extra column.

## Deep dive: deletes, restores and garbage collection

### Deletes are versions

A delete is a commit like any other. It appends a journal entry and writes a version marked `deleted`, so other devices learn of it through their cursors and remove their copies. The general idea of a deletion record that outlives the data is taught in [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md). What is different here is that the delete is an entry in an ordered journal, not a timestamp to compare. A device that missed it does not compare clocks to learn that it happened. It reads entry 9,032 and acts.

### Restore never rewrites history

Every version stays in `file_versions` for 30 days. Restoring rev 14 does not move the `latest` pointer back. It commits a new version, rev 22, with rev 14's chunk list and a new journal entry, and devices download it like any other change. Rewriting history would break every cursor that had already passed it. Restoring a folder to "how it was on Tuesday" repeats this for each path.

### Collecting unreferenced chunks

After 30 days, old versions are pruned. Their chunks may be referenced by nothing, or still used by a later version or another person's folder. Deleting a chunk that is still referenced destroys data the service promised to keep, so this is the most dangerous code in the system.

**Reference counting.** Each chunk row counts the versions that reference it: increment on commit, decrement on prune, delete at zero. It frees space promptly but is fragile. The chunk table is sharded by hash, while a commit runs on the namespace's shard, so each increment is a write to another shard outside the commit's transaction. A crash between the two leaves the count wrong: too high leaks space forever; too low deletes live data.

**Mark and sweep.** A batch job reads every live version on every shard and marks each referenced hash (the mark phase), then lists every stored chunk and deletes those not marked (the sweep). It keeps no counters in step, and it also finds chunks uploaded but never committed. The cost is a full scan: about 2 × 10^9 hashes × 32 bytes ≈ 64 GB of marks, which a batch job can sort and merge against the chunk list in a few hours ([Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md)).

Mark and sweep has one dangerous race. The mark phase starts at 09:00. A client uploads chunk C at 10:00 and has not committed yet. The mark phase never saw C referenced, so the sweep deletes it. At 10:05 the client commits a version that points at a chunk that no longer exists. Two rules close the gap:

- **A grace period.** The sweep never deletes a chunk whose `touchedAt` is later than 7 days before the mark phase began, which includes every chunk touched since it began. Uploads that stay uncommitted for longer than that are abandoned anyway.
- **Commit rechecks and touches.** Just before its transaction, the commit checks that each chunk exists and sets its `touchedAt` to now, as in the sketch above. An old chunk reused by a new version is then protected until a later mark phase sees that version, and a chunk already lost fails the commit, so the client re-uploads instead of creating a version that points at nothing. For this to hold, the sweep removes each chunk row with a conditional delete on that same `touchedAt` cutoff, so a touch and a delete on one chunk cannot interleave: either the delete runs first and the commit's check fails, or the touch runs first and the delete skips the chunk.

| | Reference counting | Mark and sweep |
|---|---|---|
| Frees space | At once | After the next run, plus the grace period |
| Effect of a crash or a bug | Counts drift; may delete live data | The next run corrects it |
| Cross-shard write on every commit | Yes | No |
| Finds abandoned uploads | No, needs a separate job | Yes |
| Cost | Small, on every commit | A full scan per run |

Choose mark and sweep with a grace period, plus one more layer of safety: the sweep moves blobs to a trash area kept for 14 days before they are erased. A bug in the mark phase then costs a restore, not a loss. With 375 TB of unique chunks, holding a few days of extra garbage is a small price next to deleting one live chunk.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Upload interrupted | Some chunks stored, no commit | `begin` again returns a shorter `missing` list; uncommitted chunks expire through the grace period |
| Client crashes mid-download | A partly written file | Write to a temporary file, verify each chunk's hash, then rename into place; update the synced tree only after the rename |
| Metadata shard down | Its namespaces cannot commit or list | Chunk uploads continue; commits wait on the device; other shards are unaffected; fail over to a replica ([Consensus and replication in practice](../08-system-design/14-consensus-and-replication-in-practice.md)) |
| Notification service restarts | 4.5 × 10^7 devices reconnect | Reconnect with backoff and jitter; the journal has every change, so nothing is lost ([Resilience patterns](../08-system-design/09-resilience-patterns.md)) |
| Lost publish | One device learns late | The long-poll timeout bounds the delay at 60 s |
| Cursor older than compaction | `410 reset` | Full listing and reconcile against the local index; never delete a local file missing from the listing until it has been compared with the synced tree |
| Corrupt or forged chunk | Wrong bytes under a hash | The blob store recomputes the hash on write; the client verifies on read |
| Wrong clock on a device | Nothing | Order comes from `seq`; device time appears only in the conflict copy's name |
| Garbage collector marks too little | Live chunks swept | Trash area for 14 days; commit rechecks chunk existence; alert when sweep volume jumps |
| Huge shared folder (a busy team) | One namespace's shard is hot | Rate-limit commits per namespace; move that namespace to its own shard |
| A program rewrites a file every second | Endless versions and uploads | Wait for the file to settle; cap versions per file per hour; skip known temporary files |

## Evolution over time

1. **Whole files and a version table.** Upload whole files to object storage, keep a `latest` table and a journal in one database, and poll. This is enough while files are small and users are few, and it already gets conflicts and deletes right, which is the hard part.
2. **Chunks and content addressing.** Add them when large files or slow uplinks show up in support tickets. The 10 GB example is the trigger: the fleet total barely moves, but those users cannot work without it.
3. **Long-poll notification.** Add it when polling load on the metadata database is measured, not before. The notification tier holds no durable state and can be added without changing the journal.
4. **Shard metadata by namespace.** When one database can no longer take the commit rate or the 1.6 TB, split by namespace. Nothing in the protocol changes, because cursors are opaque ([Data at scale](../08-system-design/03-data-at-scale.md)).
5. **Deduplication across users and hardened garbage collection.** The storage saving becomes worth the privacy and collection complexity only at hundreds of terabytes.
6. **More regions.** Out of scope here; see [Exercise 18](../07-practice/18-design-sync-across-regions.md).

## What an interviewer probes

| Probe | Weak answer | Strong answer |
|---|---|---|
| "Why not store files in the database?" | "Files are too big" | The size split in numbers, 1.6 TB of metadata against 500 TB of bytes; transactions where they are needed and cheap, durable storage where they are not |
| "A 10 GB file gets 100 bytes inserted at the start. What is uploaded?" | "Only the changed chunk" | With fixed chunks, all 2,500; with content-defined chunks, one or two; why the rolling hash makes that true |
| "How does the phone find out about the change?" | "We push a notification" | Journal and cursor for correctness, long-poll as a hint, what happens when a publish is lost, and the 750,000 renewals a second |
| "Two devices edit offline. What happens?" | "Last write wins" | The `parentRev` compare-and-set, the conflicted copy, why the first commit keeps the name, and the three-tree table |
| "How do you delete chunks safely?" | "Reference counts" | Why counts drift across shards, mark and sweep, the uncommitted-upload race and its grace period, and a trash area |
| "Is deduplication free?" | "It saves 25%" | It leaks whether someone has a file; per-user answers or proof of possession; and it makes garbage collection global |

## How Hoist would do it

Hoist already runs a small file sync system: a learner's saved code. Each project, exercise, challenge or playground snippet is one row in the `saved_code` table in `lib/db/schema.ts`, keyed by `user_id`, `scope` and `scope_id`, with the files in a JSON column `files`, a per-file `file_updated_at` map, and an `updated_at` time. `getCode` and `putCode` in `lib/progress/server.ts` read and write it behind `GET` and `PUT` on `app/api/code/[scope]/[id]/route.ts`, and the same rows also travel as `code` events through the sync queue (`lib/progress/sync-schema.ts`). Mapped onto this chapter:

| File sync service | Hoist saved code |
|---|---|
| Namespace | One learner's account; each `saved_code` row is a small folder of files |
| Chunks and blob store | None: each file's whole text is inside the row's `files` JSON |
| Commit with `parentRev` | `putCode` merges the upload into the stored row per file; no base revision is sent |
| Conflict rule | Per file, the newer `fileUpdatedAt` wins; on a tie, the longer text, then the greater text (`fileWins` in `lib/progress/merge.ts`) |
| Journal and cursor | None: a full pull (`full: true`) on page load in `lib/progress/sync.ts`, and a `GET` when a workspace opens |
| Notification | None: changes arrive at the next page load or workspace open |
| Deletes | Tombstones in `code_deletions`, kept for `CODE_DELETION_TTL_MS` (90 days) |
| Limits | `MAX_FILES` 50 and `MAX_FILE_CHARS` 200,000 in `lib/progress/limits.ts`; the `PUT` body is capped at 4 MiB in the route |

The client mirrors the watcher and the local index. `lib/workspace/use-saved-files.ts` saves to the device store `AUTOSAVE_DELAY_MS` (300 ms) after the last change, and the sync queue flushes one second after that (`SYNC_DEBOUNCE_MS` in `lib/progress/sync.ts`). When a workspace opens, `lib/progress/latest-code.ts` fetches the server copy and merges it per file with the device copy, waiting at most `SERVER_CODE_TIMEOUT_MS` (4,000 ms) before showing the device copy alone. A deletion follows the rule recorded under "App review" in `DECISIONS.md`: a copy survives only if its `updatedAt` is later than the deletion, so a copy saved at exactly the deletion time counts as deleted.

Whole-file, latest-wins with tombstones is the right design for this data. A typical Hoist file is a few kilobytes of JavaScript, far below a 2 MB minimum chunk, so every edit would be one chunk, the whole file, and the chunked protocol would cost three round trips (`begin`, `put`, `commit`) where Hoist needs one `PUT`. Even the largest record the limits allow, 50 × 200,000 = 10 million characters, is bounded and rare. A journal with cursors would replace a full pull that is already small. And the same file edited on two devices at once is rare for one learner, which is why Hoist accepts losing the older edit within one file. [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) covers server-assigned revisions and recovered copies if that changes, and moving to one row per file is [Exercise 14](../07-practice/14-expand-migrate-contract.md).

The first thing that would change is the content. If learners could upload images or data files of several megabytes, those bytes should leave the database for object storage, keyed by content hash, with the `files` map holding a reference such as `{ hash, size, type }`. Uploads would split into `begin`, `put` and `commit`, so a 20 MB dataset never passes through a JSON body with a 4 MiB cap, and the 90-day tombstones would gain a partner: a mark-and-sweep job for blobs no saved row references. Text files could stay exactly as they are.

For the service in this case study, we chose content-defined chunks of about 4 MB, per-namespace journals with opaque cursors, long-poll notification and mark-and-sweep collection, giving up the simplicity of whole-file uploads and prompt space reclaim, because large files on slow links are unusable without chunks, and a garbage collector that corrects itself is worth a few days of extra storage. For Hoist, we chose to keep whole-file, latest-wins per file with 90-day tombstones, giving up conflicted copies and incremental upload, because the files are a few kilobytes of text that one learner rarely edits in two places at once.

## Key takeaways

- A file sync service is two systems: a small, strongly consistent metadata journal and a large, simple blob store about 300 times bigger. Design them separately and spend your care on the protocol between client and journal.
- Content addressing makes uploads idempotent, resumable and deduplicated; content-defined chunk boundaries stop an insert at the start of a 10 GB file from re-sending all of it.
- A per-namespace journal with gap-free sequence numbers and opaque cursors is the source of correctness; notification is only a hint, so a lost wake-up costs time, never data.
- Commit with a compare-and-set on the base revision, keep three trees on the client, and turn a true conflict into a conflicted copy, with the first committed version keeping the name.
- Deletes and restores are new journal entries, never rewritten history, and chunk collection uses mark and sweep with a grace period and a trash area, because deleting a live chunk is the one bug you cannot undo.

## Try it

Change one input and redo the design in under an hour. Pick one: 90% of stored bytes are in files over 4 MB that are edited in place (a design team with large project files), or 10 devices per person instead of 3, or a shared folder with 20,000 members. Redo the estimates with the arithmetic shown: upload bandwidth with whole files and with chunks, journal entries a second, and waiting connections and renewals a second. Then write under 300 words on which deep dive changes the most and why, ending with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They split the problem by size and consistency before drawing boxes, and they show the split with numbers: terabytes of metadata that need transactions, hundreds of terabytes of bytes that do not.
- They put correctness in one place, the journal and its cursor, and design everything else, notifications included, so that it is allowed to fail.
- They treat deletion as the dangerous path: edits beat deletes, restores add history instead of rewriting it, and chunk collection has a grace period and a way back.

---

Next: [Case study: a video streaming service](11-video-streaming-service.md)
