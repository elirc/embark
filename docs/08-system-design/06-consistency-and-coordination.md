# Consistency and coordination

> **Reading time:** 15 minutes
> **Prerequisites:** [Data at scale](03-data-at-scale.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md), [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md)
> **Summary:** CAP and PACELC stated precisely, transactions across services, locks and leases, clocks, and conflict resolution, with Hoist's merge, tombstones and clock clamp as real examples.

## Where this chapter starts

[Data at scale](03-data-at-scale.md) covered replication and read guarantees; [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) covered Hoist's sync design. This chapter asks what you give up when machines cannot talk, how machines agree on who does a job, which clock to trust, and how two copies become one again. Examples about a future Hoist with several servers say so.

## CAP, stated carefully

The CAP theorem is often quoted as "consistency, availability, partition tolerance: pick two". That version leads to bad designs. Start with the terms as the theorem uses them:

- **Consistency (C)** means linearizability: every read returns the result of the latest completed write, as if there were one copy of the data. This is not the C in ACID, which is about a transaction keeping the database's rules intact.
- **Availability (A)** means every request that reaches a node that has not crashed gets a non-error answer, eventually. Every request, not most.
- **A partition (P)** is a break in the network that drops or delays messages, so some nodes cannot reach others.

The theorem says: **while a partition lasts, a system with more than one copy of some data must give up either consistency or availability for requests that touch that data across the break.** Two nodes cannot reach each other, and a write arrives at one. Accept it, and the other node serves an older value: available, not consistent. Refuse it until the link returns: consistent, not available.

Networks fail, so partitions are not optional. "Choose CA" is a hope, not a design. The real choice is C or A, and only during a partition.

What CAP does not say matters as much:

- Nothing about the time when the network works, which is almost all the time.
- Nothing about latency. An answer after thirty seconds counts as "available".
- Its availability is all-or-nothing. Refusing writes only on the smaller side of a partition fails CAP's test, yet may be highly available in practice.
- It covers only linearizability. Weaker guarantees, such as read-your-writes, can often survive a partition.
- It is about one piece of data. You choose C or A for each piece of data, not for a system.

## PACELC: the trade-off when nothing is broken

PACELC extends CAP to normal running. Read it as a sentence: if there is a **P**artition, choose **A**vailability or **C**onsistency; **E**lse, choose **L**atency or **C**onsistency.

The "else" half is the one you pay every day. Keeping two copies in step means each write waits for the second copy. Answering from the nearest copy without checking means the answer may be old. Synchronous replication is an EC choice; asynchronous replication is EL.

An estimate shows the price. Suppose a future Hoist keeps its leader in Europe and a synchronous follower on the east coast of the United States, about 80 ms apart for a round trip (an estimate; measure your own links). A 5 ms sync request becomes about 5 + 80 = 85 ms. Sync is debounced and runs behind the UI, so no learner would notice.

Hoist already makes a PACELC choice with no replicas at all. `DECISIONS.md` ("Sync protocol", the read gate) says that on a signed-in page load, reads from the device store wait up to 4 seconds for the account's pull, so a page never shows older code and autosaves it over the account's newer copy. That is consistency over latency, with a deadline. Prefer one side, and limit what you will pay for it.

## Hoist chooses per feature

Hoist today is one Node process and one SQLite file, so its database has no partitions. The partition it meets every day is between a learner's device and the server: a train tunnel, a flight, a school network. Each feature makes its own choice about that break.

| Feature | While the device is offline | Mechanism | Where |
|---|---|---|---|
| Completions, XP, reveals, achievements | Available: recorded locally, merged later | Union and maximum | `lib/progress/merge.ts` |
| Saved code | Available | Newer file wins, plus tombstones | `lib/progress/merge.ts`, `lib/progress/server.ts` |
| Activity minutes and streak days | Available | Per-device counters | `mergeActivity` in `lib/progress/merge.ts` |
| Review cards | Available | Most recent answer wins | `mergeReviewCard` in `lib/progress/merge.ts` |
| Sign-up with a unique email | Consistent: needs the server | Unique index `users_email_unique` | `drizzle/0000_init.sql`, `createUser` in `lib/auth/accounts.ts` |
| Password reset tokens | Consistent: needs the server | Conditional update on `used_at` | `consumeResetToken` in `lib/auth/accounts.ts` |
| Log out | Consistent: needs the server | Menu item disabled offline | `DECISIONS.md`, "App review" |

