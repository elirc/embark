# TDD and property-based thinking

> **Reading time:** 14 minutes
> **Prerequisites:** [Testing strategy and the pyramid](01-testing-strategy.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md)
> **Summary:** Use test-driven development to grow small, correct rules one example at a time, then switch from examples to invariants with property-based tests for logic like Hoist's guest merge.

## Two ideas that work well together

Test-driven development (TDD) is a way of working: you write a small failing test, make it pass with the simplest code you can, then clean up. Property-based testing is a way of thinking about correctness: instead of listing examples, you state rules that must hold for every input, and a library generates hundreds of inputs to try to break them.

TDD is good at discovering a design one step at a time. Property thinking is good at finding the cases you did not think of. A senior engineer uses both, and knows when neither is the right first move.

## The red, green, refactor loop

The loop has three beats.

1. **Red.** Write one test for one small behavior you want. Run it and watch it fail. The failure proves the test can fail, which is more valuable than it sounds; a test that has never failed may not be testing anything.
2. **Green.** Write the least code that makes it pass. Hard-coding a return value is allowed. You are not being lazy; you are refusing to write code that no test demands.
3. **Refactor.** With all tests green, improve the names and structure. Behavior does not change, so the tests stay green.

Then repeat with the next behavior. Each loop takes minutes, not hours.

## A worked example: Hoist's review scheduler

The spec describes spaced review with five boxes at 1, 3, 7, 14 and 30 days. A correct answer moves a card up one box; a wrong answer returns it to the first box. The `review_cards` table stores `box`, `due_on` and `last_result`. Let us test-drive the function that computes a card's next state.

One design choice first: dates are calendar days, stored as `YYYY-MM-DD` strings, and "today" is passed in as an argument. That keeps the function pure, with no clock or time zone hidden inside. Converting "now" into the learner's local calendar day is a separate job for the caller.

### Iteration 1: a correct answer from box 1

Red. The smallest interesting behavior:

*Illustrative sketch, not code from the repository.*

```ts
import { it, expect } from "vitest";
import { nextReview } from "./review";

it("moves a correct card from box 1 to box 2, due in 3 days", () => {
  const card = { box: 1, dueOn: "2026-10-01" } as const;
  expect(nextReview(card, "correct", "2026-10-01")).toEqual({ box: 2, dueOn: "2026-10-04" });
});
```

Green. The simplest code that passes, plus a date helper you will clearly need:

*Illustrative sketch, not code from the repository.*

```ts
export type Box = 1 | 2 | 3 | 4 | 5;
export interface Card { box: Box; dueOn: string }

export function addDays(isoDay: string, days: number): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nextReview(card: Card, result: "correct" | "wrong", today: string): Card {
  return { box: 2, dueOn: addDays(today, 3) };
}
```

Yes, `box: 2` is hard-coded. The next test will force it to become real. Doing date math in UTC on calendar strings is deliberate: it avoids daylight-saving shifts that would make "add one day" occasionally add 23 or 25 hours.

### Iteration 2: a wrong answer resets to box 1

Red:

*Illustrative sketch, not code from the repository.*

```ts
it("returns a wrong card to box 1, due tomorrow", () => {
  const card = { box: 4, dueOn: "2026-10-01" } as const;
  expect(nextReview(card, "wrong", "2026-10-01")).toEqual({ box: 1, dueOn: "2026-10-02" });
});
```

Green. Now both outcomes need real logic, but you still only handle what tests ask for:

*Illustrative sketch, not code from the repository.*

```ts
export function nextReview(card: Card, result: "correct" | "wrong", today: string): Card {
  if (result === "wrong") return { box: 1, dueOn: addDays(today, 1) };
  return { box: 2, dueOn: addDays(today, 3) };
}
```

### Iteration 3: moving up from any box, and the top box

Red. Add two tests at once because they describe one rule: a correct answer from box 2 lands in box 3 due in 7 days, and a correct answer from box 5 stays in box 5, due in 30 days. The second test is the edge case that example-driven work often misses; writing it now, while the rule is fresh, is cheap.

Green, then refactor. Once three intervals appear, a lookup table is clearer than a growing chain of `if` statements:

*Illustrative sketch, not code from the repository.*

```ts
const INTERVAL_DAYS: Record<Box, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };

function promote(box: Box): Box {
  return box === 5 ? 5 : ((box + 1) as Box);
}

export function nextReview(card: Card, result: "correct" | "wrong", today: string): Card {
  const box = result === "wrong" ? 1 : promote(card.box);
  return { box, dueOn: addDays(today, INTERVAL_DAYS[box]) };
}
```

All four tests stay green through the refactor. The table now reads like the spec, which is a good sign.

### Iteration 4: a test for the date helper

