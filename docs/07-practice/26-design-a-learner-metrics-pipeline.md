# Exercise 26: Design a privacy-preserving metrics pipeline for learner events

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Observability for frontend engineers](../04-systems/06-observability.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md)
> **Summary:** Design how learner events (runs, check failures, error explanations shown, loop-guard trips) become trustworthy product metrics at a million learners, without collecting learner code or identities you do not need.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for a pipeline that turns learner events into daily product metrics for 1,000,000 daily learners. Back it with two prototypes in a scratch project: a client batcher with an injected clock and transport, and an aggregation job whose output is checked against the true values recorded by an event generator.

The argument of this exercise is that volume is the easy part. A metrics pipeline is judged on whether its numbers can be trusted and whether it collects only what it needs. Your doc must answer both with evidence.

## Background

Hoist has no analytics pipeline today. The privacy page, `app/privacy/page.tsx`, says under "What Hoist does not do": "No analytics, advertising or third-party trackers." Any collection you design starts as a change to that page.

[Observability for frontend engineers](../04-systems/06-observability.md) lists what Hoist would want to measure: runner timings, timeouts and loop-guard trips, error explanation coverage, check failure rates per task, sync health and the service worker version. It treats privacy as a design constraint. This exercise builds on both.

Some facts from the code shape the event fields:

- **The explanation id is safe; the rest of the explanation is not.** `ErrorExplanation` in `lib/checker/explain-error.ts` has an `id` field documented as "Stable id of the pattern that matched (for tests and analytics)". There are 44 pattern ids, such as `not-defined` and `reduce-empty`, plus `generic` for the fallback. The other fields are not safe: the fallback's `explanation` quotes `err.message`, which can contain names the learner typed, and `code` is the learner's own source line.
- **Run outcomes are already an enum.** `RuntimeErrorKindSchema` in `lib/runner/types.ts` lists `syntax`, `runtime`, `timeout`, `loopGuard`, `unhandledRejection` and `stackOverflow`. The limits are `DEFAULT_TIMEOUT_MS` (5,000) and `LOOP_GUARD_MS` (3,000) in `lib/runner/constants.ts`.
- **Item ids come from content.** `AssistantContext.itemId` in `lib/workspace/assistant.ts` is `<project>/<task>` or `<track>/<lesson>/<exercise>`. They are public.
- **Learner code stays in the browser.** The header of `lib/workspace/assistant.ts` says it leaves only through an opt-in assistant provider; the privacy page names the other way out, sync of saved code to the learner's own account. Do not add a third path.
- **Sync already sends on page hide.** `lib/progress/sync.ts` calls `flush({ keepalive: true })` when `visibilitychange` reports the page hidden. Its IndexedDB queue has no cap, rightly, because it holds progress. Analytics events are expendable, so their buffer needs a cap.

Do not redo three earlier pieces. [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md) sets out the event envelope, watermarks, restating results and data quality checks. [Case study: ad click aggregation](../09-system-design-case-studies/19-ad-click-aggregation.md) ends with a sketch of per-task counters for Hoist with a minimum group of 20. [Case study: a metrics and monitoring system](../09-system-design-case-studies/18-metrics-and-monitoring.md) covers operational metrics by route. None decides a privacy choice per field or measures how far a published number is from the truth. Your doc must do both.

## Constraints

- No learner code, error messages, explanation text, emails, names, account ids or free text in any event. Every field is a content id, an enum, a boolean, a bounded number or a pattern id.
- Every event type has a named question, an owner and a retention period.
- Split events into **operational** (needed to run the service, such as sync health) and **product analytics** (needed to improve content, such as check failures). Product analytics is opt-in and off by default. Opting out stops sending and clears the device's buffer.
- Events go to an endpoint in Hoist's own app, never a third-party analytics service, as [Observability for frontend engineers](../04-systems/06-observability.md#privacy-is-a-design-constraint) requires. Hoist must still run with `npm install && npm run dev` and no paid services (`SPEC.md` section 1), so the pipeline is optional and off in a fresh clone.
- Analytics never slows or blocks sync: separate route, separate IndexedDB store, separate failure path.
- No metric is shown for a group smaller than a **minimum group size** *k* (the fewest distinct installs a number may describe). State *k* and why.
- Both prototypes use an injected clock and transport and a seeded random number generator, with no real timers. Each suite runs in under 5 seconds.

