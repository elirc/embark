# Asynchronous work: queues, workers and the outbox

> **Reading time:** 16 minutes
> **Prerequisites:** [From one box to many](02-from-one-box-to-many.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md)
> **Summary:** Move slow or unreliable work off the request path with queues and workers, choose a delivery guarantee, make consumers idempotent, and use the outbox pattern to keep state and messages in step.

Most of a web app's work fits inside a request: the server reads or writes a few rows and answers in milliseconds. Some work does not fit. It is slow, it depends on another company's servers, or it arrives in bursts larger than the server can handle at once.

That work usually goes into a **queue**: a durable list of jobs that one part of the system adds to and another part works through at its own pace. The idea is simple; making it correct is not. Messages get delivered twice, arrive out of order, or never leave because a process died at the wrong moment. This chapter shows how each of those happens, which guarantees you can actually get, and how Hoist's client-side sync queue already handles a version of every problem.

Retry timing (backoff, jitter, retry budgets) belongs to [Resilience patterns](09-resilience-patterns.md), and the client offline queue is taught in [Offline and resilience](../04-systems/05-offline-and-resilience.md) and [Exercise 9](../07-practice/09-idempotent-offline-queue.md). This chapter looks at queues from the server's side.

## Why not do it in the request

Doing work in the request is a good default. The caller gets a clear answer, errors surface at once, and there is nothing extra to run. Move work out only for one of three reasons:

- **Latency.** The work takes longer than the user should wait, or longer than the infrastructure allows. Proxies and load balancers commonly close a request after 30 to 60 seconds.
- **Failure isolation.** The work depends on something that fails independently, such as an email provider, and that failure should not fail the user's action.
- **Spikes.** Work sometimes arrives faster than you can do it. A queue absorbs the burst and workers drain it at a steady rate.

Hoist has four candidates.

| Work | Where it runs today | Latency | Failure isolation | Spikes |
|---|---|---|---|---|
| Password-reset email | `POST /api/auth/reset-request` awaits `getMailer().send(...)` | A real provider adds a network round trip | A failure is logged and swallowed; the learner sees the same message | Rate limited to 5, then one every 5 minutes per IP (`lib/auth/rate-limit.ts`) |
| Certificate issuance | `maybeIssueCertificates` (`lib/progress/certificates.ts`), via `afterWrite` after each signed-in sync (`app/api/progress/sync/route.ts`) | Fast: one read, a few inserts | Database only, for now | Follows sync traffic |
| Search index | `scripts/build-search-index.ts`, at build time | 1,509 documents, a 790,011-byte file (PROGRESS.md) | Build fails, deploy stops | Only on deploy |
| Checking every practice variant | `tests/unit/practice-catalog.test.ts`, in CI | 300 families × 60 variants | Test fails | Only on change |

`lib/mail/index.ts` puts delivery behind a `Mailer` interface whose only implementations today, `ConsoleMailer` and `NullMailer`, are instant. With a real provider, the reset route would wait for it on every request for an existing account. Failure is already handled: the `try`/`catch` logs the error and returns the usual answer.

There is a quieter reason to queue it. The route returns the same body whether or not the account exists, so nobody can use it to discover who has an account. But only the "account exists" path creates a token and calls the provider. With a slow provider, the response time would reveal the answer. Adding a job to a queue takes a short, roughly constant time, which closes that gap.

Certificates only touch SQLite, so they are fine in the request until issuing one also means sending an email. The search index and practice check run at build and test time because content lives in the repository; publishing from an admin page would turn both into jobs.

### A worked estimate: checking the practice bank

The catalog test runs 180 snippets per family: 60 variants, each with three implementations (the solution, an alternative and a wrong solution).

- Runs: 300 families × 180 = 54,000.
- Assume 20 ms per run, including setup. This is an estimate; measure before relying on it.
- Total: 54,000 × 20 ms = 1,080,000 ms = 1,080 seconds, or 18 minutes.

That cannot run inside a request with a 60-second limit. Split it into 300 jobs, one per family: each is 180 × 20 ms = 3.6 seconds. With four workers, the bank takes about 1,080 ÷ 4 = 270 seconds, four and a half minutes. Splitting also contains failure: a family that crashes fails its own job, not the whole run.

## Anatomy of a queue

Every queue system, from a database table to a hosted service, has the same parts.

