# Estimating, scoping and cutting

> **Reading time:** 15 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md)
> **Summary:** Estimate in order to make decisions, scope work into small verifiable pieces, retire unknowns early, and cut scope in a way that keeps the point of the work intact.

Few skills separate junior and senior engineers as clearly as this one. A junior engineer is asked "how long will it take?" and gives a number, then works late to meet it or misses it silently. A senior engineer asks what decision the estimate is for, breaks the work down, names the unknowns, gives a range, and says early when the range moves. Neither is better at predicting the future. The senior engineer is better at making uncertainty visible and useful.

This chapter uses Hoist's build plan, a 12-milestone sequence where each milestone ends with a "done when" test, as a worked example of good scoping. It then walks through cutting a guided project in half without losing what makes it work.

## Why estimates are hard

Software estimates go wrong for predictable reasons:

- **Unknowns.** Some questions cannot be answered until you try. Will this browser API behave the way the documentation suggests? Does the library support our case?
- **Unknown unknowns.** Problems you do not know exist until you hit them: a native module that will not build on one platform, a test that is flaky only in CI.
- **Integration.** Each piece may be quick; making them work together is where time goes.
- **Optimism.** People estimate the path where everything works first time, then forget reviews, testing, documentation and interruptions.
- **Confusion between estimates, targets and commitments.** An estimate is a best guess with uncertainty. A target is a date someone wants. A commitment is a promise. When a manager hears your estimate as a commitment, or you hear their target as your estimate, trouble follows.

You will not remove these causes. You can make them visible.

## Estimate to decide, not to promise

Before estimating, ask what the estimate is for. Typical answers:

- Is this worth doing at all, given its cost?
- Which of two options should we do first?
- Can we fit this before a fixed date, and if not, what do we cut?
- When should we tell someone that a plan is at risk?

Each needs a different precision. "Is the visualizer's memory view a week or a month?" is enough to decide whether to include it in a release. Nobody needs "eleven and a half days". Match the effort of estimating to the decision it supports.

## Break work down until pieces are a day or two

Large tasks hide their unknowns. "Build the runner" is not estimable. "Run a single-file program in a Web Worker and terminate it after 5 seconds" is. Keep breaking work down until each piece is something you could finish in a day or two and verify on its own.

Two tips:

- **Break by outcome, not by layer.** "Add the database table, then the API, then the UI" gives you three pieces, none of which can be shown working. "A guest's completed task appears on the dashboard" is a thin vertical slice that touches every layer and proves the path.
- **Write down what "done" means for each piece.** If you cannot, you do not understand the piece yet, and that is itself a finding.

## Ranges, not points

Give a range with your best guess inside it: "three to six days, most likely four". The width of the range tells the listener how much you know. A narrow range on familiar work, a wide one where there are unknowns. As you learn, the range should narrow. If it does not, that is a signal to investigate.

Be explicit about what the range assumes. "Three to six days, assuming the existing check types cover this lesson. If we need a new one, add two days."

## Find the unknowns and spike them first

A spike is a short, time-boxed experiment whose output is an answer, not production code. You run spikes on the riskiest unknowns before committing to an estimate that depends on them.

In Hoist, milestone 2 (runner and helpers) contains a question worth a spike before anyone estimates it: *can blob-URL module linking work inside an opaque-origin iframe?* The spec calls for multi-file projects to be linked by rewriting import specifiers to blob URLs, and for `dom` and `canvas` modes to run in an `<iframe sandbox="allow-scripts">` without `allow-same-origin`. Such a frame has an opaque origin. Whether the plan works depends on details you cannot settle at a whiteboard: which document creates the blob URLs (the host page or the frame itself), how each browser treats blob URLs belonging to a different or opaque origin, and whether the frame's Content-Security-Policy allows scripts from `blob:` while still blocking the network.

A good spike for this:

1. **State the question and the time box.** "Can a sandboxed `srcdoc` frame without `allow-same-origin` import a two-file program through blob URLs, in Chromium, Firefox and WebKit? Two days."
2. **Build the smallest thing that answers it.** One HTML file, two modules, the real sandbox attributes and the real CSP. Run it in all three browsers through Playwright.
3. **Write down the answer**, including what did not work and why, in a short note or an entry in `DECISIONS.md`.
4. **Throw the code away** or keep only the test. Spike code is written to learn, not to last.
5. **Re-estimate** the milestone with the unknown gone, or with a fallback plan (for example, creating the blob URLs inside the frame, or bundling modules into a single script) if the answer was no.

The cost is two days. The alternative is discovering the problem in week three, after the module linker, console capture and helper libraries have all been built on an assumption. [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) covers how to record what a spike decides.

