# Operating what you ship

> **Reading time:** 15 minutes
> **Prerequisites:** [Incident response and postmortems](05-incident-response-and-postmortems.md), [Observability for frontend engineers](../04-systems/06-observability.md), [Ownership and judgment](../06-people/05-ownership-and-judgment.md)
> **Summary:** Runbooks, on-call, alert hygiene, toil and the running cost of every feature, so the system you built stays healthy after launch day.

Launch day feels like the end of a project. For the system, it is the first day of a much longer life. Someone now has to notice when it breaks, update its dependencies, clean up the data it leaves behind, and one day switch it off. That work is **operations**. It is less visible than building, and it lasts far longer.

This chapter is about the steady state between incidents. [Incident response and postmortems](05-incident-response-and-postmortems.md) covers the response when something breaks, and [Observability for frontend engineers](../04-systems/06-observability.md) covers signals and objectives. Here the question is: what does each feature ask of its owners every week, and how do you design so that the answer is small?

The argument is simple. Every feature has an ownership cost that lasts as long as it runs. Junior engineers discover that cost after shipping. Senior engineers estimate it before shipping, write it down, and design to reduce it.

## The cost of ownership

The **cost of ownership** of a feature is the ongoing work it creates after it ships: configuration that must stay correct, data that must be cleaned up, checks run by hand, and knowledge that must be passed on. Hoist's decision logs record several such costs. Here are four.

### The rate limiter needs a proxy

The auth routes are rate limited by an in-memory token bucket in `lib/auth/rate-limit.ts`. A **token bucket** gives each client a small allowance of requests that refills over time; log-in, for example, allows 10 attempts and then one every 30 seconds. The bucket key is the route plus the client's IP address, and `clientIp()` in `lib/auth/request.ts` reads that address from the first `X-Forwarded-For` entry, then `X-Real-IP`.

That design is cheap to build, and it creates three operating duties:

- The app must sit behind a **reverse proxy** (a server in front of the app that receives every request first) that overwrites those headers. Otherwise a client can send a made-up address on every request and get a fresh bucket each time. The README lists a `HOIST_TRUST_PROXY` switch as "recommended before a public launch, not built yet".
- The buckets live in one process's memory. A restart forgets them, and two instances each allow the full rate, so the real limit doubles (`DECISIONS.md`, milestone 6, "Request checks").
- Whoever changes the hosting setup must remember both facts. Nothing in the code will warn them.

None of this is a bug. It is a cost accepted on purpose, and it now belongs to whoever runs Hoist.

### Deleted code is remembered for 90 days

When a learner deletes saved code on one device, another device that still holds the old copy could send it back at its next sync. To stop that, Hoist writes a **tombstone**: a row that says "this was deleted at this time". The table is `code_deletions` (added by the additive migration `drizzle/0002_code_deletions.sql`), and `CODE_DELETION_TTL_MS` in `lib/progress/server.ts` is 90 days.

The comment above that constant states the trade-off plainly: "a device offline for longer may bring the row back". The cleanup is worth reading too. Old tombstones are deleted inside `listCodeDeletions()`, which runs for one account during that account's full sync, so an account that never signs in again keeps its tombstones forever. An owner needs to know that before someone asks why the table keeps growing.

### Test-only switches that must never reach the public

`DECISIONS.md` ("Full end-to-end run") records that a production build used for end-to-end testing needs `HOIST_DEV_HARNESS=1`, which turns on the `/dev/*` pages, `/review?today=` and the mail outbox at `/api/dev/outbox`, and `NEXT_PUBLIC_HOIST_DEV_HARNESS=1`, which is inlined into the browser bundle and installs an editor test hook (`lib/editor/test-hook.ts`). The decision ends: "Neither variable may be set for a public build." That rule lives only in a document. A deploy script that copies the test environment into production would break it silently.

### Tests that only pass in one mode

