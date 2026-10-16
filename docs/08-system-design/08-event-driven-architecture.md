# Event-driven architecture and streaming

> **Reading time:** 15 minutes
> **Prerequisites:** [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Consistency and coordination](06-consistency-and-coordination.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md)
> **Summary:** Logs, pub/sub, change data capture, event sourcing and CQRS: what each solves, what each costs, and why Hoist mostly does not need them.

In an **event-driven architecture**, parts of a system talk by announcing facts ("lesson completed") rather than by calling each other ("please update the recommendations"). The part that records the fact does not know who is listening. New listeners can be added without changing it.

That helps when many parts of a system care about the same facts, or when you want to rebuild a view of the data from its history. It also costs you. A bug now crosses several processes and a delay, so one stack trace no longer shows the whole path. Readers see data that is seconds or minutes old. Each event's shape becomes a contract with consumers you may never meet. So adopt events for a reason you can name.

Queue and worker mechanics are in [chapter 5](05-asynchronous-work.md) and conflict resolution is in [chapter 6](06-consistency-and-coordination.md); neither is repeated here.

## Events, commands and state

Three words get mixed up, and the mix-up causes bad designs.

- A **command** is a request to change something. It is written in the imperative ("complete task `pen-move-1`") and it can be refused: the input is invalid, the learner is not signed in, the item is locked.
- An **event** is a record that something already happened. It is written in the past tense ("task `pen-move-1` was completed at 14:02 with 10 XP"). A consumer cannot refuse a fact. It can only decide to ignore it.
- **State** is the current value of something: "this learner's completion of `pen-move-1`, with 10 XP, first completed at 14:02."

| Kind | Tense | Can it be refused? | Example in Hoist |
|---|---|---|---|
| Command | Imperative | Yes | A `PUT` to `app/api/code/[scope]/[id]/route.ts`, validated against `CodePutSchema` in `lib/progress/sync-schema.ts` |
| Event | Past | No, only ignored | A change the guest store announces through `subscribeLocalChanges` in `lib/progress/local.ts` |
| State | Present | Not applicable | A `completions` row in `lib/db/schema.ts`, keyed by `(user_id, item_type, item_id)` |

Hoist's sync messages are called events, and they travel like events, but each one carries a whole state. A `completion` event in `SyncEventSchema` holds the full completion: item type, item id, XP, whether the solution was revealed, and when it was completed. That is not "add 10 XP". It is "this is the completion".

Events also differ in size. A **thin event** holds only an id ("completion 123 changed"), and each consumer calls back to the owner for details, which adds read load. A **fat event** carries the data, so consumers work alone, but every field becomes part of the contract. Hoist's sync events are fat: the server applies them without asking the device anything.

## The log as a data structure

A **log**, in this chapter, is an append-only, ordered list of records: records are added at the end and never changed. Each record gets an **offset**, its position, a number that only goes up.

A queue deletes a message once a consumer acknowledges it. A log does not; reading leaves the record there. Each consumer keeps its own offset ("I have processed everything before record 1,000,042") and moves it forward as it works. That difference gives a log its useful properties:

- **Independent consumers.** An analytics consumer at offset 900,000 and a notifications consumer at offset 1,000,040 read the same log without affecting each other. A slow consumer falls behind; it does not slow down the others.
- **Replay.** A new consumer can start at offset 0 and build its view from the whole history. A consumer with a bug can be fixed, reset to an earlier offset, and run again.

*Illustrative sketch, not code from the repository.*

```ts
type LogRecord<T> = { offset: number; key: string; value: T };

class Log<T> {
  private records: LogRecord<T>[] = [];
  private next = 0;

  append(key: string, value: T): number {
    const offset = this.next++;
    this.records.push({ offset, key, value });
    return offset;
  }

  // A consumer passes the offset it has reached and gets what follows.
  readFrom(offset: number, max = 100): LogRecord<T>[] {
    return this.records.filter((r) => r.offset >= offset).slice(0, max);
  }

  // Keep only the newest record for each key. Offsets do not change.
  compact(): void {
    const newest = new Map<string, number>();
    for (const r of this.records) newest.set(r.key, r.offset);
    this.records = this.records.filter((r) => newest.get(r.key) === r.offset);
  }
}
```

A log cannot grow forever, so it needs a policy. **Retention** deletes records older than a set age or beyond a set size, for example "keep seven days". A consumer that falls further behind than that loses records. **Compaction** keeps only the newest record for each key, as `compact()` above does. It only works when each record is a whole state, because the newest record must carry everything the older ones did. A log of deltas ("add 10 XP") cannot be compacted this way; a log of states ("item X is worth 10 XP") can.

