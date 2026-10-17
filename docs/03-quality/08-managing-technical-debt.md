# Managing technical debt

> **Reading time:** 17 minutes
> **Prerequisites:** [Refactoring safely](04-refactoring-safely.md), [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md), [Working with product and design](../06-people/07-working-with-product-and-design.md)
> **Summary:** Tell deliberate debt from accidental mess, measure its interest, record it where people will see it, and pay it down in ways the business will fund.

## A decision, not a confession

Technical debt is any part of a system that makes future work slower or riskier than it needs to be, because of an earlier choice. The word is a metaphor, usually credited to Ward Cunningham: you borrow time now and pay it back later, with extra on top.

Engineers often talk about debt as a moral failing. That helps nobody decide anything. A team with zero debt has almost certainly shipped too slowly, paying for quality where it was never needed; a team buried in debt cannot ship at all. Both are failures of judgment, not of character.

This chapter treats debt as a decision tool. **Debt is only a problem when its interest is higher than the cost of paying it off.** Interest means the extra cost on every future change in that area, plus the risk the shortcut carries. Senior engineers make debt visible, put a price on it, and give it an owner.

[Refactoring safely](04-refactoring-safely.md) covers how to restructure code, and [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) how to cut scope. This chapter asks which messes deserve your time, when, and how to get permission to spend it.

## What counts as debt

Two questions sort most debt. Did you know you were taking it on (deliberate), or find out later (inadvertent)? And was the choice sound given what you knew (prudent), or did you skip thinking you should have done (reckless)? This grid is widely associated with Martin Fowler; the cells below are written for this handbook.

| | **Prudent** | **Reckless** |
|---|---|---|
| **Deliberate** | You choose a shortcut, write down its limit and name the point where it stops being good enough. Hoist's in-memory rate limiter is this kind. | You know the shortcut is risky and take it without telling anyone. "No time for tests, ship it." |
| **Inadvertent** | You did your best and learned later that a better design existed. Hoist's read-only ranges are this kind: the problem only showed up when authors locked lines below learner code. | You did not know the basics of the area and did not ask. A form with no labels, written by someone who never heard of screen readers. |

Prudent, deliberate debt is a tool: you take it on purpose to ship sooner, knowing the cost. The other cells are what you work to shrink. Inadvertent prudent debt cannot be avoided, because you learn as you build; what you control is how fast you write it down.

### Things that are not debt

Calling everything debt makes the word useless.

- **Code you dislike.** If it works, is tested and rarely changes, your preference for another style costs nothing.
- **Missing features.** Hoist's billing has no payment provider yet, as the README's "Known limitations" says. That is scope, decided by product, unless existing code makes adding a provider harder than it should be.
- **A design that fits today's scale.** A single SQLite file is not debt for an app with one server. It becomes debt when the scale changes and the design has no path forward.
- **A bug.** Debt may cause bugs, and a cluster of bugs in one place is a strong sign of debt, but fixing a bug is a fix, not a debt payment.
- **Old code.** Code that has not changed or broken in three years is the cheapest code you own.

A quick test: can you name a specific future change that this code makes slower or riskier? If not, it is probably not debt.

## Principal and interest

Two numbers describe any piece of debt.

**Principal** is the cost to remove the debt now: the time to fix it properly, including tests, migration, review and the risk of the change itself.

**Interest** is what the debt costs while it stays. It has two forms. Drag is the extra time every change in that area takes. Risk is the chance that the shortcut causes a failure, multiplied by how bad that failure would be.

You pay interest only when you touch the area or when the risk fires. Code nobody changes charges almost no interest, however ugly it is, so the same mess can be urgent in one place and harmless in another.

### Where interest shows up

You rarely get a clean number for interest. You get signals you can count.

| Signal | What to look for | How to turn it into a number |
|---|---|---|
| Slow changes | Small features in one module take days; pull requests there are always large | Compare the time to ship similar changes here and in a clean area |
| Bugs in one area | The same files keep appearing in bug fixes and postmortems | Count fixes touching the area per month |
| Onboarding time | New people need a guided tour before they can change it safely | Ask the last two people how long their first change there took |
| Workarounds in docs | Rules like "never do X here" in READMEs or review comments | Count how often authors hit the rule and how long each workaround takes |
| Risk | A failure would hurt users, data or security | Probability per year times the cost if it happens |

