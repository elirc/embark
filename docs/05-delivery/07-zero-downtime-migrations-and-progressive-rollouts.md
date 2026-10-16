# Zero-downtime migrations and progressive rollouts

> **Reading time:** 16 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Feature flags and gating](04-feature-flags-and-gating.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md)
> **Summary:** Change schemas, protocols and behaviour while old code, old browsers and offline queues are still running, and release changes to a few users before all of them.

"Zero downtime" sounds like a promise about the server: no error page during a deploy. That is the easy half. The hard half is that a deploy does not replace every copy of your code at once. For a while, several versions run side by side, and they all read and write the same data.

So here is a more useful definition. **A change has zero downtime when every version that can still be running stays correct.** Correct means it does not crash, does not lose data, and does not undo what a newer version did. In a local-first app like Hoist, "every version that can still be running" includes last week's JavaScript in a tab nobody closed, and tomorrow's replay of events a laptop queued while offline.

Three chapters already name expand and contract, the pattern of adding the new shape, moving to it, then removing the old one: [Migrations with Drizzle, and expand/contract](../02-design/02-data-modelling-and-schema-design.md), [Wide changes](../03-quality/04-refactoring-safely.md) and [Migrations before code](02-ci-cd-and-release-discipline.md). This chapter does not repeat the steps. It is about carrying them out: finding every version still alive, writing backfills that do not stall the app, versioning the protocol, and releasing to a few people before everyone.

## Who is still running old code

Before you plan a migration, list every place where older code can still read or write. For Hoist, there are four.

**Server processes mid-deploy.** Hoist runs one Next.js process against one SQLite file, `./data/hoist.db`. If you start the new process alongside the old one, as [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) suggests, both open the same file for a while. `lib/db/client.ts` applies pending migrations from `./drizzle` the first time a process opens the database, so the new process changes the schema while the old one is still serving requests. The old code must survive the new schema.

**Open tabs.** A learner who opened a lesson on Monday may still have that tab open on Friday. Nothing reloads the page until the learner does, so the tab keeps running Monday's JavaScript against Friday's API.

**Pages controlled by an old service worker.** Hoist's worker (source in `lib/offline/sw.ts`, built into `public/sw.js`) caches the app shell and visited pages. `DECISIONS.md` records **"No automatic `skipWaiting`"**: a new worker waits, and the "A new version of Hoist is ready" notice in `components/offline/OfflineUi.tsx` applies it only when the learner presses Reload. That protects a learner mid-task from a mix of old and new chunks. It also means the old version stays in charge for as long as the learner chooses.

**Offline queues.** When a signed-in learner makes a change, `lib/progress/sync.ts` appends an event to an IndexedDB database called `hoist-sync` (object store `queue`). The queue flushes one second after the last change and retries with backoff from 1 second up to 60 seconds. Offline, the events wait. They were written by the code running when the learner made the change, and they are sent to whatever server is running when the device reconnects.

A fifth reader is easy to forget: the guest store. The IndexedDB rows that `lib/progress/local.ts` keeps (keys such as `code:<scope>:<scopeId>` and `review:<cardId>`) were written by older code and are read by newer code on the next load.

| Who runs old code | How long it can last | What it talks to | What breaks if you ignore it |
|---|---|---|---|
| Old server process | Seconds to minutes during a deploy | The same SQLite file, already migrated | Queries that name a dropped or renamed column |
| Open tab | Days, until the learner reloads | The new API | Requests the new server rejects, or responses the old code misreads |
| Old service worker | Until the learner presses Reload or closes every tab of the app | Cached chunks of its own build | Missing chunks if caches are cleared too early |
| `hoist-sync` queue | As long as the device stays offline | Whatever server is live on reconnect | Old-shaped events rejected and dropped |
| Guest store rows | Indefinitely | The next version of the client | Fields the new code expects but old rows lack |

### How wide is the window?

A rough estimate, with the assumptions stated. Suppose you deploy once a week. The longest offline gap Hoist explicitly plans for is 90 days, how long it remembers deleted code (see the case study below). So events from about 90 / 7 ≈ 13 releases could arrive today, and your server must accept all of their shapes. Deploy daily and it becomes 90. Accepting old shapes for a long time has to be the default.

## A case study: code_deletions