## Hoist's build plan as an example of good scoping

SPEC.md section 9 lays out 12 milestones, "engine first and content track by track", with a test at the end of each. Look at why the shape works.

| Milestones | What they build | Why this order |
|---|---|---|
| 1 | Scaffold, tokens, lint, tests, CI, schemas, empty validator | The safety net exists before anything depends on it |
| 2 to 4 | Runner, checker, validator, lesson player, workspace | The riskiest technical unknowns come first, and all content depends on them |
| 5 | Track 1 content, landing page, catalogue | The first full vertical slice: a visitor can go from landing page to finished project |
| 6 to 8 | Accounts and sync, visualizer, other practice systems | Features built on a proven core |
| 9 and 10 | Tracks 2 to 10, one track at a time | Repetitive, well-understood work, validated as it lands |
| 11 and 12 | Capstones, gating, legal, hardening | Finishing work that depends on everything else |

Three properties make this good scoping:

- **Risk is front-loaded.** If the sandbox design does not work, you find out in milestone 2, not after writing 91 lessons.
- **Every milestone is verifiable.** Each "done when" is a test that either holds or does not.
- **Content waits for the validator.** Lessons written in milestone 5 onwards are validated from the first day, so content never accumulates unchecked.

A senior reader would also notice what could be better. Milestone 9 covers four tracks; the spec wisely adds "one track at a time" and asks for validation after each, which effectively splits it into four smaller milestones. Milestone 12 puts the accessibility audit, mobile pass and performance budget at the end. That is risky: an editor that traps the keyboard, or a layout that breaks at 360 px, is cheaper to fix in milestone 4 than in milestone 12. Adding axe checks and a 360 px Playwright run to milestone 4's "done when" would pull that risk forward. Raising this kind of point early is part of the job; see [Working with product and design](../06-people/07-working-with-product-and-design.md).

## Writing good "done when" statements

A "done when" statement turns a milestone from an activity into an outcome. Good ones are:

- **Observable.** Someone other than the author can see whether it holds.
- **Testable.** Ideally an automated test, otherwise a recorded manual check.
- **Binary.** It is true or false, with no "mostly".

| Weak | Strong (from or in the style of SPEC.md) |
|---|---|
| The runner works | Unit and Playwright tests cover an infinite loop, a syntax error, a runtime error, a two-file import, a pen drawing and a mocked request |
| Sync is robust | Tests prove guest progress survives sign-up and appears on a second browser after log-in |
| The site is accessible | axe reports no serious or critical issues on any route, and the first project is completable by keyboard alone |
| Gating is implemented | Toggling `BILLING_ENABLED` locks and unlocks Pro items in tests |
| Track 3 content is finished | `npm run validate:content` passes for track 3 and `PROGRESS.md` records its counts |

Notice that the strong versions name specific cases. "Covers an infinite loop, a syntax error, a runtime error" is a list a reviewer can check off. As [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) explains, these statements double as release criteria.

## Cutting scope without losing the point

Sooner or later the work will not fit the time. Cutting badly produces something that technically ships but no longer does its job. Cutting well keeps the point.

1. **Name the core path.** What must remain true for this to be worth shipping? For a guided project, it is that a learner builds something visible and practises the target concept with feedback.
2. **Cut breadth before depth.** Fewer features done properly beat many done halfway. Drop whole steps or features rather than thinning every one.
3. **Keep the shape.** If the work has a structure users rely on, keep the structure and make each part smaller.
4. **Write down what you cut,** so it can come back later deliberately rather than being forgotten.

### Worked example: halving the Pixel quilt

Pixel quilt is a track 2 project: pattern a grid with loops and conditions, using `hoist/grid`. Here is a plausible 12-step outline with 8 tasks. It is invented for this example; the real project's steps may differ.

| # | Kind | Step | Tasks |
|---|---|---|---|
| 1 | intro | Welcome | 0 |
| 2 | intro | What you will learn | 0 |
| 3 | intro | What you are building: run the finished quilt | 0 |
| 4 | concept | The grid and `setCell` | 0 |
| 5 | practice | Color one row with a `for` loop | 2 |
| 6 | concept | Loops inside loops cover a grid | 0 |
| 7 | practice | Fill the whole quilt with nested loops | 1 |
| 8 | concept | Choosing a color with `if` and the remainder operator | 0 |
| 9 | practice | A checkerboard pattern | 2 |
| 10 | practice | A border using logical operators | 2 |
| 11 | practice | Stop a stripe early with `break` | 1 |
| 12 | recap | What you learned and next steps | 0 |

Now suppose you need a 6-step version, perhaps for a timed workshop. The core path is: the learner sees the finished quilt, writes nested loops, and uses conditions inside them to make a pattern. Everything else is negotiable.