### Worked estimate: the rate limiter

Hoist limits log-in attempts with a token bucket. A token bucket holds a fixed number of tokens; each request takes one, tokens refill at a steady rate, and an empty bucket refuses the request. The rules live in `lib/auth/rate-limit.ts`. For log-in, the bucket holds 10 tokens and refills one every 30 seconds.

The buckets live in one server process's memory. The file's header comment says what that means: several instances each allow the full rate, and a restart forgets every bucket.

For one client IP on one instance, the most log-in attempts it can make:

- In the first hour: 10 (the full bucket) + 3,600 s / 30 s = 10 + 120 = **130 attempts**.
- In a day: 10 + 86,400 s / 30 s = 10 + 2,880 = **2,890 attempts**.

Run three instances behind a load balancer that spreads requests evenly, and each instance keeps its own bucket for that IP. The client gets three times the rate: 390 attempts in the first hour, 8,670 a day. With one instance, the multiplier is 1 and the extra interest is zero. So the interest depends on one deployment fact, the number of instances, and that fact is the trigger: pay before the second instance goes live, not on a date.

Now the principal. The header comment says a multi-instance deployment needs "a shared store (Redis, the database) behind the same `RateLimiter` interface". Read the interface before you trust that sentence. `take(key, rule, now?)` returns a `RateLimitResult` directly, not a promise. A shared store means a network or disk call, so `take` must become asynchronous. So must its caller, `guardMutation` in `lib/auth/api.ts`, and every call to that: 13 calls across 11 route files under `app/api/`, six of which pass a route name and so reach the limiter. The edits are mechanical, because the route handlers are already `async`. But you must also decide what happens when the shared store is down: let requests through, or refuse them?

A fair estimate is two to three days, including tests and that decision. The principal is larger than the comment suggests, and only reading the code shows it.

**The trade-off I would choose for Hoist:** keep the in-memory limiter while Hoist runs as one instance, and make "a second instance" a hard gate in the deployment checklist. The interest today is zero, the principal is moderate, and the trigger is easy to observe, because someone must change the deployment configuration to cross it.

There is a larger risk nearby. The README's "Known limitations" notes that the limiter reads the client IP from `X-Forwarded-For`. Without a proxy that overwrites that header, a client can send a new value on every request and get a fresh bucket each time, on any number of instances. Price both risks side by side and the one to pay first is not the one in the header comment.

### Worked estimate: read-only ranges

Hoist's editor can lock scaffold lines so learners cannot edit them. `DECISIONS.md`, under "Read-only ranges (finding, `lib/editor` not changed)", records the debt. A locked region moves correctly while a learner types. But when the learner switches files, changes a setting or reloads, `syncEffects` in `lib/editor/CodeEditor.tsx` re-applies the line numbers the author wrote. If the learner has added lines above a locked footer, the lock lands on the wrong lines. The workaround is a rule in `content/README.md`: "Lock headers, not footers".

Interest, as estimates:

- Drag: each new project's author designs around the rule. Say 15 minutes per project. The latest curriculum expansion added 10 projects, so about 2.5 hours per expansion.
- Risk: nothing enforces the rule. `ReadOnlyRangeSchema` in `lib/content/schemas.ts` checks only that `toLine` is not before `fromLine`. An author who misses the README could lock a footer, and learners would meet locks on the wrong lines.

Principal: the fix `DECISIONS.md` describes stores the mapped ranges with the saved files. That changes a stored data shape, so it needs the expand and contract approach from [Refactoring safely](04-refactoring-safely.md). Call it three to five days, or 24 to 40 hours.

Payback: 24 hours of principal divided by 2.5 hours of drag per expansion is about 10 expansions, at the optimistic end. Not worth it now.

The risk has a cheaper answer. A schema rule rejecting any locked range that does not start at line 1 or directly follow another locked range would turn a silent learner-facing problem into a validator error, for perhaps an hour of work. **When the principal is too high, lower the interest rate instead.** A guard, a lint rule or a test can make debt safe to carry.

