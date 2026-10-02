# Testing strategy and the pyramid

> **Reading time:** 15 minutes
> **Prerequisites:** [The debugging method](../01-foundations/02-the-debugging-method.md), [Designing for change](../02-design/01-designing-for-change.md)
> **Summary:** How to decide which kind of test to write for each risk, using Hoist's checker, progress logic, runner and sandbox as the worked example.

## Tests are an investment, so you need a strategy

Every test costs time to write, time to run on every change, and time to fix when it breaks for no real reason. In return it catches mistakes before users do and lets you change code without fear. A testing strategy is a plan for where to spend. For each test you consider, ask:

1. What specific risk does this test reduce?
2. How fast will it tell me when that risk happens?
3. How often will it fail when nothing is actually broken?

## Three kinds of test

The words "unit", "integration" and "end-to-end" get used loosely. Here is how this handbook uses them.

| Kind | Scope | Speed | Good at catching | Blind to |
|---|---|---|---|---|
| Unit | One function or module, in process, no real I/O | Milliseconds | Logic errors, edge cases, off-by-one, bad math | How parts fit together, browser behavior |
| Integration | Several real parts together, such as a module plus a real Worker, a real database file or a real iframe | Tens to hundreds of milliseconds | Wrong assumptions at boundaries, serialization, timing between parts | The full user journey, routing, styling |
| End-to-end (e2e) | The whole app, driven through a real browser the way a user would | Seconds per test | Broken journeys, wiring mistakes, security and accessibility of the real page | Precisely which line is wrong |

## The pyramid is an economic argument, not a law

The classic test pyramid says: many unit tests at the bottom, fewer integration tests in the middle, a few e2e tests at the top. The reason is cost. As scope grows, each test gets slower, harder to set up, and harder to diagnose when it fails. An e2e failure tells you a journey broke; a unit failure tells you which function and which input.

But confidence also grows with scope. A unit test can pass while the real app is broken, because the bug lives in the wiring between units. That is why some people draw a different shape, often called a testing trophy, with the widest band in integration tests. The argument is that, in a typical UI app, most real bugs live where components meet data, so that is where tests buy the most.

Both shapes are the same argument with different cost assumptions. Neither is a rule. The right shape for your project follows where the risk is and what each layer costs in your stack.

Hoist has an unusual risk profile. Much of its pure logic is easy to unit test and dangerous to get wrong. But its most serious risk lives at a boundary only a real browser can exercise: the line between the host page and the sandbox where learner code runs. jsdom, the simulated DOM that Vitest uses for component tests, has no real Web Worker, sandboxed iframe, Content-Security-Policy or layout. So Hoist's integration and e2e layers are heavier than in a typical form-and-list app. The shape follows the risk.

## Mapping Hoist onto the layers

### Unit tests in Vitest

The design in `SPEC.md` makes this layer easy on purpose, because so much of the core is pure. A pure function is one whose output depends only on its inputs and which changes nothing outside itself. Good candidates:

- **Check functions in `lib/checker/`.** The spec calls for each check type to be "a pure function over a run result", so you can build a `RunResult` by hand and assert what the check says, with no sandbox at all.
- **The loop guard transform in `lib/runner/`.** Assert that every loop form gets a guard, that `break`, `continue` and labels still work, and, with an injected clock, that the friendly error fires once a loop passes 3 seconds.
- **Merge rules in `lib/progress/`.** Union of completions, highest XP per item, most recently edited code per file.
- **XP and streak math.** Task 10 XP, lesson 50, halved when the solution was revealed; streak days in the learner's local time zone; a freeze earned every 7 days, to a maximum of two.
- **Review scheduling.** Five boxes at 1, 3, 7, 14 and 30 days.

Table-driven tests suit this layer well. One test body, many rows:

*Illustrative sketch, not code from the repository.*

```ts
import { describe, it, expect } from "vitest";
import { nextReview } from "@/lib/progress/review";

describe("nextReview", () => {
  it.each([
    { box: 1, result: "correct", expected: { box: 2, dueOn: "2026-10-04" } },
    { box: 2, result: "correct", expected: { box: 3, dueOn: "2026-10-08" } },
    { box: 5, result: "correct", expected: { box: 5, dueOn: "2026-10-31" } },
    { box: 4, result: "wrong", expected: { box: 1, dueOn: "2026-10-02" } },
  ] as const)("box $box, $result", ({ box, result, expected }) => {
    const card = { box, dueOn: "2026-10-01" };
    expect(nextReview(card, result, "2026-10-01")).toEqual(expected);
  });
});
```

Notice that "today" is an argument. The test never reads the real clock. The chapter on [writing testable code](03-writing-testable-code.md) explains why that matters.

### Component tests with Testing Library

Component tests render a React component into jsdom and interact with it the way a user would: by role, label and visible text. Good Hoist targets:

- **The task list.** Given three tasks in different states, it renders a checklist; passed tasks are exposed as checked to assistive technology; the next step button is disabled until the last task passes.
- **Hint reveal.** Hints appear one at a time, nudge first; after three failed attempts the hint control becomes more prominent; revealing the full solution asks for confirmation and says XP will be halved.

