# Exercise 1: Bisect a regression

> **Level:** 1 Foundation
> **Time:** 1.5 to 3 hours
> **Draws on:** [The debugging method](../01-foundations/02-the-debugging-method.md), [Git mastery](../05-delivery/01-git-mastery.md)
> **Summary:** Find the commit that broke a function with `git bisect run` and a test script.

## Goal

Build a small repository with about 20 commits, hide one breaking change among them, and find it with `git bisect run` and a test script, without reading the history. You will leave with a repeatable way to turn "it used to work" into "this commit broke it" in minutes.

## Background

A regression is a bug in something that used to work. Its most useful property is that there is a known good version and a known bad version, and one commit between them changed the behavior. `git bisect` does a binary search over that range: it checks out the commit halfway between, you say "good" or "bad", and it halves the range again. Twenty commits need about five answers.

`git bisect run` automates the answers with a script. Exit code 0 means good, 125 means "cannot test this commit, skip it", and other codes from 1 to 127 mean bad. The script is the whole skill. A sloppy script gives a confident wrong answer.

Hoist's design calls for a loop guard that makes any loop throw a friendly error once it has run for 3 seconds. At its heart is a tiny function: "has this loop used up its budget?". It is easy to break with an off-by-one, a seconds-versus-milliseconds mix-up or a flipped comparison, and the breakage may not show until a learner's `while (true)` freezes their tab. You will build that function in a scratch repo.

## Constraints

- A fresh directory with `git init`. No Hoist code is needed.
- Test with Node's built-in `node:assert`, so the script needs no install step.
- At least 20 commits. Exactly one introduces the behavior bug. At least one other leaves the code unrunnable (a syntax error fixed in the next commit), so you must handle "skip".
- Make the bug commit look innocent by mixing it with an unrelated change, as real bugs often are.
- Do not read `git log -p` before bisecting. For a true blind test, ask a friend to build the repo.

## Steps

1. Create the function in `budget.mjs`. Keep it pure: the caller passes the clock reading in.

   *Illustrative sketch, not code from the repository.*

   ```js
   // Returns true when a loop that started at startMs has used up its budget.
   export function overBudget(startMs, nowMs, budgetMs = 3000) {
     return nowMs - startMs >= budgetMs;
   }
   ```

2. Write `check.mjs`, which imports the function and uses `assert.strictEqual` on these cases: just under budget, exactly at budget, well over, and a start time in the future (not over). A failed assertion makes Node exit non-zero.

3. Commit both files and tag the commit `good`.

4. Make about 18 more commits. Most are harmless: a rename, a JSDoc comment, a README, a second function. Somewhere in the middle, slip in the bug: change `>=` to `>`, change the default to `3` while adding a comment that says "seconds", or swap the subtraction during a "tidy up". A few commits later, add a syntax error and fix it in the following commit.

5. Write `bisect-test.sh` so it tells three outcomes apart:

   ```sh
   #!/bin/sh
   # 125 = cannot test this commit (skip), 0 = good, 1 = bad
   node --check budget.mjs 2>/dev/null || exit 125
   cp /path/outside/repo/check.mjs ./.bisect-check.mjs
   node ./.bisect-check.mjs >/dev/null 2>&1
   status=$?
   rm -f ./.bisect-check.mjs
   [ "$status" -eq 0 ] && exit 0
   exit 1
   ```

   Keep the master copies of both files outside the repo and copy the check in fresh at every step, so checking out an old commit cannot change the test. The copy sits next to `budget.mjs` so its relative import still resolves. The most common bisecting mistake is that the test you run is not the test you think you are running.

6. Run it:

   ```sh
   git bisect start HEAD good
   git bisect run sh /path/outside/repo/bisect-test.sh
   git bisect log > bisect.log
   git bisect reset
   ```

7. Confirm the result by running the test by hand on the reported commit and on its parent.

8. Write half a page naming the commit, quoting the line that caused the bug, and explaining which check caught it (or which case you had to add).

## Acceptance criteria

- [ ] The repository has at least 20 commits and a tag marking the known good commit.
- [ ] `git bisect run` finishes without manual answers and names exactly one commit.
- [ ] The named commit introduced the behavior bug, confirmed by running the test on it and on its parent.
- [ ] The broken-syntax commit appears as skipped in `bisect.log`, not as bad.
- [ ] The check is copied in fresh from outside the repo at every step, and your note says how.
- [ ] Your note names the faulty line and the check that catches it.

## Stretch goals

- Rewrite the check in TypeScript with Vitest, installing dependencies only when `package.json` changed and exiting 125 if the install fails.
- Make the bug flaky (it appears only when the clock value is odd), then explain why bisecting a flaky test is dangerous and how an injected clock fixes it.
- Use `git bisect terms --term-old=fast --term-new=slow` to bisect a performance regression.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Test script correctness | Exit codes wrong or skip not handled | Good, bad and skip distinguished | Script isolated from the checked-out tree; you can explain every exit path |
| Choice of test cases | Happy path only | Boundary cases present | Cases come from the function's contract, including odd inputs such as a future start time |
| Verification of the result | Output accepted as is | Commit checked against its parent | Also confirmed the bug is the only behavior change in that commit |
| Realism of the history | Bug is obvious | Bug mixed with other changes | Includes an untestable commit and a misleading message |
| Write-up | Missing or vague | Names commit and line | Explains root cause and the preventing test, ready to paste into a pull request |

## Reflection questions

1. Your check passed on the good commit. How do you know it could fail at all?
2. If the regression were in a dependency rather than your code, how would you adapt the bisect?
3. The bug was a one-character change. What habit from [Writing testable code](../03-quality/03-writing-testable-code.md) would make that kind of change visible before merge?
4. When would bisecting be the wrong first move?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