| | Rate limiter | Read-only ranges |
|---|---|---|
| Kind | Deliberate, prudent | Inadvertent, prudent |
| Interest today | Zero with one instance | About 2.5 hours per content expansion, plus a small unguarded risk |
| Principal | 2 to 3 days (estimate) | 3 to 5 days (estimate) |
| Decision | Carry it; pay before a second instance | Carry it; add a one-hour validator guard |

## Writing debt down where it lives

Debt you cannot see cannot be priced or owned. The most valuable habit in this chapter is writing debt down where the next person will meet it. Hoist has good examples.

**At the code.** The header comment of `lib/auth/rate-limit.ts` describes the design, then a paragraph beginning "Limits of this design" names the multi-instance and restart problems, points to `DECISIONS.md`, and gives the shape of the fix. Anyone who opens the file to change the limiter reads the limit first, which is exactly when it matters.

**At the decision.** `DECISIONS.md`, under "Request checks", follows the rate limit rules with a bold **Multi-instance limit**: N instances allow N times the rate. It also records the assumption of a proxy that overwrites the forwarded-IP headers, where a reviewer of a deployment change will find it.

**When the fix is out of your reach.** The track 1 content authors were not allowed to change `lib/`. They found two wrong checker messages: one said the punctuation differed when only the line breaks did, and one suggested the console method `warn` for a string called like a function. Instead of quietly working around them, they recorded both under "Checker wording issues noticed (not changed, because `lib/` was out of scope)", with example inputs and better wording. The later "Content tooling pass (after track 1)" opens by saying it fixes what the track 1 authors reported. Today `lib/checker/checks/output.ts` says "the text matches but the line breaks differ" for that case, and `lib/checker/explain-error.ts` explains that a plain value is not a function. The note turned a complaint into a ready-made work item.

**When you find something during other work.** The read-only ranges entry names the mechanism, the triggers, the workaround and the fix in one paragraph, and its heading says the code was not changed.

**When you cannot prove a claim.** The latest performance check in `PROGRESS.md` ran on a laptop on battery, with the CPU at 1.0 GHz, and timings came out over budget. The team claimed neither success nor failure. They recorded the item as "met on 2026-10-02 and unverified for the 2026-10-15 code", said why the measurement was unfair, and named the action that closes it: run `npm run perf` on AC power with OneDrive paused. An unverified claim is debt too; marking it honestly stops it becoming false confidence.

### Notes drift

Notes go stale. At the time of writing, the README's "Known limitations" gives the search index budget as 550 KiB, while the constant in `scripts/perf-budgets.ts` says 950 KiB, and the table in that file's own header comment still says 800 KiB. The comment beside the constant was updated; the two further away were not. Put notes next to what they describe, and elsewhere link to the source of truth instead of copying its numbers.

## A debt register

Notes in code and decision logs are scattered on purpose, because they sit where the debt lives. A debt register is one list that points at them, so you can see all the debt at once and choose what to pay. Keep it short: twenty live entries get read, two hundred do not.

| Field | What it holds | Why it matters |
|---|---|---|
| What | The debt, in one sentence, with a path | So people can find it |
| Why taken | The reason, or "found later" if inadvertent | So nobody "fixes" a sound decision by accident |
| Interest | Drag and risk, with numbers or honest estimates | So entries can be compared |
| Trigger to pay | An observable event, not a date | So paying happens when it is worth it |
| Owner | A person or a module owner, not "the team" | So someone notices when the trigger fires |

Here is a register seeded with three real Hoist entries.

| What | Why taken | Interest | Trigger to pay | Owner |
|---|---|---|---|---|
| Auth rate limiter keeps buckets in process memory (`lib/auth/rate-limit.ts`) | Simplest design that meets SPEC 5.16 for one server | Zero on one instance; N instances allow N times the rate (390 log-in attempts an hour per IP with 3) | Before a second instance is deployed | Owner of `lib/auth` |
| Read-only ranges re-applied at authored line numbers (`lib/editor/CodeEditor.tsx`) | Found later; workaround in `content/README.md` | About 2.5 hours per content expansion (estimate); unguarded risk of wrong locks | A project that needs a locked footer, or a learner report of a wrong lock | Owner of `lib/editor` |
| Studio history in `localStorage` (`lib/studio/store.ts`) | Simplest storage for a client-only feature | A heavy user's history could fill the quota and make saves fail (estimate below) | First storage-error report, or before raising `MAX_ATTEMPTS` | Owner of `lib/studio` |