## Steps

1. **Estimates.** Redo this table with your own assumptions.

   | Step | Arithmetic | Result |
   |---|---|---|
   | Daily learners | Given | 1,000,000 |
   | Events per session | Assumption: 15 runs, 6 check results, 2 explanations shown, 0.15 timeouts and loop-guard trips, 1 session summary | about 24 |
   | Events per learner per day | 24 × 1.2 sessions (assumption) | about 30 |
   | Events per day | 1,000,000 × 30 | 30,000,000 |
   | Average and peak rate | 30,000,000 ÷ 86,400 s; × 3 for peak (assumption) | about 350 a second; about 1,050 at peak |
   | Requests per day | 2 batches per session (assumption) × 1.2 × 1,000,000 | 2,400,000, about 85 a second at peak |
   | Raw bytes per day | 30,000,000 × 250 B as JSON (assumption) | 7.5 GB |
   | Raw kept a year, compressed | 7.5 GB × 365 ÷ 8 (assumed columnar ratio) | about 340 GB |
   | Raw kept 30 days, compressed | 7.5 GB × 30 ÷ 8 | about 28 GB |
   | Daily aggregates a year | 5,000 items (assumption; count the real ones in `content/`) × 6 metrics × 365 × 100 B | about 1.1 GB |

   At an assumed 2 cents per GB-month (an illustration, not a quote), a year of raw events costs about 340 × 0.02 ≈ 7 dollars a month by the year's end, and thirty days of raw about 56 cents. Money does not decide raw retention. Risk does: every raw row records one install's behaviour and can leak or need deleting. With opt-in at, say, 20%, divide product lines by five; a task with 100 learners a day then has about 20 in the data, which matters for *k*.

2. **Classify every field.** Write one row per field. These rows show the level of detail; finish the table for your whole schema.

   | Field | Purpose | Identifying? | Retention |
   |---|---|---|---|
   | `eventId` (random UUID per event) | Deduplication | No, alone | Raw: 30 days |
   | `subject` (random per install, rotated every 90 days) | Count distinct installs; enforce *k* | **Pseudonymous**: no name attached, but it links one install's events together | Raw only; never copied into aggregates |
   | `itemId` | Group metrics by task | No; public content id | Aggregates: 2 years |
   | `explanationId` (`ErrorExplanation.id`) | Explanation coverage; how often learners land on `generic` | No | Aggregates: 2 years |
   | `outcome` (`RuntimeErrorKind` or `pass` / `fail`) | Timeout, loop-guard and failing-check shares | No | Aggregates: 2 years |
   | `executeMs`, bucketed to powers of two | Runner timings | Weakly; exact values help tell devices apart | Raw: 30 days |
   | `appVersion` and service worker version | Version skew; which release a bug is in | No | Raw: 30 days |
   | Client IP address | None; the collector sees it on every request | Yes | Dropped at the collector; say what the request log keeps |
   | Explanation text, `err.message`, the `code` line, files | None | Yes; may contain anything a person types | Never collected |

   Then write proposed privacy page wording in your doc: what is collected, why, for how long, and where to turn it off.