Hoist's app review on 2026-10-15 found a real bug: code deleted on one device came back on another. The sign-in merge took the union of the device's saved code and the server's, so a device that still held a deleted snippet sent it back. The "App review" table in `PROGRESS.md` records the fix, and `DECISIONS.md` records the decision as **"Deleted code is remembered for 90 days"**. It shows how to change a sync protocol while every version in the table above keeps working.

### The schema change is purely additive

The migration `drizzle/0002_code_deletions.sql` creates one new table:

```sql
CREATE TABLE `code_deletions` (
	`user_id` text NOT NULL,
	`scope` text NOT NULL,
	`scope_id` text NOT NULL,
	`deleted_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `scope`, `scope_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
```

Each row is a tombstone: a record that says "this was deleted at this time", kept so other copies of the data can learn about the deletion. No existing table changes. An old server process never queries `code_deletions`, so it does not notice the table. If you roll the server back, the table sits unused; the previous build's `./drizzle` folder has no migration 0002, so there is nothing to apply or undo.

### The new field travels only on full sync responses

`applySync` in `lib/progress/server.ts` adds a `codeDeletes` list to its response only when the request asked for the full merged state:

```ts
...(full ? { data: after, codeDeletes: deletions } : {}),
```

Full responses happen in `signInMerge`, which runs after sign-up, after log-in and on every page load while signed in. Ordinary flushes, the ones a second after each edit, never carry the list. `DECISIONS.md` gives the reason: so ordinary flushes stay small.

Check that reason with numbers. These are assumptions, not measurements. Suppose an active learner deletes 10 snippets a month, so about 30 tombstones are live within the 90-day window. Each entry, such as `{"scope":"snippet","scopeId":"…","at":1760000000000}`, is about 70 bytes of JSON, so the list is about 30 × 70 = 2,100 bytes. A 40-minute session with a flush every 15 seconds makes 40 × 60 / 15 = 160 flushes. On every flush, that is 160 × 2.1 KB ≈ 336 KB per session. On the one full sync at page load, it is 2.1 KB. Across 5,000 learners a day, that is about 1.7 GB of repeated data against about 10 MB.

### Old clients ignore a field they do not know

A tab running code from before this change has no `codeDeletes` in its response type. JavaScript does not reject unknown properties on parsed JSON, so the old code never reads it. That tab may still show a snippet deleted elsewhere, but it does not crash and writes nothing wrong.

The opposite case is a new tab talking to an older server, for example after a server rollback. In `lib/progress/sync.ts`, `withoutDeletedCode` returns the data unchanged when `codeDeletes` is missing. A test in `tests/unit/sync-client.test.ts` is named for exactly this: "an older server without codeDeletes still merges as before".

### A write older than the deletion stores nothing

The dangerous writer is the old one. A tab from last week, or an event queued on a laptop that was offline, can upload a copy of a snippet that was deleted after that copy was saved. `lib/progress/server.ts` handles this in two places. In `applySync`, a saved-code row that comes back after a deletion is dropped unless its `updatedAt` is later than the deletion. In `putCode`, the function behind `PUT /api/code/[scope]/[id]`, an older upload returns the merged copy to the caller but writes nothing:

```ts
const deletion = getCodeDeletion(db, userId, input.scope, input.scopeId);
if (deletion) {
  if (merged.updatedAt <= deletion.at) return merged;
  dropCodeDeletion(db, userId, input.scope, input.scopeId);
}
writeCode(db, userId, merged);
```

Two details matter. The comparison is `<=`, so a copy saved at exactly the deletion time counts as deleted and the outcome does not depend on which request arrives first. And a save genuinely newer than the deletion is new work: it wins and removes the tombstone. The newer copy wins, on server and client alike.

### Why each choice keeps every version correct

| Version still running | What it does | Why it stays correct |
|---|---|---|
| Old server process during deploy | Ignores `code_deletions` | Additive table; no column it reads has changed |
| Old tab | Never reads `codeDeletes` | Unknown field; its behaviour is the old one, not a broken one |
| Old tab or queued event uploading stale code | Sends a copy older than the deletion | Server stores nothing; the deletion stands |
| New tab, older server after rollback | Gets no `codeDeletes` | `withoutDeletedCode` treats a missing list as empty |
| Device offline for more than 90 days | Sends code deleted long ago | Tombstone pruned, so the code returns; the accepted cost of a bounded table |

