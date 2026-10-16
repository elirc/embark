# Debugging production issues

> **Reading time:** 17 minutes
> **Prerequisites:** [The debugging method](../01-foundations/02-the-debugging-method.md), [Observability for frontend engineers](../04-systems/06-observability.md), [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md)
> **Summary:** How to find bugs that only happen in production, with real users, real clocks, real builds and real load, when you cannot attach a debugger.

A learner writes in to say their streak reset. You do the same lesson on your laptop and the streak counts. You cannot set a breakpoint in their browser or see their clock, their network or their history. You have a short message and whatever the system happened to record.

[The debugging method](../01-foundations/02-the-debugging-method.md) still applies, and this chapter does not repeat it. It deals with the step that breaks first in production: "reproduce". [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) covers roles and the first hour of a live incident, and [Observability for frontend engineers](../04-systems/06-observability.md) covers which signals to build in and how source maps turn minified stack traces back into your code. The question here is narrower: the bug is real, it is not an outage, and it does not happen on your machine.

Production differs from your laptop along a small number of axes. Naming the axis that differs is usually most of the work. Once it is named, you can bring that one axis to your laptop and use the ordinary method again.

Every Hoist example below is real, from the "App review" and "Full end-to-end run and performance check" sections of `PROGRESS.md` (2026-10-15).

## What makes production different

An **axis** is one property of the environment that can change on its own. Your laptop sits at one point on every axis; a learner's browser sits at another. A bug that "only happens in production" needs a point on some axis that your laptop never visits.