3. **Write the schema with versions.** Use the envelope from [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md#event-schemas-as-contracts) and add two fields: a `schemaVersion` per event type, and a `sampleRate`. The **dedupe key** is the field the job uses to recognise two copies of one event. Use `eventId`, stored in the buffer before the first send so every retry carries it. Old versions will live for weeks: the service worker (`lib/offline/sw.ts`) caches each build under its own version, so an offline device keeps sending last month's schema.

4. **Choose sampling per event type.** **Sampling** means sending only a fixed share of events and scaling the counts back up. It cuts volume and adds random error. Work through this example, then set a rate for each event type.

   Task X has 2,000 runs a day, and 600 of them end in a failing check, so the true share is 30%. Suppose you sample `run_finished` at 10% but send every `check_failed`. The job sees 200 runs and 600 failures and reports 300%. Rescaling fixes the average, but the numerator and denominator now come from different runs. The sound rule is to sample by run: hash the run id and keep all of a run's events or none. Then 200 sampled runs give an estimate with a standard error of √(0.3 × 0.7 ÷ 200) ≈ 3.2 percentage points. That is fine for a busy task and useless for one with 50 runs a day, so send rare events (loop-guard trips, timeouts, `generic` explanations) and small tasks at 100%.

5. **Prototype the client batcher.** It records events into a capped buffer and flushes when a batch is full, on a timer, and on page hide, using `navigator.sendBeacon` or `fetch` with `keepalive: true`. Both let a request outlive the page; the Fetch standard caps keepalive bodies in flight at 64 KiB, so keep batches below that. `sendBeacon` returns only whether the browser queued the request, never whether the server stored it. Decide whether the batcher keeps beaconed events and resends them next session (duplicates, which the dedupe key removes) or forgets them (silent loss). When the buffer is full, drop the oldest low-priority events and send a count of the drops in the next batch, so loss is measured.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface Clock {
     now(): number;
     setTimer(ms: number, fn: () => void): () => void; // returns a cancel function
   }

   export type SendResult = "stored" | "retry" | "reject" | "unknown"; // "unknown": beacon queued, outcome unseen

   export interface Transport {
     send(body: string, opts: { unloading: boolean }): Promise<SendResult>;
   }

   export interface BatcherOptions {
     clock: Clock;
     transport: Transport;
     maxBufferedEvents: number; // the cap
     maxBatchBytes: number;     // below the keepalive limit
     flushEveryMs: number;
     random: () => number;      // seeded in tests, used for sampling and jitter
   }
   ```

   Test that the cap holds under a burst, drops are counted, a `retry` keeps its `eventId`s, a `reject` does not loop, and opting out empties the buffer.

6. **Compare architectures.** Describe the stages (collect, validate, buffer, aggregate, serve) for at least two designs. Do not re-explain logs and queues; [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md) and [Asynchronous work](../08-system-design/05-asynchronous-work.md) do that. Extend this table with your own rows.

   | Concern | A: insert into the main database | B: append-only log or queue, then a nightly batch job | C: device-side daily counters ([case study 19](../09-system-design-case-studies/19-ad-click-aggregation.md#how-hoist-would-do-it)) |
   |---|---|---|---|
   | Write path | About 85 transactions a second at peak in `data/hoist.db`, which SQLite serves one writer at a time, shared with sync | Append to files or a queue; no effect on the product database | One small upsert per install per day |
   | Duplicates | Unique index on `eventId` | Dedupe in the job, across the lateness window | None: absolute counters merged by maximum |
   | Late events | Rows arrive late; queries must restate | Restate the last N event days each night | The day's counter arrives late as a whole |
   | Deletion | Delete rows by `subject` | Rewrite or drop partitions | Delete counters by `subject` |
   | Detail | Full | Full | Only what you decided to count in advance |

   Case study 19 and [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md#what-i-would-choose-for-hoist) both lean toward device-side aggregates, so a choice of B must say what raw events buy that C cannot. A starting position to argue against: B, because it keeps analytics writes away from the single SQLite writer that sync depends on and keeps raw events for restating late days. Add C for per-task check shares only if your accuracy check shows the counters are close enough. That gives up live numbers. Choose, and say what you give up.

7. **Handle late data with a watermark.** A **watermark** is the pipeline's claim that every event up to a given event time has arrived. A day's metrics are published when the watermark passes the end of that day. Give your generator a lateness distribution (most events within a minute, some within hours, a few after days offline), and make offline learners fail checks at a different rate. Publish at 6 hours, 24 hours, 48 hours and 7 days after the day ends, and compare each with the final value. The error appears as bias in the failing-check share, not only as missing volume. Report a table and choose a watermark.

8. **Build the aggregation job and measure its accuracy.** The **ground truth** is the true values, known because the generator created every event. The generator writes the ground truth to one file and the events to another, after adding the damage real clients cause: about 2% duplicates from beacon resends, late arrivals, buffer-cap drops, sampling, and device clocks an hour fast. Clamp future times as `FUTURE_SLACK_MS` (10 minutes) does in `lib/progress/server.ts`. The job dedupes, rescales sampled events, groups by event day and `itemId`, suppresses groups below *k*, and writes daily metrics such as "share of runs on task X that end in a failing check". A checker compares every published value with the ground truth and reports the largest error and how many values miss your stated tolerance.

   *Illustrative sketch, not code from the repository.*

   ```ts
   function worstError(published: Map<string, number>, truth: Map<string, number>): number {
     let worst = 0;
     for (const [key, value] of published) {
       const expected = truth.get(key);
       if (expected === undefined) throw new Error(`published a group with no truth: ${key}`);
       worst = Math.max(worst, Math.abs(value - expected));
     }
     return worst;
   }
   ```

   Then break the job on purpose (skip dedupe, or rescale the wrong way) and show the checker fails. An accuracy check that has never caught a broken job has proven nothing.

9. **Retention and deletion.** Set retention for raw events and aggregates, enforced by dropping whole partitions. Then the hard question: if `subject` is random per install and nothing links it to an account, deletion has nothing to find. Prove that no link exists: the browser attaches the `hoist_session` cookie to every same-origin request, beacons included, so the collector must ignore it, and request logs must not join an IP address to a subject. If you link events to accounts with a keyed hash, then `deleteUser` in `lib/auth/accounts.ts` must also reach every raw partition inside the retention window. Either way, clear the device buffer when the account is deleted. Say whether aggregates above *k* are kept and why. If you have done [Exercise 33](33-design-a-data-deletion-pipeline.md), make the metrics store one of its targets.

10. **Failure modes.** Use the template's columns. Cover at least: the collector down for six hours, a schema change in the middle of a release, a client bug that floods events, a failed nightly job, and a quality check that fails. One row, to show the level of detail:

    | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
    |---|---|---|---|---|
    | A release emits `check_failed` in a loop | Volume check: today's count per `appVersion` against the same weekday's average; per-subject rate at the collector | None directly; storage and the metrics for that day are polluted | Per-type daily cap on the device; a token bucket per subject at the collector, like `lib/auth/rate-limit.ts`; a remote off switch ([Exercise 25](25-design-a-feature-flag-platform.md)) | That version's events for the day are quarantined and left out of the metrics; the day is labelled incomplete |

## Acceptance criteria

- [ ] The design doc follows the template, and the estimates show the arithmetic with every invented input marked.
- [ ] The classification table covers every field, including fields deliberately never collected, with purpose, identifying status and retention.
- [ ] The doc includes proposed privacy page wording and an opt-in setting that is off by default.
- [ ] Every event type has a schema version, a question, an owner and a sampling rate with a reason.
- [ ] The batcher has a cap, counts its drops, keeps `eventId` across retries and handles page hide with `sendBeacon` or `keepalive`.
- [ ] At least two architectures are compared in a table, and the choice names what it gives up.
- [ ] A watermark table shows the measured error for at least four publication delays.
- [ ] The aggregation job's output is checked against the generator's ground truth, and the check was seen failing against a broken job.
- [ ] No metric is published for a group below *k*, and a test proves it.
- [ ] Retention and deletion are specified, including whether any link from events to accounts exists, and the failure-mode table covers the collector being down, a mid-release schema change and a flood of events.

## Stretch goals

- **Noise on published counts.** Add calibrated random noise to each count, the idea behind **differential privacy**, and measure the accuracy you lose.
- **Mergeable distinct counts.** Replace exact distinct-install counts with a HyperLogLog sketch and measure its error.
- **Counters versus events.** Run architecture C on the same generated data and compare accuracy, bytes sent and deletion with your choice.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates | No numbers, or no working | Volume, rate and storage estimated | Arithmetic shown, and the doc says which number drove which decision, including why storage cost did not |
| Data minimisation | Free text or identifiers in events | Fields limited to ids, enums and numbers | Every field classified with a purpose; IP, cookie and request logs handled; the privacy page text written |
| Trustworthy numbers | Counts with no dedupe | Dedupe on `eventId` and a watermark | Accuracy measured against ground truth under duplicates, lateness, drops and sampling, and seen failing against a broken job |
| Sampling and small groups | Not addressed | Rates and *k* chosen | Sampling by run keeps ratios sound; standard error worked through; *k* tested |
| Failure behaviour | Not addressed | Failure modes listed | Each has detection and a degraded mode, and none of them can slow down sync |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Which field did you come closest to collecting and then dropped? What question would have justified it?
2. Your watermark table shows a bias, not just a gap. Which learners does it under-count, and who would be misled by the first published number?
3. If opt-in is 20%, are the learners who opt in like the ones who do not? How would you find out without collecting more?
4. A teammate wants the full `err.message` to improve the explanation backlog. What would you offer instead, and what would it cost them?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
