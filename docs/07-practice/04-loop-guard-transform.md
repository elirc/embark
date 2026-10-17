# Exercise 4: Write a loop guard AST transform

> **Level:** 2 Intermediate
> **Time:** 8 to 12 hours
> **Draws on:** [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md), [Writing testable code](../03-quality/03-writing-testable-code.md)
> **Summary:** Rewrite every loop so it stops with a friendly error after 3 seconds, and prove it changes nothing else.

## Goal

Write a function that parses JavaScript with acorn, inserts a time check into every loop, and prints the result with astring. When a loop has run for 3 seconds, the code throws a friendly error naming the loop's line. Prove it with example tests on tricky syntax and a property test showing terminating programs behave the same after the transform.

## Background

A `while (true) {}` never yields to the event loop, so nothing else on that thread runs: no timers, no message handlers, no rendering. Hoist's host can kill a console-mode worker after 5 seconds, but a learner deserves better than a frozen tab. The spec's answer is a loop guard: an AST transform that makes every loop throw a friendly error after 3 seconds. An AST (abstract syntax tree) is the tree a parser builds from source, such as a `WhileStatement` with a `test` and a `body`. Transforming the tree rather than the text means a string containing the word `while` is never touched.

**This is a usability feature, not a security boundary.** Learner code can defeat it with deep recursion, a long synchronous call inside one iteration, or by shadowing your helper names. The security boundary is the sandbox and the host's hard timeout. Say so in your README.

## Constraints

- TypeScript, Vitest, `acorn`, `acorn-walk`, `astring` and `fast-check` in a scratch project.
- Inject the clock: transformed code calls a function you supply (such as `__hoistClock`), never `Date.now()`.
- Handle `for`, `while`, `do...while`, `for...of`, `for...in`, nested loops, labelled loops with `break label` and `continue label`, and loops whose body has no braces.
- Each loop's budget starts when execution reaches that loop.
- The error is friendly, reports the original line of the loop, and preserves other line numbers as far as is practical.
- Generated names must not collide with learner names. Decide how.

## Steps

1. **Write the target output by hand first.** For example, this input:

   ```js
   outer: for (let i = 0; i < rows; i++) while (busy(i)) step();
   ```

   might become:

   *Illustrative sketch, not code from the repository.*

   ```js
   {
     const __hoistStart1 = __hoistClock();
     outer: for (let i = 0; i < rows; i++) {
       if (__hoistClock() - __hoistStart1 > 3000) throw __hoistLoopTimeout(1);
       {
         const __hoistStart2 = __hoistClock();
         while (busy(i)) {
           if (__hoistClock() - __hoistStart2 > 3000) throw __hoistLoopTimeout(1);
           step();
         }
       }
     }
   }
   ```

   Two decisions are visible. The start time lives in a new block around the loop, because a loop can sit where a declaration is not allowed (the body of an unbraced `if`). And the block goes *outside* the label, because nothing may sit between a label and its loop if `continue outer` is to work.

2. **Write example tests before the transform.** One per syntax case above, plus an empty body, `continue`, a `do...while` whose condition is false at once, a `for...of` over a generator, and a function containing a loop that is called many times.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { describe, expect, it } from "vitest";
   import { guardLoops, LoopTimeoutError } from "./loop-guard";

   function run(source: string, clock: () => number): string[] {
     const logs: string[] = [];
     const fn = new Function("__hoistClock", "__hoistLoopTimeout", "log", guardLoops(source));
     fn(clock, (line: number) => new LoopTimeoutError(line), (s: string) => logs.push(s));
     return logs;
   }

   describe("guardLoops", () => {
     it("stops while(true) once the fake clock passes the budget", () => {
       let now = 0;
       expect(() => run("while (true) {}", () => (now += 250))).toThrow(LoopTimeoutError);
     });
   });
   ```

3. **Implement in two passes.** First walk with `acorn-walk` and collect every loop (and its enclosing `LabeledStatement`, if any). Then mutate; changing a tree while walking it skips or revisits nodes. For each loop, make the body a `BlockStatement`, put the check first, and wrap the loop (or its label) in a block declaring the start time. To replace a node without a parent pointer, copy it, clear the original object, and turn the original into the new block containing the copy.

4. **Parse with locations** (`{ ecmaVersion: "latest", sourceType: "module", locations: true }`) and bake each loop's original line into its `__hoistLoopTimeout(line)` call.

5. **Decide on line drift.** astring reprints the code, so other lines can move. Measure it, then accept it, emit a source map (astring can), or insert text at original positions. Record the choice.

6. **Write the property test.** Generate programs guaranteed to terminate, such as nested `for` loops with small literal bounds whose bodies call `log`. Run each untransformed and transformed (with a clock that never reaches the budget) and assert identical logs.

7. **Name the limits.** List the bypasses you know of and which layer (worker timeout, iframe teardown, engine recursion limit) catches each.

## Acceptance criteria

- [ ] All five loop kinds throw `LoopTimeoutError` under a fake clock, each shown by a test.
- [ ] A test with `continue outer` and `break outer` gives identical output before and after the transform.
- [ ] Unbraced loop bodies, including a loop as the body of an unbraced `if`, are guarded and still parse.
- [ ] Nested loops have independent budgets, and re-entering an inner loop restarts its budget.
- [ ] The error reports the original line of the loop that timed out.
- [ ] A property test over generated terminating programs shows identical output before and after.
- [ ] The README says the guard is not a security boundary and lists at least three bypasses.

## Stretch goals

- Preserve every original line number exactly by inserting text rather than reprinting.
- Check the clock only every N iterations and measure the overhead saved.
- Decide whether `for await...of` needs a guard, given that each iteration yields.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Syntax coverage | Only `while` and `for` | All listed forms | Odd placements (unbraced `if` bodies, labels, arrow function bodies) handled and tested |
| Testability | Real clock | Clock injected | Clock, names and budget injectable; tests fast and deterministic |
| Correctness evidence | A few examples | An example per case | Property test proves equivalence and catches a deliberately planted bug |
| Transform design | Mutates while walking | Collect, then mutate | Documented node-replacement strategy that needs no parent pointers |
| Error experience | Generic error | Friendly, with loop line | Line handling explained and measured |
| Honesty about limits | Not mentioned | Says it is not a security boundary | Concrete bypasses, each with the layer that catches it |

## Reflection questions

1. Using the event loop model, explain why a non-yielding loop also stops timers and message handlers.
2. Did your property test find anything your example tests missed?
3. Would counting iterations instead of milliseconds be better for learners, or easier to test?
4. If a learner names a variable `__hoistClock`, what happens with your design, and what should?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
