# The debugging method

> **Reading time:** 14 minutes
> **Prerequisites:** [Reading an unfamiliar codebase](01-reading-an-unfamiliar-codebase.md)
> **Summary:** Debugging is a loop of reproducing, observing, guessing and testing, and following that loop deliberately is faster than intuition for any bug that survives the first five minutes.

Every engineer can fix the easy bugs. The difference between levels shows up on the bugs that do not yield to the first idea. Juniors tend to keep trying fixes until something works. Seniors switch, early, to a method. The method is not clever. It is the scientific loop, applied with discipline:

1. Reproduce
2. Observe
3. Form a hypothesis
4. Experiment, often by bisecting
5. Confirm the cause
6. Fix
7. Add a regression test
8. Write it down

This chapter walks through each stage and then applies the loop to three bugs that Hoist's design makes likely. They are not bugs in real Hoist code (that code is still being written); they are realistic failures that the runner and checker described in `SPEC.md` invite.

## Reproduce

You cannot fix what you cannot make happen on demand. A reproduction is a sequence of steps that triggers the bug every time, or at a known rate.

Start from the report, then shrink it. A **minimal reproduction** is the smallest input and the fewest steps that still show the bug. Shrinking does two jobs: it makes each experiment faster, and it often reveals the cause on its own, because every piece you remove without losing the bug is a piece that is not involved.

For Hoist, a reproduction is usually a set of learner files, a run mode and an action (preview, Run or Check). A good habit is to save each reproduction as a playground link or a fixture file, so anyone can run it.

If a bug only happens sometimes, that is information too. Intermittent failures usually point at time, ordering, shared state or randomness. Hoist's spec already guards against one source: tasks involving randomness or time seed `Math.random` and fake the clock during checks. Ask what else in the path depends on time.

## Observe before you guess

Look at what is actually happening before you decide what is wrong. Read the full error, not the first line. Read the stack trace (the next chapter, [Reading stack traces and specs](03-reading-stack-traces-and-specs.md), covers this in depth). Look at the inputs and outputs at each boundary in the path.

**Printf or debugger?** Both are observation tools, and each wins in different places.

| Use logging when | Use a debugger when |
|---|---|
| The bug involves timing, where pausing changes behavior | You need to inspect many values at one moment |
| Code runs across threads or frames you cannot easily attach to | You need to step through control flow line by line |
| You want a record of many iterations to compare | You do not yet know which values matter |
| The failure happens in CI, not locally | The code path is short and deterministic |

Hoist complicates this. Learner code runs inside a worker or a sandboxed iframe. Browser DevTools can attach to both, but you need to pick the right context in the console's context menu or the Sources panel. A `debugger` statement in learner code will pause inside the sandbox when DevTools is open, which is a fast way to inspect the transformed code the runner actually executed, instead of the code you think it executed.

## Hypothesize, then experiment

A **hypothesis** is a specific, falsifiable claim about the cause: "the guard reads a start time that was set before this loop began". A vague feeling ("something is wrong with timers") is not a hypothesis, because no experiment can prove it false.

Design each experiment so its outcome changes what you believe. Change **one thing at a time**. If you change two things and the bug disappears, you do not know which change mattered, and you may have hidden the bug rather than fixed it.

### Bisecting

When you do not have a good hypothesis, search. **Bisection** is binary search over anything ordered: you test the midpoint, discard the half that is not involved, and repeat. Each step halves the space, so even large spaces shrink quickly.

- **In code.** Comment out or skip half of the relevant code path. Does the bug remain? Then it is in the other half.
- **In data.** If a lesson with 40 sections fails validation, run the validator on the first 20. A failing input can be halved the same way until you hold the one record or line that triggers it.
- **In time.** If something used to work, `git bisect` searches the commit history for the first bad commit. You mark one known-good and one known-bad commit, and git checks out midpoints for you to test. With a script that exits non-zero on failure, `git bisect run` does it automatically.

```
git bisect start
git bisect bad                 # current commit shows the bug
git bisect good v0.4.0         # this tag did not
git bisect run npx vitest run tests/runner/loop-guard.test.ts
git bisect reset
```

The [Git mastery](../05-delivery/01-git-mastery.md) chapter covers bisect in detail, and [Exercise 1: Bisect a regression](../07-practice/01-bisect-a-regression.md) gives you a planted regression to find.

## Confirm the cause