Query by role and accessible name (`getByRole("button", { name: "Show next hint" })`), not by CSS class, so the test fails when a screen reader user would be stuck. Do not test the preview pane here: jsdom cannot run a canvas, a worker or a sandboxed frame, so such a test would only test your mocks.

### Integration tests for the runner

The runner's whole job is to talk to a real Worker and a real iframe, so its integration tests must run in a real browser. Milestone 2 in the spec names the cases: an infinite loop, a syntax error, a runtime error, a two-file import, a pen drawing and a mocked request. Each sends files to the real runner and asserts on what comes back: a timeout after the worker is terminated, an error line mapped to the learner's source, `hoist/pen` calls in order, a fixture served by the mock `fetch`. Keep these tests focused on the boundary; if you find yourself testing `output` check edge cases through the real runner, move those cases down to units.

### End-to-end tests with Playwright

Hoist's acceptance criteria in section 10 of the spec read like an e2e test list, and that is deliberate:

- Guest progress survives sign-up, and a second browser sees the same progress and code after log-in.
- A playground share link reproduces its files in a clean browser profile.
- axe reports no serious or critical issues on any route.
- An infinite loop, a huge console flood and a deep recursion each end with a friendly message and a page that still responds.
- Learner code cannot read cookies, storage or the parent page, and cannot make network requests.

Playwright's browser contexts give you separate "browsers" in one test, each with its own cookies and storage:

*Illustrative sketch, not code from the repository.*

```ts
import { test, expect } from "@playwright/test";
import { completeFirstTask, signUp, logIn } from "./helpers";

test("guest progress survives sign-up and appears on a second browser", async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  await first.goto("/projects/constellation-map/build");
  await completeFirstTask(first);
  const user = await signUp(first);

  const second = await (await browser.newContext()).newPage();
  await logIn(second, user);
  await second.goto("/projects/constellation-map/build");
  await expect(second.getByRole("checkbox", { name: /task 1/i })).toBeChecked();
});
```

The security tests deserve special care. Each one runs learner code that tries something forbidden (read `document.cookie`, open IndexedDB, touch `parent.document`, call the real network) and then asserts that the attempt failed and that nothing leaked to the host. Write them as attacks, not as checks of configuration: a test that only asserts the iframe lacks `allow-same-origin` proves the attribute is missing, not that the code is contained. The threat model behind these tests is in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md), and the axe scan is covered in [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md).

## The content validator is a test suite over content

Hoist ships hundreds of exercises, tasks and challenges. Each one is effectively code, and each one can be wrong. The spec turns that risk into tests: every exercise ships a reference solution and, optionally, a `wrongExample`. The validator (`npm run validate:content`) runs both through the real sandbox, in a headless browser through Playwright, and fails the build if the solution fails or the wrong example passes.

That gives every exercise a positive and a negative test case. The negative case is the one people skip and the one that matters most: a check that passes every input tells learners they are right when they are not. The validator also replays each project step's `filesAfter` against that step's tasks, which catches drift when someone edits step 7 and forgets step 8.

Running the validator in the same sandbox learners use is a strategy decision. A faster validator in Node would pass content that breaks in the browser. The slower, truer environment wins because the validator's whole value is agreement with what learners see.

## Coverage is a floor, not a goal

The spec sets a target: at least 85% of lines covered in `lib/runner`, `lib/checker`, `lib/tracer` and `lib/progress`. Those four folders were chosen because they hold the logic with the widest blast radius and because they are mostly pure, so high coverage is cheap there.

Coverage tells you which lines ran during tests. It does not tell you whether anything checked the result. A test that calls `mergeProgress(a, b)` and asserts nothing gets full coverage of the merge and catches nothing. Use coverage as a floor and a map:

- As a **floor**, it stops a pull request from adding a large untested branch to a critical module.
- As a **map**, the uncovered lines show you error paths nobody thought about.

Do not chase the number; teams that do get tests written to touch lines, not to catch bugs. Branch coverage is more useful than line coverage because it shows the `else` you never took. For a sharper question, mutation testing tools deliberately break your code (flip a `<` to `<=`, delete a line) and report which changes no test noticed. Running one against `lib/progress/` once is an eye-opening exercise.

## Flaky tests and how Hoist avoids them

A flaky test passes and fails on the same code. Flaky tests are expensive because they train people to rerun and ignore failures, and then a real failure gets ignored too. Common causes:

| Cause | Example | Hoist's answer |
|---|---|---|
| Time | A streak test written at 23:59 that fails after midnight | Pass "now" and the time zone as arguments; use a fake clock |
| Randomness | Dice race output differs per run | Seed `Math.random` (the `seed` field on exercises) during checks |
| Ordering and shared state | Test B passes only if test A ran first and left data in IndexedDB | A fresh store per test; a fresh Playwright context per test |
| Network | A test that calls a real API | The sandbox's mock `fetch` serves lesson fixtures; tests never touch the network |
| Waiting | `await page.waitForTimeout(500)` before an assertion | Playwright's auto-waiting assertions that retry until true or time out |

