# Exercise 8: Design the guest merge and property-test it

> **Level:** 3 Advanced
> **Time:** 6 to 10 hours
> **Draws on:** [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md)
> **Summary:** Specify the merge rules and prove their invariants with generated inputs.

## Goal

Write the function that merges a guest's on-device progress into an account at sign-up or log-in. Decide the rules the spec leaves open, write them down, and prove them with property-based tests in fast-check, including a written explanation wherever a property you might expect does not hold.

## Background

Hoist is local-first. A guest's progress and code live in IndexedDB under a local user id, in the same shapes as the server tables. On sign-up or log-in, the spec says they merge: union of completions, highest XP per item, most recently edited code per file.

That sentence leaves gaps. `completions` also carries `solution_revealed`; `review_cards` carries `box`, `due_on` and `last_result`; the spec says nothing about either. And "most recent per file" meets a `saved_code` table with one `updated_at` per scope (a whole project), not per file. Gaps like these are normal. Finding them, deciding, and recording the decision is senior work.

Example tests are weak here, because you only test cases you already thought of. Property-based testing states rules that must hold for *all* inputs ("merging never loses a completion") and lets a library generate hundreds of inputs looking for a counterexample, which it then shrinks to a minimal case.

## Constraints

- TypeScript, Vitest and fast-check in a scratch project. The merge is a pure function: no IndexedDB, network or clock.
- Model at least completions, saved files and review cards.
- Rules first, as a one-page design note (the [design doc template](../templates/design-doc.md) helps); code second.
- Every invented rule (`solution_revealed`, review cards, ties, the timestamp gap) has a written reason.
- Properties describe the rules. Never reimplement `merge` inside a test to compute the expected answer.

## Steps

1. **Define the shapes.**

   *Illustrative sketch, not code from the repository.*

   ```ts
   export type ItemType = "task" | "lesson" | "project" | "challenge";

   export interface Completion {
     itemType: ItemType;
     itemId: string;
     xp: number;
     solutionRevealed: boolean;
     completedAt: number; // ms since epoch, from the recording device's clock
   }
   export interface SavedFile { scopeId: string; path: string; content: string; updatedAt: number }
   export interface ReviewCard { cardId: string; box: 1 | 2 | 3 | 4 | 5; dueOn: string; lastResult: "right" | "wrong" }
   export interface Progress { completions: Completion[]; files: SavedFile[]; cards: ReviewCard[] }

   export declare function merge(account: Progress, guest: Progress): Progress;
   ```

   `SavedFile` has a per-file timestamp. If you keep the spec's per-scope `updated_at`, explain how "most recent per file" is honored.

2. **Decide the open rules.**
   - **`solution_revealed`.** "True if either side is true", or "take it from the record that supplied the XP"? Revealing halves XP, so "highest XP" plus "either is true" can yield full XP with a revealed solution. Which invariant do you protect?
   - **Review cards on both sides.** Lower box (more review)? Later due date? Say what the learner experiences.
   - **Ties.** Equal `updatedAt` with different content; equal XP with different `solutionRevealed`. Rules that depend on argument order matter in step 5.
   - **Clocks.** Guest and server timestamps come from different clocks. Is "most recent" trustworthy, and is anything better worth the cost here?

3. **Write generators** that respect each side's unique keys, as a real store would.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import fc from "fast-check";

   const key = (c: Completion): string => `${c.itemType}:${c.itemId}`;

   const completion: fc.Arbitrary<Completion> = fc.record({
     itemType: fc.constantFrom<ItemType>("task", "lesson", "project", "challenge"),
     itemId: fc.constantFrom("a", "b", "c", "d"),
     xp: fc.integer({ min: 0, max: 200 }),
     solutionRevealed: fc.boolean(),
     completedAt: fc.integer({ min: 0, max: 2_000_000_000_000 }),
   });

   export const completions = fc.uniqueArray(completion, { selector: key, maxLength: 10 });
   ```

   Four item ids make collisions between sides common, which is where the bugs live.

4. **Write the properties.**
   - **No lost completions:** every key in either input is in the output.
   - **Monotone XP:** each output XP is at least each input's XP for that key.
   - **Idempotence:** `merge(a, a)` equals `a` (order normalized) and `merge(merge(a, b), b)` equals `merge(a, b)`, since a retried merge must change nothing.
   - **Unique keys** in the output.
   - **Your invariants**, such as "if `solutionRevealed`, XP is at most half the base value".

5. **Test commutativity, and explain where it fails.** `merge(a, b)` should equal `merge(b, a)` for completions with a deterministic tie-break. It may deliberately fail for files or cards if your rules prefer the account side. Where it should hold, write a property. Where it should not, write a test showing the asymmetry and a paragraph explaining why that is right.

6. **Plant three bugs** (drop the guest side on ties, take minimum XP, skip deduplication) and confirm a property catches each and shrinks it to a readable case.

## Acceptance criteria

- [ ] Written rules cover completions, XP, `solution_revealed`, files, review cards, ties and clock trust, each with a reason.
- [ ] The merge is a pure function with no I/O.
- [ ] Generators respect unique keys per side and produce frequent cross-side collisions.
- [ ] Properties for no lost completions, monotone XP, idempotence and unique keys pass.
- [ ] Commutativity is tested where it should hold; every exception has a test and a written explanation.
- [ ] Each planted bug is caught, and its shrunk counterexample is recorded.
- [ ] The design note resolves the per-file versus per-scope timestamp gap.

## Stretch goals

- Add `activity_days` and decide how streak days merge across time zones.
- Run the same generators through a Playwright test that writes real IndexedDB data, signs up, and compares server state with the pure function's output.
- Record the rules as an ADR using the [ADR template](../templates/adr.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Finding the gaps | Only the spec sentence | Notices `solution_revealed` and cards | Also finds the timestamp-granularity and clock-trust issues |
| Rule quality | Arbitrary | Each rule has a reason | Rules protect named invariants; learner-visible effects described |
| Generators | Collision-free | Respect unique keys | Tuned for collisions, edge values and ties, with reasons |
| Properties | Restate the code | Cover the core rules | Read as a specification, including idempotence and commutativity |
| Asymmetry | Hidden | Tested | Tested and explained so a product manager could follow it |
| Planted bugs | Not tried | Caught | Caught with recorded, explained minimal cases |

## Reflection questions

1. Which rule was hardest, and who besides an engineer should decide it? (See [Working with product and design](../06-people/07-working-with-product-and-design.md).)
2. Did a failing property ever teach you something about your rules rather than your code?
3. Describe a real sequence of events in which the sign-up merge runs twice.
4. What would change if two offline devices could be signed in to the same account at once?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