The third entry comes from "Recommendations not taken" in the Studio review in `PROGRESS.md`, which notes that a very large Studio history could make saves fail. A rough estimate, with the arithmetic shown, tells you how close that is. `lib/studio/data.ts` caps attempts at `MAX_ATTEMPTS = 30000`. One attempt (`StudioAttempt` in `lib/studio/types.ts`) holds a concept id, a mode id, an outcome and a timestamp: roughly 130 bytes of JSON, an estimate from typical ids. A full history is about 30,000 × 130 = 3,900,000 bytes, or 3.7 MiB. Browsers commonly allow around 5 MiB of `localStorage` per origin, though the limit and how it is counted vary. So attempts alone could use about three quarters of the quota, before notes, drafts, settings and the playground draft, which share it. At 100 attempts a day, a learner reaches the cap in 300 days.

This is acceptable to carry for now. The interest arrives slowly, and the risk is already visible: `lib/studio/store.ts` sets `storageError` when a write fails, and the Studio components show a message. Nothing is lost silently.

Review the register each planning cycle. Has any trigger fired, has any estimate changed, and can any entry be deleted because the code is gone?

## Paying it down

Knowing what to pay is half the work. Finding time is the other half. Four methods work, and most teams use all of them.

**Tie payment to feature work.** The cheapest moment to pay debt is when you are about to change that code anyway, with the context loaded and the tests running. [Refactoring safely](04-refactoring-safely.md) gives the test: name the upcoming change the work makes easier.

**The campsite rule.** Leave each area a little better than you found it: one clearer name, one missing test, one dead branch removed, in separate commits so they never hide the behavior change.

**A fixed share of capacity.** Some debt is too large for one feature. Agree with product on a share of each cycle, such as one day in ten, for register items. A standing share is easier to defend than one-off requests. Spend it on the highest interest, not the greatest annoyance.

**Deletion.** The cheapest payment is removing code. Unused features, configuration nobody sets and compatibility layers for formats nobody stores charge interest on every change near them. Deleting them pays the whole principal at once.

### Worked paydown: Hoist's bundle budgets

`SPEC.md` asks for an editor that is interactive within 2 seconds (section 8) and Lighthouse scores of at least 90 (section 10). The milestone 12 brief turned those into budgets for the JavaScript each page loads first, recorded under "Budgets" in `DECISIONS.md`. When milestone 12 first measured them, they were well over. `PROGRESS.md` records the numbers.

| Check | Before | After round 1 | Budget |
|---|---|---|---|
| `/` first-load JavaScript, gzipped | 452.7 KiB (20 chunks) | 191.8 KiB (12 chunks) | 200 KiB |
| Lesson first-load JavaScript, gzipped, editor aside | 469.6 KiB (21 chunks) | 213.1 KiB (14 chunks) | 300 KiB |
| CodeMirror chunks in the lesson's first load | 2 chunks, 104.8 KiB | none | none |
| Lighthouse performance score for `/` (an automated page audit, out of 100) | 65 | 74 | 90 |

The landing page dropped by 452.7 − 191.8 = 260.9 KiB, about 58 percent. A second round, under "Milestone 12 — performance round 2", took Lighthouse to 96 on `/` and 97 on the lesson, with the lesson editor interactive in 1,514 ms against a 2,000 ms budget.

This was debt in the plain sense: every route paid for code it did not need at first load, such as the static code highlighter, zod with every locale, and the runner and checker. Four things made the paydown work.

1. **Measure first.** `PROGRESS.md` traced where the bytes came from, import chain by import chain, before changing anything.
2. **Rank by size and name owners.** The "Open (top three, with owners)" list estimated each saving: about 178 KiB from lazy-loading the highlighter, 89 KiB from keeping zod off the critical path, 90 KiB from loading the runner and checker on first use.
3. **Do not move the target.** The budgets "were not loosened to fit the current build". Loosening a budget quietly declares debt paid when it is not.
4. **Keep it paid.** Tests check the budgets, and CI runs the size budgets after every build. Without a guard, paid debt comes back.

