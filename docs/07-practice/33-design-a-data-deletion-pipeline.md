# Exercise 33: Design a data deletion pipeline

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md)
> **Summary:** Keep "delete account removes everything" true when Hoist has replicas, backups, a search index, a metrics store, a mail provider and caches, and prove completion with a verification job.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for deleting a Hoist account from every place its data lives. Back it with a prototype in a scratch project: an orchestrator that runs per-store steps over fake stores that fail at random, survives a crash at any point, and ends with a verification sweep that must report zero leftovers.

The argument: deletion is easy in one database and hard in a system. Every copy you add is one more place the data can survive. The design must list every copy, give each a deadline, and prove the delete happened.

## Background

### Deletion today

`DELETE /api/account` in `app/api/account/route.ts` requires a session, checks the password with `verifyPassword`, and calls `deleteUser` in `lib/auth/accounts.ts`, which deletes the `users` row. Each of the ten child tables in `lib/db/schema.ts` declares its `user_id` foreign key with `onDelete: "cascade"`, and `lib/db/client.ts` turns on `PRAGMA foreign_keys = ON`. So one DELETE statement, which SQLite runs as one transaction, removes every row or none. In the browser, `DeleteAccount` in `app/settings/SettingsView.tsx` then calls `signOutLocal` (`lib/progress/sync.ts`), which clears the device's progress store and sync queue.

The privacy page (`app/privacy/page.tsx`) promises that deletion removes "your account and every row that belongs to it (progress, saved code, sessions and certificates) at once, and clears the copy on that device." With one SQLite file and no other copies, the first half is true.

### Facts that shape the design

- **Certificates are public.** `/certificates/[id]` (`app/certificates/[id]/page.tsx`) reads the database on every request (`dynamic = "force-dynamic"`), with the comment "a certificate disappears with its account". Today nothing caches it. A **CDN** (content delivery network: servers near the reader that keep copies of pages) would.
- **Share links store nothing.** `lib/share/encode.ts` compresses the program into the URL fragment, the part after `#`, which browsers do not send to the server. Hoist has nothing to delete for a share link and cannot revoke one. The promise should say that plainly.
- **Tombstones are per account.** `code_deletions` rows stop code deleted on one device from coming back from another. They live 90 days (`CODE_DELETION_TTL_MS` in `lib/progress/server.ts`) and cascade with the account. A new sign-up with the same email gets a fresh `randomUUID()` id, so nothing keyed to the old id, such as a queue parked under it, merges into the new account.
- **An offline signed-in device keeps everything.** `bootAccount` in `lib/progress/sync.ts` keeps the device copy while offline. Back online with no session, `settleSession` clears the copy but parks the unsent queue under the old owner id for "that account's next log-in here", which never comes.
- **Guests have no server copy.** Their data lives only in the browser.

### The copies to design for

Assume all of these exist: read replicas of a Postgres primary ([Consensus and replication in practice](../08-system-design/14-consensus-and-replication-in-practice.md)); nightly backups plus **point-in-time recovery** (PITR: restoring the database to any moment inside a retention window by replaying its **write-ahead log**, the record of every change written before the change is applied, on top of a backup); the search cluster from [Exercise 30](30-design-a-search-cluster.md); the metrics pipeline from [Exercise 26](26-design-a-learner-metrics-pipeline.md); request and error logs; a mail provider behind the `Mailer` interface in `lib/mail/index.ts`; CDN-cached certificate pages ([Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md)); and another device, signed in and offline.

Add a payment provider behind `lib/billing/provider.ts`. Tax and accounting law usually requires some payment records to be kept for years. **Mark every statement about what you may delete there as needing legal review.**

Read "Deletion that reaches every copy" in [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) first. It explains deletion ledgers, crypto-shredding and the 31-day worst case for a 30-day backup window. This exercise asks you to build that machinery.

## Constraints

- Every store gets a **deletion deadline**: the longest time after the learner confirms before no copy remains there. A deadline is a number, or "never" with a sentence on the privacy page that says so.
- Rewrite the privacy page's promise so every clause is true, and every number in it comes from your data map.
- Deletion must survive a crash halfway. Use a **durable job**: a stored record with one step per store, each retried until it succeeds or is parked for a person. Every step is **idempotent**: running it twice has the same effect as once, so deleting what is already gone counts as success.
- Handle backups by expiry, by re-applying deletions after a restore, or both. A **deletion log** must outlive the account but hold no personal data: no email, display name or code.
- Verification searches every store for the deleted id after its deadline. A step reporting success is not proof.
- The prototype uses injected time and a seeded random number generator. No real clock, no real sleeps, no real network. The whole suite runs in under 5 seconds.

## Steps