The rule behind the split: **if two sides acting alone can each be right, choose availability and merge; if they can both be wrong at once, choose consistency.** Two devices that each record a completion are both right, and the union keeps both. Two sign-ups for one email cannot both be right: if two requests race past `createUser`'s check, the unique index makes one insert fail, which becomes `EmailTakenError`.

`consumeResetToken` runs one `UPDATE` on `password_resets` that sets `used_at` only where the token hash matches, `used_at IS NULL` and the token has not expired, and uses `RETURNING` to learn whether a row changed. Check and write are one atomic step, so two clicks on one link cannot both reset the password. This is **compare-and-set**: write only if the current value is still the one you expect.

## Transactions across boundaries

Inside one database, a transaction makes several writes succeed or fail together. Deleting a Hoist account is one statement today: `deleteUser` in `lib/auth/accounts.ts` deletes the `users` row, and sessions, progress, code and certificates go with it through `ON DELETE CASCADE`. SQLite does it all or nothing.

Now picture a future Hoist where deletion crosses three systems: the database, an object store for large saved files, and an email provider that keeps a contact per learner (today `lib/mail/index.ts` has only console and null mailers). No transaction spans all three. The rows go, the object store call times out, and the files stay with no account pointing at them.

### Two-phase commit

**Two-phase commit (2PC)** is the classic answer. A coordinator asks every participant to prepare: do the work, keep the locks, and promise to commit if asked. If all vote yes, it tells them to commit; if any votes no, it tells them all to abort.

Its weakness is blocking. Suppose every participant has voted yes and the coordinator crashes before sending the decision. A participant cannot commit, because it does not know how the others voted, and cannot abort, because someone may already have been told to commit. It waits, holding its locks, and so does every request that needs those rows. Worse, an email provider or object store offers an HTTP API with no "prepare" step, so it cannot take part at all.

### Sagas

A **saga** is a sequence of local steps, each committed on its own, where each step has a **compensating step** that undoes it if a later step fails. There is no global lock, but other readers can see the in-between states, so those states must be safe.

Deletes cannot be undone, so order the steps around a **pivot**: the step after which the saga only moves forward. Steps before it must be reversible; steps after it must be safe to retry until they succeed.

| Step | Reversible? | If it fails |
|---|---|---|
| 1. Mark the account as deleting and end all sessions | Yes: clear the mark | Roll back and report the error |
| 2. Pivot: commit a deletion job row in the same transaction as the mark | Not needed | Nothing else has happened yet |
| 3. Delete the learner's objects in the object store | No, but retryable | Retry with backoff |
| 4. Ask the email provider to delete the contact | No, but retryable | Retry with backoff |
| 5. Delete the database rows (the cascade) | No | Retry; it comes last so the job keeps the ids it needs |

*Illustrative sketch, not code from the repository.*

```ts
type Step = { name: string; run: (userId: string) => Promise<void> };

// Every step is idempotent: deleting something that is already gone succeeds.
export async function continueDeletion(
  job: { userId: string; done: string[] },
  steps: Step[],
  save: (done: string[]) => Promise<void>,
): Promise<void> {
  for (const step of steps) {
    if (job.done.includes(step.name)) continue;
    await step.run(job.userId); // throws on failure; a worker retries the job later
    job.done.push(step.name);
    await save(job.done); // a restart skips finished steps
  }
}
```

Two details make this safe. Each step is **idempotent** (running it twice has the same effect as once), so a retry after a timeout does no harm. And the job row is written in the same transaction as the "deleting" mark, so the intent to finish cannot be lost: the outbox pattern from [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md).

For Hoist, choose a saga with a pivot, never 2PC. The external services cannot join 2PC, and a deletion that takes a minute instead of a millisecond harms no one.

## Locks, leases and fencing tokens

[Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) covered locks inside one process, browser or database. Across machines you need a **distributed lock**: a named lock kept in a shared place, such as a database row or a coordination service, that one process at a time can hold. If the holder crashes, nobody releases it, so distributed locks are almost always **leases**: locks that expire unless the holder renews them.