- **Producer:** the code that creates a message, such as the route handler in the reset example.
- **Message:** a small record describing one piece of work, usually an id and a payload.
- **Broker:** what stores messages until they are processed: a dedicated service or a table in your own database.
- **Consumer**, or **worker:** a process that takes messages from the broker and does the work.
- **Acknowledgement**, or **ack:** the consumer telling the broker "this message is done; delete it".
- **Visibility timeout:** when a consumer takes a message, the broker hides it from other consumers for a set time. Without an ack in that time, the message becomes visible again and another consumer gets it. Set it longer than the slowest normal run, or healthy jobs get handed out twice.
- **Dead-letter queue:** where the broker moves a message after a set number of failures, so it stops blocking or wasting work. A person looks at it later.

The life of a message: the producer writes it and gets a confirmation; a consumer receives it and the visibility timeout starts; the consumer does the work; the consumer acks and the broker deletes it. If the work or the ack fails, the timeout runs out, the message reappears with a higher receive count, and past the limit it is dead-lettered.

Notice what the broker cannot see. "The consumer crashed before doing the work" and "the consumer did the work and crashed before acking" both look like a missing ack. That one fact shapes the rest of this chapter.

## Delivery guarantees

A **delivery guarantee** is the promise a queue makes about how many times each message is processed.

**At most once.** The consumer acks on receipt, then works. A crash during the work loses the message. Nothing is processed twice.

**At least once.** The consumer works, then acks. A crash between the two brings the message back for a second run. Nothing accepted is lost.

**Exactly once** is the goal, and no broker can promise it alone. The work happens in one place (an email provider, a database) and the ack goes to another (the broker), and no single step does both. When a product says "exactly once", read it as at-least-once delivery plus effects that are safe to apply twice. The second half is your job.

| Guarantee | Order of steps | Can lose work? | Can duplicate work? | Fits |
|---|---|---|---|---|
| At most once | Ack, then work | Yes | No | Metrics samples, typing indicators, anything where a gap is harmless |
| At least once | Work, then ack | No | Yes | Almost everything else |
| Effectively once | Work, then ack, with an idempotent consumer | No | Duplicates arrive but have no extra effect | Progress, certificates, payments, anything a user would notice twice |

For Hoist, choose at least once wherever a learner's work is involved. A lost completion is a support ticket. A duplicated one is harmless if the consumer is idempotent.

## Idempotent consumers

A consumer is **idempotent** if processing a message twice leaves the same state as processing it once. There are two designs.

**A processed-ids table.** In one transaction, the consumer inserts the message id into a table with a unique constraint and applies the effect. A duplicate fails the insert and rolls back. This works for any message, including "add 30 XP", but every message costs an extra write, the table needs pruning by a scheduled job, and a duplicate arriving after its id was pruned is applied again.

**State-based messages.** The message describes a state ("item X is complete with 30 XP, completed at time T") rather than a change ("add 30 XP"). With a deterministic merge rule, applying it twice changes nothing. No table is needed.

| | Processed-ids table | State-based messages |
|---|---|---|
| Handles deltas like "add 30 XP" | Yes | No; redesign the message |
| Extra storage | One row per message, plus pruning | None |
| Duplicate after pruning | Applied again | Harmless |
| Order sensitivity | Still sensitive | Usually none, if the merge ignores order |
| Protects effects outside the database, such as email | No | No |

Hoist uses state-based messages for sync. DECISIONS.md, "Sync protocol", lists the events: a completion, a reveal, a whole saved-code row with per-file times, a delete with its time, a device's absolute counters for a day, a whole review card, an achievement, and the settings with their edit time. Applying one twice, or out of order, changes nothing, so the server keeps no table of processed ids.

Each event still has an `id`, from `crypto.randomUUID()` in `eventId()` in `lib/progress/sync.ts`, but its job is narrow. The server answers with `applied`, the ids it accepted (`applySync` in `lib/progress/server.ts`), and the client deletes exactly those queue entries, leaving any that arrived while the request was out. The server never uses the id to detect duplicates, because it does not need to.

For any new message type, ask: "Can I describe this as a state rather than a change?" "Increment today's count" is a change. "Day 2026-10-16 on device D has these absolute counts" is a state, and it is how Hoist's activity events work.

## Poison messages at the batch level

A **poison message** fails every time it is processed, usually because its content is invalid. A dead-letter queue handles single poison messages. Batches make it harder.

