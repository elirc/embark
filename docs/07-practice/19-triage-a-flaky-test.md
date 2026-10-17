# Exercise 19: Triage and fix a flaky test

> **Level:** 3 Advanced
> **Time:** 4 to 6 hours
> **Draws on:** [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [The debugging method](../01-foundations/02-the-debugging-method.md), [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md), [Debugging production issues](../03-quality/07-debugging-production-issues.md), [Writing testable code](../03-quality/03-writing-testable-code.md), [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md)
> **Summary:** Prove a test is flaky with repeated runs, find the real cause among timing, ordering, shared state and product races, fix it and show with numbers that it stays fixed.

## Goal

Build a small project with five planted flaky tests, one for each common cause, and a harness that runs a suite many times and reports each test's failure rate. Classify each flake with one experiment, fix it without adding a sleep, and say with arithmetic how sure you are that it stays fixed. Finish with a one-page flake policy a team could adopt.

A flaky test is a bug whose owner nobody knows yet. "It passed on retry" says only that the failure comes and goes. So triage is a measurement problem first: until you know how often a test fails, you cannot tell whether a change helped.

## Background

A **flaky test** passes and fails on the same code. Its **failure rate**, written `p`, is failures divided by runs under fixed conditions: the same machine, command and worker count. [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) covers the cost of flakes, the kinds of cause and the method for finding one, and "Flaky tests and how Hoist avoids them" in [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) lists the defences. Read both first. This exercise uses their terms: **polluter** (an earlier test that leaves state behind), **victim** (the later test that trips over it) and **quarantine** (moving a test out of the set that can fail the build while it is fixed).

Hoist's own record shows three things worth studying.

**Flakes with no cause recorded.** In `PROGRESS.md`, the milestone 7 "Verified" list records a coverage run of 870 tests, all passing, and adds that earlier runs of the same command "saw one flaky failure each in `sync-client` and `workspace-exercises`". No rate and no cause were written down. One failure in a few runs fits a test that fails one time in three and one that fails one time in fifty. Nobody counted, so nobody can say which.

**A flake that was diagnosed and fixed.** The Milestone 12 "Test reliability" entry in `PROGRESS.md` describes the dark-theme test in `tests/e2e/a11y-lesson-workspace.spec.ts`. axe, the accessibility checker, samples each colour once. Under load it sometimes ran while the example editor was still a skeleton (a grey placeholder shown while the editor loads) or mid colour transition, and reported contrast failures a settled page does not have. The fix waits for named states, not for time: the spec's `settled` function waits for `<html data-theme>` and the theme's body background, for `editorsReady` in `tests/e2e/a11y-helpers.ts` (a mounted `.cm-content` and no `editor-skeleton`), for every `.cm-editor` to be themed, for the header's `data-hydrated`, and for `animationsSettled` to see no finite transition running. The entry says the test then passed "with `--repeat-each=3`". Step 3 asks what three green runs can prove.

**A configuration that hides flakes.** `playwright.config.ts` sets `retries: process.env.CI ? 2 : 0` and `trace: "on-first-retry"`. In CI, a test that fails once and then passes is marked flaky, and the build is green. The retry's trace is the best evidence you will get, and it helps only if someone reads the flaky count. Without a reader, retries hide bugs.

The code also shows a cure. Hoist's sync client keeps state at module level: the `fetch` it uses, a debounce delay, the queue's storage handle and a status store. `lib/progress/sync.ts` exports `configureSyncForTests`, which swaps in a fake `fetch` and a short debounce, and `resetSyncForTests`, which stops syncing and clears the boot state, the queue handle and the status. `tests/unit/sync-client.test.ts` calls both around every test, installs a fresh `IDBFactory` from `fake-indexeddb` and opens a new database with `openDb(":memory:")`. Every test starts from nothing, so no test can be a polluter.

## Constraints

- **No sleeps, no unexplained timeouts.** A fixed wait or a larger timeout is not a fix unless you have measured how long the work takes under the load where it failed. `DECISIONS.md`, "Milestone 12 — handover", raised Vitest's `testTimeout` from 5 s to 20 s with a stated reason: some suites failed at 5 s only while several Playwright suites ran at once, and passed alone. Meet that bar and add numbers: the slowest durations you saw under load, and the limit you chose.
- **Before and after under the same conditions.** Same machine, command, worker count and coverage setting, written beside every rate. Change one thing at a time.
- **"Fixed" needs a number.** State how many consecutive green runs you saw and which failure rate that rules out at 95% confidence, using step 3.
- **A quarantine names an owner and an expiry.** One named person and a date. The test keeps running outside the blocking set, so its rate is still measured.
- **Classify from evidence, not memory.** This works best in pairs: one person plants the bugs, the other triages. Alone, quote each experiment's result in the write-up; "I knew it was the clock" scores 0.

### Working on Hoist instead

You may use a copy of the Hoist repository. Run `tests/unit/sync-client.test.ts` and `tests/unit/workspace-exercises.test.tsx` with coverage on a few hundred times to try to reproduce the milestone 7 failures. Then, on a branch, replace the `settled` call in `a11y-lesson-workspace.spec.ts` with a plain `editorsReady` wait, and measure the dark-theme flake's rate before and after you restore the fix. Run with `--retries=0`.

## Steps

1. **Build the scratch project.** Use Node with TypeScript, Vitest for unit tests and Playwright for one browser test. Plant five flaky tests, one per cause class, with failure rates between about 2% and 50%, so each is measurable in an afternoon.

   | Cause class | What to plant | How it fails |
   |---|---|---|
   | Real-time dependence | `stamp()` sets `updatedAt: Date.now()`; the test compares it with its own `Date.now()` read just afterwards | Fails when the clock crosses a millisecond between the two reads |
   | Test-order dependence | A module-level `Map` cache in `settings.ts`; test A writes a value, test B expects the default | Fails whenever A runs before B in the same file |
   | Shared external state | Two test files use one SQLite or JSON database file; one asserts a row count of 1, the other inserts rows and deletes them all in `afterAll` | Fails when the files' work interleaves; a later run can also see rows left by a crashed earlier run |
   | Resource contention | A Playwright test opens a page that runs a few hundred milliseconds of CPU work, then expects a result within a tight limit | Fails when several workers share the CPU |
   | A real race in the code | `addTag()` awaits a fake load of the list, then a fake save of the whole list plus one tag, each with random 0 to 5 ms latency; the test calls it twice at once | Fails when both loads finish before either save, so one save overwrites the other: a lost update |

   The last row is a product bug. Hoist had one: the landing editor loaded two code chunks side by side, and when the language chunk ran before the view chunk, about half of fresh visits never got the editor (`PROGRESS.md`, "Full end-to-end run and performance check", the failure table under "Full run").

2. **Write a repeat harness.** It runs a suite N times and records, for every test in every run, the pass or fail, the run number, the shuffle seed, the worker count and the order the tests ran in. At the end it prints a rate per test.

   *Illustrative sketch, not code from the repository.*

   ```ts
   // scripts/repeat.ts: npx tsx scripts/repeat.ts 300 --maxWorkers=4
   import { spawnSync } from "node:child_process";
   import { appendFileSync, readFileSync } from "node:fs";

   const runs = Number(process.argv[2] ?? 50);
   const extra = process.argv.slice(3);
   const tally = new Map<string, { pass: number; fail: number }>();

   for (let run = 0; run < runs; run++) {
     const seed = Math.floor(Math.random() * 2 ** 31);
     spawnSync(
       "npx",
       ["vitest", "run", "--reporter=json", "--outputFile=out/run.json",
        "--sequence.shuffle", `--sequence.seed=${seed}`, ...extra],
       { stdio: "ignore", shell: true },
     );
     const report = JSON.parse(readFileSync("out/run.json", "utf8"));
     for (const file of report.testResults) {
       for (const t of file.assertionResults) {
         const row = tally.get(t.fullName) ?? { pass: 0, fail: 0 };
         if (t.status === "passed") row.pass++;
         else if (t.status === "failed") row.fail++;
         tally.set(t.fullName, row);
         appendFileSync("out/runs.ndjson",
           JSON.stringify({ run, seed, extra, test: t.fullName, status: t.status }) + "\n");
       }
     }
   }
   for (const [name, { pass, fail }] of tally) {
     console.log(`${((100 * fail) / (pass + fail)).toFixed(1)}%  ${fail}/${pass + fail}  ${name}`);
   }
   ```

   The JSON report lists tests by file, not in run order, so add a setup file whose `beforeEach` logs `expect.getState().currentTestName` with the run number. For Playwright, `--repeat-each=N --retries=0 --reporter=json` gives one result per repetition with its worker index and duration; keep the durations for step 5. Record a baseline rate for every test.

3. **Do the arithmetic.** If a test fails with probability `p` on each run, and runs are independent, the chance of `n` green runs in a row is `(1 − p)^n`. To claim "the failure rate is now below `p`" with 95% confidence, you need enough green runs that a test still failing at rate `p` would almost never produce them: `(1 − p)^n ≤ 0.05`, so `n ≥ ln(0.05) / ln(1 − p)`. For `p` = 1%, that is −2.996 / −0.01005 ≈ 298.1, so 299 runs.

   | Rate to rule out | Green runs needed, 95% confidence | Green runs needed, 99% confidence | Time at 2 s per run, 95% (estimate) |
   |---|---|---|---|
   | 5% | 59 | 90 | about 2 minutes |
   | 1% | 299 | 459 | about 10 minutes |
   | 0.1% | 2,995 | 4,603 | about 100 minutes |

   Turn it round to read someone else's claim. Three green runs rule out, at 95% confidence, only rates above `1 − 0.05^(1/3)` ≈ 63%. That is all `--repeat-each=3` proves on its own. Hoist's dark-theme fix is well reasoned, because each wait names a state, but the run count alone would not convince a sceptical reviewer. Write down how many runs you would ask for, and why.

   One caution: the formula assumes independent runs, and load-dependent flakes come in clusters. Take the green runs under the conditions where the test failed: the same worker count, and coverage on if it failed with coverage.

4. **Classify each flake with one experiment.** For each test, pick the one experiment that separates its cause from the others, write your prediction down first, as [the debugging method](../01-foundations/02-the-debugging-method.md) asks, then run it through the harness and record the before and after rates.

   | Experiment | Harness change | What the result points to |
   |---|---|---|
   | Run alone | Only this test, `--maxWorkers=1` | Rate drops to 0: the cause is outside the test. Rate unchanged: inside the test or the product |
   | Fixed and reversed order | Replay a failing seed with `--sequence.shuffle --sequence.seed=<seed>`, then swap the suspect pair | Fails every time in one order, never in the other: order dependence |
   | Clean external state | Delete the database file before each run, or use `--no-file-parallelism` | Rate drops to 0: shared external state |
   | Throttle or crowd the CPU | CDP `Emulation.setCPUThrottlingRate` at 4x, as in `tests/perf/editor-tti.spec.ts`, or more workers | Rate rises, failures are timeouts: contention |
   | Fake timers | `vi.useFakeTimers()` and `vi.setSystemTime(...)` | Rate drops to 0: real-time dependence |

   A product race usually survives every row: isolating, ordering, cleaning and freezing the clock leave its rate unchanged. Prove it by logging when each load and save finishes; in every failing run both loads finish before the first save. A race gives a wrong value, while contention gives a timeout with no wrong value.

5. **Fix each flake and prove it.** Fix the cause, not the symptom:

   - **Real time:** pass the clock in as an argument, or use fake timers, as [Writing testable code](../03-quality/03-writing-testable-code.md) shows.
   - **Order:** remove the module-level state, or export a reset hook called in `beforeEach`, as `resetSyncForTests` is. Prefer removing the state; a reset hook must grow with every new variable.
   - **Shared external state:** a fresh database per test (`:memory:` or a unique temporary path), cleanup that runs even when a test fails, and a fresh `IDBFactory` for IndexedDB, as in `tests/unit/sync-client.test.ts`.
   - **Contention:** make the test do less work, or wait for a named state. Only if the work really is that slow, take the durations from step 2 (at least 100 runs at the target worker count), report the median and the slowest, and set the limit above the slowest with stated headroom.
   - **Race:** fix the product. Serialise the saves, or refuse a stale write with a version check; [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) covers both. Then add a deterministic test that forces the bad order with promises you resolve by hand: it fails every time on the old code and passes every time on the new.

   Prove each fix with the harness, under the failing conditions, with the run count from step 3. A good record reads: "before: 14 failures in 200 runs (7%), 4 workers, coverage on; after: 0 failures in 299 runs, same conditions; rate below 1% at 95% confidence."

6. **Write a team flake policy** of one page. It must cover:

   - **Detection.** With Hoist's settings, that means reading Playwright's flaky status from every CI run, green ones included, and keeping the JSON report. Name who reads it and how often.
   - **Quarantine.** The tag, owner, expiry date and cause note, and what happens at expiry: fixed and back, or deleted with a written reason. `SPEC.md` requires the suites to pass "with no skipped tests", so quarantine must be short.
   - **A budget.** For small rates and no retries, the chance of a red build by chance is about the sum of the per-test rates. A 2% budget means known flaky tests' rates must add up to under 2%; past that, flake work comes before feature work.
   - **What "fixed" means.** The run count from step 3, under the failing conditions.
   - **Product races.** Filed and prioritised as product bugs, by their effect on users.

7. **Write it up** in under two pages: for each test, the baseline rate, the experiment and its result, the cause, the fix, and the after rate with its run count and confidence. Add the policy.

## Acceptance criteria

- [ ] Five planted flaky tests exist, one per cause class, each with a measured baseline rate above 0.
- [ ] The harness records pass or fail, run number, seed, worker count and execution order for every test in every run, and prints a rate per test.
- [ ] The step 3 table is in the write-up with the arithmetic shown, plus a sentence on what `--repeat-each=3` can prove.
- [ ] Each flake is classified by one named experiment whose before and after rates are recorded.
- [ ] No fix adds a sleep. Any changed timeout comes with measured durations at the target worker count.
- [ ] The race is fixed in the code under test, and a deterministic test fails on the old code and passes on the new.
- [ ] Every "fixed" claim states its green-run count and the rate ruled out at 95% confidence, under the conditions where it failed.
- [ ] The policy covers detection from retry counts, quarantine with owner and expiry, a budget, and the meaning of "fixed".

## Stretch goals

- **A CI report of tests that passed only on retry.** Read Playwright's JSON report and list every test whose final status is flaky, with the retry that passed and its trace path. Run it whatever the job's result, so green builds get a report too.
- **Find order dependence by shuffling.** Run the Vitest suite 100 times with `--sequence.shuffle` and a recorded seed. For each failing test, compare the orders of its failing and passing runs, then halve the set of tests that ran before the victim until one polluter is left.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Diagnosis evidence | Causes named from memory, or from reading the code | One experiment per flake, with before and after rates | Each experiment was predicted in writing first, rules out the other causes, and the race is shown by a recorded completion order |
| Statistical claim | "Ran it a few times and it passed" | Run counts derived from `(1 − p)^n` | Confidence stated for every claim, runs taken under the failing conditions, and the limits of independence named |
| Fix quality (no sleeps) | A sleep, a retry or a larger timeout with no numbers | Each cause removed; no fixed waits | The race fixed in the product with a deterministic regression test; any timeout backed by a measured duration distribution |
| Policy | None, or "we fix flaky tests" | Detection, quarantine with owner and expiry, and a budget | A budget derived from arithmetic, a named reader for retry counts, an expiry rule, and product races routed as product bugs |
| Write-up | Notes only you can follow | Every flake documented with its rates | A reviewer could rerun any experiment from the write-up and reach the same numbers |

## Reflection questions

1. Which of your five flakes was a product bug? Suppose its test ran under Hoist's Playwright CI setting of two retries, where a build goes red only when all three attempts fail. At that flake's measured rate, how often would CI have shown it?
2. What would retries have hidden in each of the other four cases, and who would have found out instead?
3. Which experiment moved the rate in a way you did not predict? What did that tell you about your first hypothesis?
4. The milestone 7 log recorded two flaky failures with no rate and no cause. Write the two-line note you wish had been left instead.

Back to the [practice set](README.md). Related chapters: [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md), [Debugging production issues](../03-quality/07-debugging-production-issues.md). Back to the [Hoist engineering handbook](../README.md).