Six billing tests (five in `tests/e2e/gating-billing.spec.ts` and one in `tests/e2e/pricing-page.spec.ts`) switch billing on and off with a cookie that production ignores on purpose (`lib/access/flags.ts`). They fail against a production build by design and pass against `next dev`, which `npm run test:e2e` uses by default. Anyone who runs the suite against a production build must know those six red tests are expected.

### Writing the cost down

Each cost is a piece of knowledge that, if lost, turns into an incident or a wasted day. The senior habit is to write short "operating notes" for every feature before it ships, answering four questions. Here they are for the rate limiter:

| Question | Rate limiter answer |
|---|---|
| What must stay true in the environment? | A proxy overwrites `X-Forwarded-For`; one server instance only |
| What data does it leave behind, and who cleans it up? | Buckets in memory; the limiter prunes full ones once there are more than 50,000 |
| What has to be checked by hand? | That the proxy header rule survives every hosting change |
| What breaks if someone forgets? | Brute-force protection on log-in quietly disappears |

## Production readiness

A **production readiness review** is a short check, before launch or handover, of whether the team can actually run a feature. It is not a code review. It asks whether, at 3 a.m., someone could tell that the feature is broken, understand why, and fix it or switch it off. Here is the checklist, applied to Hoist today, with the status checked against the repository:

| Item | What "done" means | Hoist today |
|---|---|---|
| Health check | A route that answers "ready" only when the server can serve requests and reach its database | Missing. `app/api/` has no health route; [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) suggests adding one |
| Dashboards | A page showing request rates, error rates and latency for the main routes | Missing. The server logs almost nothing; the only `console.error` in `app/api/` is for a failed reset email |
| Alerts | Pages for user-visible symptoms, each linked to a runbook | Missing |
| Runbook | Written steps for the likely failures | Missing; this chapter writes the first one |
| Backup and restore, tested | A scheduled backup of `data/hoist.db` and a restore that someone has actually done | Missing. `npm run clean:data` deletes test databases; nothing backs them up |
| Rollback path | A known way back to the previous version, including schema and service worker | Partly there. Both migrations after the first (`0001` and `0002` in `drizzle/`) are additive, so old code runs on the new schema |
| Owner named | A person or team whose job it is | Missing. The logs name milestones and agents, not owners |

This is not a criticism of the build. Hoist's acceptance criteria cover the product, content, quality and handover, not running a public service. The review makes the next piece of work visible. A readiness review that finds nothing missing usually did not look.

## Runbooks

A **runbook** is a written procedure for one kind of problem, detailed enough that someone who did not build the feature can follow it. A good runbook has five parts:

- **Symptom:** what the person on call sees or hears.
- **Impact:** who is affected, how badly, and whether the harm can be undone.
- **Checks:** what to look at, in order, to find which case you are in.
- **Actions:** what to do for each case.
- **Escalation:** when to stop and bring in someone else, and who.

The checks come before the actions on purpose. Most problems have several possible causes, and a runbook that jumps straight to "restart the server" trains people to act before they understand.

### Example runbook: learners report progress not syncing

*This runbook is grounded in `lib/progress/sync.ts` as it is today. The constants, storage names and status codes are real; the escalation contacts are placeholders.*

**Symptom.** A signed-in learner says work done on one device does not appear on another, or that a lesson they finished shows as not done after logging in elsewhere.

**Impact.** Usually low and recoverable. The UI reads the device's own IndexedDB store, so the work is still on the device that made it; sync only copies it to the account. The harm becomes serious only if that device's data is cleared (for example with "clear site data") before the queue is sent. Tell the learner not to do that.

**How sync works.** Each local change becomes an event in a queue in IndexedDB (database `hoist-sync`, store `queue`). One second after the last change (`SYNC_DEBOUNCE_MS`), the device sends queued events to `POST /api/progress/sync` in batches of 200 (`SYNC_BATCH_SIZE`), oldest first, and deletes exactly the ids the server says it applied. On a network or server failure it keeps the queue and retries after 1 s, doubling to a ceiling of 60 s, and at once when the browser comes back online. A 401 (session ended) pauses sending while changes keep queueing. A 400 (batch refused) makes the device resend that batch one event at a time and drop only the refused events. A second device catches up when its page loads (`bootAccount()`, then `signInMerge()`).

