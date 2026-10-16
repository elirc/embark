# Exercise 13: Profile and fix a slow page

> **Level:** 3 Advanced
> **Time:** 6 to 10 hours
> **Draws on:** [Performance engineering](../04-systems/01-performance.md), [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md)
> **Summary:** Trace a slow Hoist page at 4x CPU, find the real cost, fix one cause and prove the gain with repeated measurements.

## Goal

Pick one Hoist page, measure it with the project's own tooling, record a trace, and say in milliseconds where the time goes. Then fix the largest cause you can fix, and show before and after medians that a sceptical reviewer would accept.

[Exercise 6](06-performance-budget-in-ci.md) builds the gate that says "too slow". This exercise is the work that happens after the gate goes red: diagnosis.

## Background

A **trace** is a recording of everything the browser did during a page load, on one timeline: main-thread tasks, the functions that ran inside them, style and layout work, and network requests. **CPU throttling** tells the browser to run its main thread several times slower, so a fast development laptop behaves more like the "mid-range laptop" that `SPEC.md` sets the 2-second editor budget for. Hoist measures at 4x (`CPU_THROTTLE` in `tests/perf/editor-tti.spec.ts`).

Hoist's second performance round is the model for this exercise. `DECISIONS.md`, "Milestone 12 — performance round 2", opens with "Where the time went was measured, not guessed". Traces at 4x CPU found four causes that the first round's notes had not named:

| Cause | What it looked like in the trace | Fix in Hoist |
|---|---|---|
| V8 compiled each module factory lazily, on its first call | About a third of main-thread scripting was compile work, inside the tasks that ran the code | `scripts/compile-hints.ts` adds `//# allFunctionsCalledOnLoad` to every chunk after the build |
| Fallback text needed system fonts | The first layout spent most of its time loading system fonts, then the font swap laid the page out again | `app/fonts.ts`: two faces preloaded, `font-display: optional` |
| `next/dynamic` suspended the editor | CodeMirror had loaded, yet the editor appeared up to 300 ms later, because React holds back revealing a suspended boundary (a part of the tree that was waiting for a lazy load) | `lib/editor/LazyCodeEditor.tsx` keeps the loaded component in state instead |
| Service worker install and link prefetch | The editor's chunks waited in a queue behind a dozen requests on six HTTP/1.1 connections | `components/ui/IntentLink.tsx` prefetches on intent; `components/offline/OfflineUi.tsx` registers the worker once the page has settled |

A **module factory** is the function a bundler wraps around each module so that the module's top-level code runs once, when it is first required. **Lazy compilation** means V8 compiles a function only when it is first called, on whatever thread calls it. For Hoist's chunks that was the main thread, in the middle of **hydration**, the step where React attaches its event handlers and state to HTML the server already rendered. The compile hints alone took the lesson editor from 4.9 s to 3.5 s at 4x on the same build.

None of the four was a guess anyone had written down, and all four were in the browser or the framework, not in code the team had written. That is the first lesson: the dominant cost is often somewhere you are not looking.

The second lesson is about evidence. Under "Full end-to-end run", `DECISIONS.md` records that performance verdicts count only from runs on AC power with OneDrive idle, and `PROGRESS.md` (same heading) has the numbers. On 2026-10-15 the lesson editor measured 6,060 ms at 4x CPU, on battery with the CPU at 1.0 of 2.4 GHz and file sync using about one core. On 2026-10-02, on AC power, it had measured 1,514 ms. First-load JavaScript differed by about 1 KiB. Nearly the same code, four times slower, because of the machine. Even the round-1 build, re-measured on a busy day, moved from 3,194 ms to 4,884 ms (`PROGRESS.md`, "Milestone 12 — performance round 2"). A "before" from one day and an "after" from another proves nothing.

## Constraints

- **AC power, background work paused.** Laptop plugged in, a performance power plan, file sync (OneDrive, Dropbox) paused, no other test suites running. Write the machine state down with your numbers.
- **Production builds, made the same way.** Both builds use the same commands and flags on the same machine, and you measure them in the same session. Never measure `next dev`: it compiles each page on first visit.
- **Median of at least three cold-cache runs** for every number you report, with the individual runs listed beside it. A **cold-cache run** uses a new browser context, so nothing comes from the browser's cache; `tests/perf/editor-tti.spec.ts` does this for each sample.
- **One change at a time.** If you change two things, you cannot say which one helped.
- **No budget relaxed.** Every check in `npm run perf` passes after your change. Moving time out of one budget and into another does not count as a fix.