1. **Build the data map.** One row per copy. Start from the list above, then search the code for more: storage keys starting with `hoist-` and `hoist:`, the service worker's rules in `lib/offline/caching.ts`, and the in-memory state in `lib/auth/rate-limit.ts`. Three rows, to show the level of detail:

   | Store | What it holds | How to delete | Deadline | How to verify |
   |---|---|---|---|---|
   | Primary database | The `users` row and ten child tables | `deleteUser`; the cascade does the rest | At once | `SELECT count(*)` for the id in every table with a `user_id` column |
   | Nightly backups | Full copies, kept 30 days (assumption) | Expiry, plus the deletion log replayed on any restore | 31 days | Weekly restore drill: restore, replay, count rows for every logged id |
   | Share links | Nothing: the code is in the link's fragment | Nothing to delete; cannot be revoked | Not applicable | Show that no route receives the fragment |

   Add a test that fails when a store is in the map without a deletion step, or the reverse. Deletion pipelines most often break through a new copy nobody added.

2. **Estimate.** Show the arithmetic and mark every invented input. A starting point to redo with your own numbers:

   - 1,000,000 accounts, 15% deleted a year (assumption): 150,000 / 365 ≈ **411 deletions a day**, about one every 3.5 minutes. Allow 10 times that in a bad week after a news story: about 4,100 a day.
   - About 1,000 rows per active account across the ten child tables (assumption; measure a seeded copy). 411 × 1,000 ≈ 411,000 row deletes a day: small for any database.
   - About 12 store steps per job: 411 × 12 ≈ 4,900 step runs a day. If 5% fail once and are retried (assumption), that is about 250 retries a day.
   - The deletion log holds an id, a time and a status, about 100 bytes. Kept for 40 days: 411 × 40 × 100 bytes ≈ 1.6 MB.

   Throughput is not the problem. The rare cases are: a silent failure, an unlisted copy, a restore without the log. One number does drive a decision. Scanning 14 days of logs per deletion is 411 full scans a day, so verify logs in one daily batch against the set of ids deleted in the window, about 411 × 14 ≈ 5,800 ids.

3. **Choose orchestration or events.** Compare a central **orchestrator**, one component that owns the job and calls each store in turn, with **choreography**, where each service listens for an `account-deleted` event and deletes its own copy. Read [Asynchronous work](../08-system-design/05-asynchronous-work.md), [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md) and [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) first.

   | Question | Orchestrator | Every service listens for an event |
   |---|---|---|
   | Who knows when the deletion is complete? | The job record | Nobody, unless each listener reports back |
   | A new store is added | Edit the step list; the data-map test fails until you do | Subscribe the new service; no test notices if you forget |
   | A listener is down for a day | The step retries, then parks with an alert | Fine if the event log keeps events that long; silent otherwise |
   | Coupling | The orchestrator knows every store | Stores know only the event's shape |
   | Verification | Runs per job, after the last deadline | Needs a separate tracker, which is an orchestrator |

   The trade-off to choose for Hoist: an orchestrator. Hoist is one application with about a dozen copies, and the requirement is proof of completion. Choreography makes adding a store cheaper, but proving every listener acted brings the orchestrator back. The cascade emits nothing, so write the job as an **outbox** row in the same transaction as `deleteUser`: both commit or neither does. Model the step states (`pending`, `running`, `done`, `parked`) as a state machine, as in [State machines and workflows](../02-design/09-state-machines-and-workflows.md).

4. **Order the steps.** A CDN purge sent before the replicas apply the delete lets the next request read the certificate from a lagging replica and cache it again. So: delete on the primary, wait until every replica has passed the delete's log position, then purge. Write down each dependency with its reason. Then handle provider identifiers: the mail provider finds people by email, the payment provider by customer id. The job needs them; the long-lived log must not hold them. One answer: keep them encrypted in the job and erase them when their steps finish.

5. **Work through the restore problem.** Draw a timeline. Nightly backup at 02:00 Monday. Account deleted at 10:00 Monday. A bad migration at 09:00 Tuesday corrupts a table; PITR to 08:59 Tuesday replays the delete, so the account stays gone. Now move the corruption to 08:00 Monday: you restore to 07:59 Monday and the account comes back. Answer these:

   - Where does the deletion log live? If it is in the database you rolled back, it rolled back too. Put it in a store never restored with the primary, such as an append-only object store.
   - Is the log written before or after the database delete? Before risks an intent with no delete and no job row, which the orchestrator finishes on restart only if it also reads the log. After risks a restore inside the gap losing the deletion. Say which gap you accept and how long it is.
   - In what order do things come back? Restore, replay the log for every id deleted after the restore point, then let derived stores such as the search index rebuild, then open traffic. An index rebuilt first brings the deleted learners back.
   - How long must log entries live? The backup window plus PITR plus a margin, with the arithmetic.