The last row is a deliberate trade-off. `CODE_DELETION_TTL_MS` in `lib/progress/server.ts` is `90 * 86_400_000` milliseconds, and `listCodeDeletions` prunes older rows each time it runs, so the table cannot grow without limit. A device offline for more than 90 days may restore a deleted snippet. That is an annoyance, not lost work.

## Backfills that do not hurt

A backfill fills a new column or table from existing data. Because it touches every row, it is where a well-planned migration most often hurts production. Five habits keep it safe.

- **Batches.** Update a bounded number of rows per transaction, such as 500. A transaction holds its locks until it ends, so short ones let other work in between.
- **Checkpoints.** After each batch, record the last primary key processed. Walk the table in key order (`WHERE (user_id, scope, scope_id) > (?, ?, ?) ORDER BY … LIMIT 500`) so each batch starts where the last ended.
- **Resumability.** Make each batch idempotent, meaning running it twice gives the same result as once. A crash or a deploy then costs nothing; restart from the checkpoint.
- **Throttling.** Pause between batches. The pause is time you give to live requests.
- **Verifying counts.** Before switching reads, count rows still needing the backfill (`WHERE new_column IS NULL`) and compare totals between old and new shapes. You want to see zero, not assume it.

### Why throttling matters more on SQLite

SQLite allows one writer at a time. Hoist uses write-ahead logging (WAL) mode, which lets readers continue during a write, but a second writer must wait. better-sqlite3 waits up to 5 seconds by default, then fails with "database is locked". Inside the Hoist server process it is worse: better-sqlite3 is synchronous, so a long transaction blocks the Node.js event loop and every request waits, reads included.

A worked estimate, with assumed numbers to replace with a measurement. Suppose you add a `line_count` column to `saved_code` and fill it from the stored files, for 20,000 accounts with 25 rows each: 500,000 rows. Time one batch of 500 on a restored copy of production; say 10 ms.

- **One big transaction:** 500,000 / 500 × 10 ms = 10 seconds of exclusive writing. Sync writes in that window wait, and those waiting over 5 seconds fail.
- **Batches of 500 with a 100 ms pause:** the worst wait for a live write is about 10 ms. Total run time is 1,000 × 110 ms = 110 seconds.

For Hoist, I would run a backfill as a separate script, in the style of `npm run db:migrate`, with batches measured to take 10 to 20 ms and a pause at least five times the batch time. The trade-off is a slower backfill, which nobody notices, for no failed requests, which learners would notice.

## Online schema changes in larger databases

Many teams eventually move to a server database such as Postgres or MySQL, with many writers and far larger tables. There, the same change can lock a busy table for minutes. An online schema change is one made without blocking normal reads and writes for more than a moment.

**Locks.** Most forms of `ALTER TABLE` in Postgres take the strongest lock, blocking reads and writes. Adding a column with a constant default has been a metadata-only change since Postgres 11, so that lock is brief. The trap is the queue: if a long query is running on the table, your `ALTER` waits for it, and every new query waits behind your `ALTER`. Set a short `lock_timeout`, such as 2 seconds, and retry, so a stuck migration fails fast instead of freezing the table.

**Indexes.** A plain `CREATE INDEX` blocks writes until the build ends. `CREATE INDEX CONCURRENTLY` does not, but it is slower, scans the table twice, and cannot run inside a transaction block. If it fails part way, it leaves an invalid index to drop and rebuild.

**Constraints.** Postgres lets you add a check constraint as `NOT VALID`, which applies only to new writes, then run `VALIDATE CONSTRAINT` later under a weaker lock.

**Shadow tables.** For changes the database cannot make in place, tools such as gh-ost and pt-online-schema-change (both for MySQL) create a copy of the table with the new schema, copy rows across in batches, keep the copy current from triggers or the change log, then swap the names in one quick step.

| Concern | SQLite (Hoist today) | Postgres at scale |
|---|---|---|
| Writers | One at a time; others wait, then fail after the busy timeout | Many; row-level locks |
| Add a column with a default | Fast; changes the stored schema only | Fast since version 11 with a constant default |
| Rename a column | `ALTER TABLE … RENAME COLUMN` | `ALTER TABLE … RENAME COLUMN`, brief strong lock |
| Change a column's type | Rebuild the whole table | Often a table rewrite; add a new column instead |
| Build an index | Blocks writers for the build | `CREATE INDEX CONCURRENTLY` |
| Main risk | A long transaction stalls everything | Lock queues behind a long query |

Renaming a column is cheap inside the database in both systems. The cost of a rename is never the SQL. It is every running version that still uses the old name.