A fix that makes the symptom disappear is not proof you found the cause. Before you fix, confirm: can you make the bug appear and disappear at will by toggling the suspected cause? If you can explain *why* the cause produces exactly the symptom you saw, including its details (why line 14 and not line 13, why only on Check), you are done. If parts of the symptom remain unexplained, keep going. Unexplained details are often a second bug.

## Fix, test, write it down

Fix the cause, not the symptom. Then write a **regression test**: a test that fails on the old code and passes on the new. Run it against the old code once to prove it fails. A regression test that never failed proves nothing.

Finally, write it down: the symptom, the cause, how you found it and why the fix is right. Put this in the pull request description or the commit message. For bugs that reached users, the same facts feed a postmortem; see [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md).

## Worked example 1: the loop guard fires on a finite loop

**Report.** Learners on the Fractal tree project say a late step sometimes shows "Your loop ran for more than 3 seconds" even though their code finishes. It happens more on slower laptops and with deeper trees.

**Reproduce and shrink.** The full project has recursion, pen calls and several loops. Removing the pen calls keeps the bug. The minimal reproduction is a deep recursion that, every time it reaches a leaf, runs a tiny loop:

*Illustrative sketch, not code from the repository.*

```js
function leaf(size) {
  for (let s = 0; s < size; s++) {
    // a few quick steps; this loop finishes almost instantly
  }
}

function branch(depth) {
  if (depth === 0) return leaf(6);
  branch(depth - 1);
  branch(depth - 1);
}

branch(20); // about a million leaves: several seconds on a slow machine
```

**Observe.** The error points at the loop in `leaf`, which runs six iterations. No loop in this program runs for anything close to three seconds; the *program* does, through recursion, which the loop guard does not limit. That mismatch is the key detail: a loop that finishes almost instantly is being reported as running for three seconds.

**Hypothesis.** The guard records the start time once per loop *site* in the source, not once per *entry* into the loop. Every later entry into the `leaf` loop inherits the start time from the first entry, so its "elapsed" time grows across the whole run.

**Experiment.** Log the start time the guard uses on each entry. It never changes after the first entry. Hypothesis confirmed. A second possibility, that the guard reads a faked clock during Check, is ruled out because the bug also happens in preview.

Here is the shape of the bug and the fix, as the transformed `leaf` might look:

*Illustrative sketch, not code from the repository.*

```js
// Buggy output: the start time for this loop site is set once, at program start.
const __start_L2 = __now();
function leaf(size) {
  for (let s = 0; s < size; s++) {
    if (__now() - __start_L2 > 3000) __loopTimeout(2);
  }
}

// Fixed output: the start time is taken each time the loop is entered.
function leaf(size) {
  const __start_L2 = __now();
  for (let s = 0; s < size; s++) {
    if (__now() - __start_L2 > 3000) __loopTimeout(2);
  }
}
```

Note `__now` rather than `Date.now`. The guard should capture its own reference to a clock before learner code runs, so neither learner code nor the checker's faked clock can change what the guard sees. That is a second latent bug found while confirming the first.

**Regression test.** A recursive program that enters a short loop many times, with a fake clock that makes the whole run take well over 3 seconds, must complete without a timeout. A single loop that runs past 3 seconds must still time out. Both tests matter: the first guards the fix, the second guards the guard. Note also what the investigation surfaced: deep synchronous recursion is not covered by the loop guard at all, which is worth an entry in the notes and a conversation about the backstop in `dom` and `canvas` modes. If you want to build this transform yourself, see [Exercise 4: Write a loop guard AST transform](../07-practice/04-loop-guard-transform.md).

## Worked example 2: passes in preview, fails in Check

**Report.** On the To-do list project, a learner's preview shows three items, but Check says "Expected 3 list items, found 0." The report title is "Check is broken."

**Reproduce.** Paste the learner's files into a fresh project. Preview shows *zero* items. On the learner's machine it shows three. The difference between the two machines is the reproduction.

**Observe.** The learner's current code reads saved items from `localStorage` and renders them, but a bug means it never saves new items. Earlier versions of their code did save items. The spec backs `localStorage` in the sandbox with a per-project shim, so data written during earlier preview runs is still there.

**Hypothesis.** State is leaking between preview runs through the storage shim. Check, by design, runs against a fresh execution with clean state (SPEC section 5.7), so it sees the truth: the current code produces nothing from a clean start.

**Experiment.** Clear the project's storage shim and refresh the preview. It now shows zero items, matching Check. Confirmed.

