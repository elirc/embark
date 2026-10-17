# Data pipelines and analytics

> **Reading time:** 18 minutes
> **Prerequisites:** [Event-driven architecture and streaming](08-event-driven-architecture.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Observability for frontend engineers](../04-systems/06-observability.md), [Storage internals an engineer must know](13-storage-internals.md)
> **Summary:** Moving data from the product into analysis: batch versus streaming, getting data out safely, event schemas as contracts, columnar warehouses, event time and late data from offline devices, data quality and privacy.

## Questions the product database cannot answer well

At some point someone asks a question about everyone at once. How many learners were active yesterday? Which lesson do most people abandon? Did the new review scheduler help people come back? These are **analytical questions**: they read a large share of all the data, summarise it, and care about trends more than single rows.

A **data pipeline** is the path that copies data out of the product, reshapes it and stores it where such questions are cheap to ask. This chapter argues two things. First, analytical questions need their own path, separate from the database that serves learners. Second, a local-first product such as Hoist makes that path harder in one specific way: facts arrive late, sometimes days late, because a device that was offline sends them only when it reconnects.

[Event-driven architecture and streaming](08-event-driven-architecture.md) already defined logs, publish/subscribe, change data capture and event sourcing, and [Asynchronous work](05-asynchronous-work.md) defined the outbox. This chapter uses those terms without teaching them again. Telemetry for running the service (error rates, latencies, traces) is a different data system with different rules, and belongs to [Observability at scale](22-observability-at-scale.md).

## Operational vs analytical data

Two kinds of workload hit a database, and they want opposite things.

- **OLTP** (online transaction processing) is the product's own traffic: many small reads and writes, each touching a few rows found by key, each needing to be fast and correct. Hoist's sync request is OLTP: it loads one learner's rows, merges, and writes back the changed ones.
- **OLAP** (online analytical processing) is the analyst's traffic: few queries, each scanning millions of rows, reading a few columns, and grouping or counting. "Distinct learners per day for the last 90 days" is OLAP.

| | OLTP (operational) | OLAP (analytical) |
|---|---|---|
| Typical query | One learner's rows, by primary key | Every learner's rows for a date range |
| Rows touched per query | Tens to hundreds | Millions to billions |
| Columns read | Most of the row | Two or three |
| Writes | Constant, small, transactional | Bulk loads, often once a day |
| Freshness needed | Now | Minutes to a day |
| Layout that fits | Rows stored together, B-tree on the key | Columns stored together, partitioned by date |
| Who suffers when it is slow | A learner, at once | An analyst, who can wait |

### Do not run analytics on the sync database

It is tempting to point a query tool at `data/hoist.db` and start counting. Look at what that does.

`lib/db/client.ts` opens one SQLite file with write-ahead logging (WAL) on, and keeps one connection per process. SQLite allows one writer at a time, and better-sqlite3 is synchronous: while any query runs, the Node.js process does nothing else. Every sync request ends in `saveProgressDiff` (`lib/progress/server.ts`), which writes a learner's changed rows inside one `db.transaction`. [Approaching a system design](01-approaching-a-design.md) estimated that writer at about 60% busy at chapter 1's peak.

Now run "daily active learners for the last 90 days". The `activity_days` table has the primary key `(user_id, day)` and no index that starts with `day` (`lib/db/schema.ts`). So the query reads the whole table. At 1 million learners with, say, 60 activity rows each, that is 60 million rows. Even at a fast in-memory pace that takes seconds, and for those seconds:

- **Inside the app process**, every page request and every `saveProgressDiff` waits, because the one thread is busy counting.
- **In a separate process**, WAL lets the read and the writer run side by side, but the long read holds an old snapshot. The checkpoint cannot recycle the write-ahead log past that snapshot, so the log file grows until the query ends ([Storage internals](13-storage-internals.md) explains checkpoints). The query also competes with the writer for disk and page cache.
- **Adding an index on `day`** to speed it up makes every sync write maintain one more B-tree, slowing the path learners feel to help a path they never see.