The month boundary and the year boundary are where hand-written date math goes wrong. Add a small table-driven test for `addDays`: `2026-10-31` plus 1 is `2026-11-01`; `2026-12-20` plus 14 is `2027-01-03`; `2028-02-28` plus 1 is `2028-02-29` (a leap year). These are examples, and they are fine examples. But notice the pull you now feel: "what about every other date?" That pull is where property thinking starts.

## From examples to properties

An example test pins one point: for this input, expect that output. A property states a rule over a whole space of inputs: for any card and any result, the new box is between 1 and 5. A property-based testing library generates many random inputs, checks the rule on each, and when one fails, shrinks it. Shrinking means the library keeps simplifying the failing input (shorter arrays, smaller numbers, shorter strings) until it finds a minimal case that still fails. You get a counterexample you can read, not a 200-element array.

For the scheduler, useful properties are:

- The new box is always in 1 to 5.
- A wrong answer always produces box 1, whatever the starting box.
- The due date is always strictly after today.
- `addDays(addDays(d, a), b)` equals `addDays(d, a + b)` for non-negative `a` and `b`.

None of these name a specific date. Together they cover far more ground than four examples.

## Properties for the guest-to-account merge

The merge is where property thinking pays off most in Hoist. On sign-up or log-in, guest progress from IndexedDB merges into the account: union of completions, highest XP per item, most recently edited code per file. The data shapes are described in [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) and the sync model in [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md).

Writing examples for a merge is tiring and leaky. There are too many combinations: overlapping items, disjoint items, same file edited on both sides, one side empty. Instead, state what must always be true:

| Property | In plain words |
|---|---|
| Idempotent | Merging the same data twice changes nothing: `merge(a, a)` equals `a`, and `merge(merge(a, b), b)` equals `merge(a, b)`. This matters because the offline queue may replay. |
| Commutative where expected | For completions and XP, `merge(a, b)` equals `merge(b, a)`. Order of arrival should not matter. |
| Never loses a completion | Every completion key in `a` or in `b` appears in the result. |
| XP never decreases | For each item, the result's XP equals the larger of the two inputs; total XP is never below either input's total. |
| Code is the most recent | For each file, the result holds the version with the latest `updated_at`. |

Writing the table already finds a design question. Is the code rule commutative? Only if ties are handled. If both sides edited `main.js` with the same `updated_at` value, "most recent" does not pick one, and `merge(a, b)` may differ from `merge(b, a)`. You need a deterministic tie-breaker, such as comparing the file contents or a device id. A property test would find this on its own within seconds, because a generator happily produces equal timestamps.

## Writing a property test with fast-check

fast-check is a property-based testing library for JavaScript and TypeScript, and it works inside Vitest without extra setup. You describe inputs with arbitraries (generators), then assert a property:

*Illustrative sketch, not code from the repository.*

```ts
import { it, expect } from "vitest";
import fc from "fast-check";
import { mergeProgress } from "@/lib/progress/merge";

const key = (c: { itemType: string; itemId: string }) => `${c.itemType}:${c.itemId}`;
const completion = fc.record({
  itemType: fc.constantFrom("task", "lesson", "project", "challenge"),
  itemId: fc.string({ minLength: 1, maxLength: 3 }),
  xp: fc.integer({ min: 0, max: 200 }),
});
const progress = fc.record({
  completions: fc.uniqueArray(completion, { selector: key, maxLength: 15 }),
});

it("never loses a completion and never lowers XP", () => {
  fc.assert(
    fc.property(progress, progress, (a, b) => {
      const merged = new Map(mergeProgress(a, b).completions.map((c) => [key(c), c.xp]));
      for (const c of [...a.completions, ...b.completions]) {
        expect(merged.get(key(c))).toBeGreaterThanOrEqual(c.xp);
      }
    }),
  );
});
```

A few details make this work well:

- **Short item ids** (`maxLength: 3`) make collisions between `a` and `b` common. If ids were long random strings, the two sides would almost never share an item and the interesting code path would rarely run.
- **`uniqueArray` with a selector** matches the real constraint: the `completions` table is unique on user, type and item, so a single store never holds two rows for one key.
- **Only the fields the property needs** are generated. The sketch assumes a merge that accepts this slimmed shape; against the real store types you would add the remaining completion fields and the saved-code map to the generator.
- **`expect` inside the property** is fine; fast-check treats a thrown error as a failure. When it fails, it reports the shrunk counterexample plus a seed and path you can pass back to `fc.assert` to replay the exact run.

Idempotence and commutativity follow the same pattern. Compare results through a small `canonical` helper that sorts completions by key, so the test does not depend on array order, which is not part of the contract.

You can practice exactly this in [Exercise 8: Design the guest merge and property-test it](../07-practice/08-guest-merge-property-tests.md).