Hoist already compacts a small log. The client's sync queue is ordered by `queueKey()` (time, then a counter), and `compact()` in `lib/progress/sync.ts` drops events superseded later in the same batch: activity per day and device, code per file set, and settings. It is safe for the reason just given: those events are states.

### A worked estimate: what a progress log would cost

Suppose Hoist kept every sync event in a server-side log instead of folding it into tables. Take the assumptions from the estimate in [Approaching a system design](01-approaching-a-design.md): 70,000 signed-in learners a day, 8,400,000 sync requests a day, 6 KB per request on average. Add one more assumption: 3 events per request, so about 2 KB per event, since a code event carries the whole file set.

- Events a day: 8,400,000 × 3 = 25,200,000.
- Bytes a day: 25,200,000 × 2 KB = 50,400,000 KB, about 50 GB.
- Bytes a year: 50 GB × 365 = 18,250 GB, about 18 TB.

The same chapter estimates all learner state at about 100 GB for 1,000,000 registered learners. So after one year a full log would be about 180 times the size of the state it produces, and it keeps growing with activity, while state grows only with learners.

Replay is the other cost. A year is 25,200,000 × 365 = about 9.2 billion events. At 50,000 events a second per consumer (an assumption; measure it), a full replay takes 9,200,000,000 ÷ 50,000 = 184,000 seconds, about 51 hours. Compaction by key brings the log back near the size of the state, since most bytes are repeated saves of the same files, and snapshots (below) shorten replay. Both are work you take on with the log.

## Pub/sub versus log-based streaming

Two designs are both called "streaming", and they behave differently.

In **publish/subscribe (pub/sub)**, a publisher sends a message to a topic, and the broker passes it to everyone subscribed at that moment. Once delivered, the message is gone. A subscriber that joins later never sees earlier messages.

`subscribeLocalChanges` in `lib/progress/local.ts` is a small, in-process version: listeners register in a set, and `emit` calls each one for every change. The sync engine subscribes while a learner is signed in, and changes made before that are not replayed to it; `signInMerge` in `lib/progress/sync.ts` sends a snapshot or the queue instead. That is the usual pub/sub fix: history comes from somewhere else.

In **log-based streaming**, the topic is a log. Publishers append, consumers read from their own offsets, and the history stays for the retention period.

| | Pub/sub | Log-based streaming |
|---|---|---|
| A subscriber that joins late | Sees only new messages | Can start from any retained offset |
| Replay after a bug fix | Not possible | Reset the offset and run again |
| Where progress is kept | Broker tracks delivery | Each consumer keeps its offset |
| Ordering | Often none | Within a partition |
| A slow subscriber | Messages buffer or drop | Falls behind; others are unaffected |
| Storage cost | Small; messages are short-lived | Grows with retention |
| Fits | Live notifications, cache-clearing signals, "something changed" pings | Feeding several views, analytics, audit, rebuilding read models |

Choose pub/sub when a missed message is harmless or can be recovered by re-reading state. Choose a log when a consumer needs history, or when consumers must be able to start, stop and restart without the publisher knowing.

## Change data capture

Other systems often need to follow the database: a search index, an analytics warehouse, a cache. The obvious approach is a **dual write**: write the row, then send a message. Chapter 5 showed why that fails: the two cannot be atomic.

**Change data capture (CDC)** reads changes from the database itself. Most databases keep a log of committed changes for their own recovery and replication. Postgres has its write-ahead log, which it can decode into row-level changes through **logical replication**, and MySQL has its binary log. A CDC connector reads that stream and publishes one event per changed row, in commit order.

CDC beats dual writes in three ways:

- **Nothing can be lost between the write and the message.** A change is published because it was committed. There is no second step that can fail on its own.
- **It sees every change**, including a migration, a backfill script or a support engineer fixing a row by hand, not only code that remembers to send.
- **It sees only committed changes**, in commit order. A rolled-back transaction never appears.

It also has costs:

- **The events are shaped like your tables.** Consumers now depend on column names. Rename `completed_at` and every consumer breaks. A common fix is to capture only an outbox table, whose rows are events you designed on purpose, and to keep the other tables private.
- **A stalled consumer can fill the disk.** A Postgres replication slot keeps write-ahead log files until its consumer has read them, so a connector stopped for a weekend leaves the database holding the whole weekend's changes.
- **There is one more system to run**, with its own monitoring and upgrades.

