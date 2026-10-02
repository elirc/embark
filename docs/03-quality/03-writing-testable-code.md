# Writing testable code

> **Reading time:** 13 minutes
> **Prerequisites:** [Testing strategy and the pyramid](01-testing-strategy.md), [Designing for change](../02-design/01-designing-for-change.md)
> **Summary:** Keep decisions in a pure core, push time, randomness, storage and network to a thin shell, and pass dependencies in, so tests become fast, exact and boring.

## Hard-to-test code is telling you something

When a test is painful to write, the pain is usually a design signal, not a testing problem. You need to fake the clock, stub `localStorage`, intercept `fetch`, and render half the app just to check one rule. That tells you the rule is tangled with things that have nothing to do with it.

Testable code is not a separate style you adopt for tests' sake. It is code where decisions are separated from effects, and where every input a function depends on is visible in its signature. That same code is easier to read, reuse and change, which is why the chapter on [designing for change](../02-design/01-designing-for-change.md) and this one keep arriving at the same advice.

## Pure core, imperative shell

Split your program into two layers.

- **The pure core** makes decisions. It takes plain data in and returns plain data out. It does not read the clock, touch storage, call the network, write to the DOM or log. Given the same inputs it always returns the same output.
- **The imperative shell** does effects. It gathers inputs from the outside world, calls the core, and applies the result: writes to IndexedDB, posts a message, renders.

The core holds most of the logic and gets most of the tests, all fast unit tests. The shell holds very little logic, so a few integration tests are enough to show it is wired correctly.

Hoist's design in `SPEC.md` already leans this way in several places.

### Checks are pure functions over a run result

The spec says each check type is "a pure function over a run result". The runner (shell) executes learner code in a sandbox and collects a `RunResult`: console lines, recorded helper calls, the exported values, a DOM snapshot, any error. The checker (core) only looks at that data.

*Illustrative sketch, not code from the repository.*

```ts
export interface RunResult {
  console: { level: "log" | "warn" | "error"; text: string }[];
  helperCalls: { fn: string; args: unknown[] }[];
  error?: { message: string; line?: number };
}

export interface CheckResult { pass: boolean; message?: string }

export function checkHelperCallCount(
  run: RunResult, fn: string, expected: number, message: string,
): CheckResult {
  const actual = run.helperCalls.filter((c) => c.fn === fn).length;
  return actual === expected ? { pass: true } : { pass: false, message: `${message} (found ${actual})` };
}
```

To test "four `move` calls", you build a `RunResult` literal with four entries and assert. No worker, no iframe, no canvas. Hundreds of such tests run in well under a second.

### Helper libraries record calls

`hoist/pen`, `hoist/grid` and the others are specified to record their calls "so the checker can assert on them". This is a testability decision in disguise. Asserting on canvas pixels is fragile: anti-aliasing, device pixel ratio and animation timing all change the pixels. Asserting on a recorded list of calls (`move(50)`, `turn(90)`, `move(50)`) is exact. The same recording drives the text description that screen reader users hear for canvas previews, so one design choice serves both testing and [accessibility](../04-systems/04-accessibility-as-engineering.md).

### The runner as a pure pipeline plus a thin host

The runner sounds like it is all side effects: workers, iframes, blob URLs, `postMessage`. But most of its decisions are pure if you separate them:

1. **Parse** the learner's files with acorn and report syntax errors with line numbers.
2. **Transform** each file with the loop guard (and, for the visualizer, the tracer).
3. **Plan module linking**: work out the dependency order, detect cycles and missing imports, and decide which specifier in which file maps to which module, including bare names like `hoist/pen`.

Each step takes data and returns data. The output of step 3 can be a plain "linking plan" object: an ordered list of files, each with its rewritten source and a table of specifier replacements written as placeholders. Only the thin host then does the effects: call `URL.createObjectURL` in the planned order, substitute the real blob URLs, create the worker or frame, post the start message, start the 5 second timer.

Now "a two-file import where `b.js` imports `a.js`" is a unit test on the planner in Node, and so is "a circular import gives a clear error". The real browser integration tests stay few: they only prove the host follows the plan.

## Hidden inputs, and how to surface them

A hidden input is anything a function depends on that does not appear in its parameters. Common ones in JavaScript:

| Hidden input | Why it hurts tests | Surface it as |
|---|---|---|
| `Date.now()`, `new Date()` | Results change with the time of day and the machine's time zone | A `now: Date` argument, or a `Clock` object |
| `Math.random()` | Results change every run | A seeded random function argument |
| `localStorage`, IndexedDB | Tests share state and need a browser-like environment | A small storage interface |
| `fetch` | Slow, nondeterministic, needs a network | An API client interface, or `fetch` passed in |
| `window`, `document`, `navigator.onLine` | Ties logic to a browser | Pass the specific value the logic needs |
| Module singletons | One instance shared by every test in the file | A factory function that creates a fresh instance |

A module singleton is an object created once when a module is first imported, such as `export const store = create(...)` or `export const db = new Database("./data/hoist.db")`. Every importer shares it, so one test's leftovers leak into the next. Exporting a factory (`createWorkspaceStore()`) and creating the single app-wide instance at the edge of the app fixes this without changing how the app behaves.

## A before and after refactor

Here is a plausible first draft of Hoist's streak calculation. It works on the author's machine.

*Illustrative sketch, not code from the repository.*

```ts
export function currentStreak(): number {
  const days: string[] = JSON.parse(localStorage.getItem("activity") ?? "[]");
  const d = new Date();
  let streak = 0;
  while (days.includes(d.toISOString().slice(0, 10))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
```