There is a quieter problem too. The sync database knows only signed-in learners. Guests never call the sync API, and chapter 1 assumed 30% of daily learners are guests, so any number from `activity_days` describes a biased sample without saying so.

The rule: the product database serves the product. Analytics gets a copy, in a store built for scanning, and nothing an analyst does can slow a learner down.

## Batch, micro-batch and streaming

Once you have a separate path, you choose how often data moves along it.

- **Batch** processing runs on a schedule, usually nightly, over everything that arrived since the last run.
- **Micro-batch** processing runs the same kind of job every few seconds or minutes, on whatever arrived in that interval.
- **Streaming** processes each record as it arrives, keeping running results in memory or in a state store.

| | Batch (nightly) | Micro-batch (every 1 to 5 minutes) | Streaming (per record) |
|---|---|---|---|
| Freshness of results | Hours | Minutes | Seconds |
| Pieces to run | A scheduled job and a store | A scheduler that never stops, many small files to merge | A long-running cluster, state stores, checkpoints |
| Handling late data | Recompute recent days; easy to reason about | Same idea, more often | Needs watermarks and state kept open for a window |
| Fixing a bug | Rerun the job for the affected days | Rerun, but over many more output pieces | Replay from a retained log, if you kept one |
| Cost when idle | Nothing between runs | A little, all the time | A lot, all the time |
| A Hoist question it fits | "Daily active learners, by track" | "Is today's new lesson getting completions?" | "Show a live count during a class session" |

Notice how few product questions need anything better than daily. A lesson's completion rate, a week's retention, a quiz question most people get wrong: nobody changes a decision because the answer is three hours old. Real-time needs exist, such as a live classroom view, but each should be a named requirement with an owner, not a default. Start with batch. Moving a batch job to micro-batch later is cheap; moving a streaming system back to batch usually means rewriting it.

## Getting data out

There are four ways to move data from the product into the analytics store. They differ in what they can see and in what they risk.

**Snapshots.** Copy whole tables on a schedule. For SQLite, better-sqlite3's online backup API or the `VACUUM INTO` statement makes a consistent copy of a live file, and the copy can be queried anywhere without touching the app. It is simple and complete. But it shows only current state: if a row was overwritten since the last copy, the earlier value is gone. Copying a whole table each night also grows with the table, not with the change.

**Change data capture (CDC).** Read committed row changes from the database's own log ([chapter 8](08-event-driven-architecture.md#change-data-capture)). You get every change in commit order without touching application code. The cost is that consumers now depend on table shapes, and that Hoist cannot do it on SQLite today: SQLite logs changed pages, not changed rows, so CDC waits for the Postgres move.

**An outbox.** Write a designed event into an outbox table inside the same transaction as the state change ([chapter 5](05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern)), and let a relay ship it. The event shape is chosen on purpose, and nothing is lost between the write and the message. It costs one more insert in every sync transaction, on the one writer you were trying to protect.

**Explicit analytics events.** The client (or the server) emits events whose only purpose is analysis, such as "check failed on task X", and posts them to a collection endpoint. Only this option sees behaviour that never reaches the database (a hint opened, a check that failed three times before passing), and only this one can include guests. It also adds new API surface and new personal data, hence the privacy section below.

| | Snapshot | CDC | Outbox | Explicit events |
|---|---|---|---|---|
| Sees history, not just current state | No | Yes | Yes | Yes |
| Sees guests | No | No | No | Yes, if they opt in |
| Sees behaviour not stored in tables | No | No | No | Yes |
| Shape is a designed contract | No (tables) | No (tables) | Yes | Yes |
| Extra load on the sync writer | One copy a night | Log reading | One insert per change | None, if posted to a separate endpoint |
| Risk of copying learner code | High: `saved_code.files` is a column | High | Low: you choose the payload | Low: the schema forbids it |
| Available in Hoist today | Yes | No | Would need a new table | Would need a new endpoint |

Two rows decide it for most products. If you need behaviour or guests, only explicit events work. If you take snapshots or CDC, you must exclude columns by name, because `saved_code` holds learner code in its `files` column, and a pipeline that copies "all tables" copies every learner's code into a system with weaker access rules and longer retention.

## Event schemas as contracts