**Checks.** Work through these in order and stop at the first that matches.

1. **Is the learner still signed in on the first device?** If the header shows the log-in link although they never logged out, the session ended: it expired (sessions last 30 days and extend with use, per `lib/auth/accounts.ts`) or they logged out elsewhere. Sync is paused and the queue is waiting. Go to action A.
2. **Is anything queued?** In DevTools, open Application, IndexedDB, `hoist-sync`, `queue`. Each entry is an unsent event. If localStorage holds `hoist-sync-parked-owner`, the queue is parked for that account's next log-in.
3. **What does the sync request return?** In the Network panel, filter for `progress/sync`.
   - No requests, or requests failing without a status: the device is offline or cannot reach the server. Go to action B.
   - 401: same as check 1. Go to action A.
   - 400 followed by single-event requests: some events are invalid and will be dropped. Go to action C.
   - 413 or a `payload_too_large` code: a request went over the 8 MiB body limit in `app/api/progress/sync/route.ts`. Escalate.
   - 5xx: the server is failing. This is no longer one learner's problem. Go to action D.
4. **Is the missing work a large project?** Code with more than 50 files, or any file longer than 200,000 characters, is never queued or sent (`lib/progress/limits.ts`). It stays on the device by design, and nothing tells the learner. Go to action E.
5. **Did deleted code come back?** A device offline for more than 90 days can return code deleted elsewhere, because the tombstone has expired. This is expected behavior; explain it.
6. **Is the second device just stale?** It refreshes from the account only on page load (waiting up to 4 s, `BOOT_READ_GATE_MS`). Ask the learner to reload it.

**Actions.**

- **A. Session ended.** Ask the learner to log in again on the first device with the same account; `signInMerge()` sends the waiting queue. A different account drops it, so say this clearly.
- **B. Offline.** Nothing to fix on the server. The device retries at least once a minute and at once when the connection returns. Ask the learner to keep the tab open on a working connection.
- **C. Rejected events.** Note which event types were refused and file a bug. The rest of the batch still syncs. Do not edit the queue by hand.
- **D. Server errors.** Check the server process and disk space. If a release went out recently, follow the rollback steps in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md). Back up `data/hoist.db` before any data repair.
- **E. Oversized code.** Tell the learner the project is too large to sync and stays on that device. File it as a product issue if several learners hit it.