Hoist's sync client sends up to 200 events per request (`SYNC_BATCH_SIZE`). The server validates the whole body with Zod and answers 400 if any part is wrong. Originally a 400 dropped the batch: right for the batch, wrong for the learner, because one bad event cost up to 199 good ones. PROGRESS.md, "App review — core learner flows", records the bug and the fix.

On a 400 for a batch, `flush()` now resends it one event at a time, in order. A success deletes the event from the queue. A 400 deletes it too, since it will never succeed. Any other failure (offline, a server error, 401) stops the walk and is handled as usual, keeping everything unresolved. The cost is at most 200 extra requests, once, and only rejected events are lost.

Note that Hoist drops rejected events rather than dead-lettering them as [Offline and resilience](../04-systems/05-offline-and-resilience.md) recommends. That is a choice a design review should question. Server-side workers that read in batches need the same idea: if one of 50 messages throws, ack the 49 and let only the failure return to the queue.

## Ordering

Most queues do not promise order. With several consumers, message 2 can finish before message 1 because a different worker took it. Ask first whether order matters.

It matters when the reverse order gives a different final state. "Email the certificate" then "account deleted" is fine; reversed, a worker emails someone who has just asked to be forgotten. It does not matter when messages are states whose merge rule ignores order, which is why Hoist's sync is relaxed about it. The client still replays in order (`queueKey()` sorts by time, then a counter), but the server's correctness does not depend on it.

When order matters, you rarely need it globally, only per key: per learner, per document. The usual tool is **partitioning**. The broker splits the queue into partitions, each message goes to a partition chosen by hashing its key, and each partition has one consumer at a time. Learner 42's messages are processed in order; different learners proceed in parallel. The cost is that one stuck message holds up every later message for its key, which is usually what you want. [Event-driven architecture and streaming](08-event-driven-architecture.md) covers partitioned logs further.

## The dual-write problem and the outbox pattern

A learner finishes the last project in a track. The server should issue a certificate and email a link to it: a row in SQLite and a message to the mail provider. Try both orders:

- **Database, then send.** The certificate commits; the process crashes before sending. No email, and nothing remembers one is owed.
- **Send, then database.** The email goes out; the transaction fails. The link points at a certificate that does not exist.

This is the **dual-write problem**: a database write and a send to another system cannot succeed or fail together, because they share no transaction.

The **outbox pattern** turns the send into a database write. In the transaction that inserts the certificate, also insert an `outbox` row describing the email. Both commit or neither does. A separate process, the **relay**, reads unsent rows, sends each one and marks it sent.

*Illustrative sketch, not code from the repository. Hoist does not send certificate emails today, and the `outbox` table does not exist.*

```ts
// Inside maybeIssueCertificates, per newly completed track.
db.transaction((tx) => {
  const result = tx
    .insert(certificates)
    .values({ id: cert.id, userId, track, issuedAt: new Date(cert.issuedAt) })
    .onConflictDoNothing()
    .run();
  if (result.changes === 0) return; // already issued: no email owed
  tx.insert(outbox)
    .values({
      id: crypto.randomUUID(),
      kind: "certificate-email",
      payload: JSON.stringify({ userId, certificateId: cert.id }),
      createdAt: new Date(),
      attempts: 0,
      sentAt: null,
    })
    .run();
});

// The relay: a loop in a worker process, every few seconds.
async function relayOnce(db: Db, mailer: Mailer): Promise<void> {
  const rows = db.select().from(outbox)
    .where(isNull(outbox.sentAt))
    .orderBy(outbox.createdAt)
    .limit(20)
    .all();
  for (const row of rows) {
    try {
      await mailer.send(renderMessage(db, row)); // looks up address and name now
      db.update(outbox).set({ sentAt: new Date() }).where(eq(outbox.id, row.id)).run();
    } catch {
      db.update(outbox).set({ attempts: row.attempts + 1 }).where(eq(outbox.id, row.id)).run();
    }
  }
}
```

Three details matter most.