## Properties for the loop guard

The loop guard rewrites learner code so that any loop running past 3 seconds throws a friendly error. Its central promise is: for a program that terminates normally, the guarded version behaves the same as the original. That is a property, and it is the one that matters most, because a guard that changes the meaning of correct code would make correct learners fail their checks.

You cannot generate arbitrary JavaScript programs easily, but you do not need to. Generate inputs to a small set of program templates that stress the transform: `for`, `while`, `do...while`, `for...of` and `for...in` loops with generated bounds and steps; nested loops; `break` and `continue`, including labelled ones; a loop body that is a single statement without braces; a loop inside an arrow function with an expression body. For each generated program, run the original and the guarded version and assert that console output and final values match. A template where the body has no braces is exactly where a naive transform inserts the guard in the wrong place, and generated bounds of zero catch guards that accidentally run the body once.

Add one property in the other direction too: for any generated loop that never ends, the guarded version throws the friendly error once the injected clock passes 3 seconds. You can build the transform itself in [Exercise 4: Write a loop guard AST transform](../07-practice/04-loop-guard-transform.md).

## Round-trip properties

Any pair of functions where one undoes the other gives you a free property: `decode(encode(x))` equals `x`. Hoist's playground shares code by compressing files into the URL fragment, so:

*Illustrative sketch, not code from the repository.*

```ts
import { it, expect } from "vitest";
import fc from "fast-check";
import { encodeShare, decodeShare } from "@/lib/playground/share";

it("share links reproduce any set of files", () => {
  const files = fc.dictionary(fc.string({ minLength: 1 }), fc.string());
  fc.assert(
    fc.property(files, (f) => {
      expect(decodeShare(encodeShare(f))).toEqual(f);
    }),
  );
});
```

Round-trip tests catch the bugs that matter for share links: characters that are not safe in a URL fragment, characters outside the Basic Multilingual Plane being split, empty files disappearing, file names with slashes. Configure the string arbitraries to produce the full range of Unicode; the default range is narrower than what learners will paste. The same idea applies to the `postMessage` protocol (serialize then validate gives back the same message) and to content loading.

## When TDD helps, and when to spike first

TDD works best when you know what "correct" means and the code is mostly logic: the scheduler, streak math, XP rules, the merge, each check type in `lib/checker/`, the error explanation engine. In those areas the tests are cheap and they double as the specification.

TDD helps less when you do not yet know what is possible. Some Hoist questions are like that:

- Does rewriting import specifiers to blob URLs work for every browser you support, and in what order must the blobs be created?
- How does CodeMirror 6 behave when a read-only range sits at the end of a file and the learner presses Enter?
- How quickly does a terminated worker actually stop, and what messages can still arrive after `terminate()`?

For these, spike first. A spike is short, throwaway code written only to learn. Give it a time box, keep notes, and then delete it. Write the real version afterward, test-first where you can, or write characterization tests right after if the design is still settling. The danger is not the spike; it is the spike that quietly becomes production code without tests. [Refactoring safely](04-refactoring-safely.md) covers how to add a safety net to code like that.

A good rule: test-drive the parts whose correctness you can describe in a sentence, and spike the parts whose feasibility you cannot.

## Key takeaways

- Red, green, refactor works because each step is small; a test you have watched fail is a test you can trust.
- Passing dates, time zones and "now" as arguments is what makes TDD on time-based rules like review scheduling and streaks quick and exact.
- Properties describe rules over all inputs; the guest merge should be checked for idempotence, commutativity where expected, no lost completions, non-decreasing XP and most-recent code.
- Writing properties down exposes design gaps before any code runs, such as the need for a tie-breaker when two edits share a timestamp.
- Spike when feasibility is unknown, then throw the spike away and write the real code with tests.

## Try it

Test-drive Hoist's streak calculator with streak freezes. Rules from the spec: a day counts when the learner completes at least one task, exercise or review card in their local time zone; each 7-day streak earns one freeze, to a maximum of two. Start with a pure function that takes a set of active calendar days, today's local date, and the number of freezes held. Write one failing test at a time: a single active day, a gap of one day, a gap covered by a freeze, earning a freeze at day 7, never holding more than two. Then add two fast-check properties: the streak never exceeds the number of days in the input range, and adding an active day never shortens the streak. Finish with the merge version in [Exercise 8: Design the guest merge and property-test it](../07-practice/08-guest-merge-property-tests.md).

## Senior signals

- They write the edge-case test (top box, empty input, equal timestamps) in the same sitting as the happy path, not after a bug report.
- They describe merge, sync and serialization code in terms of invariants in design discussions and back each invariant with a property test.
- They say openly when they are spiking, time-box it, and delete the spike instead of shipping it.

---

Next: [Writing testable code](03-writing-testable-code.md)
