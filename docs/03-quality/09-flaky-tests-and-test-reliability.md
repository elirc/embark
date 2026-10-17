# Flaky tests and test reliability

> **Reading time:** 22 minutes
> **Prerequisites:** [Testing strategy](01-testing-strategy.md), [Writing testable code](03-writing-testable-code.md), [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md)
> **Summary:** Treat a flaky test as a bug with a cause, find which kind of nondeterminism it is, fix the cause or the test, and run the suite so a red build always means something.

The build is red. The log shows a timeout in a test you did not touch. You press "re-run", it goes green, and you merge. Nobody writes anything down. A month later a real bug makes a test fail one run in three, and the person who sees it presses "re-run", because that is what everyone does.

[Testing strategy](01-testing-strategy.md) has a short section, "Flaky tests and how Hoist avoids them". This chapter goes further: the arithmetic, a taxonomy of causes you can recognize from the symptom, what Hoist's records show, and a method for finding the cause of one flaky test instead of guessing.

The argument is simple. A missing test lets one kind of bug through. A flaky test teaches the whole team that a red build can be ignored, and then every kind of bug gets through. Each flaky test has a cause, and the cause can be found.

## What a flaky test costs

Start with the arithmetic, because intuition is badly wrong here.

Suppose each test fails by chance with probability `p` on any one run, independently of the others. The build is green only if every test passes, so with `N` tests the chance of a green build is `(1 − p)` to the power `N`.

Hoist's full end-to-end run on 2026-10-15 had 339 tests (`PROGRESS.md`, "Full run"). Here is what different per-test flake rates would do to a suite of that size. The rates are illustrative; Hoist has not measured its own.

| Per-test flake rate | Chance a build is green | Chance a build is red | Chance of at least one red build in a day of 5 builds |
|---|---|---|---|
| 1% (1 in 100) | 0.99^339 ≈ 3.3% | ≈ 97% | ≈ 100% |
| 0.1% (1 in 1,000) | 0.999^339 ≈ 71% | ≈ 29% | 1 − 0.71^5 ≈ 82% |
| 0.01% (1 in 10,000) | 0.9999^339 ≈ 97% | ≈ 3.3% | 1 − 0.967^5 ≈ 16% |

A 1% flake rate sounds small for one test. Spread over a few hundred tests, it means almost no build is ever green. Even at one failure in a thousand runs per test, a team that builds five times a day sees a red build on most days for no reason at all.

A red build carries one piece of information: "something is wrong with this change". That is only useful if it is usually true. When most red builds are noise, people stop reading them. They rerun, merge anyway, or add retries until the noise goes away, and each of those habits also hides real failures, because from the outside a real failure looks exactly like a flaky one.

So a flaky test costs more than a missing one. A flaky test lowers the value of every other test, because it changes how people react to red. *Software Engineering at Google* by Titus Winters, Tom Manshreck and Hyrum Wright makes the same point at a much larger scale: once engineers stop trusting test results, they stop acting on them. There is a time cost too: at 0.1% per test and five builds a day, about 1.5 builds a day are red by chance (29% of 5), and if each costs ten minutes of reading and rerunning (an estimate), that is fifteen minutes a day of learning nothing.

## Four words to keep apart

These terms get used loosely. Use them precisely, because each points at a different kind of cause.

**Nondeterminism** means a program, or a test, can give different results from the same inputs because something it depends on is not one of those inputs: the clock, the order in which tasks finish, state left by an earlier test, the speed of the machine.

A **flaky test** passes and fails on the same code, with no change to the code or the test. It is defined by its behavior, not its cause.

An **order-dependent** test passes or fails depending on which tests ran before it in the same process. It is deterministic once the order is fixed. Research on this uses two useful names: the **polluter** is the earlier test that leaves something behind (a row, a global, a stubbed function), and the **victim** is the later test that trips over it.

An **environment-dependent** test depends on where it runs: operating system, time zone, locale, build mode or browser version. A **load-dependent** test depends on how busy the machine is, usually because a timeout fits a quiet laptop but not a busy one.