1. **The outbox row depends on the insert.** The real `maybeIssueCertificates` already inserts with `.onConflictDoNothing()` against the unique index `certificates_user_track_idx` (`lib/db/schema.ts`), so two racing syncs make one certificate. Writing the outbox row only when the insert changed something means they also make one email.
2. **The relay is at least once.** A crash after `mailer.send` and before the `update` sends the email again. You cannot remove that window, only reduce its effect: many providers accept an idempotency key, and the row's `id` is the natural one. Otherwise, a duplicate congratulations email is cheaper than a lost one.
3. **The relay renders at send time.** The payload holds ids, not an address. If the learner changes their email or deletes their account first, the relay sees the current state, and a foreign key to `users` with cascade delete removes a deleted learner's unsent rows.

### What Hoist does today

Hoist already has the database half of this problem. In `applySync`, `saveProgressDiff` writes progress in one transaction, then `afterWrite` calls `maybeIssueCertificates` in separate statements. A crash between them leaves complete progress and no certificate.

That is safe because issuance is **reconciling**: rather than reacting to "this event happened", it recomputes "which complete tracks lack a certificate?" from stored state on every sync, so the next sync issues whatever was missed. Reconciling is the cheapest fix for a dual write, but only while both effects live in the database. Nothing records "email sent" unless you add it, and the outbox is that record.

## Hoist's sync queue is a client-side outbox

With this vocabulary, the sync client is an outbox built in the browser.

- **State write.** `lib/progress/local.ts` writes a completion to the device store, the IndexedDB database `hoist-guest`, which the UI reads.
- **Outbox row.** The write is announced through `subscribeLocalChanges`. While signed in, `startSync` turns it into an event with `changeToEvent` and `enqueue` stores it in a second IndexedDB database, `hoist-sync`, object store `queue`.
- **Relay.** `flush()` sends the queue in key order to `POST /api/progress/sync` and deletes the acknowledged entries. It runs one second after the last change (`SYNC_DEBOUNCE_MS`), when the browser comes back online, and with `keepalive` when the tab is hidden.
- **Compaction.** `compact()` drops events superseded later in the same batch: activity for the same day and device, code for the same file set, settings. Since events are states, the last one carries everything. Compacted entries are deleted along with acknowledged ones, because the batch was accepted.

One difference from the server pattern is worth seeing. The state write and the enqueue go to two databases, so they are not one transaction. If the tab closes between them, the change is on the device but not queued. In `signInMerge`, a device that already belongs to the account sends its queue, not a snapshot, so the change stays local until the same item is written again. The window is small; whether the stricter fix (one database, one IndexedDB transaction) is worth it is a fair question for review.

## Scheduled jobs

Some work is caused by time passing, not by a request: sessions expire, reset links expire, old records should be forgotten. A **scheduled job** runs on a timer and does this housekeeping in bulk.

Hoist has no scheduler. It cleans up lazily, inside requests that touch the data anyway.

| Data | Rule | Enforced today by | Left behind |
|---|---|---|---|
| `sessions` | 30 days, extended when less than half is left (`SESSION_DAYS`, `SESSION_RENEW_BELOW_MS`, `lib/auth/accounts.ts`) | `createSession` deletes that user's expired sessions; `validateSession` deletes an expired one it finds | Sessions of learners who never return |
| `password_resets` | One hour, single use (`RESET_TOKEN_MS`) | `consumeResetToken` accepts only unused, unexpired rows | Every used or expired row |
| `code_deletions` | 90 days (`CODE_DELETION_TTL_MS`, `lib/progress/server.ts`) | `listCodeDeletions` prunes that learner's old rows | Rows of learners who stop syncing |

This is sound for a small app because correctness never depends on cleanup: every read checks expiry itself. Keep it that way. A scheduled job should only save space or time; if a missed run could let an expired reset link work, the design is wrong.

The cost is tables that grow with abandoned rows. A job that deletes expired sessions, used or expired resets, and deletions older than 90 days fixes it. Write it to three rules:

- **Idempotent.** Deletes based on the current time are safe to run twice or after a missed run.
- **One copy at a time.** With several servers, a timer on each runs the job several times at once. Use a lease or lock ([Consistency and coordination](06-consistency-and-coordination.md)), or schedule it in one place.
- **Small batches.** One huge delete can hold SQLite's single write lock long enough to stall every sync. Delete a few thousand rows per loop.

## Backpressure

A queue absorbs a spike but adds no capacity. If arrivals outpace workers for long enough, the queue grows without limit. **Backpressure** is any way of pushing that problem back to the producer instead of letting it build silently.