| # | Kind | Step | Tasks | What changed |
|---|---|---|---|---|
| 1 | intro | Welcome: what you will build and learn | 0 | Merged steps 1 and 2 |
| 2 | intro | What you are building: run the finished quilt | 0 | Kept as is; it motivates everything after |
| 3 | concept | Loops inside loops, and choosing with `if` | 0 | Merged concepts 4, 6 and 8 into one example |
| 4 | practice | Fill the quilt: one row, then the whole grid | 2 | Merged steps 5 and 7 |
| 5 | practice | Pattern it: checkerboard, then a border | 2 | Merged steps 9 and 10 |
| 6 | recap | What you learned and next steps | 0 | The `break` stripe becomes an extension idea |

What was cut: a separate "what you will learn" step, two of three concept steps, and the `break` practice. That is breadth. What was kept: the full arc (welcome, what you will learn, what you are building, concept and practice, recap), the runnable finished example, and the checkerboard task, which is where loops and conditions meet and therefore the point of the project.

One honest caveat: Hoist's content standard requires 12 to 20 steps and 6 to 14 tasks per guided project, and this version has 6 steps and 4 tasks. In Hoist, shipping it would mean either a recorded change to the standard or a different content type, such as a short taster. Cutting scope sometimes means changing a rule, and that should be a visible decision, not a quiet violation. [Exercise 11: Cut a 12-step project to 6](../07-practice/11-cut-a-project-in-half.md) has you do this end to end.

## Saying no and negotiating trade-offs

When a request does not fit, you have four levers: scope, time, quality and people.

- **Scope** is usually the best lever. Offer a smaller version that keeps the point.
- **Time** works if the date is a target rather than a real constraint. Ask which it is.
- **Quality** is the lever to refuse to pull quietly. Skipping tests or the accessibility pass moves the cost to later, with interest. If quality must bend, say so explicitly and record what debt was taken on.
- **People** helps less than it seems and slowly; new people need onboarding, and Fred Brooks's *The Mythical Man-Month* is the classic account of why adding people late tends to backfire.

Rather than a bare "no", offer options with their costs: "We can ship guest snippets in the playground by Friday if we leave out renaming, or the full feature next Wednesday. Which matters more?" This turns a refusal into a decision the other person can make. [Working with product and design](../06-people/07-working-with-product-and-design.md) goes deeper on these conversations.

## Tracking and raising risk early

A burn-up chart plots two lines over time: total scope and work completed. Unlike a burn-down, it shows scope growth separately from progress, so "we are slow" and "the work grew" look different, and you can have the right conversation about each.

Re-estimate as you learn, especially after spikes and at the end of each milestone. When you first believe a date is at risk, say so that day, with what you know, what you do not, and the options. Bad news delivered early is a planning input. Delivered late, it is a crisis. `PROGRESS.md`, with its "what is open" section after each milestone, is a natural place to record these updates, and a [Template: weekly self-review](../templates/weekly-self-review.md) helps you notice slippage in your own work.

## Key takeaways

- Estimates are hard because of unknowns, integration and optimism; use them to make decisions, and keep estimates, targets and commitments distinct.
- Break work into verifiable pieces of a day or two, sliced by outcome rather than by layer, and give ranges whose width reflects what you know.
- Spike the riskiest unknowns first with a time box and a written answer, such as whether blob-URL module linking works inside an opaque-origin iframe, before estimating the work that depends on them.
- Hoist's plan scopes well because it front-loads risk, makes every milestone verifiable with an observable, testable, binary "done when", and validates content from the start.
- Cut breadth before depth, keep the core path and the arc, write down what you cut, negotiate with options rather than a bare no, and raise risk the day you see it.

## Try it

Take a piece of work you have in progress and write three "done when" statements for it that are observable, testable and binary. Then list its unknowns, pick the riskiest, and write a one-paragraph spike plan with a question, a time box and what you will do with each possible answer. Finally, imagine you have half the time and write the cut-down version, naming the core path and what you dropped. For a guided version using a Hoist project, do [Exercise 11: Cut a 12-step project to 6](../07-practice/11-cut-a-project-in-half.md).

## Senior signals

- When asked for an estimate, they ask what decision it supports, then answer with a range and its assumptions, and they update it in writing as soon as it changes.
- They propose and run time-boxed spikes on the riskiest unknown before committing to a plan, and record the answer where the team can find it.
- When work must shrink, they come with two or three concrete options that keep the core path, each with its cost, instead of either refusing or silently cutting quality.

---

Next: [Zero-downtime migrations and progressive rollouts](07-zero-downtime-migrations-and-progressive-rollouts.md)
