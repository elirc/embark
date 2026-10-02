# Refactoring safely

> **Reading time:** 12 minutes
> **Prerequisites:** [Writing testable code](03-writing-testable-code.md), [Git mastery](../05-delivery/01-git-mastery.md)
> **Summary:** Change the structure of code without changing what it does, by building a safety net first, moving in small green steps, and keeping structural commits separate from behavior commits.

## What refactoring is, and what it is not

Refactoring is a change to the structure of code that does not change its observable behavior. Same inputs, same outputs, same side effects; different shape inside. The goal is to make the next change easier: to add a feature, fix a bug, or simply let the next reader understand the code.

That definition rules a lot out. "I refactored the checker and fixed the whitespace bug" is two changes, not one. "I refactored the sync code to batch requests" changes behavior on the network, so it is a behavior change that happens to involve restructuring. Being strict about the word matters, because a pure refactor has a property nothing else has: if any test changes its result, you know you made a mistake.

The ideas here have a long history. Martin Fowler's *Refactoring* gave the field a shared catalogue of named moves, and Kent Beck's *Tidy First?* argues for small structural tidyings separated from behavior changes. You do not need either book to follow this chapter, but both are worth reading later.

## Safety net first

You cannot know whether behavior stayed the same unless something records what the behavior was. Before touching structure, check what protects you.

If the code already has good tests, run them, make sure they pass, and make sure they would fail if the behavior changed. A quick way to check: break the code on purpose in the area you are about to touch and confirm a test goes red.

If the code has weak tests or none, write characterization tests first. A characterization test records what the code does today, right or wrong, so you can tell if a refactor changes it. The idea and the name come from Michael Feathers's *Working Effectively with Legacy Code*. The method is simple:

1. Call the code with an input.
2. Write an assertion you know is wrong, such as `expect(result).toEqual("?")`.
3. Run it and read the actual value from the failure.
4. Paste that value into the assertion.

You are not judging correctness yet. If you notice a value that looks like a bug, write it down and leave the test asserting the current behavior. Fix the bug later, in its own change, with its own test.

### A golden master for the runner

Some code produces output too large to assert piece by piece. Hoist's runner is a good example: for a given set of files and a mode, it streams console lines, errors with mapped line numbers, recorded helper calls and timing messages. A golden master (also called snapshot or approval testing) records the full output for a large set of inputs and compares future runs against it.

Hoist has an unusually good input corpus already: every reference solution, every `wrongExample`, every project step's `filesAfter`, and every runnable example in the content. Run each through the runner, normalize the parts that vary (timestamps, blob URLs, durations), and store the results as approved files. Any refactor of `lib/runner/` that changes one of hundreds of recorded outputs fails loudly, and the diff shows exactly which program behaved differently.

Two rules keep a golden master honest. Normalize only what genuinely varies, never what you would like to ignore. And treat an update to the approved files as a behavior change that needs review, not as housekeeping.

## Small steps, each green, each committed

The core discipline is boring and it works:

1. Make one small structural change.
2. Run the tests. If anything is red, undo rather than debug, then take a smaller step.
3. Commit with a message that says what moved, such as "Extract formatCheckMessage from runOutputCheck".
4. Repeat.

Small steps keep the distance between "last known good" and "now" tiny, so when something breaks you know which change did it. Frequent commits make undo cheap. [Git mastery](../05-delivery/01-git-mastery.md) covers how to shape these commits into a reviewable history afterward.

Your editor's automated refactorings (rename symbol, extract function, move to file) are safer than hand edits because the TypeScript language service updates every reference. Use them whenever they fit.

## A catalogue of everyday moves

These are the moves you will use most, in plain words.

**Extract function.** Pull a block of code into a named function. Use it when a comment explains what a block does; the function name can replace the comment. In a long `output` check, the whitespace and case normalization is a natural extraction.

**Inline.** The reverse: replace a call with the function's body when the function adds a name but no meaning. Inlining is often a first step toward a better extraction.

**Rename.** Change a name so it says what the thing is. A variable called `data` in the sync client that actually holds pending events becomes `pendingEvents`. Renames are the cheapest high-value refactor there is.

**Introduce parameter object.** When several parameters always travel together, group them. If the runner's entry point grows to `run(files, mode, seed, fixtures, timeoutMs, helpers)`, a `RunRequest` object with those fields is easier to extend, easier to validate with one Zod schema, and maps directly onto the message the host sends to the sandbox.

**Replace conditional with polymorphism or a lookup table.** A long `switch` that picks behavior by type is easy to start and hard to grow. For the checker, nine check types in one switch means one ever-growing function. A registry keyed by check type is easier to extend and to test:

*Illustrative sketch, not code from the repository.*

```ts
import type { Check, CheckResult, RunResult } from "./types";
import { checkOutput, checkValue, checkCall, checkHelperCalls, checkDom,
  checkStructure, checkNoHardcode, checkTests, checkCustom } from "./checks";

type Registry = {
  [K in Check["type"]]: (check: Extract<Check, { type: K }>, run: RunResult) => CheckResult;
};

const registry: Registry = {
  output: checkOutput, value: checkValue, call: checkCall,
  helperCalls: checkHelperCalls, dom: checkDom, structure: checkStructure,
  noHardcode: checkNoHardcode, tests: checkTests, custom: checkCustom,
};

export function runCheck(check: Check, run: RunResult): CheckResult {
  // Safe: Registry ties each key to the matching variant of Check.
  const fn = registry[check.type] as (c: Check, r: RunResult) => CheckResult;
  return fn(check, run);
}
```