The backlog grows by the arrival rate minus the service rate. Suppose an admin action "resend all certificate emails" enqueues 20,000 messages, and the provider allows 10 sends per second (an assumption; check your provider).

- Drain time: 20,000 ÷ 10 per second = 2,000 seconds, about 33 minutes.
- A reset email queued behind them in a shared queue waits up to 33 minutes.
- The link lasts 60 minutes (`RESET_TOKEN_MS`), so more than half its life is gone on arrival, and the learner has probably asked again several times.

The queue worked; the design did not. Three tools fix it:

- **Separate queues by urgency.** Resets go in a small queue that workers check first.
- **Bound the queue.** At its maximum length the producer must reject with a clear error, drop low-value work, or slow down. An unbounded queue only delays the failure and makes it bigger.
- **Limit producers.** Hoist does this already: `AUTH_RATE_LIMITS["reset-request"]` allows 5 requests, then one every 5 minutes per IP, and sync sends batches of at most 200, one request at a time, under an 8 MiB body limit (`MAX_SYNC_BYTES` in `app/api/progress/sync/route.ts`).

Watch the **age** of the oldest message, not just the count: 3,000 messages could drain in five minutes or five hours. Alerting is covered in [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), and sizing workers for a target age in [Capacity, cost and SLOs](10-capacity-cost-and-slos.md).

## What I would choose for Hoist

When Hoist first needs a server-side queue, most likely for reset or certificate emails through a real `Mailer`, I would add an `outbox` table to the same SQLite file and a small relay loop, not a separate broker.

- **Why:** the outbox and the state share one transaction with no extra machinery, so the dual-write problem disappears, and there is nothing new to deploy, back up or secure. At Hoist's volumes, polling a table every few seconds costs almost nothing.
- **What it gives up:** a few seconds of polling delay, extra writes competing for SQLite's write lock, and broker features such as visibility timeouts and dead-letter queues, which the relay must implement itself.
- **When to revisit:** after the move to Postgres planned in [From one box to many](02-from-one-box-to-many.md), the same table still works, and several relays can share it with `SELECT ... FOR UPDATE SKIP LOCKED`, which lets each claim rows the others are not working on. Adopt a dedicated broker only when the outbox's write load or polling becomes a measured problem.

## Key takeaways

- Move work out of the request only for latency, failure isolation or spikes, and name which; queuing a reset email also stops response time from revealing whether an account exists.
- A missing acknowledgement looks the same whether the work was done or not, so real queues are at least once, and "exactly once" means at-least-once delivery plus idempotent effects.
- Prefer state-based messages, which are safe to apply twice without a processed-ids table; Hoist's sync events are states, so event ids only let the client delete what was acknowledged.
- When a batch is rejected, split it and drop only the messages that fail alone; when order matters, keep it per key with partitions, not globally.
- Writing state and sending a message cannot be atomic; write an outbox row in the same transaction and let a relay send it, or reconcile from state when both effects stay in the database.

## Try it

Design the certificate email for Hoist on paper, in about 45 minutes.

1. Write the `outbox` table as a Drizzle definition in the style of `lib/db/schema.ts`: columns, types, nullability, a foreign key to `users` with your chosen delete behaviour, and the index the relay's query needs.
2. Write the relay loop in 20 to 30 lines. Decide how many attempts a row gets before a dead-letter state, and what it records about the last failure.
3. Write out three failure cases the design survives, each as "what happens", "what state is left", "what the relay does next" and "what the learner sees": the process dies after the certificate commits and before any send; the mail provider times out; the relay dies after the provider accepted the email and before the row was marked sent.
4. Add a fourth case it does not fully survive, such as two relays running at once, and say what you would accept or change.

Then compare your schema with `certificates` and `password_resets` in `lib/db/schema.ts`. If you stored the email address in the payload, reread detail 3 under the outbox sketch and decide whether you still want to.

## Senior signals

- They ask "what happens if the process dies between these two lines?" for every pair of writes to different systems, and answer with an outbox, a reconciliation or an explicit decision to accept the gap.
- They describe messages as states rather than changes wherever possible, and when they cannot, they say where duplicates are detected and how long that record is kept.
- They size queues with arithmetic (arrival rate, service rate, drain time) against a real deadline such as a one-hour reset link, and alert on the age of the oldest message rather than queue length.

---

Next: [Consistency and coordination](06-consistency-and-coordination.md)