Hoist cannot use CDC today. `lib/db/client.ts` turns on SQLite's WAL mode, but SQLite's write-ahead log records changed pages, not changed rows, and no supported tool reads it as a change stream. SQLite's update hook fires only inside the process that made the change. After the move to Postgres planned in [From one box to many](02-from-one-box-to-many.md), logical replication becomes available. A good first use would be clearing a per-learner cache when `completions` changes, which [Caching layers and invalidation](04-caching-and-invalidation.md) would otherwise have to do with a dual write.

## Event sourcing

**Event sourcing** stores events as the source of truth. The current state is never the master copy. It is computed by **folding** over the events: starting from an empty state and applying each event in order, exactly as `Array.prototype.reduce` does.

*Illustrative sketch, not code from the repository. Hoist does not store events.*

```ts
type ProgressEvent =
  | { type: "completed"; itemId: string; xp: number; at: number }
  | { type: "solutionRevealed"; itemId: string; at: number };

type Progress = { xpByItem: Map<string, number>; revealed: Set<string> };

const empty = (): Progress => ({ xpByItem: new Map(), revealed: new Set() });

function apply(state: Progress, e: ProgressEvent): Progress {
  switch (e.type) {
    case "completed": {
      const xp = state.revealed.has(e.itemId) ? Math.floor(e.xp / 2) : e.xp;
      state.xpByItem.set(e.itemId, Math.max(state.xpByItem.get(e.itemId) ?? 0, xp));
      return state;
    }
    case "solutionRevealed":
      state.revealed.add(e.itemId);
      return state;
  }
}

export const replay = (events: readonly ProgressEvent[], from = empty()) =>
  events.reduce(apply, from);
```

The appeal is the history. You can answer questions nobody thought of when the data was written, such as "how many learners revealed a solution and then completed the item within five minutes?", and build new views by replaying.

Replaying on every read is too slow, so event-sourced systems take **snapshots**: the folded state stored with the offset it reflects. To load, read the newest snapshot and replay only the later events. A snapshot is a cache you can delete and rebuild, not a second source of truth.

The hard part is **schema evolution**. Events are kept for as long as the system exists, so every event shape ever written must stay readable. You cannot run a migration over history the way you migrate a table. The usual technique is **upcasting**: when an old event is read, a small function converts it to the current shape before `apply` sees it.

*Illustrative sketch, not code from the repository.*

```ts
type CompletedV1 = { type: "completed"; v?: 1; itemId: string; xp: number; at: number };
type CompletedV2 = {
  type: "completed";
  v: 2;
  itemId: string;
  baseXp: number;
  revealed: boolean;
  at: number;
};

// Version 1 stored the XP after the reveal penalty and did not say whether a reveal happened.
function upcast(e: CompletedV1 | CompletedV2): CompletedV2 {
  if (e.v === 2) return e;
  return { type: "completed", v: 2, itemId: e.itemId, baseXp: e.xp, revealed: false, at: e.at };
}
```

The comment shows the problem. Version 1 did not record whether the solution was revealed, so the upcaster has to guess. History only holds what you thought to write down at the time.

Two more costs are easy to miss. Fixing a mistake means appending a **compensating event** ("XP for item X corrected to 10"), because history cannot be edited. And deleting a person's data conflicts with a log that never changes; the usual answer is **crypto-shredding**, encrypting each person's events with their own key and deleting the key when they ask to be forgotten. Hoist's account deletion today is a single cascade from `users` (`onDelete: "cascade"` on the child tables in `lib/db/schema.ts`).

## Hoist chose state, not deltas

[State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), in "Event log or snapshot", explains the client's side: events flow up, merged state flows down. This section looks at what that choice means on the server.

`DECISIONS.md`, "Sync protocol", says that events are state-based, not deltas, and that applying one twice, or out of order, changes nothing. Read `applySync` in `lib/progress/server.ts` with this chapter in mind:

1. `loadProgress` reads the learner's current rows.
2. `eventsToProgress` turns the batch of events into a partial state.
3. `mergeProgress` merges the two with the rules in `lib/progress/merge.ts`.
4. `saveProgressDiff` writes only the rows that changed, in one transaction.
5. The events are then thrown away. The response lists their ids in `applied`, and nothing else keeps them.

The server folds events into state and keeps the state: the opposite of event sourcing.