**Fix.** The checker is right, so the fix is in the experience, not the checker. Options include a visible "storage from earlier runs" indicator in the preview with a clear button, a preview that starts from clean storage unless the lesson is about persistence, or a failure message that explains Check starts from a clean slate. The trade-off is real: the To-do list project *teaches* persistence across reloads, so wiping storage on every preview run would break the lesson. Write the choice in `DECISIONS.md`.

**Regression test.** An end-to-end test that runs code that writes to storage, changes the code so it no longer writes, and asserts that preview and Check agree (or that the indicator appears).

The general lesson: when two paths disagree, look for state that one path has and the other does not.

## Worked example 3: error line numbers off by N

**Report.** "The editor highlights the wrong line." An error on line 12 is highlighted on line 14.

**Observe.** The offset is not constant. In one file it is 2, in another 5. That variation is the most useful clue in the report.

**Bisect in data.** Remove the learner's loops one at a time. Each removed loop above the error line reduces the offset by one. Loops below the error do not matter. So the offset equals the number of guarded loops above the error.

**Hypothesis.** The loop guard inserts a line before each loop (the `const __start = __now();` from example 1), and error positions are read from the transformed code without mapping back to the original source.

**Confirm.** Print the transformed code with line numbers. The error is on line 14 of the transformed code, which is line 12 of the original. Confirmed. A constant extra offset may also appear if code runs through a wrapper that adds header lines, so check for that separately.

**Fix.** Generate a **source map** when printing the transformed code (astring can emit one when given a source map generator) and map every reported position through it. Alternatively, keep the original line positions as the transform's output layout. The source map is the more general fix, because the module linker and tracer will transform code too.

**Regression test.** Generate programs with several loops above a known `throw` and assert the reported line equals the original line. This is a good candidate for property-style testing: any number of loops, the line must always match. See [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md).

## Recognize when you are guessing

Watch for these signs in yourself:

- You have changed the code more than three times without learning anything new.
- You cannot say what result you expect before you run an experiment.
- You are editing code you have not read.
- You are "trying" a fix rather than testing a hypothesis.

When you notice this, stop and **explain the problem out loud**, to a colleague or to an object on your desk. This is rubber-duck debugging. It works because explaining forces you to state each assumption in order, and the false assumption is usually the one you skip over.

## Time-box and ask well

Set a time box before you start: for example, an hour before you check in with someone. When the box ends, either you have new information and set a new box, or you ask for help.

Asking for help is a skill. A good request contains:

1. What you expected and what happened, with the exact error.
2. The minimal reproduction, as a link or a few lines.
3. What you have ruled out, and how.
4. Your current best hypothesis.

A request like this often gets answered in minutes, and sometimes you solve it while writing it. It also shows you respect the other person's time. See [Mentoring and pairing](../06-people/03-mentoring-and-pairing.md) for the other side of this conversation.

## Key takeaways

- Follow the loop on purpose: reproduce, observe, hypothesize, experiment, confirm, fix, add a regression test, write it down.
- Shrink every bug to a minimal reproduction; each piece you remove without losing the bug is a piece you can stop thinking about.
- Change one thing at a time, and use bisection over code, data or commits when you lack a good hypothesis.
- Confirm the cause by explaining every detail of the symptom, including odd ones like a varying offset, before you fix anything.
- Recognize guessing early, time-box your effort, and ask for help with a write-up that includes the reproduction and what you ruled out.

## Try it

Take the third worked example and do it for real on paper. Write a small program with three `for` loops and a `throw` on a known line. Apply the loop guard transform from example 1 by hand, inserting a start-time line before each loop. Compute the line number the engine would report, then compute the mapping back to the original. Now write two regression tests in plain English: one that would have caught the bug, and one that would catch a regression to the per-site timer from example 1. Then work through [Exercise 1: Bisect a regression](../07-practice/01-bisect-a-regression.md) and keep a log of every hypothesis you form, whether you tested it, and what the result was.

## Senior signals

- Before attempting a fix, they post a minimal reproduction and a stated hypothesis, and their fix pull requests include a regression test shown to fail on the old code.
- They explain every detail of a symptom (why this line, why only on Check, why only on slow machines) before calling a bug understood, and they report the second bugs they find on the way.
- When they ask for help, the message already contains the reproduction, what they ruled out and their best guess, and it arrives within a time box rather than after a lost day.

---

Next: [Reading stack traces and specs](03-reading-stack-traces-and-specs.md)