**Escalation.** Declare an incident, as described in [Incident response and postmortems](05-incident-response-and-postmortems.md), if more than one learner reports the problem within an hour, if any check shows 5xx responses, or if a learner has already cleared their device data. Escalate to the progress owner (named in the team's ownership list) for any 413, and for any case not covered above.

Notice what writing this runbook revealed. The sync module keeps a status with `idle`, `syncing` and `offline` states and a pending count, and its comment says it exists "for a quiet saved / offline line". Nothing in `app/` or `components/` reads it; only `tests/unit/sync-client.test.ts` does. So a learner cannot see that sync is paused or that work is waiting. Showing that line would let the learner answer checks 1 and 2 in one sentence. Runbooks often find design gaps like this, which is a good reason to write them before launch.

## On-call that people can sustain

**On-call** means one named person is responsible, for a set period, for responding when the system needs a human. The aim is a rotation people can keep doing for years without burning out.

**Rotation size.** Each person's share of on-call weeks is 52 divided by the number of people, with one-week shifts:

| People in the rotation | Weeks on call per person per year | Weeks off between shifts |
|---|---|---|
| 2 | 26 | 1 |
| 4 | 13 | 3 |
| 6 | about 9 | 5 |
| 8 | 6.5 | 7 |

Two people means every other week, which is not sustainable. With fewer than about four, page less rather than paging the same people more. For Hoist's size today, I would choose business-hours support with a stated "best effort outside hours", one out-of-hours page for "site down", and nothing else.

**Handover notes.** At the end of a shift, write five lines for the next person: what fired, what is still open, anything odd you did not chase. The note turns one person's week of context into the team's.

**Page only on user-visible symptoms.** A **page** is an alert that interrupts a person at once, at any hour. Reserve pages for harm users feel now, such as the site not answering or sync failing for many accounts. Everything else becomes a ticket for working hours.

**Follow-the-sun only at scale.** **Follow-the-sun** means handing on-call between teams in different time zones so nobody is woken at night. It needs at least two teams large enough for their own rotations. Below that size, it only adds handoffs.

## Alert hygiene

Alert hygiene is the regular work of keeping alerts few, accurate and useful. [Observability for frontend engineers](../04-systems/06-observability.md) gives the first rule: alert on symptoms, not causes. Two more rules cover most of the rest.

**Every page must be actionable.** If the person paged cannot do anything useful, the alert should not page. "Disk 70% full" at 3 a.m. is not actionable; it can wait until morning. "Disk 95% full on the machine holding the only database" is.

**Review noisy alerts monthly.** List every alert that fired and mark whether it led to action. Any alert that fired more than once without action gets tuned, turned into a ticket, or deleted. An alert people have learned to ignore is worse than none, because it hides the real one.

### Worked example: why a ratio alert misfires at night

Suppose you page when more than 0.5% of sync requests fail in a 30-minute window. Now imagine one account whose data makes the server answer 500 every time. Using the real backoff in `lib/progress/sync.ts`, its device retries after 1, 2, 4, 8, 16 and 32 seconds (6 retries over 63 seconds), then every 60 seconds. In 30 minutes (1,800 seconds), that gives:

- 1 first request
- 6 retries in the first 63 seconds
- (1,800 − 63) ÷ 60 = 28.95, so 28 more retries
- total: 1 + 6 + 28 = 35 failed requests from one device, ignoring the time each request takes

Now estimate night-time traffic. Assume 20 learners are active at 3 a.m., each sending about one sync request a minute (both numbers are estimates for the arithmetic, not measurements). In 30 minutes that is 20 × 30 = 600 requests. One broken account gives 35 ÷ 600 ≈ 5.8% failures, more than ten times the threshold. One learner's data wakes someone up.

In the evening, with 500 active learners, the same window sees 500 × 30 = 15,000 requests, and the same device adds 35 ÷ 15,000 ≈ 0.23%. It does not page. The alert is right at one time of day and wrong at another.

The trade-off I would choose for Hoist: page on the **number of distinct accounts** with failing sync in the window (for example, five or more), not the share of failed requests. It is less sensitive at high traffic, but it measures how many people are affected, and one device retrying exactly as designed cannot set it off. Keep the request ratio on a dashboard for diagnosis.

## Toil

**Toil** is work that is manual and repetitive, that a script could do, and that grows as the system grows without making the system any better. Running the same checks by hand before every release is toil. Fixing a bug is not, because it changes the system.

A practical rule: do a task by hand the first time, so you understand it. Automate it the second time. By the third time you are paying for something a script could do.

Hoist has a clear example. Checking the performance budgets means building the app, starting a server, running the Playwright performance tests and Lighthouse, and stopping the server. `npm run perf` (`scripts/perf.ts`) does all of that in one command and fails if any step fails. The size budgets, which do not depend on the machine, go further: CI runs `npm run perf:budgets` after every build (`DECISIONS.md`, "Milestone 12 — handover").

Automation does not remove all knowledge, though. The run on 2026-10-15 (`PROGRESS.md`, "Full end-to-end run and performance check") measured editor time-to-interactive at about 6 seconds against a 2-second budget, and Lighthouse performance scores of 84 to 94. On 2026-10-02 the same checks gave about 1.5 seconds and 96 and 97, and first-load JavaScript was unchanged between the two runs. The difference was the machine: on battery, CPU held at 1.0 GHz, OneDrive syncing. `DECISIONS.md` now says performance verdicts are only recorded from runs on AC power with OneDrive idle.

That sentence is operational knowledge the script cannot know. If it lived only in someone's head, the next engineer would chase a regression that does not exist. Write such facts next to the automation they affect. Better still, make the script check them: a warning when the machine is on battery would turn the note into a guard.

## Handover documents

A **handover document** lets someone who was not there take over the system. Hoist's specification makes handover an acceptance criterion with three items in `SPEC.md` section 10: the README covers setup, scripts, environment variables, architecture and how to extend the system; `PROGRESS.md` and `DECISIONS.md` record every milestone and every choice made where the spec was silent; and a fresh clone runs with `npm install && npm run dev` and nothing else.

For an operator, the README's environment variables table matters most: it is where the harness warning and the `HOIST_TRUST_PROXY` gap live. The fresh-clone test checks that no setup knowledge is hidden on one machine.

`PROGRESS.md` also works as an **operations record**: a dated log of what was run, what it showed, and what is still open. In its acceptance section, each item names the test, command or measurement that proves it, and partly met items are marked ⚠️ with the reason. It even admits that some log sections were lost when several agents appended to the files at once (`DECISIONS.md`, "Milestone 12 — handover", puts the number at about 40), and records how they were rebuilt. That honesty is what makes the record useful. A log that only says "all good" cannot be trusted on the day something is not.

## Deprecating and deleting

Turning things off is part of operating them. Every feature you keep running keeps its ownership cost, even if nobody uses it. **Deprecation** means announcing that something will be removed and giving its users time to move. **Deletion** is the removal itself.

Deleting safely in Hoist is harder than it looks, because old code keeps running where you cannot reach it: a device offline for weeks, holding a queue of old-format events and a service worker serving an old bundle. So removal follows the order of a schema change: stop writing the old thing, wait until nothing can still send it, stop reading it, and only then delete the code and the data. [Zero-downtime migrations and progressive rollouts](07-zero-downtime-migrations-and-progressive-rollouts.md) covers that sequence in detail.

The 90-day tombstone window is a good model: a named constant that sets how long Hoist remembers something, with a comment on what happens after. When you deprecate a feature, set the same kind of limit: how long the old path is accepted, what happens after, and who deletes it on that date. Put the date in the team's tracker, not only in a code comment.

## Key takeaways

- Every feature has an ownership cost that lasts as long as it runs; write a short note for each feature covering what must stay true, what data it leaves behind, what is checked by hand and what breaks if someone forgets.
- A production readiness review asks whether someone could detect, understand and fix a problem at 3 a.m.; the gaps it finds, such as Hoist's missing health check and untested backups, are the useful output.
- A runbook gives symptom, impact, checks, actions and escalation, with checks before actions; writing one often finds design gaps, as the unused sync status did.
- Page only for user-visible harm, keep rotations big enough to sustain, and review alerts monthly; at low traffic, page on the number of affected users rather than a ratio that one retrying device can tip over.
- Automate a manual task the second time you do it, and write down the conditions the automation depends on, such as running `npm run perf` only on AC power.

## Try it

Pick one Hoist feature: account sync, the rate limiter, password reset, the service worker or share links. Write a production readiness review for it in under an hour, using the seven checklist items above as rows. For each row, write what "done" would mean for this feature, what exists today (open the files and cite the paths), and the gap. Then list every gap as an action with a named owner role and a rough size in hours or days. Finish with the four-question operating notes table for the same feature. If you have done [Exercise 12: Run an incident drill and write the postmortem](../07-practice/12-incident-drill-and-postmortem.md), check whether your actions would have shortened that incident.

## Senior signals

- Before shipping, they write down what the feature will cost to run, including the environment rules, the data it leaves behind and the manual checks, and they reduce that cost where they can.
- They write the runbook before the first incident, link it from the alert that needs it, and tune or delete any alert that fired twice without anyone needing to act.
- They treat switching a feature off as planned work, with a date, an owner and a clear limit on how long old clients are supported.

---

Next: [Trunk-based development, merge queues and monorepos](09-trunk-based-development-and-monorepos.md)