**There is no event store to run.** No retention, no compaction, no upcasters. Changing the shape of stored data is an ordinary table migration, covered in [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), and changing the event shape follows the rollout rules in [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md).

**Derived values come from the rows, not from stored totals.** The root `README.md`, under "Progress", says that streaks, freezes and levels are derived from the stored rows and never stored themselves. `DECISIONS.md`, "Streaks, levels, goals, achievements", adds that freezes are computed by walking the counted days, so there is no streak state to sync. This gives Hoist the main benefit people want from replay: if the level curve in `lib/progress/levels.ts` changes, every level changes on the next read, with no backfill. It works because the rows are themselves facts, and the derived values are a pure function of them.

**Some history is never recorded.** A row in `review_cards` keeps its latest box, due day and last result. The `review` completions record which days a card was answered, but not whether each answer was right. A completion keeps the earliest `completedAt` and the highest XP, so a better second attempt leaves no trace of the first. If Hoist later wants to study how learners improve on a card, that data starts on the day someone begins recording it. That is the price of the choice.

**Reactions are reconciliations.** Certificates are not issued in response to a "track completed" event. After every signed-in sync, `afterWrite` calls `maybeIssueCertificates` (`lib/progress/certificates.ts`), which asks the stored state which complete tracks lack a certificate. Chapter 5 explains why this survives a crash: the question is asked again on the next sync.

## CQRS: separate read models

**CQRS**, command query responsibility segregation, means using one model to accept changes (the write model) and one or more separate models to answer questions (read models). The write model is shaped for checking rules. Each read model is shaped for one kind of query, even if that means copying data.

Hoist already does this, at build time. The write model is the `content/` folder. Three read models are built from it:

| Read model | Built by | Shaped for |
|---|---|---|
| `lib/content/registry.generated.ts` | `scripts/build-content-index.ts`, before `dev` and `build` (`package.json`) | Loading every content module through static imports, with no file-system scan at run time |
| `public/search-index.json` | `scripts/build-search-index.ts`, before `dev` and `build` | Ctrl+K search in the browser: an index for MiniSearch (a small in-browser search library), 1,680 documents and 895,553 bytes in the current local build |
| `practiceFamilies` in the content index | `practiceFamilyIndex()` in `lib/progress/practice-index.ts`, attached by `getContentIndex()` in `lib/progress/server-index.ts` | The dashboard and achievements, which need each practice family's title and difficulty without importing the practice bank's metadata (`lib/progress/practice-ids.ts`) |

`app/dashboard/page.tsx` is static, and its comment says the curriculum outline is baked in at build time, so `practiceFamilies` travels inside the page's HTML.

Build-time read models are easy to trust. A deploy replaces them all at once, so they never disagree, and a wrong one is fixed by rebuilding. Now suppose a read model is fed by a stream instead, such as a "recommended next lesson" table updated from completion events.

| | Built at deploy | Updated from a stream |
|---|---|---|
| Freshness | Exact until the next deploy | Behind by the consumer's lag |
| Agreement between models | All match, because they are built together | Each model lags by a different amount |
| A learner's own change | Not applicable; content is the same for everyone | May not show yet when the learner looks |
| Rebuilding | Run the build | Replay from the log or a snapshot, which needs retention |
| Failure | Build fails, deploy stops, old version keeps serving | Consumer stops, model goes stale without an error |
| What to monitor | Build success | Lag, in seconds and in records |

The third row matters most. A learner finishes a lesson, opens the dashboard, and the recommendation still says "start this lesson". This is the **read-your-writes** problem from [Data at scale](03-data-at-scale.md), with the same fixes: read from the write model for that learner for a short time, or merge their recent changes on top of the read model. The fifth row matters next: a stopped build is loud, a stopped consumer is quiet, so alert on lag.

## Ordering, partitions and the exactly-once myth

A log keeps order only within a **partition**, one of the independent sub-logs a topic is split into so that several consumers can work in parallel. Each record goes to a partition chosen by hashing its key. Chapter 5 introduced this for queues. Three points are specific to logs.

**Choose the key from the consumers' questions.** For progress, the key is the learner's `user_id`, as [Data at scale](03-data-at-scale.md) argues for storage. Every consumer that needs order within one learner gets it. No consumer gets order across learners, and none should need it.

**Changing the partition count moves keys.** With `hash(key) mod partitions`, going from 8 to 12 partitions moves most keys. For a while a learner's older records sit in one partition and newer ones in another, and two consumers can process them out of order. Start with a generous count, or make consumers safe against reordering, as state-based events already are.