| Axis | Your laptop | Production | Hoist example |
|---|---|---|---|
| Build | `next dev`: unminified, modules loaded one by one | `next build` and `next start`: minified, split into chunks, development code removed | The landing editor's chunks could be evaluated in the wrong order, only in a production build (Case 3). The `hoist-billing-override` cookie is ignored when `NODE_ENV` is `production` (`lib/access/flags.ts`), so six billing tests fail on a production build by design. |
| Data | Small, fresh, made by you | Large, old, made by months of use | A guest who had saved a file over the server's limit (`MAX_FILE_CHARS`, 200,000, in `lib/progress/limits.ts`) hit a sign-in merge that failed on every page load, because the server refused the whole snapshot. |
| Clock | Correct to the second | Whatever the learner set | The server silently dropped activity events from a device whose clock was more than 10 minutes fast (Case 1). |
| Network | Fast, always on, never returns 401 | Offline, slow, or answering with errors you never see | After a 401 (the server's "you are not signed in" answer) mid-session, nothing the learner did afterwards was queued for sync (Case 2). Logging out while offline wiped the unsent queue. |
| Load | One user, one tab | Many users, a busy machine | Four end-to-end specs failed once in a parallel run and passed alone. |
| Device | Your browser, keyboard and screen | macOS shortcuts, input method editors, phones | Ctrl+K inside the editor on macOS also opened search. Enter pressed while an input method editor (the tool used to type Chinese or Japanese) was still composing opened a search result. |
| Time of day | Working hours | Midnight, in every time zone | A review session that ran past midnight reloaded its deck and started again. |

Every row is a real bug that got past the developer's own testing, and none is exotic. Wrong clocks, ended sessions and people practising at midnight are normal. Production is where normal variety lives.

Use the table as a checklist. When you cannot reproduce a report, ask of each row: "Could this axis explain what the learner saw?" You can cross out most rows in a minute. The one or two left are your first hypotheses.

## Working from evidence you did not plan to collect

In production you start with what already exists. Hoist is small and privacy-minded, so it records little.

### The report

Read the learner's message for facts, not for their theory of the cause. "The sync is broken" is a theory. "My streak shows 2 on my phone and 6 on my laptop" is a fact, and a useful one: two devices disagree, so data one of them recorded never reached the account.

Ask for the facts that map to the axes: which device and browser, signed in or a guest, what time and which time zone, whether anything happened on another device. Watch for time boundaries. "This morning's work is there, this afternoon's is gone" says something happened in between.

### Logs

Hoist's server logs very little. Search for `console.error` and you find lines such as `[auth] reset email failed:` in `app/api/auth/reset-request/route.ts` and `[progress] content index unavailable:` in `lib/progress/server-index.ts`. Nothing logs "sync event ignored", so the fast-clock bug in Case 1 was silent.

Know which paths log before you reason from silence. On a path that logs, a missing line tells you it did not run. On a path that never logs, silence tells you nothing. And when you find a silent path that dropped data, you have found two problems: the bug and the missing signal.

### The learner's exported data

The Settings page has an "Export data (JSON)" button. `downloadExport` in `app/settings/SettingsView.tsx` writes one file with `exportedAt` (from the device's clock), `account` (email, display name, plan), `settings`, and `progress`, the device's whole local store: completions, saved code, activity days, reveals, review cards and achievements.

Each activity day carries per-device counters in `sources` (`ActivityDay` in `lib/progress/types.ts`). With an export from each of two devices, you can compare them day by day and see exactly which data never crossed.

`exportedAt` is also a free clock check, because it comes from `new Date()` on the device. If the learner exported "just now, at 14:05" and the file says 14:19 in their time zone, their clock is about 14 minutes fast.

Handle the file with care. It holds an email and every line of code the learner has saved. Ask for it only when you need it, keep it out of tickets and chat, and delete it when the bug is fixed.

### The sync status

`lib/progress/sync.ts` keeps a status record, `SyncStatus`: a `state` of `idle`, `syncing` or `offline`, a `pending` count and `lastSyncedAt`. It is exported as `getSyncStatus`, but at the time of writing no screen displays it, so the learner cannot read it to you.

They can see the header, which shows "Log in" and "Sign up" to a guest and a user menu when signed in (`components/auth/AuthLinks.tsx`). A signed-in learner who suddenly sees "Log in" has had their session end. On a call with a willing learner, the browser's developer tools show the rest: the IndexedDB database `hoist-sync` holds the unsent queue, and the `localStorage` key `hoist-sync-parked-owner` shows whether a queue was parked after a session ended. A queue that only grows means sync stopped; it does not mean the server lost data.

## Reproduce the environment, not the steps

In production debugging the steps are often trivial ("open the dashboard") and the environment is the hard part. Reproduce the environment first, changing one axis at a time until the bug appears.

| Axis | How to bring it to your laptop |
|---|---|
| Build | `npm run build`, then `next start`, and test against that server. |
| Cache | A fresh browser profile or a Playwright `browser.newContext()`: empty HTTP cache, no service worker, no IndexedDB. |
| CPU | `Emulation.setCPUThrottlingRate` over the Chrome DevTools Protocol, as `tests/perf/editor-tti.spec.ts` does at 4x, or the CPU control in the DevTools Performance panel. |
| Network | DevTools offline mode, or a throttled profile. Hoist's performance suite uses 1.6 Mbit/s with 150 ms latency. |
| Clock | Pass a different `now` (`eventsToProgress` and `trustedSnapshot` in `lib/progress/server.ts` take it as an argument; `applySync` reads it from its context), or move the system clock. |
| Session | Sign in on two browser profiles and reset the password in one. `lib/auth/accounts.ts` ends every session of that account. |

A production build is a different program, not the same code made faster. The bundler splits code into chunks, renames everything, removes branches guarded by `NODE_ENV`, and inlines `NEXT_PUBLIC_` environment variables at build time. Hoist's end-to-end run shows how much this matters. To run the suite against a production build, the team had to build with `HOIST_DEV_HARNESS=1` and `NEXT_PUBLIC_HOIST_DEV_HARNESS=1`. Without them the editor test hook (`window.__hoistEditor`, controlled by `lib/editor/test-hook.ts`) and the `/dev/*` routes do not exist, and every test that types into an editor times out.

Cold caches matter for a similar reason. Your browser has every chunk cached and the service worker installed. A first-time visitor has neither, so code that depends on load order can work for you every time and fail for strangers. A fresh browser context is the cheapest way to be a stranger.

Slow CPUs change the order in which racing work finishes. Throttle before you conclude that a timing bug cannot happen.

## Case 1: a fast clock

**The symptom.** "I practised every day this week, but my streak on my phone says 2. My laptop says 6." Nothing errored. If the learner held a streak freeze, it is quieter still: the freeze is spent on a day they did practise.

**Why devices can disagree.** `lib/progress/streaks.ts` derives the streak from activity days alone; a day counts when its `items` count is above zero. So two devices disagree only if they hold different activity days. The laptop has days the account, and therefore the phone, does not.

**Narrowing it down.** Walk the axes. Build: same build on both, cross it out. Data: an activity day is a few numbers, cross it out. Network: an offline laptop would keep the events queued and send them later, and the learner says it was online all week, so this is unlikely. Clock: activity events carry a time, `at`, from the device's clock, and the server checks event times. Keep it.

On the server, `eventsToProgress` in `lib/progress/server.ts` checks event times against `FUTURE_SLACK_MS`, which is `10 * 60_000`, ten minutes. Before the fix, an activity event more than ten minutes ahead of server time was ignored. The server still acknowledged it, so the client deleted it from its queue. The day was lost permanently, with no log line.

That gives a precise hypothesis: "the laptop's clock is more than ten minutes fast". Test it without the learner's machine: compare an export's `exportedAt` with the time they say they exported, or pass `eventsToProgress` an event with `at` one hour after `now`. Under the old code it disappeared.

Confirming the cause means explaining every detail. Why does the laptop still show the days? Its local store is what the UI reads, and the merge after sign-in keeps each device's own counters (`mergeActivity` in `lib/progress/merge.ts` takes the larger value per device).

**The fix.** Three options were open.

| Option | What happens to a fast device's event | Cost |
|---|---|---|
| Reject it (the old code) | Lost permanently, because it was acknowledged | Silent data loss |
| Trust the device's time | Kept, with a future time | Future times confuse anything that sorts or compares by time |
| Clamp to server time plus 10 minutes | Kept, with a believable time | The stored time may be a little wrong |

Hoist clamps (`DECISIONS.md`, "App review"). The day must still be plausible for the clamped instant, which `isPlausibleLocalDay` in `lib/progress/days.ts` defines as within one day of that instant's UTC date:

```ts
// lib/progress/server.ts, inside eventsToProgress
if (isPlausibleLocalDay(event.day, Math.min(event.at, now + FUTURE_SLACK_MS))) {
  data.activity.push(activityFromSources(event.day, { [event.source]: event.counts }));
}
```

Clamping is right for Hoist because what the learner cares about is the `day` an event belongs to, not its minute. A slightly wrong time costs nothing visible; a dropped day costs a streak.

**The test.** "keeps activity from a device whose clock runs fast (clamped, not dropped)" in `tests/unit/sync-server.test.ts` sends an event with `at` set to `NOW + 60 * 60_000`, an hour fast, and expects its day with 3 minutes. The test beside it, "drops activity whose day is implausible for its time, and future snapshot days", checks that an event dated two days ahead is still refused. When you make a check more lenient, also test that it still refuses what it must.

## Case 2: lost work after a 401

**The symptom.** "I did three lessons on Tuesday afternoon. On Wednesday they were gone. Tuesday morning's lessons are still there." No error was shown.

**The time boundary.** Morning work survived and afternoon work did not, so ask what happened around midday. Suppose the learner remembers resetting their password on their phone at lunch. `lib/auth/accounts.ts` documents that changing or resetting a password ends every session of that user. The laptop tab was still open with an ended session, and its next sync request got a 401.

**Two bugs, not one.** The App review found two failures on this path that combine into that symptom.

1. After a 401 mid-session, nothing the learner did afterwards was queued. Lessons still saved to the local store, so the page looked fine, but none of it was on its way to the account.
2. On the next page load, the boot code found no session for a device whose data belonged to an account. It cleared the device copy, which is correct, so the next person starts as a guest. It also cleared the unsent queue.

The afternoon's work existed for hours and vanished on reload. That delay between cause and symptom is what makes such bugs hard: nobody watching the tab at the moment of the 401 would have seen anything wrong.

**Reproducing it.** The environment is "a session that ends while a tab is open". Sign in on two browser profiles, reset the password in one, keep working in the other, then reload it. None of those steps is in the learner's report.

**The fix.** In `lib/progress/sync.ts`, a 401 now sets `paused` on the running sync, which sends nothing but keeps queueing. At boot, an ended session calls `signOutLocal({ keepQueueOf: owner })`. That clears the device copy but parks the queue, recording the owner under `hoist-sync-parked-owner` in `localStorage`. When the same account next logs in on that device, `signInMerge` sends the parked queue. Any other account's log-in drops it.

That last rule is a trade-off. Sending the parked queue to whoever logs in next would never lose work, but on a shared computer it could put one person's progress into another's account. Hoist chose privacy over completeness and recorded it in `DECISIONS.md` under "App review".

**The tests.** `tests/unit/sync-client.test.ts` has "after a 401 keeps queueing, and logging back in to the same account sends it", "an expired session clears the device but parks the unsent queue for that account" and "a parked queue is dropped when a different account logs in". They run the real client against an in-process server and a fake IndexedDB, without a browser.

## Case 3: half of fresh visits

The full end-to-end run found that the landing page's editor sometimes never arrived when a visitor moved the mouse: only in a production build, only on a cold cache, about half the time. Those facts name three axes (build, cache and timing), and together they point at chunk loading. `TryIt` in `components/landing/TryIt.tsx` imported CodeMirror's view and its language pack side by side, and in production the language chunk was sometimes evaluated before the view chunk it needs, throwing "module factory is not available". The fix imports `@codemirror/view` first, as `lib/editor/LazyCodeEditor.tsx` already did. [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md) explains why evaluation order can vary.

The regression test, "moving the mouse brings the real editor in on every fresh visit" in `tests/e2e/landing-acceptance.spec.ts`, opens five fresh browser contexts, each with a cold cache, and requires the editor in all of them. If the old code fails half the time, the chance it passes all five by luck is 0.5 to the power 5, which is 1/32, about 3%. So the test catches the old code about 97% of the time, and PROGRESS.md records that it failed on the old build. One attempt would catch it only half the time.

## Load-induced failures versus real bugs

A **flaky test** sometimes passes and sometimes fails on the same code. Some flakiness comes from a busy test machine making a page slower than a timeout allows; some comes from real timing bugs like Case 3. The danger is calling a real bug "flaky" and moving on.

Hoist's records show both. In the App review, four specs that had failed once under load (gating-billing, lesson-keyboard, playground-share, workspace-mouse) passed alone with `--workers=1`: 5 of 5, 2 of 2, 7 of 7 and 3 of 3 tests. By contrast, none of the 6 failures in the full production run of 339 tests was load-induced: they were billing and pricing tests that fail on production by design. An earlier run's two landing failures were the real bug in Case 3.

| Signal | Points to load | Points to a real bug |
|---|---|---|
| Run alone | Passes reliably | Still fails sometimes |
| Kind of failure | A timeout waiting for something that eventually happens | A wrong value, a thrown error, a console error |
| Where it fails | A different step each time | The same step every time |
| Environment | Only with many workers | With one worker, on a cold cache or a production build |

Be honest about what a few passing reruns prove. If a real bug fails 10% of the time, the chance it passes five runs in a row is 0.9 to the power 5, about 0.59. Five clean reruns miss it more often than not. To be 95% sure of seeing a failure you need n runs with 0.9 to the power n below 0.05, which is n = 29 (0.9 to the power 29 is about 0.047). Playwright's `--repeat-each` makes that cheap. So "passed alone" is evidence of load only when the failure also looks like load. A wrong value or a console error that vanishes on rerun is still a bug until you can show otherwise.

## The environment is a variable

On the same day, PROGRESS.md records an editor time to interactive (TTI, the time until the learner can type) of 6,060 ms on the lesson page, against a 2,000 ms budget and 1,514 ms on 2026-10-02. That looks like a large regression. But the laptop was on battery with the CPU at 1.0 of its 2.4 GHz, and OneDrive sync was using about one core. First-load JavaScript was within 1 KiB of the earlier measurement, so the code had not grown.

A rough estimate tests whether the machine explains the gap. Assume start-up is mostly CPU work that scales with clock speed; that is an approximation. At 1.0 GHz instead of 2.4 GHz the CPU is about 2.4 times slower. Now take the run at a 1.7x throttle: 1.7 × 2.4 ≈ 4.1, close to the earlier run's 4x. If the machine explains everything, that run should land near 1,514 ms. It measured 1,711 ms, about 13% higher, and OneDrive's core is a likely share of the rest. Unthrottled, the editor was ready in 747 ms. The numbers fit "the machine was slow", not "the code got four times slower".

`DECISIONS.md` ("Full end-to-end run") now says performance verdicts come only from runs on AC power with OneDrive idle. The battery numbers are reported but not treated as a regression, and a re-run on AC is the open item.

There are two remedies: a dedicated, stable machine, which gives comparable numbers but costs money and upkeep, or recording the machine's state with every measurement and refusing to compare runs taken in different states. For a team of Hoist's size the second is right: it costs one line of notes, and it caught the problem here.

## Safe probing in production

When existing evidence is not enough, you need the running system to tell you more. A **probe** is a temporary, targeted piece of logging added to answer one question. Probes are useful and risky, so follow these rules.

**Put it behind a flag.** Switch the probe on for the investigation and off afterwards. Hoist already reads flags from environment variables (`lib/access/flags.ts`), and [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) covers the practice. Give each probe flag an owner and a removal date.

*Illustrative sketch, not code from the repository.*

```ts
// Log how far ahead a device's clock is, never the event itself.
if (env.HOIST_PROBE_CLOCK_SKEW === "1" && event.at > now + FUTURE_SLACK_MS) {
  const skewMinutes = Math.round((event.at - now) / 60_000);
  console.warn(JSON.stringify({ event: "sync.clock_skew", skewMinutes, type: event.type }));
}
```

**Sample, with the arithmetic done first.** Sampling keeps volume and privacy exposure small, but the rate must still let the probe answer the question. With made-up numbers: suppose 1 in 200 sync requests comes from a fast clock and you log 1 in 100 requests at random. Each request then has a 1 in 20,000 chance of being both affected and logged. To see a 1-in-N event at least once with 95% confidence you need about 3N trials, here about 60,000 requests. At 2,000 sync requests an hour, that is about 30 hours. If that is too slow, log only requests that match the condition, as the sketch does. When you need one learner's whole story, sample by account rather than by request.

**Never log learner code, emails or secrets.** Hoist's code already shows the habit. `NullMailer` in `lib/mail/index.ts` logs only that a message with a given subject was not sent, never the recipient or the reset link, because a reset link in a log lets anyone who can read the logs take over the account. `ConsoleMailer`, which does print both, is the default only in development and test. The reset route logs the error's message, not the request body. Log counts, durations, reasons and rounded numbers such as `skewMinutes`, never payloads.

**Do not change behaviour, and remove it afterwards.** A probe must not add a wait to the request or throw; if the log write fails, the request still succeeds. When the question is answered, delete the probe and its flag. If the signal proves useful beyond this bug, promote it to a documented signal as the [observability chapter](../04-systems/06-observability.md) describes, and update the privacy page if it changes what the app records.

## Key takeaways

- Production differs from your laptop along a few axes: build, data, clock, network, load, device and time of day. Naming the axis that differs is usually most of the work.
- Read reports for facts and time boundaries, not the learner's theory, and use evidence that already exists, such as the Settings JSON export and its `exportedAt` time, before adding anything new.
- Reproduce the environment, not just the steps: a production build, a fresh browser context, a throttled CPU, a moved clock or an ended session.
- A few passing reruns prove little: five clean runs miss a 10% bug about 59% of the time, so judge flake versus bug by the kind of failure.
- Probe production behind a flag, sample with the arithmetic done first, log numbers and reasons rather than code or emails, and remove the probe when you have your answer.

## Try it

Open the "Bugs fixed (26)" table in the "App review" section of `PROGRESS.md`. Pick one row this chapter does not cover, such as "an offline page load showed a signed-in learner as a guest" or "one invalid event dropped a whole 200-event batch on a 400". Cover the Fix and Test columns. Write the message a learner would have sent, in their words, with no technical detail. From that message alone, list at least five hypotheses, one line each, and tag each with the axis from this chapter's first table that it depends on. Rank them from most to least likely, with one sentence each on what evidence would move it up or down. Then uncover the Fix column and see where the real cause sits in your ranking. If it was not in your top two, write down the question to the learner that would have found it sooner.

## Senior signals

- Faced with "works on my machine", they list the axes that differ between their machine and the user's before trying any fix, and say which axis each experiment tests.
- They treat a silent drop of data as two bugs, the drop and the missing signal, and fix both.
- They do the arithmetic before trusting a rerun or a sample rate, and they record the machine's state next to every measurement they report.

---

Next: [Managing technical debt](08-managing-technical-debt.md)
