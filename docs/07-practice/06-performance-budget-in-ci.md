# Exercise 6: Enforce a performance budget in CI

> **Level:** 2 Intermediate
> **Time:** 6 to 10 hours
> **Draws on:** [Performance engineering](../04-systems/01-performance.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md)
> **Summary:** Measure editor-interactive time, set budgets, fail CI on regressions, then fix one.

## Goal

Turn three performance goals into checks that fail a CI build: an "editor interactive" timing from performance marks, a JavaScript bundle-size budget, and a Lighthouse score budget. Then introduce a realistic regression, watch CI catch it, and fix it by lazy-loading.

## Background

Hoist's spec sets concrete targets: the editor interactive within 2 seconds on a mid-range laptop, and Lighthouse at least 90 for performance and 95 for accessibility on the landing page and a lesson page. Targets in a document decay. Each feature adds a little weight, nobody notices any single addition, and months later the page is slow and nobody knows when it happened. A budget enforced in CI shows each regression in the pull request that caused it, when it is cheapest to fix.

Three measures work together:

- **A custom timing** records when the thing users care about is ready. Generic metrics do not know what "editor interactive" means; the User Timing API (`performance.mark`, `performance.measure`) lets you record it.
- **A bundle-size budget** is fast and deterministic. It does not measure speed directly, but JavaScript weight is a leading cause of slow start-up, and the number does not wobble between runs.
- **A Lighthouse budget** loads the page in a real browser with simulated throttling. It is closer to user experience but noisier, so it needs several runs.

## Constraints

- A scratch app you can build and serve, ideally a small Next.js or Vite app that mounts CodeMirror 6. In the Hoist repo, use the landing page.
- Any CI system. Each check also runs locally with one command.
- All three checks fail the build; none merely warn.
- Budgets live in a committed file, each with a one-line reason.
- Your design states how it handles measurement noise.

## Steps

1. **Mark the moment.** Define "interactive", for example: the editor view exists, holds its content and accepts a keystroke. Mark that point.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { EditorView, basicSetup } from "codemirror";
   import { javascript } from "@codemirror/lang-javascript";

   export function mountEditor(parent: HTMLElement, doc: string): EditorView {
     const view = new EditorView({ doc, parent, extensions: [basicSetup, javascript()] });
     requestAnimationFrame(() => performance.mark("hoist:editor-interactive"));
     return view;
   }
   ```

   A mark's `startTime` counts from the page's time origin, roughly the start of navigation.

2. **Read the mark in Playwright.** Load the page several times, read `performance.getEntriesByName("hoist:editor-interactive")[0]?.startTime` with `page.evaluate`, take the median and fail if it is over budget. Note that CI hardware is not a mid-range laptop: this is a trend signal, not a promise.

3. **Set a bundle budget.** After a production build, sum the compressed size of the JavaScript the page needs on first load and compare it with a committed budget.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { readFileSync } from "node:fs";
   import { gzipSync } from "node:zlib";

   interface Budget { name: string; files: string[]; maxGzipBytes: number }

   export function checkBudget(budget: Budget): { ok: boolean; actual: number } {
     const actual = budget.files
       .map((f) => gzipSync(readFileSync(f)).byteLength)
       .reduce((a, b) => a + b, 0);
     return { ok: actual <= budget.maxGzipBytes, actual };
   }
   ```

   Finding which files belong to first load is the real work. Your bundler's build manifest or a tool such as size-limit can tell you. Record how you chose.

4. **Set a Lighthouse budget** with Lighthouse CI (`@lhci/cli`) and a committed config:

   ```json
   {
     "ci": {
       "collect": { "startServerCommand": "npm run start", "url": ["http://localhost:3000/"], "numberOfRuns": 3 },
       "assert": {
         "assertions": {
           "categories:performance": ["error", { "minScore": 0.9 }],
           "categories:accessibility": ["error", { "minScore": 0.95 }]
         }
       }
     }
   }
   ```

5. **Wire it into CI.** Build once, run all three checks, and print actual against budget, listing the largest files when the bundle check fails.

6. **Cause a regression.** Import something heavy at the top of the page module "for later", such as a large charting library or a step-through visualizer only some pages need. Confirm the build fails and note which checks caught it.

7. **Fix it by lazy-loading** with a dynamic `import()` (or `next/dynamic`) that runs only when the feature opens. Confirm all checks pass, and record before and after numbers.

8. **Write a budget policy** (half a page): who may raise a budget, what evidence is needed, and how a raise is recorded.

## Acceptance criteria

- [ ] The page records a `performance.mark` at a written-down "editor interactive" moment.
- [ ] A Playwright test takes the median of several loads and fails over budget.
- [ ] A committed budget file and script fail the build when first-load JavaScript exceeds it.
- [ ] Lighthouse CI runs at least three times per URL and fails below 0.9 performance or 0.95 accessibility.
- [ ] The regression branch fails CI, and the log shows actual against budget.
- [ ] After lazy-loading, all three checks pass, with before and after numbers recorded.
- [ ] A written policy explains how budgets change.

## Stretch goals

- Save the three numbers as CI artifacts and plot the last 30 builds.
- Measure Interaction to Next Paint while typing, using the `web-vitals` library, against the "good" threshold of 200 ms.
- Fail the build when a new dependency enters the first-load bundle without a note in the pull request description.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Metric definition | "Load time", undefined | A mark at a clear point | Matches what users experience; known gaps documented |
| Noise handling | Single run, flaky | Several runs, median | Noise measured and tolerance chosen from data |
| Budget choice | Arbitrary | Based on current state | Tied to the spec's targets, with headroom and a reason each |
| CI integration | Warnings only | Failing checks | Failures point at the cause |
| The fix | Not done | Budget restored | Verified on all three checks; the lazy feature's loading state is designed |
| Policy | None | Mentioned | Short and practical enough for a team to adopt as written |

## Reflection questions

1. Which check caught your regression first, and which would you keep if you could keep only one?
2. How would you explain to a teammate what a passing timing test on CI hardware does and does not prove?
3. Lazy-loading moved the cost rather than removing it. Where did it go, and who pays it now?
4. How would you stop budgets creeping up a little at a time until they mean nothing? (See [Influence without authority](../06-people/02-influence-without-authority.md).)

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