It has three hidden inputs (storage, the clock, the machine's time zone) and two bugs that hide behind them. `toISOString()` gives the UTC date, but `setDate` moves the local date, so for learners far from UTC the two disagree near midnight. And if the learner has not practiced yet today, the streak shows zero even though yesterday's streak is still alive. The spec says streak days are counted in the learner's local time zone, and this code never asks which one that is.

After the refactor, the core takes everything it needs as arguments:

*Illustrative sketch, not code from the repository.*

```ts
export function localDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant); // en-CA formats as YYYY-MM-DD
}

function previousDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function currentStreak(active: ReadonlySet<string>, now: Date, timeZone: string): number {
  let day = localDay(now, timeZone);
  if (!active.has(day)) day = previousDay(day); // today is not over yet
  let streak = 0;
  while (active.has(day)) {
    streak += 1;
    day = previousDay(day);
  }
  return streak;
}
```

And the shell does the effects:

*Illustrative sketch, not code from the repository.*

```ts
const days = await activityRepo.listDays(userId);
const streak = currentStreak(new Set(days), clock.now(), settings.timeZone);
```

Now a test can say "at 00:30 on 2 October in Pacific/Auckland, with activity on 30 September and 1 October, the streak is 2" in one line, with no fake timers and no environment variables. Streak freezes are left out to keep the sketch short; they slot in as another argument (the number of freezes held) and remain pure.

## Inject what is nondeterministic, slow or external

Dependency injection sounds heavyweight. In TypeScript it usually means "pass it as a parameter" or "accept it in a factory". No framework needed.

**Time.** A `Clock` interface with one method, `now(): Date`. Production uses `{ now: () => new Date() }`. Tests use a fixed date or one they can advance.

**Randomness.** Pass a function that returns a number between 0 and 1. Production can use `Math.random`; tests and checks use a seeded generator. The spec already requires seeding `Math.random` inside the sandbox during checks so tasks like the dice race give repeatable output. The same idea applies to Hoist's own code, such as choosing the daily challenge deterministically from the date: make the date an argument and the choice is a pure function.

**Storage.** Guest progress lives in IndexedDB through idb-keyval. Do not let feature code call idb-keyval directly. Put it behind a small repository interface that speaks Hoist's language:

*Illustrative sketch, not code from the repository.*

```ts
export interface CodeStore {
  load(scope: string, scopeId: string): Promise<SavedCode | undefined>;
  save(code: SavedCode): Promise<void>;
}

export function createMemoryCodeStore(): CodeStore {
  const rows = new Map<string, SavedCode>();
  const id = (scope: string, scopeId: string) => `${scope}:${scopeId}`;
  return {
    load: async (scope, scopeId) => rows.get(id(scope, scopeId)),
    save: async (code) => { rows.set(id(code.scope, code.scopeId), code); },
  };
}
```

The real implementation wraps idb-keyval in about the same number of lines. Unit tests for autosave, reset step and merge use the in-memory store. One small integration test runs the idb-keyval version in a real browser, or against an IndexedDB simulation such as the `fake-indexeddb` package, to prove the adapter round-trips data.

**Network.** The sync client takes `fetch` (or a typed API client) as a dependency. Tests for the offline queue pass a fake that can be told to fail, succeed, or hang, which is how you test "replays in order after reconnecting" without a server. The [offline and resilience](../04-systems/05-offline-and-resilience.md) chapter shows why those cases matter.

**Email.** The spec puts password reset delivery behind a `Mailer` interface, with a development implementation that logs the reset link to the server console. That is the same pattern at the service level. Tests use a third implementation that records messages in an array, so a test can read the link and follow it.

Do not inject everything. A pure helper like `addDays` does not need to be swappable. Inject things that are nondeterministic, slow, or owned by someone else.

## Test doubles: prefer fakes

A test double is anything that stands in for a real dependency in a test. The names get mixed up, so here are the working definitions:

| Double | What it is | Hoist example |
|---|---|---|
| Dummy | Passed but never used | A `Mailer` in a test that never sends mail |
| Stub | Returns canned answers | A `Clock` that always returns 1 October, 09:00 |
| Spy | Records how it was called | A `vi.fn()` passed as the preview's run callback |
| Mock | Pre-programmed with expected calls and fails if they do not happen | "Expect `save` to be called once with these arguments" |
| Fake | A working, simplified implementation | The in-memory `CodeStore`; the recording `Mailer` |

Prefer fakes. A fake lets your test check outcomes ("after reset, loading the step's code returns the starting files") instead of interactions ("`save` was called with X"). Outcome tests survive refactors; interaction tests break when you batch two saves into one, even though nothing a user sees has changed. Use mocks sparingly, for cases where the interaction is the behavior, such as "the host must post exactly one start message to the sandbox".

## Do not mock what you do not own

If you mock idb-keyval, `fetch` or CodeMirror directly, your test encodes your guess about how that library behaves. When the guess is wrong, or the library changes in an upgrade, the tests keep passing and production breaks. Instead:

1. Wrap the third-party API in a small interface you own, shaped for your needs (`CodeStore`, `ApiClient`, an `EditorHandle` with the few operations the workspace uses).
2. Fake your interface in unit tests.
3. Test the thin adapter against the real library in an integration test.

This also makes upgrades cheaper, which the [dependency management](../05-delivery/03-dependency-management.md) chapter returns to, because a library change touches one adapter instead of fifty call sites.

## Errors are outputs too

A function that can fail should make failure visible in its return type or in a documented thrown error type, so tests can assert on it as easily as on success. The runner's timeout, a syntax error with a mapped line, a sync response that fails Zod validation: each should be a value a test can build and inspect. [Error handling as design](../02-design/05-error-handling-as-design.md) goes deeper, and the error explanation engine in [Exercise 2](../07-practice/02-error-explanation-engine.md) is a good example of a pure function from an error to a learner-friendly explanation.

## Key takeaways

- Pain while writing a test is usually a design signal that decisions and effects are tangled.
- Keep a pure core that takes data and returns data, and a thin shell that does I/O; most tests then target the core.
- Surface hidden inputs (clock, randomness, time zone, storage, network, module singletons) as parameters or factory arguments.
- Prefer fakes that check outcomes over mocks that check interactions; record helper calls rather than inspecting pixels.
- Wrap third-party APIs in small interfaces you own, fake those in unit tests, and test the thin adapter against the real library once.

## Try it

Take the error explanation engine from [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md) and design it as a pure core. Write the signature first: what goes in (the error name, message, mapped line, perhaps a snippet of the source) and what comes out (title, plain explanation, likely cause, line to highlight). List every hidden input your first instinct would have reached for, such as reading the editor's current content from a store, and turn each into an argument. Then write five unit tests from the spec's list of common errors before writing the implementation.

## Senior signals

- In review, they point at a `Date.now()`, `Math.random()` or direct storage call inside decision logic and suggest moving it to the caller, with a one-line reason.
- They split an effect-heavy module such as a runner or sync client into a pure planning step and a thin executor before adding features to it.
- They wrap third-party libraries behind small owned interfaces and keep one integration test per adapter, so upgrades touch one file.

---

Next: [Refactoring safely](04-refactoring-safely.md)