### Without the Hoist repository

Build a small Next.js or Vite page that has two known problems:

1. a heavy import at the top of the page module that first paint does not need (a charting library, or CodeMirror with every language), and
2. a self-hosted web font with `font-display: swap` and no preload, used for the heading and body text.

*Illustrative sketch, not code from the repository.*

```ts
// main.ts in a Vite scratch app
import * as charts from "chart.js/auto"; // needed only when the "Stats" tab opens
import "./fonts.css"; // @font-face { font-family: Body; src: url(body.woff2); font-display: swap; }

const start = document.querySelector<HTMLButtonElement>("#start")!;
start.disabled = false;
performance.mark("scratch:ready");
void charts;
```

Measure the time to `scratch:ready` with a small Playwright script that does what `tests/perf/editor-tti.spec.ts` does: a new browser context for each run, the CPU throttled to 4x through the Chrome DevTools Protocol, and the median of three. Then follow the same steps. Do not fix both problems at once.

## Steps

1. **Choose the page and define "ready".** Pick a lesson, `/studio`, a variant under `/practice`, or `/dashboard`. Round 2 measured `/`, a lesson and a project workspace; its notes record no trace of the Studio, practice or dashboard pages, so an unknown cost is more likely to be waiting there. Write one sentence that defines the moment a learner can use the page, for example "the concept library is on screen and its filter input accepts a keystroke". For a lesson or `/projects/constellation-map/build`, use the existing definition: an editable CodeMirror element that accepts typing.

2. **Build and take a baseline.** Use a separate build directory, so the "before" build survives your change:

   ```sh
   HOIST_DIST_DIR=.next/perf npm run build
   HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --port 3101
   HOIST_DIST_DIR=.next/perf npm run perf:budgets -- --chunks
   ```

   `npm run perf` (`scripts/perf.ts`) adds compile hints, checks the size budgets, starts `next start` with its own database, runs the Playwright perf suite and Lighthouse, then stops the server. The `--chunks` flag on `scripts/perf-budgets.ts` lists every first-load chunk, largest first, so you know what the page downloads before it can run. For a page the editor test does not cover, copy the pattern of `tests/perf/editor-tti.spec.ts` into your own spec with your "ready" condition. Run it at least three times and record each run.

3. **Record a trace.** Start the "before" server on its own (`HOIST_DIST_DIR=.next/perf npm run start -- -p 3101`) and open the page in a Chrome profile with no extensions. In DevTools, tick **Disable cache** in the Network panel. In the Performance panel, set CPU to 4x slowdown and record a reload. Save the trace file. Record at least two traces, so you do not build a theory on one unusual load.

4. **Attribute the time.** From navigation to your "ready" moment, put every millisecond into one category. Use the Summary and Bottom-up tabs, and read the network track beside the main thread.

   *Illustrative example of the shape; the numbers are invented, not a Hoist measurement.*

   | Category | ms at 4x | Where you saw it |
   |---|---|---|
   | Waiting for HTML and the first chunks | 310 | Network track, before the first script runs |
   | Script compile | 520 | Compile entries inside the hydration tasks |
   | Script evaluate and run | 690 | Evaluate Script, React render and commit |
   | Style and layout | 380 | First layout, repeated after a font swap |
   | Main thread idle, page not ready | 260 | A chunk waiting in the request queue |
   | **Total to ready** | **2,160** | Should match your measured median within about 10 percent |

   If your categories do not add up to roughly your measured median, you have missed something. Find it before you go on. Idle time counts: when the main thread has nothing to do and the page is still not ready, it is waiting on the network, a timer or a held-back render.

5. **Write a hypothesis.** Pick the largest category you can act on and write a prediction that could turn out to be wrong, for example: "Sending the dashboard's curriculum outline after first paint instead of in the initial page payload will cut evaluate time by about 150 ms, and the trace will show a shorter hydration task." `PROGRESS.md` lists leads under "What remains" in performance round 2, such as the workspace waiting about 200 ms at 4x on IndexedDB. Treat them as leads to measure, not answers. Also write down what you will *not* change, and why.