Leases have a subtle flaw. Process A takes a 30-second lease, then pauses: a long garbage-collection pause, or a virtual machine moved between hosts. The lease expires, and process B takes it and starts the same work. A resumes, believes it still holds the lease, and writes. Checking the clock first does not help, because the pause can fall between the check and the write.

The fix is a **fencing token**: a number that grows by one each time the lease is granted. The holder sends it with every write, and the storage rejects any token lower than the highest it has seen. A wakes and writes with token 41; the storage has already seen B's 42, and refuses. The protection lives in the storage, the one place that sees both writers.

*Illustrative sketch, not code from the repository.*

```sql
-- Take the lease only if it has expired; the token grows on every grant.
UPDATE leases
   SET holder = :me, expires_at = :now + 30000, token = token + 1
 WHERE name = 'review-reminders' AND expires_at < :now
RETURNING token;

-- Each unit of work is written only while this token is still the highest seen.
UPDATE reminder_runs
   SET sent_through = :day, fence = :token
 WHERE id = 1 AND fence <= :token;
```

The second statement is compare-and-set again, the same shape as `consumeResetToken`. An external API cannot check your token, so for calls such as sending an email, pass an **idempotency key** instead: a unique id for the action, which the provider uses to ignore repeats.

### Hoist-shaped examples

**Migrations on start.** `openDb` in `lib/db/client.ts` applies pending migrations when a process opens the database, which suits one process. [From one box to many](02-from-one-box-to-many.md) shows the race with several: Drizzle's SQLite migrator reads the last applied migration before it begins its transaction, so two processes starting together can both decide `0002_code_deletions.sql` is pending, and the second `CREATE TABLE code_deletions` fails and rolls back. That loud failure is the better kind: a data migration such as "double every XP value" would run twice and succeed both times. Run migrations once as a release step, or take a database-held lock first, such as a Postgres advisory lock.

**A single replay loop.** On the device, `flush` in `lib/progress/sync.ts` keeps one `flushing` promise per tab, so a tab never runs two replays at once. Across tabs there is no lock (no `navigator.locks`), so two tabs can send the same queued events. That is safe because, as `DECISIONS.md` ("Sync protocol") says, events carry whole states, so applying one twice changes nothing. **The cheapest lock is the one you do not need.** Keep leases and fencing for work that is harmful to repeat, such as a future job that sends daily review reminders.

## Clocks

Computers have two kinds of clock, and they answer different questions.

- The **wall clock** answers "what time is it?" In JavaScript it is `Date.now()`. It can jump forwards or backwards when it is corrected, changed by the user, or wrong after sleep.
- The **monotonic clock** answers "how much time has passed?" In browsers it is `performance.now()`; in Node, `process.hrtime.bigint()`. It never goes backwards, but its value means nothing on another machine. Hoist's runner uses it for `durationMs` in `lib/runner/host.ts` (with `Date.now()` as a fallback and a floor of zero), so a wall-clock jump during a run cannot give a negative duration.

**Clock skew** is the difference between two machines' wall clocks. **NTP** (Network Time Protocol) sets clocks from time servers and commonly keeps a well-run server within tens of milliseconds. A phone whose owner set the time by hand can be days off.

When you need order without trusting wall clocks, use a logical clock:

- A **Lamport clock** is a counter per node. Add one before each local event and send the counter with every message; on receiving one, take the larger of the two, plus one. If event X could have caused event Y, X has the lower number. The reverse is not promised, and the number says nothing about real time.
- A **hybrid logical clock (HLC)** pairs a wall-clock reading with a small counter. It stays close to real time, never goes backwards, and keeps the cause-before-effect order of a Lamport clock. Several distributed databases use it to order writes.

| Clock | Answers | Can go backwards? | Comparable across machines? |
|---|---|---|---|
| Wall (`Date.now()`) | What time is it? | Yes | Only within the skew |
| Monotonic (`performance.now()`) | How long did this take? | No | No |
| Lamport | Could X have caused Y? | No | Yes, for order only |
| Hybrid logical | Order, close to real time | No | Yes |
| Server-assigned revision | Which write came later here? | No | Yes, for one server's data |

## Hoist's clock rules

Hoist's sync uses times from devices, so it must decide how far to believe them. `DECISIONS.md` records the rules under "Sync protocol" and "App review", and `lib/progress/server.ts` implements them:

1. **An activity event's day must be within one day of the UTC day of the event's time.** Whatever the time zone, a local date differs from the UTC date by at most one day, so anything further is impossible. `isPlausibleLocalDay` in `lib/progress/days.ts` checks this, and `trustedSnapshot` drops snapshot days later than tomorrow (UTC).
2. **A time more than 10 minutes ahead of the server is clamped, not dropped.** `FUTURE_SLACK_MS` is `10 * 60_000`. An event from a clock running an hour fast is treated as happening at server time plus 10 minutes, and its day is checked against that instant. Dropping it would lose data for good: the server acknowledges the batch either way, so the device deletes the event from its queue. The same clamp applies to deletion times and to `PUT /api/code` through `putCode`; code inside a sync batch keeps the device's times.
3. **Otherwise, the client's clock is trusted.** In the words of `DECISIONS.md`, "it can only flatter its own streak".

The third rule is a deliberate trust decision. What does a learner gain by lying about the time? A longer streak on their own dashboard. They cannot touch another learner's data, earn anything that costs Hoist money, or break the merge. Server time for everything would hurt honest learners instead: a lesson finished offline on a flight would count on the day it synced. When a client's lie can only affect that client, trust it within physical limits. When it could affect other people, money or security, decide on the server.

## Conflict resolution

When two copies disagree, a merge function decides the result, and its design decides what you lose.

### Last-writer-wins and what it loses

**Last-writer-wins (LWW)** keeps the copy with the later timestamp and discards the other, so it loses something whenever both sides changed. A learner edits line 3 of `main.js` on a laptop and line 40 on a phone, both offline: LWW keeps one version and drops the other edit.

Hoist uses LWW for saved code per file, not per project: each file has its own time in `fileUpdatedAt`, so edits to different files both survive. Ties go to the longer text, then the text that sorts later, so arrival order never matters. Within one file, edits can still be lost, which Hoist accepts because a learner rarely edits one file on two devices at once.

### Merge functions with algebra

A merge avoids lost updates if it is:

- **Commutative**: `merge(a, b)` equals `merge(b, a)`, so arrival order does not matter.
- **Associative**: `merge(a, merge(b, c))` equals `merge(merge(a, b), c)`, so it does not matter which devices met first.
- **Idempotent**: `merge(a, a)` equals `a`, so retries and replays are harmless.

Every copy then ends the same, whatever the order. `lib/progress/merge.ts` is built this way, and `tests/unit/merge-properties.test.ts` checks commutativity and idempotence over 300 seeded random snapshots, and associativity over triples from the first 120 seeds. `DECISIONS.md` ("Merge rules") records that a property test caught the first version of the rule for a project's step and name, which fell back to the older copy's value and broke associativity.

### Counting without double counting

A learner studies 20 minutes on a laptop and 15 on a phone on the same day.

- **Sum the copies:** 35. Replay the phone's batch and the server adds 15 again: 50. Not idempotent.
- **Take the maximum:** 20. Idempotent, but wrong.
- **Per-device counters:** keep `{ laptop: 20, phone: 15 }` (the real keys are device ids), merge each device's counter by maximum, then sum: 35. A replay leaves it at 35.

That is a **grow-only counter**, and it is what `mergeActivity` does with `sources[deviceId]`, capping the total at 1,440 minutes (`MAX_MINUTES_PER_DAY`). A row from before milestone 6 counts as one device named `_` (`LEGACY_SOURCE`).

### When "most recent" is the right answer

The brief for review cards said "keep the higher box with later due date", and Hoist departed from it; `DECISIONS.md` records the deviation. A learner answers a card wrongly on the phone, moving it to box 1, while the server holds an older copy in box 4. "Higher box wins" would undo the wrong answer. So `mergeReviewCard` keeps the copy answered most recently (`lastReviewedAt`), comparing box and due day only for ties. That is LWW on device clocks, chosen on purpose: the newest answer is the best evidence of what the learner knows, and a wrong pick costs one card's schedule, not the learner's work.

## Deletes and tombstones

Union merges have a blind spot: deletion. The laptop deletes a playground snippet; the phone, offline, still has it; the union contains it again. This is **resurrection**, and Hoist had the bug: `PROGRESS.md` records "code deleted on one device came back on another (the sign-in merge was a union)".