The spec requires seeding `Math.random` and faking the clock during checks so results are repeatable, and the same rule applies to Hoist's own tests. The live preview's 400 ms debounce, for example, is exact under a fake clock:

*Illustrative sketch, not code from the repository.*

```ts
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { debounce } from "./debounce";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("runs the live preview once, 400 ms after the last edit", () => {
  const run = vi.fn();
  const schedule = debounce(run, 400);
  schedule("a");
  schedule("ab");
  schedule("abc");
  vi.advanceTimersByTime(399);
  expect(run).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(run).toHaveBeenCalledTimes(1);
  expect(run).toHaveBeenCalledWith("abc");
});
```

For logic that reads "now" rather than scheduling timers, such as streaks, pass the time in as an argument instead. A fake clock patches over a hidden input; an argument removes it.

When a flaky test appears anyway, quarantine it with a named owner and a short deadline, then fix the cause. Hoist's acceptance criteria allow no skipped tests, so quarantine is a short holding pen, not a home. Never make automatic retries permanent; they hide real races, which are exactly the bugs Hoist's sync code is prone to.

## Test data and fixtures

Good test data is small, local and obvious. Prefer builder functions with sensible defaults over a large shared fixture file:

*Illustrative sketch, not code from the repository.*

```ts
import type { Completion } from "@/lib/progress/types";

export function makeCompletion(overrides: Partial<Completion> = {}): Completion {
  return {
    itemType: "task",
    itemId: "constellation-map/step-4/task-1",
    xp: 10,
    solutionRevealed: false,
    completedAt: "2026-10-01T09:00:00Z",
    ...overrides,
  };
}
```

A test then states only what it cares about: `makeCompletion({ xp: 5, solutionRevealed: true })`. A giant shared JSON file couples every test to every other test; change one value and twenty unrelated tests fail.

Hoist's sample lesson and project from milestone 3 are real, validated content, so e2e tests can use them as stable fixtures, and their deliberately broken copies make good negative fixtures for the validator. Make time zones explicit in fixtures: a completion "on 2026-10-01" means nothing until you say where.

## What not to test

Skipping a test is a decision, not laziness, when the test would cost more than the risk it covers.

- **Other people's code.** Do not test that CodeMirror's undo works or that Zod rejects a missing field. Test your use of them: that your schema rejects the content you care about.
- **Implementation details.** The Zustand store's internal shape, which private helper got called, CSS class names. These tests break on every refactor and catch nothing a user would notice.
- **Trivial code and prose.** Type-only modules, constant tables, re-exports, and the wording of lesson paragraphs.
- **Huge snapshots.** A 400-line component snapshot that reviewers approve without reading always passes.

## Choosing a layer for a new bug

When a bug reaches you, write the failing test first, at the lowest layer that can reproduce it. If a learner far ahead of UTC loses their streak at local midnight, a unit test on the streak function with the time zone and "now" as arguments beats an e2e test that fakes the browser's time zone for two days. Then ask whether a higher-level test is also needed to prove the right time zone reaches that function. [TDD and property-based thinking](02-tdd-and-property-thinking.md) builds on this habit, and [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) covers which layers run on every push.

## Key takeaways

- Every test is a cost paid for a specific reduction in risk; decide the risk first, then pick the cheapest layer that really covers it.
- The pyramid and the trophy are the same economic argument with different assumptions; Hoist's sandbox boundary justifies heavier browser-level testing than a typical app.
- Pure logic (checks, merge, XP, streaks, review scheduling) belongs in fast Vitest units; the runner and sandbox security belong in a real browser.
- The content validator is a test suite with a positive and a negative case per exercise, and it runs in the same sandbox learners use on purpose.
- Coverage is a floor and a map, not a target; flakiness comes from time, randomness, shared state, network and waiting, and each has a deterministic fix.

## Try it

Pick one acceptance criterion from section 10 of `SPEC.md`, for example "an infinite loop, a huge console flood and a deep recursion each end with a friendly message and a responsive page". Write a one-page test plan: list each risk inside that criterion, choose a layer for each (unit, integration or e2e), and write the name of every test you would add. Mark which inputs need a fake clock or a seed. Then compare your plan with the loop guard work in [Exercise 4: Write a loop guard AST transform](../07-practice/04-loop-guard-transform.md) and move anything you put in e2e that a unit test could catch.

## Senior signals

- When a bug is reported, they first write a failing test at the lowest layer that reproduces it, and they say why they chose that layer in the pull request.
- They treat a flaky test as a defect with an owner and a deadline, and they fix the source of nondeterminism instead of adding retries.
- They push back on coverage targets for UI components while defending them for pure core modules, and they review tests for whether they would fail if the code were wrong.

---

Next: [TDD and property-based thinking](02-tdd-and-property-thinking.md)