| Kind | What makes it change | How you can tell | Hoist example |
|---|---|---|---|
| Order-dependent | Which tests ran earlier in the same worker | Passes alone, fails in a certain order | None recorded; the fresh store per test in `tests/unit/sync-client.test.ts` is the guard |
| Environment-dependent | Machine, time zone, build mode | Fails on one machine every time | Six billing tests fail on a production build by design (`lib/access/flags.ts` ignores the override cookie in production) |
| Load-dependent | CPU and disk contention | Fails with many workers, passes with fewer | Unit timeouts at 5 s that passed when rerun with fewer workers (`PROGRESS.md`) |
| Random in the product | Nothing in the test setup | Fails at about the same rate whatever you change | A real race, such as the landing editor's chunk order |

The last row matters most. Some tests are flaky because the product is flaky. The test is correct, and it is telling you about a race.

## A taxonomy of causes

"An Empirical Analysis of Flaky Tests" by Qingzhou Luo, Farah Hariri, Lamyaa Eloussi and Darko Marinov studied the fixes developers made to real flaky tests in open-source projects; the largest groups were asynchronous waiting, concurrency and test order dependence. The groups below are arranged for a web application like Hoist, but cover the same ground.

| Cause | Typical symptom | Typical fix |
|---|---|---|
| Time and timers | Fails near midnight, at month end, or after a slow step | Pass time in as an argument, or use a fake clock |
| Waiting for the wrong signal | Fails on a slow run with a stale value or a missing element | Wait for the state you need, not for a delay or a page event |
| Shared state and test order | Passes alone, fails in the full file | Fresh state per test; find and fix the polluter |
| Shared resources | Fails only when tests run in parallel | Give each test its own data, account or bucket |
| External services | Fails when a network or third party is slow or down | Replace the service with a fake; test the agreement separately |
| Randomness | Fails on some seeds | Seed the generator, and print the seed on failure |
| Timeouts under load | Timeouts that vanish with fewer workers | Fit the limit to the slowest honest run; reduce load |
| Real product races | Wrong value or error, same step, any load | Fix the product, then keep the test |

### Time and timers