6. **Build the prototype.** Write a store interface, fake stores and an orchestrator with a job table that survives a simulated crash.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface DeletionTarget {
     readonly name: string;
     /** Milliseconds after confirmation by which no copy may remain. */
     readonly deadlineMs: number;
     /** Idempotent: deleting what is already gone resolves normally. */
     remove(userId: string, jobId: string): Promise<void>;
     /** How many records for this id remain. The verification sweep calls this. */
     count(userId: string): Promise<number>;
   }

   type StepState = "pending" | "running" | "done" | "parked";
   interface DeletionJob {
     id: string;
     userId: string;
     confirmedAt: number;
     steps: Record<string, { state: StepState; attempts: number; nextAt: number }>;
   }
   ```

   Drive failures from the seeded generator: some calls throw, some time out, and one store deletes but loses the response. Simulate a crash by throwing inside the orchestrator at a random step, then start a new one from the saved job table. Retry with capped backoff; past the cap, park the step and alert.

7. **Write the verification sweep.** After each store's deadline, call `count` for every deleted id and report any store and id above zero. Run 1,000 deletions with random failures and crashes and require zero leftovers. Then prove the sweep can fail: add a store whose `remove` reports success and deletes nothing, and confirm the sweep names it. Then snapshot the fake primary, delete 100 accounts, restore the snapshot, replay the log, and require zero again. A sweep that has never caught a broken store has proven nothing.

8. **Write the failure-mode table.** Use the template's columns. Cover at least: a step that fails forever, a crash right after the database delete, a restore that skips the log, replica lag during the CDN purge, the mail provider rate-limiting deletes, the payment provider keeping a customer by law, and an offline device returning after a month. One row, to show the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Search-cluster step fails for six hours | Step retry count; parked-step alert; daily sweep finds documents for a deleted id | The deleted learner's documents still exist, but no one can query them because the owner has no session | Retries with backoff; per-owner query filter as a second guard ([Exercise 30](30-design-a-search-cluster.md)) | The job stays open; the deadline clock keeps running and pages a person before it is missed |

9. **Rewrite the promise.** Replace the privacy page's "Delete" bullet with text that names your deadlines, says what the payment provider keeps and why (marked for legal review), says share links cannot be revoked, and says what stays on a device never opened again. Fix the parked-queue gap or state it.

## Acceptance criteria

- [ ] The design doc follows the template; estimates show the arithmetic, with invented inputs marked.
- [ ] The data map covers every copy listed here plus two you found, each with a numeric deadline or a stated "never".
- [ ] A test fails when the data map and the orchestrator's step list disagree.
- [ ] The orchestration choice is compared with choreography in a table, and the choice names what it gives up.
- [ ] The step order is written down with a reason for each dependency, including the CDN purge and replica lag.
- [ ] The restore timeline is worked through, including where the deletion log lives and how long its entries are kept.
- [ ] The deletion log holds no email, display name or code.
- [ ] Under random store failures and crashes, the sweep reports zero leftovers over at least 1,000 deletions.
- [ ] The sweep was seen failing against a store that lies about success, and passing after a restore with the log replayed.
- [ ] The rewritten promise is true clause by clause, and its numbers match the data map.

## Stretch goals

- **Crypto-shredding for saved code.** Encrypt each learner's `files` with a per-learner key and delete the key with the account. Measure the cost per read and write, and say how short the key store's backup window must be.
- **The parked queue.** Design how a device learns that its parked owner was deleted, without letting anyone probe which ids exist.
- **Payment records.** Read [Exercise 31](31-design-a-billing-ledger.md) and design which ledger entries survive deletion, linked to what, so the books still balance.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Data map | Primary database only | Every listed copy with a deadline | Copies found beyond the list, every deadline a number with its source, and a test that keeps the map and the steps matching |
| Estimates | No numbers, or no working | Deletions a day and work per deletion estimated | Arithmetic shown, assumptions marked, and the doc says which number changed a decision (such as batched log verification) |
| Durability and idempotency | Deletes run inline in the request | A durable job with retries | Outbox in the same transaction, idempotent steps, crash at any point recovered, parked steps alert before the deadline |
| Restores | Not addressed | Backups expire | Timeline worked through, log outside the restored store, replay before derived stores rebuild, retention arithmetic shown |
| Verification | Trusts step results | Sweep counts leftovers | Sweep proven against a lying store and a restore, with logs verified in batch |
| Honesty of the promise | Unchanged | Deadlines added | Every clause true, legal review marked, share links and offline devices stated plainly |

## Reflection questions

1. Which copy did you nearly leave out of the data map, and what would have found it if you had?
2. Your deletion log holds user ids. After the account is gone, is a random id personal data? What would you ask a lawyer, and what would you change if the answer were yes?
3. The payment provider must keep records you would rather delete. How did you write that on the privacy page without hiding it or alarming people?
4. What deadline would you miss first at ten times the deletion rate, and what would tell you before a learner did?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
