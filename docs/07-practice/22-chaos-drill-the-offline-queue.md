# Exercise 22: Run a chaos drill on the offline queue

> **Level:** 3 Advanced
> **Time:** 5 to 8 hours
> **Draws on:** [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md), [Exercise 9: Build an idempotent offline queue](09-idempotent-offline-queue.md), [Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md)
> **Summary:** Inject real faults into Hoist's sync queue (lost responses, 401s, 429s, full storage, closed tabs, clock jumps) against a defined steady state, and turn every surprise into a test or a fix.

## Goal

Run a chaos drill against the real sync client in a local copy of the Hoist repository. Define the steady state, write a hypothesis for each of ten faults, inject them one at a time, and record what happened. You finish with an experiment table, findings ranked by learner impact, new regression tests, and a short drill report.

## Background

**Chaos engineering** is often described as "breaking things in production". That leaves out the part that makes it engineering. A chaos experiment is a controlled experiment with five parts:

1. **Steady state.** A measurable description of the system working normally.
2. **Hypothesis.** A prediction that the steady state holds while one named fault is present.
3. **Injection.** One fault, with a limited **blast radius** (everything the experiment could damage if it goes wrong).
4. **Observation.** What actually happened, measured, not felt.
5. **Retention.** What you keep: a regression test, a fix, or a written risk with an owner.

Breaking things at random gives you none of these. You learn that something broke, not whether it matters.

This exercise is the third look at the same queue, and it differs from the other two:

| | [Exercise 9](09-idempotent-offline-queue.md) | [Exercise 12](12-incident-drill-and-postmortem.md) | This exercise |
|---|---|---|---|
| Target | A queue you build from scratch | A fictional incident | Hoist's actual `lib/progress/sync.ts` |
| Faults | Simulated in your own tests | Described by a facilitator; nothing breaks | Real: a real browser, real IndexedDB, a real server |
| Question | Can I build it correctly? | Can we respond well? | Does the shipped code keep its promises? |
| Output | Code and tests | Timeline and postmortem | Experiment table, tests, drill report |

### What the queue promises

Read `lib/progress/sync.ts` in full first. Its header comment and code promise this:

- `enqueue` adds one event per local change to an IndexedDB queue (database `hoist-sync`, store `queue`). `pendingEvents` returns it in key order. `compact` drops events superseded later in the same batch.
- `flush()` runs one second after the last change (`SYNC_DEBOUNCE_MS`), sends batches of at most 200 events (`SYNC_BATCH_SIZE`) to `POST /api/progress/sync`, and deletes only what the server acknowledges, plus events that `compact` left out of the request because a later one superseded them.
- On failure it backs off from 1 second, doubling, to at most 60 seconds (`MAX_BACKOFF_MS`), and retries at once on the browser's `online` event.
- A 401 pauses sending while changes keep queueing. If the session ended elsewhere, the next page load parks the unsent queue for that account (`PARKED_QUEUE_KEY`).
- When the page becomes hidden, it calls `flush({ keepalive: true })` so the request can outlive the page.
- On a signed-in page load, reads wait at most 4 seconds for the account's data (`BOOT_READ_GATE_MS`).
- Events are state-based (a completion, a whole file set with times, a device's absolute counts for a day), so the header of `lib/progress/sync-schema.ts` says a replayed or reordered event has no effect.
- `getSyncStatus` and `subscribeSyncStatus` expose the status: `idle`, `syncing` or `offline`.

Each promise is a hypothesis. [Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md) introduces the method and sketches the lost-response experiment; here you run the whole drill.

## The steady state

Write the steady state before you inject anything. Use these four properties, and make each one measurable:

| Property | What "holds" means | How to measure it |
|---|---|---|
| Every queued event is acknowledged eventually | The queue reaches zero within a bound you state, after the fault is removed | Count rows in `hoist-sync`/`queue` with the `queuedEvents` helper in `tests/e2e/offline-lesson.spec.ts`, or `pendingEvents()` in Vitest |
| No completion or XP is applied twice in effect | Each completion appears once; the day's XP equals what the device recorded | `GET /api/progress` before and after; compare `data.completions` and `data.activity` |
| Deleted code never returns | A file set deleted on one device stays deleted on the server and on every device after a reload | `GET /api/progress` (`data.savedCode`) and the device's IndexedDB |
| The status the learner sees is honest | Nothing tells the learner "saved" while events are unsent, or "offline" while the network is fine | `getSyncStatus()` in Vitest; what the page shows in the browser |

The last row needs care. Today nothing under `app/` or `components/` reads `getSyncStatus`; only `tests/unit/sync-client.test.ts` does. The learner sees the account state from `useAuth`, including its `offline` status in `components/auth/AuthLinks.tsx`. Decide what "honest" means for both, and record the gap as an observation.

Derive the "eventually" bound from the code: after a fault clears, the next attempt is at most one full backoff (60 seconds) away, so 90 seconds leaves room.

## Constraints

- **One fault at a time.** Two faults at once make the result impossible to attribute.
- **Every experiment has an abort condition,** written before you start. Examples: "stop if the queue gets shorter while the server has received nothing", "stop after 10 minutes".
- **Never against a shared or production database.** Start the server with `HOIST_DB_PATH` pointing at a drill-only file, such as `data/chaos.db`. Do not set `PLAYWRIGHT_BASE_URL`: `playwright.config.ts` notes that it can point at an already managed server, including production. The config also sets `reuseExistingServer` outside CI, so stop any dev server already on the port first, or Playwright will quietly drive that server and its database. Run the drill spec with `--workers=1`, because the config sets `fullyParallel: true`.
- **A fresh account and browser context per experiment,** so leftovers cannot explain a result.
- **Every finding becomes a regression test or a written, owned risk.** "Interesting" is not an outcome.
- Change no product code until the experiment that found the problem is recorded.

## The fault list

Each fault is one row in your experiment table. The last column says what to read before you predict, not the answer.

| # | Fault | Inject with | Read before you predict |
|---|---|---|---|
| 1 | Offline in the middle of a flush | Queue 300 events (more than one batch), then `context.setOffline(true)` after the first sync request starts | The batch loop in `flush()`; which keys are deleted, and when |
| 2 | Server applies the batch, response lost | `context.route` on the sync URL: `route.fetch()`, then `route.abort()` | `applied` in `applySync` (`lib/progress/server.ts`); the `delMany` call in `flush()` |
| 3 | 500s for five minutes | A route that answers 500 until a deadline, then continues | `stopOn` in `flush()`; the backoff arithmetic in step 3 |
| 4 | 401: session expired mid-queue | A route that answers 401 to sync only; then reload; then log in again as the same account | `run.paused`, and what `getSyncStatus()` reports afterwards; `settleSession`; `signOutLocal({ keepQueueOf })` |
| 5 | 429 from the sync route | A route that answers 429 with `Retry-After: 120` | `stopOn` again; the client ignores `Retry-After`, as [Exercise 15](15-design-a-rate-limiter.md) records. The sync route calls `guardMutation` without a route, so it has no limit today: this rehearses a future limiter or proxy |
| 6 | Responses slower than any timeout | A route that waits 10 minutes before continuing | `api()` in `lib/auth/client.ts` sets no timeout; `flush()` returns a flush already in flight |
| 7 | IndexedDB quota exceeded | `page.addInitScript` that makes writes to the `hoist-sync` store fail with a `QuotaExceededError` `DOMException` | `enqueue`, and how `startSync` calls it (`void enqueue(...).then(...)`) |
| 8 | Tab closed during a flush | Hold the sync request in a route for 5 seconds before `route.continue()`, and close the page while it is held | The `visibilitychange` handler; what `flush({ keepalive: true })` does when a flush is already running; the Fetch standard's 64 KiB cap on keepalive request bodies |
| 9 | Two tabs flushing at once | Two pages in one context, both signed in, both making changes | Both tabs read the same queue; `queueKey()` uses `Date.now()` plus a counter that each tab keeps separately |
| 10 | Device clock jumps a day forward | Playwright's clock API (`page.clock.setSystemTime`), then edit code; delete it from a second context with a correct clock | `FUTURE_SLACK_MS` (10 minutes) in `lib/progress/server.ts`: where it is applied, and where it is not |

For row 10, note that the server caps two times at its own clock plus 10 minutes: the instant it uses to judge whether an activity day is plausible, and the time it stores for a code deletion. Compare what happens to a code event's `updatedAt` on the sync path (`writeCode`) with `putCode`, then read the line in `applySync` that skips a delete when `row.updatedAt > event.at`. Predict what the learner sees.

## Steps

1. **Set up the lab (45 minutes).** Start the dev server with `HOIST_DB_PATH=data/chaos.db`. Write a drill spec under `tests/e2e/` using the helpers in `tests/e2e/auth-helpers.ts` and the `queuedEvents` approach from `tests/e2e/offline-lesson.spec.ts`. For faults that need long waits, add Vitest experiments that reuse the fake server in `tests/unit/sync-client.test.ts`, whose `mode` switch already covers `offline`, `unauthorized` and `bad`.

2. **Measure the steady state with no fault (30 minutes).** Complete a section, save code, delete a file set, and wait for the queue to drain. Record the drain time and the server's state. If the baseline does not hold, stop: you are debugging, not experimenting.

3. **Write the experiment sheet (60 minutes).** For every row, write the hypothesis, injection, abort condition and expected observation, citing the code lines the prediction rests on. A good hypothesis names a number. "The queue drains" is weak. "Ten requests fail, the eleventh succeeds about 4 seconds after the outage ends, and each completion appears once" is strong.

   Here is the arithmetic for row 3. The outage starts with the change at time 0, and the first send goes out 1 second later. The delays after each failure are 1, 2, 4, 8, 16 and 32 seconds, then 60 seconds each, because the next doubling (64) is capped by `MAX_BACKOFF_MS`. Failed attempts land at about 1, 2, 4, 8, 16, 32, 64, 124, 184 and 244 seconds. The attempt at 304 seconds is the first after the outage ends at 300: ten failures and a recovery about 4 seconds late. Had the outage ended at 245 seconds, the learner would wait almost a full minute. State both the typical and the worst case.

4. **Inject, one fault at a time (2 to 3 hours).** Watch the abort condition and record what you saw. Keep Playwright's request log (`page.on("request")`) for every run.

   *Illustrative sketch, not code from the repository.* Row 3 in Vitest, with a new `error` mode added to the fake server in `tests/unit/sync-client.test.ts`:

   ```ts
   it("chaos 3: five minutes of 500s loses nothing and recovers within one backoff", async () => {
     vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
     configureSyncForTests({ fetcher: fakeFetch as unknown as typeof fetch, debounceMs: 1000 });
     sessionUser = addUser();
     await signInMerge(sessionUser);
     requests.length = 0; // forget the sign-in request
     mode = "error"; // fakeFetch answers the sync route with a 500
     await markComplete({ itemType: "task", itemId: "p/chaos-3", xp: 10 });

     await vi.advanceTimersByTimeAsync(300_000);
     const failed = requests.filter((r) => r.path === "/api/progress/sync").length;
     expect(failed).toBe(10); // from the arithmetic in step 3
     expect(getSyncStatus().state).toBe("offline"); // honest? The network is fine.

     mode = "online";
     await vi.advanceTimersByTimeAsync(61_000); // at most one full backoff
     expect(await pendingEvents()).toHaveLength(0);
     const done = loadProgress(db, sessionUser.id).completions.filter(
       (c) => c.itemId === "p/chaos-3",
     );
     expect(done).toHaveLength(1);
   });
   ```

   The suite's `beforeEach` sets a 5 ms debounce, so the sketch restores 1 second. It fakes only `setTimeout`, `clearTimeout` and `Date`; check that this does not stall `fake-indexeddb`.

   For row 7, ask whether a change whose queue write failed still reaches the device's own store, and whether the server ever learns of it. A same-account page load sends queued events, not a snapshot (see `signInMerge`). Observe; do not assume.

5. **Record a verdict per row (30 minutes).** **Held** means the observation matched the hypothesis; **held differently** means the steady state held, but not as you predicted; **broke** means a steady-state property failed. "Held differently" matters: a wrong prediction about a system that survived means your model of the code is wrong somewhere.

6. **Rank the findings by learner impact (30 minutes).** Use this order, highest first:

   | Rank | Impact | Example |
   |---|---|---|
   | 1 | Work lost silently | A completion that never reaches the account |
   | 2 | Effect applied twice | XP counted twice after a lost response |
   | 3 | Deleted data returns | Code reappears after a reload |
   | 4 | Dishonest status | "Offline" while the network works, or silence while events wait |
   | 5 | Slow recovery | A minute's wait after the server is back |

   Within a rank, put the more likely fault first. A two-tab key collision needs two writes in one millisecond with equal counters; a closed laptop lid happens every day.

7. **Keep what you learned (1 to 2 hours).** Each finding gets one of two outcomes. Either its smallest reproduction becomes a fast test (usually in `tests/unit/sync-client.test.ts` or `tests/unit/sync-server.test.ts`), with a fix if it is small, or it becomes a written risk with an owner, a reason for accepting it, and the signal that would reopen it. The slow Playwright experiment stays a periodic check, not a gate on every change.

8. **Write the drill report (45 minutes).** Use the headings and blameless language of the [postmortem template](../templates/postmortem.md): Summary, Impact (what each broken row would do to a learner), Detection (how production would notice it), Contributing factors, What went well, Where we got lucky, and Action items with owners and dates. Keep it to two pages; a reader who missed the drill should know what to fix first.

## Acceptance criteria

- [ ] The steady state is written down with a measurable signal and a bound for each of the four properties, before any injection.
- [ ] All ten faults have a row with a hypothesis, an injection method, an abort condition, an observation and a verdict.
- [ ] Every hypothesis cites the code lines it rests on and names at least one number.
- [ ] Every run used a drill-only database, a fresh account and context, and exactly one fault.
- [ ] Findings are ranked by learner impact, with the reason for each position.
- [ ] Every finding has a regression test, named after its fault, or a written risk with an owner.
- [ ] At least one "held differently" or "broke" verdict is traced to the line of code that surprised you, or the report says why there was none.
- [ ] The drill report uses blameless language and lists dated, owned action items.

## Stretch goals

- **Automate the drill as a nightly suite.** Tag the chaos specs, run them on a schedule against a fresh database, and fail on any steady-state violation, outside the per-change gate. [Exercise 19](19-triage-a-flaky-test.md) helps: a chaos suite that fails at random teaches people to ignore it.
- **Add jitter and prove it.** The backoff has no random spread. Run 50 browser contexts against a server you restart, chart the retry times, add jitter, and chart again. Check the estimate in [Resilience patterns](../08-system-design/09-resilience-patterns.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Steady-state definition | "Sync works" | Four properties, each with a signal | Each has a bound derived from the code; the honesty row covers what the learner actually sees |
| Hypothesis quality | "It should be fine" | A prediction per fault | Each prediction names numbers and cites code, and wrong predictions are explained |
| Injection precision | Several faults at once, or unclear timing | One fault per run, reproducible | Faults placed at an exact point (mid-batch, after the server applied), with abort conditions checked during the run |
| Findings | A list of observations | Findings ranked by impact | Ranked by impact and likelihood, each traced to a line of code; "held differently" results treated as findings about your model |
| Follow-through | Notes only | Some tests added | Every finding has a fast test or an owned risk, and the report tells a reader what to fix first |

## Reflection questions

1. Which hypothesis were you most confident about, and was it right? What did that teach you about reading code compared with running it?
2. The schema header says replays are harmless. Which of your experiments tested that claim directly, and which only assumed it?
3. Which finding would you have missed with unit tests alone, and why did it need a real browser?
4. If you could add one signal in production that would detect your top-ranked finding within an hour, what would it be?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