## Protocol and event versioning during rollout

The sync protocol lives in `lib/progress/sync-schema.ts`, and both the client and the route handlers validate every body with its Zod schemas. Two properties decide which changes are safe mid-rollout.

**Unknown fields are dropped, not rejected.** The request and event schemas are plain `z.object` schemas, and by default Zod removes keys it does not recognise instead of failing. A newer client can add an optional field and an older server will ignore it. That is the safe direction.

**Unknown event types are rejected.** `SyncEventSchema` is a discriminated union on `type`: `completion`, `reveal`, `code`, `codeDelete`, `activity`, `review`, `achievement` and `settings`. Any other `type` fails validation and the whole request gets a 400. The client then retries the batch one event at a time and drops the events the server refuses, so one bad row does not cost the learner the rest of the queue. That is right for a malformed event. It is wrong for a valid event the server is too old to understand: the learner's change is silently lost.

So: **the reader must learn a new shape before any writer sends it.** Hoist's server and client ship in one build, so the new server is normally live before any browser loads the new client. The exception is a rollback: add an event type, ship it, roll the server back, and new tabs and queued events send a type the old server rejects. For Hoist, I would ship the server's acceptance of a new event type one release before any client sends it. That costs one release of delay, keeps validation strict, and makes rolling back one release always safe. This matches the rules in [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md).

Every event in this file is also state-based and idempotent, as its header comment explains, which is what makes old replays harmless. "Add 10 XP" would count twice on a replay; "this device's total for this day is 40 XP" can arrive twice, late or out of order. Keep that property in every new event type.

## Progressive rollouts

A progressive rollout uses the mix of versions on purpose: give the new behaviour to a few users, watch, and widen only when it looks healthy. A mistake then reaches a few people instead of everyone.

| Kind | Who gets it first | Good for | Needs |
|---|---|---|---|
| Canary | One server instance, or a small slice of traffic | Catching crashes and error spikes from new server code | More than one instance, and a router that splits traffic |
| Percentage | A stable random share of users, such as 5% | Behaviour changes where load or rare data matter | Bucketing by user id, and metrics split by bucket |
| Cohort | A named group: staff, beta testers, one region | Early feedback from people who expect rough edges | A way to tag users |
| Ring | Staff, then beta, then 10%, then everyone | Large organisations with many products | All of the above, plus a schedule |

A canary is a small first deployment that warns you before the main one. With one Hoist process there is no traffic to split, so server canaries are not available, but a cohort is: a release flag that turns new sync behaviour on for staff accounts costs one check. [Feature flags and gating](04-feature-flags-and-gating.md) covers the kinds of flag; a rollout flag is a release flag with a percentage or cohort attached.

Percentage bucketing must be stable, or a user switches between old and new behaviour on each request.

*Illustrative sketch, not code from the repository.*