6. **Change one thing.** Make the smallest change that tests the hypothesis and run the related unit tests. Build it into a second directory, for example `HOIST_DIST_DIR=.next/perf-after npm run build`. Next may add that directory's types to `tsconfig.json`; put that file back afterwards, as `PROGRESS.md` records was done for `.next/e2e`.

7. **Re-measure, interleaved.** Alternate the two builds: before, after, before, after, until each has at least three runs. Interleaving spreads any change in the machine's state across both sides. Report each median with its runs and its spread (slowest minus fastest). If the difference between the medians is smaller than either spread, you have not shown a gain. Record a fresh trace of the "after" build and check two things: the category you targeted shrank, and the time did not simply move into another category. Then run the full `npm run perf` on the "after" build; every budget must pass.

8. **Write it up** in under a page: the page and its "ready" definition, the machine state, the attribution table, the hypothesis, the change, before and after medians with every run, what moved where in the trace, and what you would look at next. Use the shape of the [pull request template](../templates/pr-description.md) if you submit it as a change.

## Acceptance criteria

- [ ] The page and its "ready" moment are defined in one sentence before any measurement.
- [ ] The machine state (power, CPU plan, sync paused) is recorded with every set of numbers.
- [ ] The baseline is at least three cold-cache runs on a production build, each run listed.
- [ ] At least two traces at 4x CPU are saved, and the attribution table adds up to within about 10 percent of the measured median.
- [ ] A written hypothesis names a category, a mechanism and an expected size, before the change.
- [ ] Exactly one cause is changed, and its unit tests pass.
- [ ] The before and after builds are measured interleaved, at least three runs each, with medians and spreads.
- [ ] A trace of the "after" build shows that the targeted category shrank.
- [ ] `npm run perf` passes on the "after" build with no budget changed.
- [ ] The write-up states the gain in milliseconds and says whether it is larger than the run-to-run noise.

## Stretch goals

- **Add a regression test.** Write a test that would fail if your cause came back: a unit test on the code you changed, or a Playwright check on what the trace showed (for example, that no prefetch request starts before the page is ready). Prove it can fail by reverting your fix on a branch.
- **Repeat on a throttled network profile.** Run with `HOIST_PERF_NETWORK=fast3g`, which asserts the 1.6 Mbit/s profile in `tests/perf/editor-tti.spec.ts` instead of reporting it. Does your fix still help? Does the dominant category change from CPU to network?
- **Measure the noise floor.** Run the "before" build seven times on a quiet machine and seven times with a test suite running beside it. Use the two spreads to say how large a gain must be before you would believe it.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Measurement hygiene | Single runs, `next dev`, or battery power | Production builds, AC power, medians of three | Interleaved runs, machine state recorded, noise floor known and quoted |
| Attribution | "The JavaScript is slow" | Time split into categories from a trace | Categories add up to the median; idle time and request queueing explained, not left over |
| Hypothesis | Written after the change | A prediction made before the change | A prediction with an expected size, checked against the result, plus what was ruled out |
| Fix quality | Several changes mixed, or a budget moved | One change, tests pass, budgets met | The smallest change that removes the cause, with its trade-off stated (as `DECISIONS.md` does for `font-display: optional`) |
| Evidence | One number before, one after | Medians with every run listed | Gain larger than the spread, confirmed by an "after" trace showing where the time went |
| Write-up | Notes only you can read | Complete and readable | A reviewer could reproduce it and would trust the conclusion without asking you |

## Reflection questions

1. Which category was largest, and was it the one you would have guessed before the trace? What made your guess right or wrong?
2. Where did the time you removed go? Did any of it come back somewhere else, later in the page's life or on a different page?
3. The battery run in `PROGRESS.md` was four times slower with nearly the same JavaScript. What would you say to a teammate who wants to post a "before" number from one day and an "after" number from another?
4. If your fix were reverted six months from now, which check would notice, and how soon?

Back to the [practice set](README.md). Related chapters: [Performance engineering](../04-systems/01-performance.md), [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [The debugging method](../01-foundations/02-the-debugging-method.md). Back to the [Hoist engineering handbook](../README.md).