Code that reads the clock directly has a hidden input. A streak test written at 23:59 can fail a minute later. A test that waits for a 300 ms debounce by sleeping 300 ms fails when the timer fires a few milliseconds late. [Writing testable code](03-writing-testable-code.md) shows how to inject a clock, and [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers time zones. The reliability view adds one sentence: any test whose result depends on when it ran is a flaky test that has not failed yet.

Hoist removes this input from learner checks. `lib/runner/sandbox/clock.ts` provides a fake clock that replaces `setTimeout`, `setInterval`, `requestAnimationFrame`, `Date` and `performance.now`, starting at a fixed instant (`FAKE_CLOCK_EPOCH` in `lib/runner/constants.ts`, `Date.UTC(2025, 0, 6, 9, 0, 0)`). Under it, time jumps: pending timers fire in time order, with real macrotask yields in between so promise chains still resolve. A 30-second `setTimeout` finishes at once, always in the same order, on a fast laptop or a slow CI runner.

### Waiting for the wrong signal

This is the most common cause in browser tests. The test waits for something that usually happens at about the same time as the state it needs. On a fast machine the two coincide; on a slow one they do not.

Typical wrong signals are a fixed delay (`waitForTimeout(500)`), the page's `load` event, "the element exists" when you need "the element has its final text", and "the button is visible" when you need "the page has hydrated". **Hydration** is the step where React attaches event handlers to HTML the server already sent; before it finishes, a click or a keystroke can be lost.

Hoist had a clear case. The dark-theme accessibility test in `tests/e2e/a11y-lesson-workspace.spec.ts` was flaky because axe, the accessibility checker, sometimes ran while the example editor was still a loading skeleton, or while a button was halfway through a 150 ms color transition, and reported a contrast failure for the in-between color. The fix (`PROGRESS.md`, and `DECISIONS.md`, "Axe runs only after the page has settled and nothing is transitioning") waits for real readiness signals: the `data-theme` attribute and the theme's background, every CodeMirror editor mounted, the header's `data-hydrated` attribute, and no finite transition running. Afterwards the test passed with `--repeat-each=3`. In the same spirit, `waitForForm` in `tests/e2e/auth-helpers.ts` waits for the form's `data-hydrated` to be `"true"` before typing, because "typing earlier could be lost".

Fixed waits remain in the suite. `tests/e2e/workspace-resume.spec.ts` types a draft, waits 800 ms because "autosave runs 300 ms after the last change", then copies the browser's storage. If the autosave and its IndexedDB write ever take longer than 800 ms, the copy misses the draft. `PROGRESS.md` records no failure of this test, so it is a candidate, not a known flake. A fixed wait that proves something does *not* happen, like the 600 ms in `tests/e2e/visualizer-a11y.spec.ts` that checks a paused visualizer stays still, is more reasonable: on a slow machine it can let a bug pass, but it never fails a correct build.

### Shared state and test order

When two tests share a global, a module-level variable, a stub or a storage area, the second can see what the first left behind. The failing test is usually not the one with the bug: the victim is fine, and the polluter forgot to clean up.

Vitest runs each test file in its own isolated environment by default, so order dependence usually shows up between tests in one file. Playwright gives each test a fresh browser context: fresh cookies, local storage and IndexedDB. `tests/unit/sync-client.test.ts` adds its own guard, setting `globalThis.indexedDB = new IDBFactory()` in `beforeEach`, so each test starts with an empty in-memory IndexedDB from the `fake-indexeddb` package instead of the previous test's queue.

### Shared resources

A shared resource is something outside the test process that several tests use at once: a dev server, a database file, a port, a rate limiter. Tests that are each correct alone can still collide on it. Hoist handles three of these.

- **The database file.** `playwright.config.ts` starts the dev server with `HOIST_DB_PATH` set to `data/e2e.db`, and the `e2e` job in `.github/workflows/ci.yml` sets `data/ci.db`, so test accounts never mix with the developer's `data/hoist.db`. `npm run clean:data` (`scripts/clean-data.ts`) deletes test databases afterwards, skipping any file another process has open.
- **Account names.** `uniqueEmail` in `tests/e2e/auth-helpers.ts` builds each address from the time, the process id, a counter and a random suffix, so parallel workers never sign up the same email.
- **The rate limiter.** The auth routes have an in-memory limiter with one bucket per IP address and route (`lib/auth/rate-limit.ts`). Every test comes from one machine, so `isolate` in the same helper file gives each browser context its own `X-Forwarded-For` address, and so its own bucket.

The dev server is the shared resource Hoist has not fully tamed. `next dev` compiles each route the first time it is requested, and every test asking for that route waits. `PROGRESS.md` describes runs on a dev server shared with three other agents as "noisy (page loads over 30 s, `ECONNRESET`)".

### External services

A test that calls a real network service inherits its speed and uptime. Hoist's tests do not: learner code that calls `fetch` in the sandbox gets a mock that serves lesson fixtures, as [Testing strategy](01-testing-strategy.md) describes. When two separately deployed programs must agree on an API, test the agreement directly instead of calling the other side in every test; [Contract and consumer-driven testing](10-contract-testing.md) covers that.

### Randomness

A test with random data passes for most values and fails for a few, and if it does not record the values, the failure cannot be repeated. Hoist seeds `Math.random` during checks (`installSeededRandom` in `lib/runner/sandbox/random.ts`, built on a small generator called `mulberry32`), so a dice game rolls the same way every run. If you write a test that generates input, print the seed on failure and accept a seed as input.

### Timeouts under load

Every timeout is a guess about the slowest honest run. On a machine running several suites at once the guess can be too tight, and a correct test fails because it ran out of time.

Hoist's evidence is consistent. Unit suites that hash passwords with argon2, load the whole content tree or render jsdom components failed at Vitest's default 5-second timeout only while several Playwright suites were running, and passed when rerun with fewer workers. `DECISIONS.md` ("Milestone 12 — handover") raised the limit to 20 seconds (`testTimeout: 20000` in `vitest.config.mts`), reasoning that this removes the noise "without hiding a real hang". That is the right argument: a longer timeout is a fix when the slowest honest run needs the time, and a cover-up when the test waits for something that may never come.

### Real product races

Some flaky tests are correct tests of flaky code. A **race** is a bug where the result depends on which of two pieces of work finishes first; [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) describes the shapes. A test that exercises a race fails at whatever rate the race goes wrong.

Hoist's clearest example is the landing editor in [Debugging production issues](07-debugging-production-issues.md). In a production build, CodeMirror's language chunk was sometimes evaluated before the view chunk it needs, so about half of fresh visits never got the editor, and two landing specs failed in one run. A retry would have shipped the bug. The evidence separated it from load: a thrown error ("module factory is not available") rather than a timeout, on a production build, with a cold cache.

## What Hoist's records show

Hoist's configuration and progress log make a useful worked example, because they record both the defenses and the failures.

### The configuration

| Setting | Where | Value | What it does for reliability |
|---|---|---|---|
| `fullyParallel` | `playwright.config.ts` | `true` | Tests within a file run in parallel across workers, which exposes hidden coupling early, at the cost of more load. |
| `retries` | `playwright.config.ts` | 2 in CI, 0 locally | CI tolerates a test that fails then passes; local runs show every failure. |
| `trace` | `playwright.config.ts` | `"on-first-retry"` | A trace (a recording of actions, network, console and page snapshots) is kept for the first retry. |
| `forbidOnly` | `playwright.config.ts` | true in CI | A stray `test.only` fails the CI run instead of silently skipping the rest of the suite. |
| `reuseExistingServer` | `playwright.config.ts` | false in CI | CI starts its own server rather than reusing one in an unknown state. |
| `HOIST_DB_PATH` | `playwright.config.ts`, `.github/workflows/ci.yml` | `data/e2e.db`, `data/ci.db` | Test accounts go to their own database file. |
| `clean:data` | `package.json`, `scripts/clean-data.ts` | `if: always()` in CI | Test databases are deleted after every run, pass or fail. |
| `testTimeout` | `vitest.config.mts` | 20,000 ms | Unit timeouts fit a busy machine. |

`forbidOnly` does not prevent flakiness, but it prevents a related false signal: a green build that ran one test instead of three hundred.

### The failures

`PROGRESS.md` is unusually honest about flaky runs.

- Under milestone 7, a coverage run passed 870 of 870 tests, noting that "earlier runs of the same command saw one flaky failure each in `sync-client` and `workspace-exercises`". Coverage instrumentation slows every test, so this fits the load-dependent pattern. No cause was recorded.
- Also under milestone 7, a `smoke` and `routes` run passed after "two routes first hit the 30 s timeout while the dev server compiled". Under milestone 8, one batch's last full run failed on "a 30 s `page.goto` timeout on `/lessons/first-steps/printing` in `routes.spec.ts`, which passed on rerun".
- Several entries record unit tests that timed out under load and passed with fewer workers, which led to the 20-second limit. One names three files whose workers "timed out while starting under load" (`validator-authoring`, `workspace-exercises`, `sync-client`) and passed on their own.

The `routes.spec.ts` failures are a shared-resource problem, not a test bug: the dev server was compiling a route, and every request for it waited. `DECISIONS.md` ("The milestone 12 suites reload a page that has not hydrated") records the response: allow 150 seconds per attempt and reload up to twice; `routes.spec.ts` itself sets a 300-second test timeout. The entry calls this "test plumbing only; a production build does not recompile", which is the right label.

### The clock decision

The fake clock could not be used everywhere. `DECISIONS.md` has an entry, "Visible previews run on the real clock". Flashcard-quiz uses the fake clock for its checks, but in a live preview nothing advances fake time (intervals alone do not move it, per `lib/runner/sandbox/clock.ts`), so its countdown would freeze. `forPreview` in `lib/checker/request.ts` therefore switches DOM and canvas previews to the real clock, keeping the seed so the preview shows the shuffle the checks use.

`tests/e2e/preview-clock.spec.ts` checks that the countdown really ticks, without becoming flaky. It does not wait one second and expect the number to drop by exactly one. It reads the start value, checks it is above 50, then uses `expect.poll` with a 15-second limit to wait until the value is *less than* the start. A slow machine makes the test slower, not red. The test asks only what the real clock can answer reliably.

## Finding the cause

When a test flakes you have a symptom and a rate. Each step below changes one thing and watches whether the rate moves. [The debugging method](../01-foundations/02-the-debugging-method.md) is the general version; this is the version for tests.

### 1. Measure the rate

You cannot tell whether a change helped until you know how often the test fails. Playwright's `--repeat-each=N` runs each selected test N times; for a unit test, run its file in a loop.

To see a failure of probability `p` at least once with 95% confidence, you need `n` runs with `(1 − p)^n < 0.05`. A quick rule is `n ≈ 3 / p`.

| Failure rate | Runs to see it at least once with 95% confidence |
|---|---|
| 50% | 5 |
| 10% | 29 |
| 5% | 59 |
| 1% | about 300 |

The same numbers say what a fix has proved. If a test failed 10% of the time and now passes 29 runs in a row, you can be about 95% sure the rate went down. Five clean runs prove little: a 10% flake passes five in a row about 59% of the time.

### 2. Run it alone, then with its neighbours

Run the test by itself with `--workers=1`. If it stops failing, the cause is outside the test: order, a shared resource or load. If it still fails alone, the cause is inside the test or the product: time, the wrong signal, randomness or a real race. For unit tests, Vitest's `--sequence.shuffle` runs tests in random order and `--sequence.seed` replays an order, a cheap way to find order dependence.

### 3. Change the worker count

Run the file or suite at two worker counts, such as 1 and 4. If the rate rises with more workers, the cause is load or a shared resource. Read the failure to tell them apart: a timeout with no wrong value points to load; a wrong value, or a refusal from the server such as a rate-limit response, points to a shared resource.

### 4. Slow the CPU

Load and wrong-signal failures both get worse on a slow machine. `tests/perf/editor-tti.spec.ts` shows how to slow one on purpose: it sends `Emulation.setCPUThrottlingRate` with a rate of 4 over the Chrome DevTools Protocol. Throttling also changes the order in which racing work finishes, so it can expose a race your laptop never shows.

### 5. Read the trace from the retry

In CI, Hoist records a trace on the first retry. Open it with `npx playwright show-trace` and compare it with a passing run: which request was slow, which element was missing, what the console said. Locally, pass `--trace on`.

There is a gap worth knowing. The `e2e` job uploads `playwright-report/` and `test-results/` only `if: failure()`. When a test fails and then passes on retry, the job succeeds, and the retry's trace is thrown away with the runner: the evidence you most need is the evidence discarded. Uploading the report whenever a test was flaky would close the gap.

### 6. Bisect

Bisect in two directions. If the flaking started recently, bisect the commits, as in the [bisect a regression exercise](../07-practice/01-bisect-a-regression.md), giving each "good" step enough runs to be convincing. If the test is order-dependent, bisect the tests that ran before it: run the first half of them and then the victim, then the second half, and keep halving until one polluter is left.

| Experiment | If the failure rate changes | Points to |
|---|---|---|
| Run alone with one worker | Drops to zero | Order, a shared resource or load |
| Shuffle test order | Changes with the order | Shared state and test order |
| More workers | Rises | Load or a shared resource |
| Throttle the CPU | Rises | Wrong signal, timeouts or a real race |
| Production build instead of `next dev` | Drops to zero | Dev server compiling (a shared resource) |
| None of these | Stays the same | Randomness or a real race |

When you find the cause, write a short note: the test, the rate before and after, the kind, the cause and the fix.

## Retries and quarantine

### What a retry does to the numbers

A **retry** reruns a failed test automatically and counts it as passed if any attempt passes. Hoist's CI allows two retries, so three attempts.

A test that fails by chance with probability `p` on each attempt now fails the build only when all three fail: `p` cubed. For a 1% flake that is one in a million, which is why retries make a noisy suite look clean.

Apply the same arithmetic to a real race that fails half the time, like the landing editor bug. The build goes red only when all three attempts fail: 0.5 cubed, or 12.5%. The bug now shows up about one build in eight, which is exactly the rate at which people decide a test is "just flaky". Retries do not remove failures; they turn a loud bug into a quiet one.

### When a retry is acceptable

A retry is acceptable when the cause is outside your code and you cannot fix it now, such as a CI runner losing its network for a second. It is not an answer to a test nobody has investigated.

What makes a retry safe is reporting. A test that failed and then passed must be recorded as **flaky**, not passed. Playwright does this: such a test gets the status "flaky", and the list reporter prints a flaky count. The installed version also has a `failOnFlakyTests` setting (`--fail-on-flaky-tests`) that fails the run if any test needed a retry. Hoist does not set it, which is reasonable while the dev server is noisy, as long as someone reads the flaky count. If nobody does, "passed on retry" becomes green.

### Quarantine

**Quarantine** moves a known flaky test out of the set that can fail the build while it is fixed. It is not deletion and not skipping forever: the test keeps running in a separate job, so you keep collecting its failure rate. Each entry needs three things, or quarantine becomes a place where tests are forgotten:

- an **owner**: one named person, not a team;
- an **expiry date**, after which the test is fixed and back, or deleted with a written reason;
- the **cause note** so far, even if it only says "load-dependent, fails at 4 workers, not at 1".

Playwright lets you attach this to the test with a tag and an annotation.

*Illustrative sketch, not code from the repository.*

```ts
test(
  "the workspace restores a half-finished draft",
  {
    tag: "@quarantine",
    annotation: {
      type: "quarantine",
      description: "owner: <name>; expires: 2026-11-01; cause: fixed 800 ms wait before storage copy",
    },
  },
  async ({ page }) => {
    // ...
  },
);
```

The main CI job would run with `--grep-invert @quarantine`, and a non-blocking job with `--grep @quarantine --repeat-each=20`. Hoist's acceptance criteria in `SPEC.md` require the unit and end-to-end suites to pass "with no skipped tests", so for Hoist a quarantine must be short, and the expiry date matters more than the tag.

## Designing for determinism

Finding causes one at a time is necessary. Designing so most causes cannot arise is cheaper.

**Inject time and randomness.** Anything read from the outside world (the clock, a random number, the network) should be a parameter or dependency the test controls; [Writing testable code](03-writing-testable-code.md) has the patterns. Make it a review question: "where does this test get the time from?"

**Wait for state, not for time.** Every wait should name the state it needs. Give the page a way to say it is ready, and wait for that.

| Instead of | Wait for | Hoist example |
|---|---|---|
| `waitForTimeout(500)` before reading a value | An assertion that retries until the value is right | `expect.poll` in `tests/e2e/preview-clock.spec.ts` |
| The `load` event | A readiness attribute set by the page | `data-hydrated` on the auth form and the header |
| "The editor element exists" | "The editor is mounted and the skeleton is gone" | `editorsReady` in `tests/e2e/a11y-helpers.ts` |
| A sleep after typing, to let autosave run | A signal that the save finished | Not yet in Hoist; the 800 ms wait in `workspace-resume.spec.ts` is the candidate |

Playwright's `expect` assertions retry until they pass or time out, which is why they should be your default.

**Isolate data per test.** Each test creates what it needs and leaves nothing another test can see. Hoist's unique emails, per-context IP addresses, separate database files and fresh IndexedDB all follow this rule.

**Test against a production build.** A dev server that compiles on demand is a shared resource with unpredictable latency. `PLAYWRIGHT_BASE_URL` in `playwright.config.ts` points the suite at a server you started, and then Playwright does not start `next dev`. The full run in `PROGRESS.md` did this against `next start` at `--workers=3`: 339 tests, 333 passed, none of the 6 failures load-induced (they were billing tests that fail on a production build by design). The build needs the dev harness on, as [Debugging production issues](07-debugging-production-issues.md) explains, and costs minutes before the first test. For Hoist the right split is the one it already uses: `npm run test:e2e` against `next dev` for quick local work, and a production build for any run whose result you will report or rely on.

**Make failures say what they saw.** A message with the seed, the actual value, the time and the readiness state turns a flake you cannot reproduce into one you can.

## Measuring reliability

You cannot improve what you do not count, and the suite-level number ("red 30% of the time") does not tell you what to fix. You need a number per test.

The **flake rate** of a test is its flaky runs divided by its runs, where a flaky run is one in which it failed and then passed on retry or on a rerun of the same code. You need each run's results stored: Playwright's `json` and `junit` reporters write a file per run that a short script can read, and CI can keep them as artifacts.

Then make a weekly list, ranked by flake rate, with ties broken by how often the test runs. John Micco's post "Flaky Tests at Google and How We Mitigate Them" describes the same approach at a much larger scale: treat flakiness as a measured property of each test.

A list might look like this. The numbers are made up for illustration.

| Test | Runs this week | Flaky runs | Flake rate | Kind (so far) | Owner |
|---|---|---|---|---|---|
| `routes.spec.ts`, one lesson route | 60 | 4 | 6.7% | Shared resource: dev server compiling | assigned |
| `workspace-resume.spec.ts`, restore a draft | 60 | 2 | 3.3% | Wrong signal: fixed wait | assigned |
| `sync-client.test.ts` (whole file) | 120 | 1 | 0.8% | Load: worker start timeout | not yet |

Fix the worst first. While rates are small, the chance that a build goes red for no reason is roughly the sum of the per-test rates, so one test at 6.7% causes more red builds than a dozen at 0.3% (3.6% together). Removing it does more than any amount of general tidying.

Set a visible target, such as "no test above 1%". For a project of Hoist's size, a script that prints this table from the JSON reports, plus fifteen minutes a week from a rotating owner, is enough; a dedicated flake-tracking service pays off only when the list is too long for one person to read.

## Further reading

- *Software Engineering at Google: Lessons Learned from Programming Over Time*, by Titus Winters, Tom Manshreck and Hyrum Wright, especially the chapters on testing.
- "An Empirical Analysis of Flaky Tests", by Qingzhou Luo, Farah Hariri, Lamyaa Eloussi and Darko Marinov.
- "Flaky Tests at Google and How We Mitigate Them", by John Micco.

## Key takeaways

- A small per-test flake rate becomes a red build most days on a suite of a few hundred tests (0.1% per test across 339 tests gives a red build about 29% of the time), and a red build people have learned to ignore hides real failures.
- Name the kind before you fix anything: order-dependent, environment-dependent, load-dependent, or a real race in the product, each found by changing one thing and watching the failure rate.
- Most browser-test flakes come from waiting for the wrong signal; wait for a named state such as `data-hydrated` or a retrying assertion, not for a fixed delay.
- Two retries turn a 50% race into a red build one time in eight, so a retry is acceptable only when "passed on retry" is reported as flaky and someone reads the report.
- Isolate data per test, inject time and randomness, run any result you will rely on against a production build, and keep a weekly per-test flake list with the worst test fixed first.

## Try it

Pick one Hoist end-to-end spec that waits on something, such as `tests/e2e/workspace-resume.spec.ts`, which has one test, so twenty repeats stay well under an hour. (`tests/e2e/routes.spec.ts` makes one test per route; if you pick it, narrow it to one route with `-g`.) With the dev server running, run `npx playwright test <file> --repeat-each=20 --workers=1`, then again with `--workers=4`, and note the pass and fail counts and the total time of each. Twenty runs give about a 95% chance of seeing a failure that happens 14% of the time or more, so write down that a clean result only rules out rates at that level. If anything fails, rerun the failing case with `--trace on`, open the trace, and classify the failure using this chapter's taxonomy. Then write a cause note of five lines or fewer: the test, the counts at each worker count, the kind, the likely cause and the fix you would make. If nothing fails, write the note anyway, naming the wait in the spec most likely to fail on a slower machine and why. For a longer, guided version, do [Exercise 19: Triage and fix a flaky test](../07-practice/19-triage-a-flaky-test.md).

## Senior signals

- When a test goes red and then green, they record it as flaky with its rate and kind, rather than calling the build green.
- They do the arithmetic before trusting a fix: they know how many clean reruns a given failure rate needs, and they say so in the pull request.
- They refuse a retry or a longer timeout as the fix until they can say which cause it addresses, and they put an owner and an expiry date on every quarantined test.

---

Next: [Contract and consumer-driven testing](10-contract-testing.md)