**"Exactly once" ends at the edge of the platform.** Some streaming platforms can commit a consumer's output and its new offset together, as long as both stay inside the platform. The moment the consumer writes somewhere else, such as a warehouse, an email provider or another database, you are back to at least once. Picture a consumer that reads offsets 100 to 149, writes 50 rows to an analytics table, and crashes before saving offset 150. It restarts at 100 and writes the same 50 rows again. The fix is an idempotent write: an upsert keyed on something stable. Hoist's `completions` primary key, `(user_id, item_type, item_id)`, is exactly such a key.

## When not to

Hoist today has one SQLite file, one Node.js process and a small team. Every reader of progress is the learner's own browser or a server function that can query the tables directly, and the read models are rebuilt on every deploy. A log would add a system to run, a delay and a schema contract, and solve no problem Hoist has.

Watch for these signals instead; each is a reason you could name in a design document.

- [ ] **Three or more independent consumers of the same facts.** For example, analytics, recommendations and learner notifications all reading "lesson completed", each owned by someone different.
- [ ] **A consumer needs history.** It must start from the past, or be replayed after a bug fix.
- [ ] **Fan-out is slowing the write path.** Each sync request would otherwise call several systems before answering.
- [ ] **Consumers deploy on their own schedule**, and adding one should not require changing the code that writes progress.
- [ ] **An audit requirement** asks for every change, not only the current value.
- [ ] **A read model cannot be served from the primary database** within its latency budget, even with an index.

One signal is usually better met with the outbox from chapter 5. Two or more, and a log starts to repay its cost.

### What I would choose for Hoist

Keep state as the source of truth, as now. When the first consumer of progress appears, add the `outbox` table from chapter 5, with a deliberately designed "completion recorded" event, and let one relay deliver it. When the checklist shows two or more signals, and after the move to Postgres, publish the outbox rows to a log with CDC, partitioned by `user_id`, compacted by key, and kept long enough to rebuild any consumer, for example 30 days.

- **Why:** the learner's state stays in one transaction in one database, the merge rules stay where they are tested, and consumers get history and replay without the server code knowing they exist.
- **What it gives up:** history from before the log started, and a few seconds of lag for every consumer. Recommendations and notifications can live with both.
- **When to revisit:** if Hoist ever needs to answer questions about learner behaviour across all time, record those facts now in a dedicated table. Waiting for a log means losing the history in between.

## Key takeaways

- A command can be refused, an event is a fact that already happened, and state is the current value; events that carry whole states can be applied twice, compacted and replayed safely.
- A log keeps records after they are read, so each consumer moves at its own pace and can replay; that history costs storage, retention rules and long replays.
- Change data capture follows the database's own commit stream, so it sees every change; publish an outbox table through it rather than exposing your table shapes.
- Event sourcing gives you history at the price of upcasters, snapshots and hard deletions; Hoist instead folds events into rows and derives streaks, freezes and levels from them.
- Hoist already uses separate read models, built at deploy time; feeding them from a stream adds lag, read-your-writes problems and quiet failures, so name the reason before you do it.

## Try it

Design the event schema for "lesson completed" as if three consumers depended on it: analytics, recommendations and learner notifications. Allow about 45 minutes.

1. Write the event as a Zod schema in the style of `lib/progress/sync-schema.ts`. Include an event id, a schema version, the partition key and the time. Decide whether it is thin or fat, and whether it is a state or a delta. Justify each choice in one sentence.
2. For each consumer, write one line on what it reads from the event, and one line on what it does when it sees the same event twice.
3. Write the first breaking change. A good candidate: XP is split into base XP and a reveal penalty, or `itemId` changes format when a lesson moves to another track.
4. Write how you would ship it: the order in which the producer and consumers change, whether you upcast or publish both versions side by side, and how you would know when the old version can be removed.

Then compare your schema with `CompletionSchema` and `SyncEventSchema` in `lib/progress/sync-schema.ts`, and with "Protocol and event versioning during rollout" in [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md). Note one choice you made differently and say which version you would keep.

## Senior signals

- They ask "which named problem does this event stream solve, and what will it cost to debug?" before agreeing to add one, and they accept a reconciliation or an outbox when that is enough.
- They design events as whole states with a version and a stable key, so consumers can apply them twice, out of order, or after compaction.
- They treat every read model fed by a stream as a cache with a lag, give it a rebuild path, and alert on lag instead of waiting for a learner to report stale data.

---

Next: [Resilience patterns](09-resilience-patterns.md)