The fix is a **tombstone**: a record that says "deleted at time T", kept so other copies can learn of the delete. Hoist keeps them in `code_deletions`, added by the additive migration `drizzle/0002_code_deletions.sql`, one row per user, scope and id with a `deleted_at` time. The rules, from `lib/progress/server.ts`:

- **Newer wins.** A copy saved after the deletion is new work: it survives and the tombstone is dropped. Otherwise the copy is removed.
- **A tie counts as deleted.** A copy survives only if `updatedAt > deletion.at`. A tie needs a fixed answer, and a delete is issued after the learner has seen the copy.
- **Deletion times are clamped** to server time plus 10 minutes, so a fast clock cannot block new saves for days.
- **Tombstones travel only with full sync responses**, as `codeDeletes`, so ordinary flushes stay small.

### The 90-day memory

Tombstones are kept for 90 days (`CODE_DELETION_TTL_MS`) and pruned when the list is read. The comment above the constant states the cost: "a device offline for longer may bring the row back". Is 90 days right? Estimate the cost of keeping them, with assumed inputs:

- 100,000 signed-in learners, 10% of whom use the playground: 10,000.
- Each deletes 4 snippets a month: 4 × 3 = 12 tombstones in 90 days.
- Live tombstones: 10,000 × 12 = **120,000 rows**.
- Each row: a 36-character user id, `snippet` (7 characters), a 12-character snippet id (`lib/playground/snippets.ts`) and an 8-byte time, about 63 bytes. Allow 150 bytes with the primary-key index and SQLite's overhead.
- Storage: 120,000 × 150 bytes = **18 MB**.
- Per full sync: 12 tombstones × about 70 bytes of JSON = **840 bytes**.

A year would cost about 4 times as much: around 72 MB, and 3.4 KB per full sync. Storage is not the reason to expire them; the reason is that a list that only grows has no bound, and every full sync sends all of it.

The trade-off to choose for Hoist: keep 90 days. The failure past the limit is mild and visible: a device back after 90 days may bring back a deleted snippet, which the learner can delete again. Nothing is lost. The opposite error, a delete that wins wrongly, destroys work. When you must pick which way a rule fails, choose the failure that leaves data in place. If old devices often return, add a rule that a device silent for longer than the limit replaces its copy with the server's, after uploading what it changed.

## Key takeaways

- CAP applies only during a partition and only to linearizability; choose consistency or availability for each piece of data, not for the whole system.
- PACELC adds the everyday trade-off of latency against consistency; Hoist's 4-second read gate prefers consistency up to a deadline.
- Across services, use a saga with idempotent steps and a pivot instead of two-phase commit, and record the intent in the same transaction as the first step.
- A lease does not protect against a paused holder; a fencing token checked by the storage does, and idempotent work needs no lock at all.
- Merges that are commutative, associative and idempotent do not lose updates; deletes still need tombstones, and a tombstone's lifetime decides which way the system fails.

## Try it

Write a toy merge for a map from key to `{ value, at }`, with a delete operation, and test it with three properties. Use a seeded random generator, as `tests/unit/merge-properties.test.ts` does, so every failure prints a seed you can replay.

1. Generate replicas by applying 20 random puts and deletes, with small integer times so ties are common.
2. Write three properties: the merge is commutative; it is idempotent; and **a delete is not undone**: if replica A deleted key K at time T and replica B holds K saved no later than T, then `merge(A, B)` does not contain K.
3. Implement delete as "remove the key". Run the tests and record the seed and the smallest pair of replicas that breaks the third property.
4. Add a tombstone map from key to deletion time, with Hoist's rule: a copy survives only if its time is strictly later. Make all three properties pass, ties included.

Finish with two sentences on what your tests would show if tombstones expired after a fixed time.

## Senior signals

- They choose consistency or availability per feature and can say, for each, what goes wrong if two sides act alone.
- They ask "what if this process pauses for a minute?" of every lock, and put the final check in the storage, not in the process.
- They know which merge rules depend on device clocks, bound what a wrong clock can do, and choose rules whose failures keep data rather than lose it.

---

Next: [Service boundaries and contracts](07-service-boundaries-and-contracts.md)
