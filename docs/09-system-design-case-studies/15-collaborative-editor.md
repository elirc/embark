# Case study: a collaborative editor

> **Reading time:** 26 minutes
> **Prerequisites:** [Four worked case studies](../08-system-design/12-case-studies.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Case study: a chat system](07-chat-system.md)
> **Summary:** A shared document editor at scale, going past the playground case: operational transformation and CRDT internals, op logs and snapshots, undo, cursors across edits, and documents with a thousand viewers.

A **collaborative editor** lets several people change one document at once, each typing into their own copy, and shows every copy the same text a moment later. [Case 3 in Four worked case studies](../08-system-design/12-case-studies.md#case-3-a-collaborative-playground) designed a small one for Hoist's playground. It introduced **operational transformation (OT)** and **CRDTs** (conflict-free replicated data types) with a short example and a comparison table, and chose a CRDT library. Read it first; this case does not repeat its example, its table or its room routing.

This case starts where Case 3 stops. What does each algorithm look like inside? You will rarely write one, but you will debug, size and choose one, and all three need a picture of the mechanism. And what changes with ten million documents, a year of history, people who edit on a plane and sync the next day, and a document that a thousand people watch while twenty edit it?

The argument is that the merge algorithm is the part you buy, and the system around it is the part you build. The library makes copies converge. It does not decide where a document lives, how history is stored and trimmed, who may edit, or how one change reaches a thousand screens.

## Requirements and non-goals

Functional requirements:

- **Rich text**: paragraphs, headings, lists, bold, italic, links, and comments anchored to a range.
- Up to 50 people edit one document at once and see each other's cursors and selections.
- Up to 1,000 **viewers** watch one document live without editing.
- **History**: list past versions, open any of them read-only, and restore one. A restore is a new change; it erases nothing.
- **Undo** reverts your own recent changes, not other people's.
- **Offline edits**: keep editing with no network for up to a day, and merge on return.
- Roles per document: owner, editor, commenter, viewer, and share links with a role.

Non-functional requirements:

- A keystroke appears on the author's screen at once, with no network wait.
- An edit reaches other editors within 200 ms at the 95th percentile in the same region, and viewers within 1 second.
- Once the server acknowledges an edit, it is never lost.
- Every copy that has received the same set of edits shows the same document. This is **convergence**, the property every other choice must protect.
- Any document opens in under 1 second at the 95th percentile, however long its history.

Non-goals: spreadsheets and drawings, which need their own data structures; peer-to-peer editing with no server (the first deep dive explains why); search across documents ([Search systems](../08-system-design/18-search-systems.md)); and end-to-end encryption, for a reason close to the one [the chat case](07-chat-system.md#requirements-and-non-goals) gives: a server that cannot read the document cannot build snapshots or compact history itself.

## Estimates

| Input | Value | Source |
|---|---|---|
| Documents | 10 million | Assumption |
| Documents edited on a given day | 1 million | Assumption |
| Editors per edited document a day | 2 | Assumption |
| Active editing time per editor a day | 30 minutes | Assumption |
| Operations per active editor | 200 a minute | Assumption; roughly one per keystroke |
| Peak to average | 3 to 1 | Assumption |
| Stored size of one operation | 40 bytes | Assumption: ids, position, content, author, time |
| Typical document text | 20 KB | Assumption |
| CRDT snapshot size | 3 times the text | Assumption; measure with your library |
| Memory per open document | 1 MB | Assumption; measure with your library |
| Operations one owner server applies | 50,000 a second | Assumption; measure with a load test |

An **operation** (op) is one edit as the system records it: "insert this text here" or "delete this range".

```text
Editing time a day:     1,000,000 documents × 2 editors × 30 minutes      = 60,000,000 editor-minutes
Operations a day:       60,000,000 × 200                                  = 12,000,000,000
Average rate:           12,000,000,000 ÷ 86,400                           ≈ 139,000 a second
Peak rate:              139,000 × 3                                       ≈ 420,000 a second
Editors typing at once: 60,000,000 ÷ 1,440 minutes ≈ 42,000; peak × 3    ≈ 125,000
Per editor:             200 ÷ 60                                          ≈ 3.3 operations a second

Op log, one document:   2 × 30 × 200 = 12,000 operations × 40 bytes       = 480 KB a day
                        (24 times the 20 KB of text it produces)
Op log, all documents:  12,000,000,000 × 40 bytes                         = 480 GB a day
A year, 3 copies:       480 GB × 365 × 3                                  ≈ 525 TB

Snapshot every 2,000 operations:  12,000 ÷ 2,000                          = 6 per edited document a day
Snapshot writes:        1,000,000 × 6 = 6,000,000 a day ÷ 86,400          ≈ 70 a second
Snapshot size:          20 KB × 3                                         = 60 KB
Snapshot bytes:         6,000,000 × 60 KB                                 = 360 GB a day written
Latest snapshot of all: 10,000,000 × 60 KB                                = 600 GB
Opening a document:     one 60 KB snapshot + at most 2,000 × 40 bytes     ≈ 140 KB read, ≤ 2,000 ops replayed

Owner servers:          420,000 ÷ 50,000                                  ≈ 9; 18 to survive a zone loss and a deploy
Documents open at peak: 125,000 editors ÷ 2                               ≈ 62,500
Memory for them:        62,500 × 1 MB                                     ≈ 62 GB, about 3.5 GB on each of 18 servers
```

Now the popular document: 20 people typing at once and 1,000 viewers.

```text
Operations in:          20 × 3.3                                          ≈ 67 a second
Recipients:             1,000 viewers + 19 other editors                  = 1,019
Sent one by one:        67 × 1,019 ≈ 68,000 messages a second × 100 bytes ≈ 6.8 MB/s
Cursors, unthrottled:   20 editors × 5 a second × 1,000 viewers           = 100,000 messages a second
                        × 50 bytes                                        = 5 MB/s
Total, unbatched:       ≈ 168,000 messages and 11.8 MB/s ≈ 94 Mbit/s, for one document

Viewers batched every 200 ms, cursors to them capped at 1 a second per editor:
Frames to viewers:      5 a second × 1,000                                = 5,000 a second
One frame:              13 ops × 40 bytes + 4 cursors × 20 bytes + 60 bytes framing ≈ 660 bytes
Bytes to viewers:       5,000 × 660 bytes                                 ≈ 3.3 MB/s ≈ 26 Mbit/s
1,000 viewers joining:  1,000 × 60 KB snapshot                            = 60 MB, ideally from a cache, not the owner
```

Read these before designing. The total rate is large, but it is spread across about 62,500 open documents, and the busiest sees 67 operations a second: as in chat, nothing orders 420,000 things, only a few things in each of many places. Storage is dominated by history, not text, so keeping every keystroke forever is a cost decision. And the popular document is a fan-out problem, not a merge problem. Batching cuts its messages by more than 30 times and its bytes by more than 3 times, and the message count is what costs CPU, because each message pays for framing, encryption and a system call.

## API

*Illustrative sketch of the protocol; no Hoist code implements it.* Messages on the editing socket carry `v: 1`, as in Case 3.

```text
client → owner   hello    { docId, clientId, stateVector, pending: [...] }  on every connect
client → owner   ops      { docId, clientId, batchId, ops: [...] }          editors only
owner  → client  ack      { batchId, seq }                                  stored durably
owner  → client  remote   { seq, author, ops: [...] }                       another editor's batch
both ways        cursor   { clientId, anchor, head }                        never stored
owner  → client  role     { role }                                          sent when permissions change

viewer → relay   watch    { docId, fromSeq }                                receive-only socket
relay  → viewer  frame    { fromSeq, toSeq, ops: [...], cursors: [...] }    every 200 ms

GET  /v1/docs/{id}/snapshot                       → 200 { seq, state }   cacheable by (id, seq)
GET  /v1/docs/{id}/ops?after=81200&limit=2000     → 200 { ops, more }
GET  /v1/docs/{id}/versions?before=81200&limit=50 → 200 { versions: [{ seq, authors, time, label }] }
GET  /v1/docs/{id}/versions/{seq}                 → 200 { state }        read-only
POST /v1/docs/{id}/restore   { seq }              → 200 { newSeq }       a new change, not a rewrite
```

`clientId` names one copy of the document, such as one browser tab. `seq` is the server's order for the log, used for history and catch-up, not for correctness. `stateVector`, defined in the data model, tells the owner what this copy has already seen, so a reconnect sends only what is missing.

## High-level design

```text
 editors (≤ 50) ─── WebSocket ──┐                         ┌───────────────────────────┐
                                ├── load balancer ──────► │ document directory        │ docId → owner, lease, token
                                │   (routes by docId)     └───────────────────────────┘
                                ▼
                     ┌───────────────────────────────┐    append batch   ┌──────────────────────────┐
                     │ document server (owner)       │ ────────────────► │ op log                   │
                     │ holds the document in memory  │                   │ partition: docId, by seq │
                     │ checks role on join and op    │ ──── snapshot ──► ├──────────────────────────┤
                     │ assigns seq, merges, acks     │                   │ snapshot store (objects) │
                     │ batches for viewers           │                   └──────────────────────────┘
                     └───────────────┬───────────────┘                               ▲
                                     │ one frame per batch                           │ snapshot on join
                                     ▼                                               │ (through a cache)
                     ┌───────────────────────────────┐                               │
                     │ pub/sub channel per document  │                               │
                     └───────┬───────────────┬───────┘                               │
                             ▼               ▼                                       │
                        relay 1 ...     relay 10   (broadcast tier) ─────────────────┘
                             │               │
                        100 viewers     100 viewers
```

1. An editor's socket reaches the **owner**, the one document server that holds this document in memory, found through the directory.
2. The owner checks the editor's role, applies the batch, assigns the next `seq`, appends the batch to the **op log**, and only then sends `ack`.
3. It forwards the batch to the other editors at once, and adds it to a 200 ms frame for viewers, published once to a **pub/sub channel** for the document ([Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md#pubsub-versus-log-based-streaming) compares pub/sub with logs). Each relay with viewers of that document copies the frame to them.
4. Every 2,000 operations, or after a minute of quiet, the owner writes a **snapshot**, the whole state at one `seq`, to an object store. Newcomers load it through a cache, then ask for operations after its `seq`.

## Data model

| Store | Key | Contents | Why |
|---|---|---|---|
| `documents` | doc_id | title, owner, created_at, head_seq, latest_snapshot_seq | Metadata; `head_seq` is the newest log position |
| `op_log` | partition: doc_id; sort: seq | client_id, batch_id, author_id, ops (encoded), server_time | Catch-up, history and recovery read one partition in order |
| `snapshots` | (doc_id, seq) | object store key, size, library format version, kind (rolling or kept) | Fast opening and time travel |
| `client_versions` | (doc_id, client_id) | user_id, acked_seq, state vector, last_seen_at | Decides when tombstones may be removed, and who must reload |
| `permissions` | (doc_id, principal) | role, granted_by, version | Checked on join; the version tells the owner its cache is stale |
| `versions` | (doc_id, seq) | label, authors, time range | Named and automatic versions shown in the history list |

A **replica** is any copy of the document that can accept edits: each browser tab and the owner. A **state vector** maps each client id to the highest operation counter seen from that client, for example `{ tab-7f: 1204, tab-c2: 388 }`. Two replicas compare state vectors to learn exactly what the other is missing. `client_versions` is keyed by client, not user, because one person with three tabs is three replicas.

## Deep dive: operational transformation inside

OT keeps operations as positions. When two operations were made against the same version, a **transform function** rewrites one so it applies after the other. Plain text with two kinds of operation has four pairs.

*Illustrative sketch, not code from the repository or any library.*

```ts
type Op =
  | { kind: "ins"; pos: number; text: string; client: string }
  | { kind: "del"; pos: number; len: number; client: string };

// Rewrite `a` so it applies after `b`, when both were made against the same text.
// Returns a list because one delete can split into two.
function transform(a: Op, b: Op): Op[] {
  if (a.kind === "ins" && b.kind === "ins") {
    // Same position: a fixed tie-break by client id, so both sides agree.
    const bFirst = b.pos < a.pos || (b.pos === a.pos && b.client < a.client);
    return [bFirst ? { ...a, pos: a.pos + b.text.length } : a];
  }
  if (a.kind === "ins" && b.kind === "del") {
    if (a.pos <= b.pos) return [a];
    if (a.pos >= b.pos + b.len) return [{ ...a, pos: a.pos - b.len }];
    return [{ ...a, pos: b.pos }]; // inside the deleted range: land where the range was
  }
  if (a.kind === "del" && b.kind === "ins") {
    if (b.pos >= a.pos + a.len) return [a];
    if (b.pos <= a.pos) return [{ ...a, pos: a.pos + b.text.length }];
    // b inserted inside the range a deletes: delete around it, keep b's text.
    const before = b.pos - a.pos;
    return [
      { ...a, len: before },
      { ...a, pos: a.pos + b.text.length, len: a.len - before },
    ];
  }
  // Two deletes: remove from a whatever b already removed.
  const aEnd = a.pos + a.len;
  const bEnd = b.pos + b.len;
  if (aEnd <= b.pos) return [a];
  if (a.pos >= bEnd) return [{ ...a, pos: a.pos - b.len }];
  const overlap = Math.min(aEnd, bEnd) - Math.max(a.pos, b.pos);
  const len = a.len - overlap;
  return len === 0 ? [] : [{ ...a, pos: Math.min(a.pos, b.pos), len }];
}
```

Check the trickiest pair by hand. The text is `0123456789`. Ana inserts `X` at position 5; at the same moment Ben deletes `3456`, four characters from position 3. Ben's delete first gives `012789`, and Ana's insert, which fell inside the deleted range, lands at 3: `012X789`. Ana's insert first gives `01234X56789`, and Ben's delete splits in two, `34` at position 3 then `56` at position 4: again `012X789`. Both orders converge, and Ana's text survives Ben's delete.

Rich text multiplies this. Formatting ("make positions 10 to 18 bold"), splitting and joining paragraphs are three more kinds, and each kind must be transformed against every other in both directions: five kinds give 25 ordered pairs, each with edge cases.

### The server orders, clients transform

The practical design comes from *High-latency, low-bandwidth windowing in the Jupiter collaboration system* by Nichols, Curtis, Dixon and Lamping. One server puts every operation in a single order. Each operation names the server version it was made against; the server transforms it past everything accepted since, numbers it and broadcasts it. Each client keeps its unacknowledged operations in a pending list. When a remote operation arrives, the client transforms it past the pending ones before applying it, and transforms the pending ones past it.

So only two operations that share a starting point are ever transformed, along one path the server chose. The transform needs one property, the one the example checked: `a` then `b'` gives the same text as `b` then `a'`. The literature calls it **TP1**, and you can test it exhaustively on small texts.

### Why peer-to-peer OT is harder

Without a server, three concurrent operations can be combined along different paths, so the transform must also satisfy **TP2**: transforming a third operation past the other two must give the same result whichever of them was applied first.

Here is a failure with the sketch above. The text is `go`. Ana inserts `1` between `g` and `o`; Ben deletes the `o`; Cara inserts `2` after the `o`. Everyone intended `g12`. A peer that applies Ana's, Ben's, then Cara's edit reaches `g12`. A peer that applies Ben's delete first sees the `o` vanish, so both inserts land at position 1, and the tie is decided by client id instead of by where the `o` was. If Cara's id sorts before Ana's, that peer shows `g21`, and the two peers disagree permanently.

The deleted character was the only record of the inserts' order, and position-based operations do not remember it. Several published peer-to-peer OT algorithms were later shown to fail TP2 in cases like this; the fixes add per-character history, which is most of the way to a CRDT. That is why production OT uses a central server.

### What OT costs at scale

The server's work grows with how far behind a client is. A client returning after a day with 6,000 operations, against 12,000 from others meanwhile, needs up to 6,000 × 12,000 = 72 million transform calls: at an assumed 100 ns each, about 7 seconds of CPU while that document's other editors wait. The fix is to **compose** first, merging each side into the fewest equivalent operations, say 300 and 600 ranges: 180,000 transforms, about 18 ms. OT works at scale, but needs this care in exactly the case the requirements name.

## Deep dive: CRDT inside

A text CRDT stops using positions. Every character gets a permanent, unique id, and every insert says where it goes relative to other ids.

- **The id** is the pair (counter, client). Each replica's counter is always one more than the highest it has seen from anyone, so no two replicas make the same id, and an id made after seeing another is always larger. This is a **Lamport clock**: it orders events that could have influenced each other without trusting a wall clock ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) covers clocks).
- **An insert** carries the new id and its **origin**, the id of the character immediately to its left when it was typed.
- **Concurrent inserts after the same origin** must be ordered by every replica alone, so the rule may depend only on ids. RGA (replicated growable array) uses one rule: starting just after the origin, skip every item with a larger id, then insert.

*Illustrative sketch of an RGA-style list, not any library's API.*

```ts
type Id = { counter: number; client: string };
type Item = { id: Id; origin: Id | null; char: string; deleted: boolean };

const larger = (a: Id, b: Id) =>
  a.counter !== b.counter ? a.counter > b.counter : a.client > b.client;
const same = (a: Id, b: Id) => a.counter === b.counter && a.client === b.client;

function integrate(items: Item[], incoming: Item): void {
  if (items.some((it) => same(it.id, incoming.id))) return; // seen before: a resend is harmless
  let i = incoming.origin ? items.findIndex((it) => same(it.id, incoming.origin!)) + 1 : 0;
  // Skip concurrent inserts that win the tie, and everything typed after them.
  while (i < items.length && larger(items[i].id, incoming.id)) i++;
  items.splice(i, 0, incoming);
}

function remove(items: Item[], id: Id): void {
  const item = items.find((it) => same(it.id, id));
  if (item) item.deleted = true; // a tombstone, not a removal
}

const text = (items: Item[]) => items.filter((it) => !it.deleted).map((it) => it.char).join("");
```

Skipping larger ids works because anything typed after a winning concurrent insert has an even larger counter, so the loop passes the winner and everything that grew from it, and stops at the first item that was already there. Real libraries replace the scans with indexes, but the rule is this small. `integrate` gives the same list in any arrival order, provided origins arrive first, and ignores resends; a delete only marks an item. That is the commutative, associative and idempotent merge Case 3 describes.

### Interleaving

Identical is not the same as sensible. Ana and Ben, both offline, type a word at the same spot: `blue` and `green`. Designs that give each character a position number between its neighbours, instead of an origin link, can merge them character by character into something like `bglureeen`, identically on every replica. The origin rule keeps a forward-typed word together, because each character points at the one before it, but it can still interleave in rarer cases, such as typing with the cursor moving backwards. *Interleaving anomalies in collaborative text editors* by Kleppmann, Gomes, Mulligan and Beresford describes the problem and fixes. Test any library on it: two replicas, two words, one gap, merged in both orders.

### Tombstones and when they can go

A deleted character stays as a **tombstone** because some replica may still send an insert whose origin is that character. It can be removed only when no replica can ever again refer to it: when every replica has seen the delete. The owner can tell from `client_versions`: tombstones from at or before the smallest acknowledged `seq` across all replicas can go.

The trouble is the replica that never returns. A tab closed on a trip holds the minimum down indefinitely, so set a horizon: replicas not seen for 30 days (an assumption tied to the offline requirement) drop out. If one returns, the owner refuses its operations by id and tells it to reload; the client offers its unsent text as a diff against a fresh snapshot. A cheaper step needs no agreement at all: a tombstone can drop its deleted text at once and keep only its id and origin, because later inserts need the position, not the letters. In runs, that costs a few bytes per stretch of deleted text.

### Memory in numbers

Take the 20 KB document after a year in which 200,000 characters were typed and 180,000 deleted (assumptions).

```text
One object per character:  200,000 items × about 100 bytes in a JavaScript engine  ≈ 20 MB
Text alone:                20,000 characters                                       ≈ 20 KB
Ratio:                                                                              about 1,000 to 1

Runs: one item for each stretch typed by one client with consecutive counters
Average run of 20 characters:  200,000 ÷ 20 = 10,000 items × about 120 bytes        ≈ 1.2 MB in memory
On disk, ids as small variable-length integers: about 6 bytes per item → 60 KB, plus 20 KB of text ≈ 80 KB
```

The naive structure is a thousand times the text. The run-based one that established libraries use is a few times the text on disk and tens of times in memory, which is why the estimate assumed 60 KB snapshots and 1 MB per open document, and marked both "measure".

## Deep dive: storage, history and undo

### Op log, snapshots and compaction

The op log records what happened, in `seq` order, one partition per document. Snapshots exist so nobody replays it from the start: opening a document reads the latest snapshot and at most 2,000 operations after it. [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md#event-sourcing) describes this as event sourcing with snapshots. Only the owner writes snapshots, tagged with its fencing token so a paused former owner cannot overwrite a newer state. Write the object first, then the row pointing at it, so a crash leaves an orphan object for a cleanup job, never a row pointing at nothing.

History is 24 times the text per day, and almost nobody replays keystrokes one by one. **Compaction** rewrites old history at a coarser grain:

| Age | What is kept | Size for the example document's day |
|---|---|---|
| Under 30 days | Every operation, plus snapshots every 2,000 operations | 480 KB of operations |
| 30 days to 1 year | One composed change per author per 10-minute session, plus a daily snapshot | About 20 changes, 10 KB |
| Over 1 year | Named versions and a daily snapshot only for days with edits | About 60 KB |

The year's 525 TB of raw operations becomes about 43 TB for the last 30 days (480 GB × 30 × 3) plus a small tail. After 30 days you can watch a document change session by session, not letter by letter; a legal drafting product might refuse that trade. The job writes the coarse form before deleting the fine one, so a crash leaves both, never neither, the order [Storage internals an engineer must know](../08-system-design/13-storage-internals.md) shows engines following when they merge files.

### Time travel

To show `seq` 81,200, load the latest kept snapshot at or before it and replay forward. The version list comes from the `versions` table: automatic entries at session boundaries plus named ones. Restoring never truncates the log. It computes the difference between now and then and applies it as a new change, which everyone receives like any edit and which can itself be undone.

### Undo that reverts only your own work

Ana types "Draft: " at the top; then Ben fixes a figure in paragraph 4. If Ana's undo reverts the last change in the document, Ben's fix disappears. **Selective undo** reverts only the presser's own operations, wherever they now sit. With OT, invert the operation, transform the inverse past everything applied since, and send it. With a CRDT, undoing an insert deletes those ids, and characters others typed between them keep their own ids; undoing a delete clears the tombstones or inserts fresh copies, depending on the library. Either way undo is a new operation, never an edit to the log. Decide one awkward case: if Ben corrected a letter inside "Draft: " first, Ana's undo leaves his single letter behind. Accept it or refuse the undo, but pick a rule and test it.

Hoist's editor has the mechanism this needs. `lib/editor/CodeEditor.tsx` uses CodeMirror 6, and `lib/editor/setup.ts` enables its `history()`. A transaction annotated with `Transaction.addToHistory` set to `false` stays out of the undo history, and `Transaction.remote` marks another person's change; a collaboration adapter would set both. For a change kept out of the history, `@codemirror/commands` records only its mapping (an internal `addMapping` step) and shifts stored undo entries through it, so Ctrl+Z would undo only the local learner's edits, at their new positions.

### Cursors and selections across concurrent edits

A cursor stored as a number goes wrong when someone types before it, so with positions every remote operation must map every cursor and selection end. CodeMirror's change descriptions in `@codemirror/state` provide `mapPos(pos, assoc)`, where `assoc` decides which side a cursor stays on when text is inserted exactly at it. With a CRDT, store a **relative position** instead: the id of the character the cursor follows, plus a side, converted to an index only to draw it. If that character is deleted, its tombstone still knows its place, so the cursor moves to the nearest live neighbour. Comments anchor both ends of their range the same way; if the whole range is deleted, the comment moves to a side list rather than vanishing. Remote cursors stay presence, as Case 3 defined it: never stored, at most five a second, dropped first when a connection falls behind.

## Deep dive: scale

### One owner per document

One owner per document gives the op log a single `seq` order and keeps permission checks, snapshots and forwarding in one process. Route documents to owners with a directory, a lease and a fencing token, as Case 3 routes rooms; [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#locks-leases-and-fencing-tokens) explains why the token, checked by the op log store, is what stops a paused former owner.

At ten million documents, the point is how few are open: about 62,500 at peak. The first connection to a closed document takes a lease and loads the snapshot; ten minutes after the last one leaves, the owner writes a final snapshot and lets the lease lapse. An unopened document costs storage and nothing else.

At 3.3 operations a second, a 100 ms client batch usually holds one operation, so owners would send close to 420,000 small appends a second at peak. Instead each owner sends everything pending every 10 ms in one request, about 1,800 writes a second across 18 servers, for at most 10 ms of delay. This is a **group commit**, the same idea a database uses to let many transactions share one disk flush.

### Separating editors from viewers

Editors send operations, need 200 ms delivery and need the owner. Viewers only receive, accept a second of delay, and can be served by anything with a recent copy. On the owner, one popular document would take its whole network budget and a thousand connection buffers. So viewers connect to a **broadcast tier** of relays, each subscribed to the document's channel. The owner publishes 5 frames a second once; ten relays with a hundred viewers each send 500 frames a second apiece. [Real-time systems](../08-system-design/17-real-time-systems.md#fan-out) covers fan-out shapes and the backplane between connection servers.

A viewer fetches the snapshot through a cache keyed by document and `seq`, so a thousand arrivals after a link is posted cost the owner nothing, then watches from that `seq`. Each relay keeps 30 seconds of recent frames per document to fill the gap; otherwise it reads the op log once for every viewer that needs it. A viewer who falls behind drops its pending frames and jumps to a newer snapshot; for a reader, a jump beats a growing delay. Show viewers a count, not a list: at a thousand, joins and leaves would outweigh the edits.

### Permissions on join and on every operation

Check the role on join and cache it on the connection with the permission version. Check it again on every operation: a memory read that stops a socket opened as an editor from writing after a downgrade. A permission change publishes an event; owners and relays re-check affected connections, send `role`, and close any that lost access, with a once-a-minute re-check as a backstop. Operations from a returning offline client are checked against the role at arrival, not when typed: someone removed on Monday cannot sync Sunday's edits on Tuesday. The client keeps them and offers them as a copy.

### Offline edits that return after a day

A laptop reconnects with 6,000 operations made against a state 12,000 operations old. Its `hello` carries its state vector; the owner sends what is missing and integrates the 6,000, each a lookup by id plus a short skip, in milliseconds. But merging cleanly is not merging well: if two people rewrote the same paragraph, both sets of edits survive and it may read badly. So the owner records an automatic version just before a large offline batch, and the client says "Your offline changes were merged. View the version before." A confusing merge becomes a reversible one.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| An owner crashes | Its documents stop accepting edits; editors keep typing locally | Clients reconnect with jitter; a new owner takes the lease with a higher token and loads snapshot plus log; clients resend unacknowledged batches by id, which are ignored if already stored |
| A paused owner wakes after losing its lease | Two servers think they own the document | The op log store rejects appends with an older fencing token; the old owner drops its copy |
| The op log store is slow | Acknowledgements wait | Editors keep typing and the client shows "saving"; never acknowledge before storing; delay viewers' frames before editors' batches |
| A returning client's base is past the tombstone horizon | Its operations refer to ids the owner removed | Refuse by id, send a fresh snapshot, and let the client offer its local text as a diff for the person to apply |
| A viewer's connection is slow | Frames pile up in the relay | Cap the buffer; skip the viewer forward to a newer snapshot |
| A link is posted and 1,000 viewers join in a minute | 60 MB of snapshot reads | Serve snapshots from a cache keyed by (document, seq); the owner is never asked |
| A permission is revoked mid-session | The person could keep editing | Event-driven re-check, a per-operation role check, and a once-a-minute backstop |
| A huge paste (a 5 MB document pasted in) | One batch is far larger than normal | Cap batch and document size; split a large paste into chunks the owner applies between other batches |
| A library upgrade changes the snapshot format | Old snapshots cannot be read by new code, or the reverse | Store the format version with every snapshot; upgrade readers before writers, as with any [versioned protocol](../02-design/03-api-design-and-versioned-protocols.md) |
| A bug makes two replicas diverge | People see different text and nothing reports it | Clients send a hash of their text with each acknowledged `seq`; the owner compares, forces a reload on mismatch, and raises an alert |

The last row matters most: convergence is what everything depends on, and divergence is silent unless something checks.

## Evolution over time

1. **Launch.** One region, one owner per document, a CRDT library, snapshots only, the text-hash check, and a directory once there is more than one server. With no op log, the owner acknowledges a batch only once a snapshot holds it, and the client keeps it to resend until then.
2. **Add the op log and history** when people ask for versions, or when snapshotting often enough to acknowledge promptly costs more than appending to a log.
3. **Add compaction** once raw history has a cost you can name, such as 43 TB for a 30-day window.
4. **Add the broadcast tier** when one document's viewers take more than a small share of an owner's network; here, at a few hundred viewers.
5. **Add offline-merge versions** when offline sessions stop being rare, because that path has the hardest bugs.
6. **Go multi-region.** Each document gets a home region for its owner; distant editors pay one long round trip per batch but see their own typing at once ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)). Relays sit near viewers everywhere.

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Do the numbers." | Operations a second at peak, op log per document per day compared with the text, snapshot rate and size, the popular document's messages and bytes before and after batching |
| "OT or CRDT?" | The transform pairs and the central server; ids, origins and tombstones; offline cost for each; a reasoned choice, not a preference |
| "Why does OT need a server?" | TP1 versus TP2, with a concrete three-operation example where a deleted character was the only record of order |
| "Two people type at the same spot offline." | A deterministic tie-break, the interleaving problem, and how to test a library for it |
| "When can a tombstone be deleted?" | Only after every replica has seen the delete; the minimum acknowledged version; a horizon for replicas that never return |
| "Show me version 81,200." | Snapshot at or before it plus replay; compaction tiers; restore as a new change |
| "I pressed undo and lost my colleague's edit." | Selective undo of your own operations, mapped through later ones, recorded as new operations |
| "A thousand people are watching." | Separate viewers from editors, frames every 200 ms, a broadcast tier, snapshots from a cache, skip-forward for slow viewers |
| "Someone's access was removed." | Role checked on join and on every operation, an event to re-check, a periodic backstop, offline operations checked at arrival |

## How Hoist would do it

Hoist would start from Case 3's first version: two participants, one server process, a CRDT library, snapshots in the existing database. The editor is CodeMirror 6 (`lib/editor/CodeEditor.tsx`), with one `EditorState` and one undo history per file. The playground's working copy is a `Files` record, path to source, that `lib/playground/draft.ts` keeps in `localStorage` under `hoist-playground-draft`. A shared document would replace that record as the source of truth, and the runner would keep receiving plain `Files`. Running stays local: `RunRequest.seed` in `lib/runner/types.ts` seeds `Math.random`, so participants share run requests, not results.

Hoist already tests a merge the way you would test a CRDT. `mergeProgress` in `lib/progress/merge.ts` is commutative, associative and idempotent, and `tests/unit/merge-properties.test.ts` checks all three over seeded random inputs from a small deterministic generator: 300 seeds for commutativity and idempotence, 120 for associativity. A collaborative test has the same shape: from a seed, generate inserts and deletes on three replicas, deliver them in random orders with duplicates, and assert that every replica ends with the same text, plus the interleaving case as a fixed test. The seed makes every failure reproducible, and a convergence bug you cannot reproduce is one you cannot fix.

Beyond Case 3, Hoist should add only what numbers ask for. **History:** assume 16,000 room sessions a day, three learners each typing 200 operations a minute for 10 minutes (assumptions).

```text
Operations a day:     16,000 × 3 × 10 × 200                     = 96,000,000
Average rate:         96,000,000 ÷ 86,400                       ≈ 1,100 a second
As separate writes:   1,100 × 2 ms (chapter 1's assumption)     ≈ 2.2 seconds of work each second
Batched per room:     16,000 × 10 × 60 ÷ 86,400 ≈ 110 rooms open → 110 writes a second × 2 ms ≈ 22% of the writer
Op log bytes:         96,000,000 × 40 bytes                     ≈ 3.8 GB a day, about 1.4 TB a year
Session-end versions: 16,000 × 12 KB (a 4 KB program × 3)      ≈ 190 MB a day, about 70 GB a year
```

Keystroke history as separate writes would need more than twice the time Hoist's single SQLite writer has (the 2 ms figure is from [Approaching a system design](../08-system-design/01-approaching-a-design.md)). Batched once a second per room, it fits in about a fifth of the writer, but it grows one database file by over a terabyte a year to answer a question nobody asks letter by letter. A version saved at the end of each session adds 16,000 writes a day and answers the question learners and teachers ask: "how did this program look before?"

**Viewers:** a teacher demonstrating to 30 learners sends about 10 frames a second to each, 300 messages a second, far inside the 20,000 a second Case 3 assumed for one server. Only a live lesson with a thousand viewers, at 1,000 × 5 = 5,000 frames a second, a quarter of that budget for one room, would justify a broadcast tier.

**Why still a library:** the first two deep dives show what hides inside the merge: transform pairs or an ordering rule, ties, interleaving, tombstone removal, undo and cursor mapping, each easy to get almost right. A small team should not own a convergence proof. Hoist's part is the adapter between the library's document and `Files`, guarded by the property test.

For the editor at scale, we chose a CRDT with one owning server per document, giving up the smaller memory of OT and the freedom of peer-to-peer editing, because offline edits after a day and resent batches merge in milliseconds, while one owner keeps the log order, permission checks and snapshots in one place. For Hoist, we chose session-end versions over keystroke history, giving up letter-by-letter replay, because keystroke history would cost a fifth of its single database writer even when batched and add about 1.4 TB a year to one file.

## Key takeaways

- The merge algorithm makes copies converge; the system around it decides where documents live, how history is kept and trimmed, who may edit, and how changes reach viewers. Buy the first, design the second.
- OT transforms position-based operations pairwise. With one server ordering everything it needs only the two-operation property; peer-to-peer OT needs a three-operation property that published algorithms have failed.
- A text CRDT gives every character an id and an origin, orders concurrent inserts by id, and keeps tombstones until every replica has seen the delete, which forces a horizon for replicas that never return.
- History dominates storage: keep an op log plus snapshots, compact old history to a coarser grain, and make restore and undo new operations, never rewrites.
- A popular document is a fan-out problem: separate viewers from editors, batch frames, serve joins from cached snapshots, and check permissions on join and on every operation.

## Try it

Change two numbers: the popular document now has 50 people typing at once and 10,000 viewers, who must see changes within 500 ms (assumptions). In under an hour, redo the arithmetic with the steps shown: operations a second into the owner, frames and bytes a second to viewers with 200 ms batching, relays if each holds 2,000 viewers, frames the owner sends, and snapshot bytes if all 10,000 join within five minutes. Then write under 300 words on what changes and what stays, including whether one owner is still enough for 50 editors, ending with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They separate what the merge library guarantees from what the system must provide, and can say, for each row of the failure table, which of the two is responsible.
- They can work an OT transform or a CRDT insert by hand on a five-character example, and use it to explain a real bug report instead of guessing.
- They test convergence with seeded random operations in random orders, keep every failing seed as a fixed test, and add a production check that reports divergence instead of trusting that it cannot happen.

---

Next: [Case study: a code execution service](16-code-execution-service.md)
