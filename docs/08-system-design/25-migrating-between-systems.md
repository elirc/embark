# Migrating between systems

> **Reading time:** 18 minutes
> **Prerequisites:** [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [From one box to many](02-from-one-box-to-many.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Event-driven architecture and streaming](08-event-driven-architecture.md), [Workflow and job orchestration](19-workflow-and-job-orchestration.md)
> **Summary:** Replacing one system with another while it runs: inventory, backfill, keeping both in step, verification, shadow traffic, cutover with rollback, decommissioning, and three Hoist migrations worth rehearsing.

In this chapter a **migration** means moving a responsibility (some data, some traffic, or a code path) from an **old system** to a **new system** while the product keeps running: a database to another database, a rate limiter from memory to a shared store, data from one kind of browser storage to another. **Cutover** is the moment a responsibility switches from old to new. **Decommissioning** is switching the old system off and deleting its code.

Earlier chapters covered the narrow cases: a schema change inside one database in [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), Hoist's move from SQLite to Postgres in [From one box to many](02-from-one-box-to-many.md), the dual-write problem in [Asynchronous work](05-asynchronous-work.md), and change data capture in [Event-driven architecture](08-event-driven-architecture.md). This chapter is the general playbook across any two systems.

The argument is simple. Most migrations do not fail at cutover, which gets the attention, the rehearsal and the senior engineer on call. They fail in the long tail, when the new system carries 95% of the work, the old one still carries 5%, and both run for years because nobody wrote down what "done" means.

## Why migrations fail

Four causes account for most stalled migrations. None of them is a hard technical problem. Each one is a gap in the plan.

**Unknown readers and writers.** You know about the main application. You may not know about the nightly report that reads the old table or the script someone runs once a quarter. Each unknown reader breaks when you switch the old system off. Each unknown writer keeps changing the old system after cutover, and those changes never reach the new one. Hoist is small, and it still has a surprising example. The Studio store in `lib/studio/store.ts` writes the key `hoist:studio:v1`, and the same file listens for the browser's `storage` event, so *another open tab* is a reader and a writer of that key. A migration that only thinks about "the page" misses the tab next to it.

**Drift.** **Drift** is a difference between two copies of data that should be the same. Once two systems hold the same data, every partial failure, bug or manual edit can make them disagree. Drift is quiet. Nothing errors; the answers just differ, and you find out when a learner does.

**No done criteria.** "Move to the new store" is a direction, not a goal. A **done criterion** is a check that is either true or false, such as "the old table has received zero writes for 30 days, its code is deleted, and its backups have expired". Without one, a migration stops at the point where it feels finished, which is usually just after cutover.

**No owner for decommissioning.** Building the new system is visible work. Removing the old one is cleanup, which gets no launch announcement. Meanwhile the old system must still be patched, backed up and secured, and every request to delete a person's data must reach two places ([Privacy, compliance and the data lifecycle](26-privacy-compliance-and-data-lifecycle.md) explains why that hurts). Name the person who owns decommissioning on the first page of the plan, and give them a date.

## The phases

Treat a migration as a project with phases. Each phase has its own check that must pass before the next starts, and its own way back.

1. **Inventory.** List every reader and writer of the old system: code paths, scripts, jobs, people with console access. Confirm the code search with the old system's own logs, which also show callers outside the repository.
2. **Build.** Build the new system and a way for the code to reach either one, usually an interface with two implementations.
3. **Backfill.** A **backfill** is a bulk copy of data that already exists, as opposed to new writes.
4. **Keep in step.** Make new writes to the old system reach the new one.
5. **Verify.** Prove the two systems hold the same data and give the same answers.
6. **Shift reads.** Serve reads from the new system; writes still go to the old one.
7. **Shift writes.** Send writes to the new system, and copy them back to the old one for a while so you can go back.
8. **Decommission.** Stop the reverse copy, remove the old code paths, switch the old system off, and delete its data once backups and legal holds allow.

| Phase | Check before moving on | Rollback available | Cost of rolling back |
|---|---|---|---|
| Inventory | Every reader and writer listed with an owner | Nothing to undo | None |
| Build | New system passes its tests; old system untouched | Delete the new code | Wasted work only |
| Backfill | Row counts and checksums match for copied ranges | Drop the new copy | Time spent copying |
| Keep in step | Lag is measured and below a limit; drift is measured | Turn off the copy stream | None to users |
| Verify | Diff budget met for an agreed period | Stay on old | None to users |
| Shift reads | Error rate and latency unchanged; shadow comparison clean | Flip reads back to old | Seconds; old is still the source of truth |
| Shift writes | No missed writes; reverse copy keeping old current | Flip writes, then reads, back to old | Small, if the reverse copy kept up |
| **Point of no return:** stop the reverse copy | Done criteria met for the agreed period | Only a new migration in the other direction | Days to weeks |
| Decommission | Old system has no traffic; its code is deleted | None | Restore from backup, losing later writes |

Up to and including the write shift, rollback is a switch you flip. The **point of no return** is the moment the old system stops receiving changes, because from then on it falls behind, and going back means copying data again. Put that moment in the plan as a decision with a date and a named approver.

Not every migration needs every phase. A product that tolerates a short read-only window can skip "keep in step": stop writes, backfill, verify, switch, as [From one box to many](02-from-one-box-to-many.md) chose for Postgres. Short-lived state, like a rate-limit bucket, may need no backfill. Write down which phases you skip, and why.

## Keeping two systems in step

During the middle phases, writes still reach the old system, and the new one must see them. There are three ways to do that.

| Method | How it works | How it drifts | When to use it |
|---|---|---|---|
| App-level dual write | The application writes to old, then to new | Any failure between the two writes leaves them different, for good | Almost never; only with a reconciliation job behind it |
| Change data capture, old to new | A connector reads the old database's change log and applies each change to the new system | It lags, but it does not lose changes as long as the log is kept until the connector reads it; drift comes only from bugs in the transform | When the old system has a readable change log |
| Reverse replication, new to old | After the write shift, changes to the new system are copied back to the old one | As above, in the other direction | To keep rollback possible after the write shift |

**App-level dual writes drift.** [Asynchronous work](05-asynchronous-work.md) explains the dual-write problem: two writes to two systems share no transaction, so they cannot succeed or fail together. A process killed between them, a timeout on the second, or a deploy at the wrong moment leaves the systems different, and nothing records that it happened.

Put a number on it. Suppose Hoist's sync route makes an average of 100 writes a second (*assumption*: a third of the 300-a-second peak estimated in [Approaching a system design](01-approaching-a-design.md)). Suppose 1 write in 10,000 hits a partial failure (*assumption*; measure your own timeout and crash rates). The migration's middle phases last 30 days.

1. Writes a day: 100 × 86,400 = 8,640,000.
2. Mismatches a day: 8,640,000 × 0.0001 ≈ 864.
3. Mismatches over 30 days: 864 × 30 ≈ 25,900 rows that differ.

Make the failure rate a hundred times better, 1 in 1,000,000, and you still get about 8.6 a day, or about 260 over the month. The number is never zero. Drift is write rate × partial-failure rate × days, so a dual write needs a reconciliation job that finds and fixes differences, and a short transition is safer than a long one.

**Change data capture** (CDC) avoids the gap. As [Event-driven architecture](08-event-driven-architecture.md) describes, it reads the database's own record of committed changes, so every committed write appears, in commit order, and a crashed connector resumes from its last position. The cost is **lag**: the new system is some seconds behind. You can measure and alarm on lag; you cannot alarm on silent drift. Hoist cannot use CDC while it is on SQLite; after the move to Postgres it can.

**Reverse replication** keeps rollback alive. After the write shift, every write that does not reach the old system is data a rollback would lose. So copy from new to old until you are confident, with the same lag and drift checks pointed the other way.

## Backfills at scale

At scale a backfill runs for hours or days and shares machines with live traffic. [Zero-downtime migrations](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) lists the habits for a backfill inside one database, and [Workflow and job orchestration](19-workflow-and-job-orchestration.md) covers long jobs that must finish. Across two systems three properties matter most:

- **Chunked.** Copy a bounded range of keys at a time, in key order.
- **Checkpointed.** After each chunk, record the last key copied, in a place that survives a crash. A restart begins at the checkpoint, not at the start.
- **Idempotent.** Copying a chunk twice gives the same result as copying it once. Then a retry after a crash is always safe, because you never have to work out exactly which rows made it.

### The race with live writes

A backfill and live writes touch the same rows. Here is the race, step by step, for one saved-code row:

1. The backfill reads the row from the old system. Its `updatedAt` is 10:00.
2. A learner saves new code. The live path writes it to the new system with `updatedAt` 10:01.
3. The backfill writes its 10:00 copy to the new system, over the top of the 10:01 one.

The learner's work is gone, and no error was raised. The guard is a **conditional write**: the backfill writes only if the target has no copy, or has an older one. Every row needs a version number or a timestamp for this to work.

*Illustrative sketch, not code from the repository.*

```sql
-- Backfill write into the new store: never replace a newer row.
INSERT INTO saved_code_new (user_id, scope, scope_id, body_ref, updated_at)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT (user_id, scope, scope_id) DO UPDATE
  SET body_ref = excluded.body_ref, updated_at = excluded.updated_at
  WHERE saved_code_new.updated_at < excluded.updated_at;
```

This is the same idea as "a write older than the deletion stores nothing" in [Zero-downtime migrations](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md): an older copy can never replace a newer one, so the order in which writes arrive does not matter. The comparison is strict (`<`), so a backfill copy with the same timestamp as a live write changes nothing. Deletions need the same care: if a live delete removes the row from the new store after the backfill read it, this insert brings the row back. Record deletes as tombstones that the backfill checks, as Hoist already does for saved code with the `code_deletions` table in `lib/db/schema.ts`.

### Duration arithmetic

Estimate a backfill before you start it; the number decides whether it runs in a night or needs a month of scheduling:

duration ≈ data size ÷ (copy rate × share of time spent copying)

The **share of time spent copying** is the throttle. A backfill that copies for 250 ms, then pauses for 750 ms, runs at a quarter of its full rate and leaves the rest to learners. Per-item costs matter too: many small rows take longer than their bytes suggest, because each pays for a round trip. The worked estimate for Hoist's saved code is near the end of this chapter.

## Verification

You verify at three levels, from cheap to thorough.

**Counts.** Compare row counts per table, and per key range within a table. Counts are fast and catch whole missing chunks. They miss rows that exist on both sides but differ.

**Checksums.** For each key range, hash every row's contents in a fixed format, combine the hashes, and compare the result between old and new. Work per range, not per table, so a mismatch tells you where to look: split the range in two and repeat until you find the rows. Convert types before hashing, because a timestamp stored as milliseconds on one side and as a time-zone-aware value on the other never matches byte for byte.

**Shadow reads.** A **shadow read** sends a real read to both systems, returns the old system's answer to the user, and compares the two answers in the background. It tests what users see, so it catches bugs a checksum cannot, such as a wrong sort order or a missing filter.

A **diff budget** is the number of unexplained differences you will accept before moving on, agreed before you start. "Zero differences" stalls the project, because some differences are expected, such as a row written during the comparison. So classify every difference: expected ones get a rule that ignores them, unexpected ones get a bug fix, and the budget applies to what is left.

**Sampling** decides how many comparisons are enough. A useful approximation: if n random checks find no differences, you can be about 95% confident the true rate is below 3 ÷ n. So 3,000 clean samples put it below about 0.1%, and 300,000 below about 0.001%. Use full checksums for stored data and samples for read paths, which are too expensive to compare on every request.

## Shadow traffic

**Shadow traffic** goes further than shadow reads. You copy real requests, including writes, to the new system, run them fully, and throw the responses away. Learners see only the old system's answers; you see how the new one behaves on real load and real inputs.

The danger is **side effects**: anything a request does beyond computing an answer. A shadowed password reset sends the learner a second email; a shadowed checkout could charge a card twice. A shadow environment needs every side effect switched off or redirected.

Hoist already has the seam for email. `lib/mail/index.ts` puts delivery behind a `Mailer` interface with one method, `send`. `ConsoleMailer` prints the message to the console; `NullMailer` drops it and logs that it did. `getMailer()` returns `NullMailer` in production unless a mailer is configured, and `setMailer()` replaces the mailer outright. A shadow instance runs with `NullMailer` (leave its mailer unconfigured, or call `setMailer(new NullMailer())`), and the reset route in `app/api/auth/reset-request/route.ts` then does all of its work except the send. Billing has the same kind of seam: `getBillingProvider()` in `lib/billing/provider.ts` returns `NotConfiguredBillingProvider` when `BILLING_PROVIDER` is unset, so a shadow cannot start a checkout.

Two Hoist details show why seams on outgoing calls are not enough on their own:

- **Database writes are side effects too.** The same reset route calls `createResetToken`, which writes a row. Point the shadow at its own copy of the data, or it creates real reset tokens.
- **Shared limits see the copied traffic.** `guardMutation` in `lib/auth/api.ts` keys rate-limit buckets by client IP, which `clientIp` in `lib/auth/request.ts` takes from the first `X-Forwarded-For` entry. If the copier does not pass that header through, every shadowed request seems to come from one address, the shadow answers 429 to almost everything, and the comparison is useless.

Before counting differences against the diff budget, normalise fields that must differ, such as generated ids and timestamps.

## Cutover and rollback

Cutover is two switches, not one, and you flip them at different times.

**The read switch** comes first: a flag decides which system answers reads. Hoist has no flag service; its switches are server environment variables, such as `BILLING_ENABLED` and `BILLING_PROVIDER` (read by `getBillingProvider()`), as [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) describes. Changing one needs a restart, which is fine for a migration. Before flipping reads, check the lag from old to new. If the new system is 10 seconds behind, a learner who saves code and reloads sees the version from 10 seconds ago. Wait until the lag is well below the time a person takes to reload, or send a user's reads to the old system for a short time after that user writes. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) covers moving a switch a percentage at a time.

**The write switch** comes once reads have run cleanly on the new system for an agreed period. Writes now go to the new system, and reverse replication keeps the old one current. Rolling back means flipping writes back first, then reads.

**How long rollback stays possible** is a decision. Rollback is cheap while reverse replication runs, so keep it running for longer than your slowest feedback loop: if some problems show up only in a monthly report, keep the way back open for at least one month. Then hold the point-of-no-return review, check the done criteria, and stop the reverse copy.

## Strangling code paths

Migrations also move code. The **strangler pattern** (named in Martin Fowler's article "StranglerFigApplication") replaces an old system piece by piece: a routing layer sits in front of it, one route or function at a time moves to the new implementation, and the old one serves everything not yet moved. Each piece has its own small cutover and rollback. When nothing routes to the old code, you delete it.

The routing layer can sit in two places:

- **Inside the code, behind an interface.** `getBillingProvider()` is a working example of the seam. Adding a real provider means adding one `case` to its `switch`, keyed on `BILLING_PROVIDER`. Its callers in `app/api/billing/checkout/route.ts`, `app/api/billing/manage/route.ts` and `app/settings/page.tsx` do not change.
- **In front of the code, by path.** A layer 7 proxy (one that routes by HTTP method and path) can send `/api/billing/*` to a new service and everything else to the existing app. [API gateways and the edge](16-api-gateways-and-the-edge.md) covers that routing layer.

Strangle along data boundaries, not just URL boundaries. A route that moves to a new service but still writes the old service's tables has moved only half way. In Hoist, the comment in `lib/billing/provider.ts` says a future billing webhook would set a learner's plan through `setPlan` in `lib/auth/accounts.ts`, so moving billing out means deciding who owns the plan ([Service boundaries and contracts](07-service-boundaries-and-contracts.md)).

## Three Hoist migrations worth rehearsing

These three are worth planning before you need them. They differ in kind: one has almost no data, one lives on learners' own devices, and one has a lot of data.

### 1. The rate limiter: from process memory to a shared store

`lib/auth/rate-limit.ts` keeps token buckets in a `Map` inside one process. Its header comment names the migration: "A multi-instance deployment needs a shared store (Redis, the database) behind the same `RateLimiter` interface". [From one box to many](02-from-one-box-to-many.md) noted that `take` must become asynchronous for a store across the network, so `guardMutation` and its callers must `await` it. That interface change is the build phase.

The interesting part is the backfill: there is none. The slowest rule in `AUTH_RATE_LIMITS` is `reset-request`, with a capacity of 5 and one token every 300,000 ms, so an empty bucket refills completely in 5 × 5 minutes = 25 minutes. A bucket that starts fresh in the new store differs from the old one for at most 25 minutes, and the worst case is one extra burst of attempts per client per route. That is acceptable, so this migration skips "backfill" and "keep in step". **State with a short life migrates by waiting, not by copying.**

Verification is a shadow: call both limiters, enforce the old one's answer, and log disagreements. Expect one known difference: with several instances, the old limiter allows several times the rate, which is the bug being fixed. Cutover and rollback are the same switch. The done criterion: the in-memory implementation and its `globalThis.__hoistRateLimiter` slot are gone from the server path.

### 2. Studio data: from localStorage to IndexedDB on every device

Studio keeps notes, drafts, collections and attempt history in one JSON value in `localStorage`, under `STUDIO_STORAGE_KEY = "hoist:studio:v1"` in `lib/studio/data.ts`. `lib/studio/store.ts` reads it with `localStorage.getItem` and writes the whole value back with `setItem`. `localStorage` is synchronous with a small quota per site, and `docs/learning-studio.md` notes that the quota can be reached before Studio's own limits. Hoist's progress store already uses IndexedDB through idb-keyval (`lib/progress/local.ts`).

This is a **client-side migration**: the "database" is spread across every learner's devices, and each one migrates on its own when it first runs new code. You cannot run one backfill and check it, and you cannot control when old code stops running. Hoist's service worker never forces an update. `lib/offline/register.ts` says a newly installed worker "waits (no automatic `skipWaiting`)", and the notice in `components/offline/OfflineUi.tsx` applies the update only when the learner presses Reload. So an old tab can run old code for weeks, and a device left unused for months may open with the old version first.

Three facts about the current code shape the plan:

- **The old reader rejects new shapes.** `parseStudioData` throws unless `version` is 1. In `store.ts`, `read()` catches that error and reports `storageError: true`. An old tab that meets an unfamiliar value shows a storage error rather than misreading it. That read is a safe failure, and it is worth keeping, but the tab's next save still replaces the value, as the next point explains.
- **The old writer overwrites without looking.** `persist()` calls `setItem` with the tab's whole in-memory copy. An old tab still open after migration will keep writing version 1 data to the old key. The new code must treat any later write to that key as "an old tab changed something", not ignore it.
- **The tab-to-tab signal is localStorage-only.** `onStorage` listens for the `storage` event, which the browser fires only for `localStorage` changes. IndexedDB writes raise no event in other tabs, so the new version needs another signal between tabs, such as a `BroadcastChannel`.

The phases on one device: on first run the new code copies the key into IndexedDB (the backfill), keeps the `localStorage` copy, and uses IndexedDB from then on. While old tabs may exist, it keeps in step both ways: it mirrors its writes back to the old key while they fit the quota, and imports any write an old tab makes there. `mergeStudioData` is the wrong tool for that import. It was written for backup files, so it keeps existing local notes and drafts and would throw away an old tab's newer edit. Decommissioning has two steps: stop mirroring once old versions are rare, and, much later, remove the one-time import path, so that a device that wakes after a year still finds its data.

### 3. Large saved-code bodies: from database rows to object storage

[Data at scale](03-data-at-scale.md) proposes storing each `saved_code` file body above about 64 KB in object storage, under a name made from a hash of its content, and keeping only that name in the row. A row can hold up to 50 files of 200,000 characters each (`MAX_FILES` and `MAX_FILE_CHARS` in `lib/progress/limits.ts`).

Order the phases so that no row is ever unreadable. First ship a reader that understands both shapes: a body inline in `files`, or a reference to an object. Then switch new writes to the new shape, writing the object first and the row second. Because the object's name is the hash of its content, uploading it twice is harmless, and a crash between the steps leaves an unused object, which a periodic sweep deletes once it is old enough that no write can still be in flight, rather than a row pointing at nothing. Then backfill old rows with a conditional write: if the row's `updated_at` has changed since the backfill read it, a live write has already moved it, and the backfill skips it.

Verification: count the rows that still hold an inline body over 64 KB, and expect zero. For a sample of rows, rebuild the file set from the references and compare its hash with one computed before the move. Account deletion must now delete objects too, which the database cascade on `saved_code` does not do; make that a done criterion.

### A worked estimate: the saved-code backfill

The inputs are assumptions to replace with measurements from a rehearsal:

- 100 GB of large code bodies to move. *Assumption.*
- The copy path (read the row, upload the object, update the row) moves 20 MB/s at full speed. *Assumption.*
- To protect live traffic, the backfill copies 25% of the time and pauses the rest. *Assumption; set it so live latency does not move.*
- Average large body: 200 KB. *Assumption.*

The arithmetic:

1. At full speed: 100,000 MB ÷ 20 MB/s = 5,000 seconds, about 83 minutes.
2. Throttled to 25%: 20 MB/s × 0.25 = 5 MB/s, so 100,000 MB ÷ 5 MB/s = 20,000 seconds, about 5.6 hours.
3. Objects: 100,000 MB ÷ 0.2 MB = 500,000 objects. In chunks of 500, that is 1,000 chunks, so a crash costs at most one chunk: about 100 MB, or 20 seconds of throttled copying.
4. If each upload takes 50 ms (*assumption*) and they run one at a time, 500,000 × 50 ms = 25,000 seconds of waiting on uploads alone, five times the 5,000 seconds that bandwidth needs at full speed. So run several uploads at once. Eight at a time brings that to about 3,100 seconds, under 5,000, and bandwidth is the limit again.

So the backfill fits in one quiet night, with a checkpoint after every chunk. Compare an app-level dual write of large bodies over a 30-day transition, with 10 of the 100 writes a second assumed earlier being large-body writes (*assumption*). At 1 partial failure in 10,000: 10 × 86,400 × 0.0001 ≈ 86 mismatched rows a day, about 2,600 over the month, each a learner who might resume from older code. The one-way, object-first order removes that risk.

## What I would choose for Hoist

- **Use interfaces as migration seams.** `RateLimiter`, `Mailer` and `BillingProvider` already let a new implementation slot in while callers stay the same. Put every new outside dependency behind an interface on the first day; it becomes where a future migration switches and where a shadow switches off side effects.
- **Copy, then switch, with a short read-only window where the product tolerates it.** Hoist's offline queue absorbs a few minutes of 503s, as [From one box to many](02-from-one-box-to-many.md) showed. A window removes the "keep in step" phase, which is where drift comes from.
- **Use shadow reads where correctness is subtle.** Merges, sync responses and anything involving time zones deserve one before the read switch; simple key lookups need only checksums.
- **Avoid app-level dual writes.** Prefer a window, CDC once Hoist is on Postgres, or a write order that is safe to repeat, like the content-addressed objects above.
- **Write the decommission date into the plan.** Name the owner, the point of no return and the done criteria before the first line of code.

The trade-off: windows and one-way copies occasionally inconvenience learners for a few minutes. Dual writes and long parallel runs feel safer, but they cost weeks of reconciliation and leave drift you may never fully find. At Hoist's size, the short, planned inconvenience is the better choice.

## Key takeaways

- Migrations rarely fail at cutover; they stall in the long tail, so define "done" as a true-or-false check and name an owner and a date for decommissioning.
- Run a migration in phases (inventory, build, backfill, keep in step, verify, shift reads, shift writes, decommission), each with its own check and rollback, and name the point of no return in advance.
- App-level dual writes drift at write rate × partial-failure rate × days, which is never zero; prefer a short window, change data capture, or a write order that is safe to repeat.
- Backfills must be chunked, checkpointed and idempotent, and must use conditional writes so an older copy can never replace a newer live write.
- Verify with counts, per-range checksums, shadow reads and a diff budget, and make shadow traffic safe by switching off side effects through seams such as Hoist's `Mailer` and by pointing the shadow at its own data.

## Try it

Write a one-page migration plan for moving the Studio store from `localStorage` to IndexedDB. Read `lib/studio/store.ts` and the top of `lib/studio/data.ts` first. Cover each phase from this chapter, with its verification and its rollback, and write done criteria for both decommissioning steps. Then answer two scenarios in writing. First, a device that has not reloaded for 60 days opens Studio: which code runs first, what does it read, and what happens to edits made before the learner presses Reload? Second, a learner has two tabs open, one on the old version and one on the new, and edits the same note in both: trace each write and say which edit survives, and why. Allow 50 minutes.

## Senior signals

- Before any code is written, they produce the inventory of readers and writers, the phase plan with a rollback for each phase, the point of no return, and a decommissioning owner and date.
- They put a number on drift and on backfill duration, show the arithmetic, and choose the method (window, CDC or a safe write order) from those numbers rather than from habit.
- They find the readers and writers nobody listed, such as a second browser tab, a script or a shadow's side effects, and they make sure the old system's code is gone from the repository when the migration ends.

---

Next: [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md)
