# Exercise 27: Design notification fan-out to a million learners

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Four worked case studies](../08-system-design/12-case-studies.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [Case study: a notification service](../09-system-design-case-studies/08-notification-service.md)
> **Summary:** Deliver one announcement, and many personal digests, to a million learners across email, web push and in-app channels within provider limits, respecting preferences and never sending twice.

## Goal

Write a [system design doc](../templates/system-design-doc.md) for two kinds of message: a **broadcast** (one message, such as "a new track is out", to every eligible learner) and a **weekly digest** (one personal summary per learner per week). Both go out by email, web push and in-app. Back it with a deterministic simulator that drives a fake provider, which limits your rate, refuses some calls and sometimes accepts a message without saying so. The simulator proves that no learner gets two copies, unsubscribed learners get none, and a password reset never waits behind the broadcast.

## Background

**Fan-out** means one decision producing many deliveries. At this size it is a scheduling and idempotency problem, bounded by someone else's rate limit. The failures worth designing for are three: a learner gets the same message twice, a learner who unsubscribed gets it anyway, and the backlog is so long that "today's" message arrives tomorrow.

This is not Case 2 in [Four worked case studies](../08-system-design/12-case-studies.md#case-2-streak-and-daily-goal-reminders). Case 2 schedules one reminder per learner in that learner's time zone, and its hard part is "at most one a day". This exercise is about breadth and channels: a million recipients from one decision, three channels with different limits, and a crash in the middle of a three-hour send. Reuse Case 2's time-zone method for quiet hours. [Case study: a notification service](../09-system-design-case-studies/08-notification-service.md) designs the many-team platform and recommends that Hoist keep `Mailer` and add lanes; you are designing that Hoist-sized version in full.

Hoist today, from the code:

- **One mail interface.** `lib/mail/index.ts` defines `MailMessage` (`to`, `subject`, `text`) and `Mailer`, whose only method is `send(message)`. `ConsoleMailer` prints messages in development and test. Production gets `NullMailer` unless `HOIST_MAILER=console`; it drops the message and logs only the subject, because a reset link in the logs would let any reader take over the account. `setMailer()` is the hook for a real provider.
- **One kind of mail.** The only caller, `app/api/auth/reset-request/route.ts`, awaits `getMailer().send(...)` inside the request. `PROGRESS.md` notes that production drops reset emails until a real `Mailer` exists.
- **No push and no in-app notifications.** Nothing in `app/`, `components/`, `lib/` or `public/sw.js` subscribes to push, and no table holds notifications.
- **Preferences would live with the user.** The `users` table in `lib/db/schema.ts` has a JSON `settings` column typed `UserSettings`; `lib/settings/` defines its fields. `mergeSettings` in `lib/progress/server.ts` keeps the newer copy as a whole, judged by the device's `updatedAt`. Hoist stores no time zone.

That is a trap. If you add "email announcements: on" to `UserSettings`, a learner who clicks unsubscribe in an email can be subscribed again by an offline laptop that later syncs an edit to its font size, because the device's whole copy is newer.

## Constraints

- Keep the `Mailer` contract. You may add optional fields to `MailMessage` (such as headers and an idempotency key) so that the reset route behaves exactly as before. See [additive changes](../08-system-design/07-service-boundaries-and-contracts.md#additive-changes).
- **Preferences and unsubscribe.** Each learner turns each category (announcements, digest) on or off per channel; account mail cannot be turned off. Every broadcast and digest email has a one-click unsubscribe that needs no log-in and applies to messages already in flight.
- **Quiet hours.** No broadcast or digest is delivered by email or push in a learner's local quiet hours. In-app is exempt.
- **At most once.** A send happens at most once per learner per notification per channel, across retries, worker crashes and restarts. Say what you give up to get this.
- **Provider limits.** Assume mail allows R = 100 messages a second and push 500 a second in all. Mark both as assumptions.
- **Feedback.** A hard bounce or spam complaint stops broadcast and digest mail to that address.
- **Priority lane.** A password reset neither waits behind a broadcast or digest nor is refused because the broadcast used the whole limit.
- **Resume, not restart.** A crash resumes from a checkpoint; it neither rescans the list nor resends.
- The simulator uses a virtual clock and a seeded random number generator, with no real sleeps, and its suite runs in under 30 seconds.

## Steps

1. **Estimates.** Start from these numbers and redo them with your own assumptions.

   ```text
   Recipients (worst case, all opted in):  1,000,000
   Email at R = 100 a second:              1,000,000 ÷ 100 = 10,000 s ≈ 2.8 hours
   Keep 10 a second back for resets:       1,000,000 ÷ 90  ≈ 11,100 s ≈ 3.1 hours
   Push at 500 a second:                   1,000,000 ÷ 500 = 2,000 s ≈ 33 minutes
   Reset demand: 0.2% of learners a day:   2,000 a day ≈ 0.02 a second on average (assumption)
   Weekly digest spread over 7 days:       1,000,000 ÷ 7 ≈ 143,000 a day ≈ 26 minutes of email at 90 a second
   ```

   Then write down what each number decides. The 2.8 hours makes a broadcast a three-hour job that will meet deploys, crashes and quiet hours, so it needs checkpoints. Reset demand is tiny, so a fixed reserve of 10 a second costs the broadcast about 18 minutes and is easy to test. Lending unused reserve to the broadcast, as the [notification service case study](../09-system-design-case-studies/08-notification-service.md#deep-dive-priority-lanes-and-bulkheads) does, recovers those minutes but adds machinery one team does not need. That is the trade-off I would choose for Hoist; argue for yours.

   Now the database. Each send needs a ledger write before the call and one after (step 3). At 90 + 500 = 590 sends a second, that is about 1,180 writes a second. At the 2 ms per write transaction that [Approaching a system design](../08-system-design/01-approaching-a-design.md) assumes, one transaction per write is 2.36 seconds of work per second, more than SQLite's single writer has. Batches of 50 rows per transaction bring it to about 24 transactions a second; if a batch also takes about 2 ms (an assumption; measure it), that is around 50 ms of every second. So batching is required, and the batch size becomes your worst-case loss per crash (step 3).

2. **Choose a fan-out strategy per channel.** Fill in and extend this table.

   | Channel | Limit set by | Fan-out | Provider idempotency | On an unknown outcome |
   |---|---|---|---|---|
   | Email | Mail provider, R = 100 a second (assumption) | On write: one ledger row and one send per learner | Only if your provider accepts a key; many do not | Record `unknown`; do not resend |
   | Web push | Each browser's push service, 500 a second in all (assumption) | On write, then one call per subscribed device | None you can rely on | Record `unknown`; a notification `tag` makes a second copy replace the first on a device instead of appearing beside it |
   | In-app | Your own database | **On read**: one announcement row, shown to each learner until they dismiss it, later sign-ups included | Not needed | Not possible |

   In-app on read turns a million writes into one; [Case study: a news feed](../09-system-design-case-studies/06-news-feed.md) faces the same choice. The digest is personal, so its in-app entry is written per learner when its email would go.

3. **Design the send ledger.** Use the [outbox pattern](../08-system-design/05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern) to record "decided to send" in the transaction that decides it; do not re-teach it. The **send ledger** is a table with one row per (notification id, learner id, channel), enforced by a unique key. Its status moves `claimed`, then `sending`, then one of `sent`, `refused` or `unknown`; a row the last check rejects goes from `claimed` straight to `skipped` (with a reason: opted out, suppressed, expired). Only `refused`, a definite "not accepted", may go back to `sending` for a retry.

   *Illustrative sketch, not code from the repository. Hoist has no ledger table.*

   ```ts
   type LedgerStatus = "claimed" | "sending" | "sent" | "refused" | "unknown" | "skipped";

   interface LedgerRow {
     notificationId: string; // "announce:new-track-async" or "digest:2026-W42"
     userId: string;
     channel: "email" | "push";
     status: LedgerStatus;
     attempts: number;
     leaseOwner: string | null; // the worker allowed to send this row
     leaseUntil: number | null; // when that permission lapses
   }

   // Before each provider call, in one batched transaction:
   //   UPDATE ledger SET status = 'sending'
   //   WHERE key = ? AND status IN ('claimed', 'refused')
   //     AND lease_owner = :me AND lease_until > :now
   // Only rows this worker moved to 'sending' are called. A row found in 'sending'
   // after a crash is never called again: it becomes 'unknown'.
   ```

   The `sending` write is the promise not to call twice; that is how you get at most once. The cost: a crash between the provider's acceptance and your `sent` write leaves an `unknown` row that may or may not have been delivered. For a broadcast, a lost copy is cheaper than a doubled one. State your bound on `unknown` rows and how step 1's batch size sets it. If your provider accepts an idempotency key, retry `unknown` rows with the ledger key, and say what happens once the provider forgets old keys.

4. **Partition and checkpoint the recipient list.** Do not put a million messages on a queue; keep a cursor per partition. `users.id` is a random UUID, so splitting on its first two hex characters gives 256 partitions of about 3,900 learners each. A release job reads a partition in id order with [keyset pagination](../08-system-design/07-service-boundaries-and-contracts.md#offset-versus-cursor-or-keyset), and in one transaction inserts a batch of `claimed` rows and advances the cursor. A crash repeats at most one batch, which the unique key turns into no-ops. Fix the audience at the start (`createdAt` before the broadcast began); later sign-ups see only the in-app announcement.

   Then fix the order. Suppose 30% of learners (an assumption) enter quiet hours within 2 hours of the start. In 2 hours at 90 a second you reach 90 × 7,200 = 648,000 learners. In id order that includes about 0.648 × 300,000 ≈ 194,000 of the 300,000; the other 106,000 wait until their morning. Released in order of when their sendable window closes (**earliest deadline first**), all 300,000 go in 300,000 ÷ 90 ≈ 3,300 seconds, about 56 minutes. So partition by time-zone group first and id range second, and show the arithmetic for your split.

5. **Give every message an expiry.** A new-track broadcast can wait 72 hours (an assumption); a digest for week 42 is wrong in week 43. At the last check, mark anything expired `skipped: expired`, and alert when that count is above zero, because the lane is undersized. This stops a backlog delivering today's message tomorrow.

6. **Design preferences, unsubscribe and suppression.** Keep preferences in their own table, one row per (learner, category, channel), so the settings sync's whole-copy rule cannot undo an unsubscribe. The unsubscribe link carries a signed token naming the learner, category and channel. Mail security scanners open links, so a `GET` that unsubscribes will unsubscribe people who never clicked; support the header-based one-click method, which sends a `POST` ("Signaling One-Click Functionality for List Email Headers", RFC 8058, by J. Levine and T. Herkula). Bounce and complaint callbacks arrive at least once and out of order; write them to a **suppression list** (destinations never sent to, keyed by a hash of the address) that the last check reads. Decide how a worker sees an unsubscribe made a second ago: read preferences in the transaction that sets `sending`, or hold recent opt-outs in memory as the case study does.

7. **Keep resets in their own lane.** Resets stay inline in the request, as today. The broadcast and digest relay shares a token bucket of R a second with them and never takes more than R minus the reserve. If your provider offers separate sending streams, give resets their own, so complaints about a broadcast cannot push reset mail into spam. And refuse to start a broadcast when `getMailer()` would return `NullMailer`; otherwise a million messages are dropped, a million warnings are logged, and the ledger records every one as `sent` because `send()` resolved.

8. **Write the simulator.** Build it in a scratch project with Vitest.

   - A **virtual clock** and a seeded random number generator, so every failure replays exactly.
   - A **fake provider** with a token bucket of R a second that answers 429 when it is empty. It refuses 2% of calls outright, and 0.5% of the time accepts the message and never answers, so the caller's timeout fires. Its record of accepted messages is the truth your checks read.
   - **Workers** that follow your ledger protocol, and a **crash injector** that kills one at random points, including between acceptance and the `sent` write, then starts another.
   - **Learner events** during the run: 1% unsubscribe at random times, 0.5% hard-bounce after their first message, and resets arriving at random.

   Check after each run, at 20,000 learners in tests and at 1,000,000 in a script:

   - No (notification, learner, channel) appears more than once in the provider's record.
   - Learners unsubscribed before the run have no copies; those who unsubscribed during it have none accepted after the unsubscribe committed.
   - No email or push was accepted inside the learner's quiet hours or after its expiry.
   - Every reset reached the provider within 2 seconds of virtual time and was never answered 429.
   - Every audience member ends in a terminal status, and `unknown` stays within the bound you stated in step 3.
   - Each crash rescanned at most one batch.

   Then break it on purpose: retry on timeout without the `sending` state, and restart from the top of the list instead of the cursor. The first must fail the duplicate check. The second must fail the rescan check while the unique key still prevents duplicates; seeing both is the point.

9. **Write the failure-mode table.** Use the template's columns. Cover at least: a crash after acceptance, a 429 storm, the provider down for an hour, a backlog reaching expiry, an unsubscribe mid-send, an old device syncing settings, a bounce storm, a duplicated or reordered callback, a template bug found 20 minutes in (you need a stop control), and `NullMailer` in production. One row, for the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Provider down for 1 hour mid-broadcast | Circuit breaker opens; refused count rises | Broadcast pauses; resets fail inline and the route logs the error | Breaker per provider ([Resilience patterns](../08-system-design/09-resilience-patterns.md#circuit-breakers)); refused rows retry with backoff until expiry; release job stops advancing cursors | The broadcast finishes about an hour later; rows past expiry become `skipped: expired`, and no one gets a copy twice |

## Acceptance criteria

- [ ] The doc follows the template; estimates show their arithmetic, mark assumptions and name the decision each one drove, including the batch size.
- [ ] Each channel has a fan-out strategy, and in-app on write versus on read is decided with a reason.
- [ ] The send ledger has a unique key on (notification, learner, channel), statuses that only go back on a definite refusal, and a rule for rows found in `sending` after a crash.
- [ ] The recipient list is partitioned, checkpointed in the claims' transaction, and ordered so learners about to enter quiet hours go first, with numbers.
- [ ] Preferences live where the settings sync cannot undo an unsubscribe, and the one-click unsubscribe survives link scanners.
- [ ] Bounces and complaints reach a suppression list that the last check reads.
- [ ] The `Mailer` contract is unchanged for the reset route, resets keep a reserved share of R, and a broadcast refuses to start on `NullMailer`.
- [ ] The simulator passes every step 8 check under crashes, refusals and silent acceptances, and fails both broken variants.
- [ ] The failure-mode table covers every case in step 9.

## Stretch goals

- **Digest escalation.** Send push first, and email only if the push is not opened within 6 hours. Show in the simulator that no learner gets both inside the window.
- **Deletion mid-send.** A learner deletes their account at minute 40. Show no copy is accepted after the delete commits. [Exercise 33](33-design-a-data-deletion-pipeline.md) goes further.
- **A second mail provider.** Fail over resets only, and prove a broadcast never fails over on a timeout.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Requirements and estimates | No numbers, or numbers without working | Drain time per channel estimated | Arithmetic shown, assumptions marked, each number tied to a decision, including batch size and reset reserve |
| Idempotency and the ledger | Relies on the queue or on retries being rare | Unique ledger key per notification, learner and channel | Statuses that cannot go back silently, a rule for `sending` after a crash, a stated bound on `unknown`, and the cost of at most once named |
| Scheduling and backlog | One pass in id order | Partitions with checkpoints | Deadline-first order with numbers, expiry per message, and a resume that repeats at most one batch |
| Preferences and feedback | A flag in `UserSettings` | Separate per-channel preferences and an unsubscribe link | Settings-sync trap avoided, link scanners handled, in-flight unsubscribes honoured, bounces and complaints suppressed |
| Priority lane | Resets share the queue | Resets sent inline | Reserved share of R proven in the simulator, separate sending stream considered, `NullMailer` refused |
| Simulator proof | No simulator, or real time | Checks pass on a happy run | Checks pass under crashes, refusals and silent acceptances, and fail against both broken variants |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. You chose at most once for broadcasts. How many of a million learners ended `unknown` in your simulator, and how would you explain that number to the person who asked for the broadcast?
2. Which number would change your design most if it were ten times larger: R, the push limit, reset demand or the 2 ms write? Why?
3. A learner says they unsubscribed and still got the digest. Using your ledger, preference rows and suppression list, how would you tell a real bug from an unsubscribe that committed after the send was accepted?
4. Where else in Hoist does "newer copy wins as a whole" put user intent at risk, and which of those cases would you change first?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