An analytics event is read by people and jobs you will never meet: a dashboard built next year, a model trained by another team. Its shape is a contract, in the sense of [Service boundaries and contracts](07-service-boundaries-and-contracts.md#contracts-as-schemas), and it outlives the code that emits it.

### What Hoist's sync events already have

Open `lib/progress/sync-schema.ts`. `SyncEventSchema` is a Zod discriminated union of eight event types: `completion`, `reveal`, `code`, `codeDelete`, `activity`, `review`, `achievement` and `settings`. Each carries an `id`, which the client makes with `crypto.randomUUID()` when it can (`eventId` in `lib/progress/sync.ts`). Some carry a time from the device: `codeDelete` and `activity` have `at`, and a completion has `completedAt`.

These events are designed for a different job. The header of `sync-schema.ts` says every event is state-based and idempotent, and that the `id` "only lets the client drop what the server acknowledged". The server returns the ids it applied and stores none of them. There is no schema version and no time of arrival, and the `code` event carries whole files. They are a good protocol and a poor analytics record.

### Required fields

Every analytics event should carry five fields before anything specific to it.

| Field | Set by | Why |
|---|---|---|
| `eventId` | Device, once, at creation | Deduplication: a retried post must count once |
| `eventTime` | Device clock, when it happened | The time questions are asked about |
| `ingestTime` | Server, on arrival; never the client | Lateness, freshness checks, and which batch it belongs to |
| `schemaVersion` | Code that emits it | Readers know which fields to expect |
| `subject` | Device | A **pseudonymous** id: stable enough to count distinct learners, not linkable to an account without a separate key |

Here is what an analytics event for a check result might look like. Compare it with the `completion` event.

*Illustrative sketch, not code from the repository. Hoist has no analytics events.*

```ts
import { z } from "zod";
import { isDay } from "@/lib/progress/days";

const Ms = z.number().int().min(0).max(8.64e15);

const Envelope = {
  eventId: z.uuid(),
  schemaVersion: z.literal(1),
  eventTime: Ms,
  localDay: z.string().refine(isDay),
  subject: z.string().regex(/^[a-f0-9]{32}$/), // random per install, never the user id
  appVersion: z.string().max(40),
};

export const AnalyticsEventSchema = z.discriminatedUnion("name", [
  z.strictObject({
    ...Envelope,
    name: z.literal("check_result"),
    lessonId: z.string().max(100),
    taskId: z.string().max(100),
    passed: z.boolean(),
    attempt: z.number().int().min(1).max(1_000),
  }),
  z.strictObject({
    ...Envelope,
    name: z.literal("lesson_opened"),
    lessonId: z.string().max(100),
  }),
]);
// ingestTime is added by the server after parsing; a client cannot send it.
```

Three choices in that sketch are deliberate.

**No free text.** Every field is an id from content, an enum, a boolean or a bounded number. There is nowhere to put a sentence.

**Unknown keys fail.** `z.strictObject` rejects them; a plain `z.object` silently strips them, which is Zod's default. For sync, stripping is the tolerant choice. For analytics, a client that starts sending an extra field should fail in tests, because that field is new personal data nobody reviewed.

**Learner code never enters.** Not the code, not a diff, not a failing test's output. The privacy page (`app/privacy/page.tsx`) says learner code runs in the browser and reaches the server only to be saved to the learner's own account. Code can contain anything a person types: names, notes, a key pasted by mistake. An analytics store is copied, joined and kept for years by people not thinking about any one learner. Even an error message is risky, because messages quote the code that failed. To learn which error is most common, send a category from a fixed list, not the message.

### Evolution and a registry

Change these schemas the way [chapter 7](07-service-boundaries-and-contracts.md#additive-changes) describes: add optional fields, never rename or change a unit, and ship readers before writers. A new event name breaks a strict reader exactly as a new sync type breaks `SyncEventSchema`, so the collection endpoint should log and skip unknown names rather than reject the batch.

A **schema registry** is the single place where every event name is listed with its version, its fields, its owner, its purpose and its retention period. In a codebase Hoist's size it can be one TypeScript module checked in CI, in the style of [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md): the emitting code and the pipeline both import it, and a test fails if code emits an event the registry does not list. The "purpose" column matters more than it looks. An event with no named question behind it should not exist.

## Warehouses and columnar storage

A **data warehouse** is a database built for OLAP: it loads data in bulk and answers large scans fast. Most warehouses, and the open file formats they read, store data by column rather than by row.

In a **row store**, all the fields of one row sit together on disk, which suits "fetch this learner's completion". In a **column store**, all the values of one column sit together: every `eventTime`, then every `lessonId`, and so on. A query reads only the columns it names.

Two more things follow from the column layout.

- **Compression works far better.** A column holds one type and often repeats: the same `name` thousands of times, days in order, small integers. **Dictionary encoding** replaces each repeated string with a small number; **run-length encoding** stores "the next 40,000 rows are day 2026-10-14" once. Ratios of 5 to 10 times are common for event data; ids that never repeat compress poorly.
- **Partitioning by date** stores each day's rows in its own files. A query for last week opens 7 days of files and skips the rest without reading them, a step called **partition pruning**.

### The arithmetic

Take a table of 1 billion events, each row 200 bytes, and the question "distinct subjects per day last week". The query needs two columns: `subject` and `localDay`.

| Layout | Bytes read | Time at 500 MB/s |
|---|---|---|
| Row store, full scan | 1,000,000,000 × 200 B = 200 GB | 200,000 MB ÷ 500 MB/s = 400 s |
| Column store, two columns (subject as 16 raw bytes, day as a 4-byte integer), uncompressed | 1,000,000,000 × 20 B = 20 GB | 40 s |
| Same, compressed 5 times | 4 GB | 8 s |
| Same, pruned to 7 of 365 daily partitions | 4 GB × 7 ÷ 365 ≈ 77 MB | about 0.15 s |

The disk speed and the compression ratio are assumptions; the shape of the result is not. The right columns and partitions cut the work by more than three orders of magnitude before any clever query engine is involved. [Storage internals](13-storage-internals.md) covers the same reasoning about pages and sequential reads; columnar files are closely related to the never-changed files an LSM tree writes ([Data at scale](03-data-at-scale.md#index-structures-at-scale)).

Columnar storage is bad at what OLTP needs: changing one field of one row means rewriting a whole block of a column file. So analytics stores load in bulk and replace a day's partition whole, which is exactly what late data requires.

## Event time, processing time and late data

Every event has at least two times.

- **Event time** is when the thing happened, by the device's clock.
- **Processing time** (here, ingest time) is when the pipeline received it, by the server's clock.

For an always-online web app the two are seconds apart. For Hoist they can be days apart. The sync client keeps changes in an IndexedDB queue while offline and sends them when the browser fires `online` or the next sync runs (`lib/progress/sync.ts`). A learner with no network for a week delivers a week of events in one burst, and an analytics queue built the same way would do the same. [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) explains why that is right for the product; this section is about what it does to counting.

### What Hoist already trusts

The server already has rules for times that come from devices. They are a good starting point for any pipeline.

- **Future times are clamped.** `FUTURE_SLACK_MS` in `lib/progress/server.ts` is 10 minutes. An activity event's `at` is replaced with `Math.min(event.at, now + FUTURE_SLACK_MS)` before it is checked, and `putCode` and code deletions clamp their times the same way. A device clock running fast cannot claim the future.
- **Local days must be plausible.** `isPlausibleLocalDay` in `lib/progress/days.ts` accepts a learner's local day only if it is within one day of the UTC day of the event's time, because every time zone lies between UTC−12 and UTC+14. An activity event that fails is dropped.
- **Past times are not limited.** Nothing rejects an activity event because its `at` is five days old. The day only has to match the event's own time. That is deliberate: rejecting old events would erase offline study.

An analytics endpoint should copy all three: clamp the future, check the local day against the event's own time, and accept the past. It should also record `ingestTime` from the server clock, because that is the only time the pipeline can fully trust.

One more consequence of local days: the day 14 October in UTC+14 starts at 10:00 UTC on 13 October, and in UTC−12 it ends at 12:00 UTC on 15 October. No job can close a local day before about noon UTC the next day, even if every device is online. [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers the calendar side.

### Watermarks and allowed lateness

A **watermark** is the pipeline's statement "I believe every event with event time up to W has now arrived." It is a guess, usually "processing time minus a margin". A result for a period becomes publishable once the watermark passes the end of that period.

**Allowed lateness** is how long after the watermark you still accept events for a period and update its result. Events later than that are **too late**: you drop them, or set them aside and count them so you know how many there were.

For a nightly batch job the same ideas take a simple form. Store raw events partitioned by **ingest day**, so a late event is appended to today's files and old files never change. Store results partitioned by **event day**. Each night, recompute the results for the last seven event days from the raw events that could contain them, and replace those seven partitions whole. This is called **restating** a result: publishing a corrected value for a period you already reported. The seven days are the allowed lateness. Because each run replaces partitions instead of adding to them, running it twice gives the same answer, which makes retries safe ([Workflow and job orchestration](19-workflow-and-job-orchestration.md) covers scheduling such jobs).

You must recompute rather than add the late arrivals, because a count of distinct learners does not add up. A late event from a learner who was already counted that day changes nothing; one from a learner never seen that day adds one. Only the raw events can tell the two apart, or a mergeable approximate structure such as a HyperLogLog sketch, which estimates distinct counts and can be combined with another.

### A worked example: yesterday's active learners keep rising

Suppose 10,000 learners were really active on 14 October (use UTC days here to keep the arithmetic plain). The nightly job runs at 02:00 UTC each day.

| Run | Distinct learners seen for 14 Oct | Added by this run | Why they were late |
|---|---|---|---|
| 15 Oct, 02:00 | 9,620 | none (first count) | Online learners, plus offline ones who reconnected the same evening |
| 16 Oct, 02:00 | 9,870 | 250 | Studied offline in the evening, reconnected the next day |
| 17 Oct, 02:00 | 9,940 | 70 | Offline for two days |
| 18 to 21 Oct | 9,985 | 45 | Offline laptop, reconnected later in the week |
| After 21 Oct | 9,985 | 15 arrive, too late | Outside the 7-day window |

With no lateness window, the job counts once and never looks back: 9,620, which is 3.8% low. With a 7-day window, the published value rises to 9,985, 0.15% low.

Three things to see in this table.

First, only learners whose every event that day was late get added. A learner who did one lesson online and two offline was counted on the first run. So 3.8% of learners missing does not mean 3.8% of events were late; the two shares differ, and both are worth tracking.

Second, without restating, the error is not random. The missing learners are the ones who study offline: people with poor connections, people who travel. Any comparison by region or device type would show those groups as less engaged than they are.

Third, the most recent day is always the least complete. A chart of daily actives drawn from provisional numbers shows a dip at its right edge every single day. Dashboards should mark the last seven days as provisional, for example with a lighter colour, so nobody reports a drop that is only lateness.

## Data quality

A pipeline can fail without any error: it runs, writes a table, and the table is wrong. Treat the output like code and test it after every load. A **data quality check** is an assertion about the data that fails the job when it is false. Four kinds catch most problems.

| Check | Rule (example for a learner events table) | What it catches |
|---|---|---|
| Freshness | The newest `ingestTime` is less than 26 hours old | The collection endpoint or the nightly job stopped |
| Volume | Today's event count is within 50% of the same weekday's average over four weeks | A client release that stopped emitting, or one that emits ten times too much |
| Uniqueness | No `eventId` appears twice after deduplication | Retries counted twice; a dedupe step that was skipped |
| Referential | Every `lessonId` and `taskId` exists in the content of the event's `appVersion` | Renamed content, typos in emitting code, junk sent by a script |

Uniqueness deserves a note. The client will send some events more than once: a post times out after the server stored it, and the client retries. This is the at-least-once delivery described in [chapter 5](05-asynchronous-work.md#delivery-guarantees). The fix is to deduplicate on `eventId` when loading, keeping the first copy, across the whole 7-day window rather than one day, because the retry may land in a different ingest day.

Referential checks need the content as it was. Hoist's content index (`lib/progress/content-index.ts`) is built from the current content, and lessons do get renamed and moved. Keep a copy of the content ids for each released app version, and check each event against the version that sent it.

When a check fails, stop and keep yesterday's published results rather than publish numbers you know are wrong. And count rejected and too-late events as metrics of their own: a rising "too late" count says your lateness window no longer matches how people use the product.

## Privacy in pipelines

Analytics is where teams most easily collect too much personal data, because each extra field looks harmless. [Observability for frontend engineers](../04-systems/06-observability.md#privacy-is-a-design-constraint) set Hoist's rules for telemetry; they apply here with more force, because analytics keeps data longer and more people query it.

**Aggregate on the device.** Instead of sending every check result, the device can send one summary per local day: minutes, lessons opened, tasks passed, and for each task the attempt it passed on. The server then never holds a timeline of one person's clicks. Hoist already keeps per-day counters in `activity_days`, with per-device `sources` merged by maximum (`lib/db/schema.ts`), so a daily summary is a small step from numbers the app already computes.

**Make it opt-in.** Operational logs are needed to run the service. Product analytics is not. Ask in settings, default to off, and let a learner change their mind; when they opt out, stop sending and delete what the device has queued.

**Pseudonymise.** **Pseudonymisation** replaces a direct identifier, such as an email or account id, with a token that cannot be traced back without information kept elsewhere. A random id per install is the simplest. It counts devices rather than people, so one learner with a laptop and a phone counts twice. If you need people, derive the subject from the account id with a keyed hash (an HMAC: a hash that also takes a secret key), keep the key outside the analytics store, and rotate it on a schedule so old and new tokens cannot be joined. Pseudonymous data is still personal data under laws such as the EU's General Data Protection Regulation (GDPR); it lowers the risk, it does not remove the duty.

**Set retention.** Decide how long each table lives before you create it. For example, raw events for 30 days, which covers the 7-day restatement window with room to rerun a broken job, and daily aggregates for two years. Delete by dropping whole partitions, which columnar stores do cheaply. Suppress small groups in reports, such as any count under 10, so a breakdown cannot point at one person.

**Change the privacy page first.** `app/privacy/page.tsx` lists, under "What Hoist does not do", "No analytics, advertising or third-party trackers." That is a promise. Any pipeline starts with a change to that page saying what is collected, why, for how long and how to opt out, reviewed before the code ships. [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md) turns this into inventories, retention as code and deletion that reaches every copy.

## Estimate: event volume and lateness at 1 million learners

Use chapter 1's numbers: 1,000,000 registered learners and 100,000 daily learners. Every other input is an assumption, stated so you can change it.

| Step | Arithmetic | Result |
|---|---|---|
| Daily learners | Chapter 1 | 100,000 |
| Raw events per learner per day | Assumption: lesson and step opens, check results, hints, reviews | 50 |
| Events a day | 100,000 × 50 | 5,000,000 |
| Bytes per event as JSON | Assumption: envelope plus a few ids | 400 B |
| Raw bytes a day | 5,000,000 × 400 B | 2 GB |
| Raw bytes a year | 2 GB × 365 | 730 GB |
| Compressed in columns | 730 GB ÷ 8 (assumed ratio) | about 91 GB, 0.09 TB |
| On-device daily aggregates instead | 100,000 × 1 KB × 365 ÷ 8 | about 4.6 GB a year |
| Raw events at 50 million registered learners | 0.09 TB × 50 | about 4.6 TB a year |

This assumes every daily learner sends data; with opt-in at, say, 20%, divide each line by five.

Now lateness. Assume three groups of daily learners:

- 85% are online whenever they use Hoist; their events arrive within seconds.
- 12% lose the connection during some sessions but reconnect the same day; their events are hours late, under 24.
- 3% study whole sessions offline and send everything on their next online visit, which for half of them is more than 24 hours later.

If offline learners produce as many events as anyone else, the share of events more than 24 hours late is 3% × 50% = 1.5%. That is 5,000,000 × 1.5% = 75,000 events a day.

What the estimate says: volume is not the hard part. A year of raw events fits on one disk at chapter 1's scale, and on a few at 50 times the learners. The hard part is the 1.5%, because those events come from learners who differ from the rest, and because every daily number must stay open for a week. Design effort goes into lateness, deduplication and privacy, not a large warehouse.

## What I would choose for Hoist

**No pipeline yet.** Build one when a specific product question needs it and cannot be answered from a test, a survey or a conversation with learners. Hoist must run with `npm install && npm run dev` and no paid services (`SPEC.md` section 1), and its privacy page promises no analytics. Both are worth more than a dashboard nobody has asked a question of.

**When a question arrives**, the first version would be:

1. A change to the privacy page and a settings toggle, default off.
2. On-device daily aggregates, one per local day, sent after the day ends, with an `eventId`, a schema version and a random per-install subject. No raw clicks and no free text.
3. A first-party collection endpoint in the same app, its body validated with a strict Zod schema, its size capped like the other routes, and rate-limited per client with a token bucket like the one in `lib/auth/rate-limit.ts`, which today covers only the sign-in and account routes. It clamps future times with the same 10-minute slack, checks days with `isPlausibleLocalDay`, and stamps `ingestTime`.
4. Storage outside the app database: never `data/hoist.db`. Raw aggregates land in files partitioned by ingest day; a nightly batch job deduplicates on `eventId`, runs the four quality checks, and rewrites results partitioned by event day with a 7-day restatement window.
5. Retention set in the registry: 30 days for raw, two years for daily results.

**Streaming only for a real-time need**, named and owned, such as a live view for a teacher running a class. Even then, keep the nightly batch as the source of record and let the stream feed only the live view.

The trade-off: daily numbers that are provisional for a week, and less detail than raw click streams would give. In return, the sync writer is untouched, the privacy cost is small and visible, and every number can be recomputed from stored inputs. Experiments ([Experimentation and feature platforms](21-experimentation-and-feature-platforms.md)) will add exposure events on top of this, and the same contract and lateness rules apply to them. The full design for learner events is the subject of the practice exercise [Design a learner metrics pipeline](../07-practice/26-design-a-learner-metrics-pipeline.md).

## Key takeaways

- Analytical questions scan most of the data; running them on Hoist's single SQLite writer stalls sync (`saveProgressDiff`), grows the write-ahead log and only sees signed-in learners, so analytics gets its own copy and its own store.
- Most product questions are fine with daily answers: start with a nightly batch, and add streaming only for a named real-time need.
- Treat analytics events as contracts: event id, event time, server-set ingest time, schema version and a pseudonymous subject; evolve them additively; list them in a registry; and allow no free text, so learner code can never enter.
- Offline devices make data arrive days late: partition raw data by ingest day and results by event day, recompute distinct counts over a 7-day window, and mark recent days as provisional.
- Test the data after every load (freshness, volume, uniqueness on event id, referential checks), and change the privacy page, opt-in and retention before collecting anything.

## Try it

Write three analytics event schemas Hoist might emit, as Zod or as a table, each with `eventId`, `eventTime`, `ingestTime`, `schemaVersion` and a subject, and mark them illustrative. Name the product question each one answers. Check that none can carry learner code or free text.

Then invent a dataset of about 30 events across 8 learners for one day, say 14 October, with an ingest time on each. Make most arrive within minutes, a few the next day, a few two to six days later and two after more than a week, and include one duplicate `eventId`. Compute distinct active learners for 14 October twice: counting only events that arrived by 02:00 on 15 October, and counting everything that arrived within 7 days. Deduplicate first. In a short paragraph, explain the difference, which learners caused it, and what a dashboard should show on 15 October. Keep it under an hour.

## Senior signals

- They refuse to run analytical queries against the product database, and can explain the cost in terms of the specific writer, lock and log involved.
- They ask "when does this event arrive, relative to when it happened?" before designing any daily number, and build restatement into the first version.
- They treat every new analytics field as new personal data: named purpose, retention, opt-in and a privacy page change before the code ships.

---

Next: [Experimentation and feature platforms](21-experimentation-and-feature-platforms.md)