```ts
import { createHash } from "node:crypto";

/** 0 to 99, stable for a given user and flag. */
function bucket(userId: string, flag: string): number {
  const digest = createHash("sha256").update(`${flag}:${userId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export function inRollout(userId: string, flag: string, percent: number): boolean {
  return bucket(userId, flag) < percent;
}
```

Hashing the flag name with the user id means the first 5% for one feature are not always the first 5% for every feature.

**Dark launches.** A dark launch runs new code in production without showing its results. Before switching Hoist's merge to a new rule, you could run both merges on every sync, keep the old result, and log every case where they differ. You learn how the new code behaves on real data at no risk to learners, at the cost of extra work per request, so dark launches are usually sampled or time-limited.

**Kill switches.** A kill switch turns a behaviour off without a deploy. [Feature flags and gating](04-feature-flags-and-gating.md) uses "disable signed-in sync" as its example; Hoist does not have one today. If it did, switching sync off would leave progress safe in each device's IndexedDB store and `hoist-sync` queue until it came back on. That is a strong argument for local-first design: the off position loses nothing.

Hoist already has one progressive rollout it does not control: because updates apply only on Reload, new client code spreads over days. You cannot stop it or send a reloaded learner back, so anything risky on the client needs a flag the server controls.

## What to watch during a rollout

A rollout is only progressive if someone decides, at each step, whether to continue. Write the stop signals into the release plan before you start, and compare the new group with the old group over the same hours, not with last week.

| Signal | Where it comes from in Hoist | Stop if |
|---|---|---|
| Sync server errors (5xx) | Server logs for `POST /api/progress/sync` | Clearly higher in the new group than the old |
| Rejected sync events (400) | The same route; the client then drops the events | Any increase, because each one is lost learner work |
| Queue depth | `pending` in the client's sync status | Growing in the new group while the old group drains |
| Sync latency, 95th percentile | Server timing per request | Rising toward the 5-second lock wait |
| Client version mix | The worker answers a `GET_VERSION` message with its build version (`lib/offline/sw.ts`) | Old versions not shrinking after a few days |
| Learner outcomes | Completions and saved code per hour | Falling in the new group |

The thresholds are comparisons because Hoist has no traffic history to set absolute numbers from; replace them once it does. Weigh the second row most. A rejected sync event is not an error the learner sees; it is a change they made that never reaches the server. [Observability for frontend engineers](../04-systems/06-observability.md) covers recording these signals, and [Operating what you ship](08-operating-what-you-ship.md) covers turning them into alerts someone answers.

## Rolling back data

With additive migrations, rolling back code is easy: point the server at the previous build. Rolling back data is different, so decide in advance which way you will go. **Rolling forward** fixes the problem with a new release: a migration, a corrective backfill, a code fix. **Rolling back** returns data to an earlier state, usually from a backup, and loses every write made since. Rolling forward is usually better.

Some steps cannot be undone by rolling back code. Name them before you run them:

- Dropping a column or table.
- A lossy transform, such as merging two fields into one.
- Pruning, such as `listCodeDeletions` removing tombstones older than 90 days.
- Anything that leaves the system, such as emails sent.

Put irreversible steps in their own release, after the reversible ones have run long enough to show they are right. The decision to make something permanent is then separate from the decision to make it work.

### What a restore does to a local-first app

[CI/CD and release discipline](02-ci-cd-and-release-discipline.md) shows how to back up `./data/hoist.db` with SQLite's `.backup` command before every migration. Restoring that backup has a subtle effect in Hoist. A signed-in device's `signInMerge` sends only its queued events, not its whole store, then merges the server's answer with its local copy. So after a restore:

- Each device keeps the rows it had, because the merge on the device keeps both copies.
- The server does not get those rows back, because devices do not re-send rows it already acknowledged.
- Tombstones written after the backup are gone, so deleted code still held on a device can return.

Server and devices now disagree until each row changes again. That is why a restore is the last option, not the first. If you must restore, plan a follow-up that asks devices to upload a full snapshot, and test it on a copy first. [Incident response and postmortems](05-incident-response-and-postmortems.md) is where that call gets made under pressure, so make the plan before then.

## Key takeaways

- Zero downtime means every version that can still be running stays correct: old server processes, open tabs, old service workers, offline queues and stored guest rows.
- The version window is counted in releases: with a 90-day offline horizon and weekly deploys, about 13 releases' worth of event shapes can still arrive.
- Hoist's `code_deletions` change shows the pattern: an additive table, a new field only on full responses, old clients that ignore it, and stale writes that store nothing.
- Backfill in small, idempotent, checkpointed batches with pauses, and verify the remaining count is zero; on SQLite, one long transaction stalls every request.
- Roll out to a cohort or percentage first, decide stop signals in advance, prefer rolling forward, and keep irreversible steps in their own release.

## Try it

Plan a rename of the review card's `dueOn` field to `dueDay`. It appears in three places: the `due_on` column of `review_cards` in `lib/db/schema.ts`, `ReviewCardSchema` in `lib/progress/sync-schema.ts` (inside `review` events and full responses), and the `review:<cardId>` rows in the guest store. Write a plan of four to six releases. For each phase, make a table with one row per running version (old server, new server, old tab, new tab, an event queued before the change, a guest row stored before the change) and two columns: what it reads and what it writes. Mark the first phase after which rolling back one release is no longer safe, and the phase that is irreversible. End with one sentence on how long you would wait before the last phase, using the 90-day window. Allow about 45 minutes.

## Senior signals

- Before approving a migration, they list every version that can still be running and say what each reads and writes, including tabs, service workers and offline queues.
- They estimate backfill time from a measured batch on a copy of production and set batch size and pause from that number, rather than running one large update.
- They write stop conditions into a rollout plan before it starts, and treat a rise in rejected sync events as a reason to stop, because each one is lost user work.

---

Next: [Operating what you ship](08-operating-what-you-ship.md)