Contrast the search index budget, which rose from 350 KiB to 950 KiB across content expansions. The last raise, in `DECISIONS.md`, notes that documents grew 11 percent and the budget 19 percent, and that the index loads only when search opens. That is prudent, deliberate debt: written down, justified in user terms, with a comment beside the constant saying when to revisit it.

## Making the case to product

Product managers decide where the team's time goes. They are not against paying debt; they are against spending time they cannot explain. Translate debt into terms they already use: what users feel, and how fast the team delivers.

> **Weak:** "The rate limiter is a hack. We need to rewrite it to use a shared store."

> **Strong:** "Today the log-in limit works because we run one server. If we add a second server for the launch, each keeps its own count, so an attacker gets double the guesses at a learner's password. Fixing it is about two to three days. I suggest we do it with the launch infrastructure work, before the second server goes in. If we stay on one server, we can leave it."

The strong version names a user harm, an estimate, a trigger and an option to do nothing. It gives the product manager a decision rather than a demand. [Working with product and design](../06-people/07-working-with-product-and-design.md) covers this style, bringing options with costs instead of refusals, in more depth.

Never frame debt as cleanliness. "The code is ugly" asks the product manager to trust your taste. "Locked lines cost us about seven and a half hours over the next three expansions, against a fix of about thirty" asks them to trust arithmetic they can check, and in that case tells them to wait.

## Debt you should never take

Some shortcuts are not debt at all, because the interest is not yours to pay. Users pay it, and they never agreed to the loan.

**Security.** A shortcut that lets someone read another person's data or take over their account harms people who trusted you. Hoist's README lists the forwarded-IP trust in the rate limiter under "Known limitations" and says what to add "before a public launch". That is the acceptable form: written down, with a hard gate before any real user is exposed. The unacceptable form is the same gap shipped to real users, unrecorded.

**Data loss.** Losing someone's work loses their trust, and you cannot pay that back. The Studio storage entry is acceptable only because a failed write is shown, not swallowed. Hoist's spec holds guest progress to the same standard: on sign-up the merge takes the union of completions, the highest XP per item and the latest code per file. If a shortcut could lose data silently, do not take it; if you must defer the fix, make the failure visible.

**Accessibility.** A form a screen reader cannot use shuts some people out entirely; for them there is no product. Hoist's end-to-end tests run axe (an automated accessibility checker) and expect no serious or critical violations, and the Studio review fixed a serious one before calling the work done. [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) covers the practices.

The line is not "never defer anything here". Hardening can wait while nobody real is exposed. The line is: never let these costs reach users without their knowledge, and never leave them unrecorded.

## Key takeaways

- Debt is a decision tool: carry it while its interest is lower than the cost of paying it, and pay when that flips.
- Interest has two parts, drag on every change and risk of failure; estimate both with numbers, even rough ones, and read the code before you trust a note's estimate of the principal.
- Write debt down where the next person will meet it, as Hoist does in `lib/auth/rate-limit.ts` and `DECISIONS.md`, and keep a short register with an owner and an observable trigger for each entry.
- Pay during feature work, with small campsite fixes, through a fixed share of capacity, and by deleting code; then guard what you paid so it does not come back.
- Never take shortcuts on security, data loss or accessibility that reach users silently; when you defer, record it and make failures visible.

## Try it

Start a debt register for a codebase you work in, with this chapter's five columns: what, why taken, interest, trigger to pay, owner. Add five entries. For each, write an interest estimate with the arithmetic shown (label guessed inputs as guesses), a principal estimate in days, and a trigger that is an observable event, not a date. Compare each entry's expected interest over the next six months with its principal, and pick the one to pay first. Write a three-sentence pitch for it, like the "Strong" example above, and check it contains a number, a trigger and an option to do nothing. For a Hoist version, add two entries from the `PROGRESS.md` sections headed "Recommendations not taken".

## Senior signals

- When they take a shortcut, they write its limit, its trigger and the shape of the fix next to the code, in the same pull request.
- They argue for paying debt with numbers in user or delivery terms, offer the option of not paying, and accept "not yet" when the interest is low.
- They refuse shortcuts that could silently hurt users' security, data or access, and when they defer hardening, they add a hard gate before real users are exposed.

---

Next: [Flaky tests and test reliability](09-flaky-tests-and-test-reliability.md)