The mapped `Registry` type is the real win. When someone adds a tenth check type to the Zod schema, TypeScript refuses to compile until the registry has an entry for it. The spec's handover requirement includes documenting how to add a check type; with a registry, the answer is "write a pure function and add one line".

**Split phase.** When one function does two different jobs in sequence, split it into two functions with a data structure between them. The runner preparing code and the runner executing code are two phases; separating them gives you the pure linking plan described in [Writing testable code](03-writing-testable-code.md).

**Move function.** Put code next to the data it uses most. If the dashboard computes "cards due today" by reaching into review card internals, move that function into `lib/progress/` and call it from the dashboard.

## Separate refactor commits from behavior commits

Never mix a structural change and a behavior change in one commit. A reviewer reading a diff that moves 300 lines and also changes one comparison from `<` to `<=` will not see the comparison. A pure move should be reviewable as "nothing changed, tests untouched, all green", which is fast. The behavior change then sits alone in a small diff where it gets real attention.

A good pull request often looks like: two or three tidying commits that make the change easy, followed by one small commit that makes the change. If the tidying is large, ship it as its own pull request first. The [code review](05-code-review.md) chapter explains why reviewers will thank you.

## Wide changes: expand and contract

Some changes cannot happen in one step because many parts depend on the old shape, possibly parts you do not deploy at the same time. Renaming a field in the `postMessage` protocol, changing the `files` JSON shape in `saved_code`, or changing the shape of sync events all fall into this group. Old clients with cached app shells, guest data already in IndexedDB, and queued offline events will still speak the old shape for a while.

Expand and contract (also called parallel change) handles this in three phases:

1. **Expand.** Add the new shape alongside the old. Readers accept both; writers write the new one (or both).
2. **Migrate.** Move every caller and every stored record to the new shape. Watch until nothing uses the old one.
3. **Contract.** Remove support for the old shape.

Each phase is deployable on its own and each can be rolled back. For a versioned message protocol, "expand" usually means the host accepts both version 1 and version 2 messages. [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) covers the versioning side in detail.

## Branch by abstraction

Branch by abstraction is the same idea applied to an implementation instead of a data shape. Suppose you want to replace the module linker, which rewrites specifiers to blob URLs, with an approach based on import maps inside the sandbox. A long-lived branch would drift from main for weeks. Instead:

1. Introduce an interface, `ModuleLinker`, with one method that takes the parsed files and returns a linking plan or an error. Move the current blob URL logic behind it. This is a pure refactor; the golden master proves it.
2. Write the new implementation behind the same interface, on main, unused.
3. Run both implementations over the golden master corpus in tests and compare their observable results.
4. Switch production to the new one, perhaps behind a flag (see [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)).
5. Delete the old implementation once you trust the new one.

At every step main is releasable, and the comparison in step 3 turns "I think the new linker is equivalent" into evidence.

## Hoist's own mirror: "Rescue the script"

Track 9 of Hoist's curriculum includes a guided project called "Rescue the script", in which learners refactor messy code while its tests stay green. Building that project means doing what this chapter describes, twice. The content author must write a messy starting script whose tests characterize it, then a sequence of steps where each `filesAfter` still passes the same tests. The content validator enforces exactly the refactoring rule: every step's `filesAfter` must pass that step's tasks, and the final step must match the solution files. It is a good place to see that the discipline is mechanical enough to automate.

## When not to refactor

Refactoring is not always the right use of time.

- **The code is about to be deleted or replaced.** Tidying it is waste.
- **You do not understand what it does yet.** Read and characterize first. Restructuring code you do not understand is how behavior quietly changes.
- **There is no safety net and no time to build one.** Make the smallest targeted change instead, and note the debt.
- **You are in an incident.** Fix the symptom with the smallest safe change. Refactor afterward, from the postmortem's action items.
- **It is only taste.** If the change makes code different but not easier for the next real change, skip it. "I would have written it another way" is not a reason.
- **It would bury a behavior change in a deadline pull request.** Split it out or postpone it.

A useful test: can you name the upcoming change this refactor makes easier? If yes, do it, right before that change. If no, write a note and move on.

## Key takeaways

- A refactor preserves behavior exactly; if any test result changes, the refactor has a bug.
- Build the safety net first: characterization tests for unclear code, and a golden master over Hoist's content corpus for the runner.
- Work in small steps that are each green and each committed, and undo instead of debugging when a step goes red.
- Keep refactor commits separate from behavior commits so each can be reviewed for what it is.
- For wide changes use expand and contract, and for swapping implementations use branch by abstraction, so main is always releasable.

## Try it

Take a function of 60 lines or more from a codebase you work in, ideally one with a long `switch` or several boolean parameters. First write characterization tests until you can break any line and see a test fail. Then apply three moves from the catalogue (for example extract function, introduce parameter object, replace a switch with a lookup table), committing after each green run. Finally, look at the commit list and check that each commit is a pure structural change a reviewer could approve in a minute. If you want a Hoist-flavored version, try the same exercise on the loop guard you build in [Exercise 4: Write a loop guard AST transform](../07-practice/04-loop-guard-transform.md), once it works.

## Senior signals

- Their pull requests show tidying commits clearly separated from the behavior commit, with messages that make the separation obvious.
- Before a risky structural change, they add characterization or golden-master tests and say in the description what the safety net covers.
- They plan wide changes as expand, migrate, contract, with each phase deployable and reversible on its own, and they decline refactors that do not serve a named upcoming change.

---

Next: [Code review](05-code-review.md)
