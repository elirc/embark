# Ownership and judgment

> **Reading time:** 12 minutes
> **Prerequisites:** [Influence without authority](02-influence-without-authority.md), [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md)
> **Summary:** Senior engineers own outcomes rather than tickets and make sound decisions when the requirements run out; this chapter shows what that looks like in practice.

Ask ten engineers what makes someone "senior" and you will hear about deep technical knowledge, years of experience or knowing every corner of the codebase. Those help. But the clearest difference between a mid-level and a senior engineer is often not what they know. It is what they take responsibility for, and how well they decide things when nobody has told them the answer.

This chapter is about those two qualities: ownership and judgment.

## What "senior" actually means

Most engineering organizations describe seniority along a few recurring dimensions. Stripped of company-specific wording, they usually come down to these:

- **Scope.** A junior engineer's scope is a ticket. A mid-level engineer's is a feature. A senior engineer's is an outcome that may span several features, teams or months. They notice the work that is not on any ticket but must happen for the outcome to be real.
- **Independence.** Given a goal rather than a task list, they can break it down, sequence it, find the unknowns and drive it to completion without someone checking every step.
- **Judgment under ambiguity.** When requirements are incomplete or contradictory, they make reasonable decisions, record them and move on, rather than stalling or guessing silently.
- **Raising the team's output.** Through review, mentoring, tooling and documentation, they make others faster and better. [Mentoring and pairing](03-mentoring-and-pairing.md) covers part of this.
- **Reliability of follow-through.** When they say something will be done, it gets done, or they say early that it will not.

None of these is about writing more code. Some of the most senior engineers you meet write less code than they used to, because their time goes into making sure the right code gets written. [Career ladders and how to use them](06-career-ladders.md) looks at how organizations write these expectations down.

## Owning outcomes, not tasks

A task is "implement the merge function." An outcome is "a learner's guest progress survives sign-up." The task can be done perfectly while the outcome fails. The merge function is correct, but the guest store is cleared before the server confirms. Or the merge works, but nobody notices when it starts failing in production. Or it works today, but the next engineer changes the completions table and silently breaks it.

Owning an outcome means you care about every link in the chain. For "guest progress survives sign-up" on Hoist, that might include:

| Area | What an owner makes sure of |
|---|---|
| Design | Merge rules written down, edge cases listed (solution revealed, same item on both sides, merge applied twice), decision recorded as an ADR |
| Implementation | Merge in one server transaction; guest store cleared only after confirmation; offline queue replays in order |
| Tests | Unit tests for each rule; a property test that merging never loses a completion and is idempotent; an end-to-end test that signs up after guest progress and logs in from a second browser, matching the milestone 6 "done when" |
| Monitoring | A count of failed merges and sync errors, visible somewhere the team looks, as described in [Observability for frontend engineers](../04-systems/06-observability.md) |
| Docs | A short section in the README or `lib/progress/` explaining the rules and where they are tested |
| Follow-up | After release, checking that the failure count stays near zero, and fixing what it reveals |

Nobody assigned you most of those rows. You add them because you own the outcome. If you cannot do them all, you make sure someone does, or you say clearly which ones are missing.

### What ownership sounds like

Compare two updates on the same work.

> "Merge PR is merged. Ticket closed."

> "Merge is live. Tests cover the four merge rules plus idempotency. I added a counter for failed merges to the sync endpoint; it has been zero since Tuesday. One gap: the spec is silent on how review cards merge. I chose to keep the lower box and logged it in DECISIONS.md. Docs updated in lib/progress/README."

The second engineer owns the outcome. You can trust them with the next one.

### Ownership does not mean doing everything alone

Owning an outcome means you are accountable for it, not that you type every line. If the end-to-end test is best written by someone who knows Playwright better, ask them. If the monitoring belongs to another team, make the request and follow it up. The owner's job is to make sure the outcome happens, which often means coordinating more than coding.

## Judgment

Judgment is the ability to make good decisions with incomplete information. You cannot learn it from a list of rules, but you can learn the questions that good judgment asks.

### Is this decision reversible?

Some decisions are cheap to undo: a component's internal structure, a variable name, the order of items in a settings page. Others are expensive: the database schema, a public URL format, the version-1 shape of the sandbox message protocol once content depends on it, an API that other teams call.

For reversible decisions, decide quickly. Pick something reasonable, ship it, and change it if it is wrong. Spending a week deliberating over something you could change in an hour is poor judgment.

For irreversible or expensive decisions, slow down. Write a design doc. Get a review. Prototype the risky part. On Hoist, the choice to give every message a version field from day one is exactly the kind of decision that makes a later change reversible. [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) explains why.

### Is this good enough?

Perfectionism is a failure of judgment, not an excess of quality. Every hour spent polishing something past the point where it matters is an hour not spent on something that does.

Ask: what would actually go wrong if I stopped here? For the sandbox's isolation, the answer is "a learner's code could read another person's data," so it must be thorough. For the wording of an internal log message, the answer is "almost nothing," so the first reasonable version is fine.

Good enough is not the same as sloppy. It means matching your effort to the real consequences. [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) covers how to do this deliberately across a whole project.

### Choose boring technology

When you pick tools and patterns, prefer ones that are well understood, widely used and already in your stack. New tools carry hidden costs: unknown failure modes, fewer people who can debug them, documentation gaps, upgrade surprises. Use a new tool when it solves a problem the existing ones genuinely cannot.

Hoist's stack in SPEC.md is a good example of this: SQLite through a mainstream ORM, a well-known editor component, standard test runners, CSS variables for tokens. None of these choices is exciting. All of them are easy to hire for, debug and upgrade. Spend your novelty budget on the parts that make the product special, like the tracer and the sandbox, not on the plumbing.

### What do I do when the spec is silent?

Every specification has gaps. Hoist's spec says the guest merge takes the union of completions, the highest XP per item and the most recent code per file. It says nothing about how review cards or activity days merge. What do you do?

There are three bad options: stop and wait for someone to decide; guess quietly and move on; or build a configurable system that supports every possible answer.

SPEC.md section 1 gives the good option: choose the simplest option that fits the section 3 principles, and log the decision in `DECISIONS.md`. Do not stop to ask. This works for any project, with or without such a rule written down:

1. **Notice that the spec is silent.** This is the hard part. Many gaps are only visible if you think through edge cases.
2. **List two or three options.** For review cards: keep the higher box, keep the lower box, keep the most recently reviewed.
3. **Pick using the principles.** "Teach the mental model" and spaced review exist to help learning. Keeping the lower box means a learner might see a card a little early; keeping the higher one means they might miss a review they needed. The lower box is safer for learning and just as simple.
4. **Log it.** A short entry is enough:

```
## Review cards in guest merge
Date: milestone 6
Context: SPEC 5.16 defines merge rules for completions, XP and code, not review cards.
Decision: when both sides have the same card, keep the lower box and its due date.
Why: simplest rule; errs toward reviewing more often, which fits "teach the mental model".
Revisit if: learners report too many repeated cards after signing up.
```

5. **Make it easy to change.** Put the rule in one function with a test, so reversing the decision is a one-line change.

This is judgment made visible. Anyone can later see what you decided and why, and change it if they know better.

## Saying "I don't know" and "I was wrong"

Two short sentences that many engineers find hard to say, and that senior engineers say often.

**"I don't know"** is not a weakness. It is accurate information. Pretending to know leads others to rely on something that is not true. Better still is "I don't know, and here is how I will find out by tomorrow." In a design review, "I don't know whether a worker created inside a sandboxed frame inherits its opaque origin; let me write a test" is far more useful than a confident guess.

**"I was wrong"** builds trust faster than almost anything else. When the evidence shows your approach was mistaken, say so plainly, explain what you learned and help fix it. Engineers who never admit mistakes make others afraid to admit theirs, and a team where people hide mistakes finds them late. [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) builds on this in a blameless setting.

A good format when you were wrong: what I said, what turned out to be true, what I am doing about it.

> "On Monday I said the loop guard covered `do...while`. It does not; Ben's test shows a `do...while (true)` runs until the worker is killed at five seconds. I am adding the case to the transform and a test today."

## Leaving things better

When you work in an area, leave it a little better than you found it. Fix the misleading comment. Add the missing test for the bug you just understood. Update the README section that sent you the wrong way. Rename the confusing variable.

Keep these improvements small and related to your work, so they do not bloat your pull request or surprise reviewers. A one-line clarification in a separate commit is welcome; a rewrite of an unrelated module is not. [Refactoring safely](../03-quality/04-refactoring-safely.md) covers how to do larger cleanups without risk.

Over months, a team where everyone does this has a codebase that gets easier to work in, not harder.

## Avoiding hero mode

Hero mode is when one person repeatedly saves the day: stays late to fix the release, is the only one who understands the runner, answers every question in the channel at midnight. It feels like ownership. It is often the opposite.

Heroics hide problems that should be fixed structurally. If the release keeps needing a late-night rescue, the release process is broken. If only one person understands the runner, the team has a single point of failure. And heroes burn out, at which point the knowledge leaves with them.

A senior owner does the opposite:

- **Spreads knowledge.** Pairs others into the scary areas, writes the docs, makes sure at least two people can debug the sandbox.
- **Fixes the system, not just the instance.** After the second late-night fix, adds the check in CI that would have caught it.
- **Says no or not yet.** Protects sustainable pace, because tired engineers make the mistakes that need heroes.
- **Makes themselves less necessary.** The best sign that you owned something well is that it keeps working when you go on holiday.

## Key takeaways

- Seniority is mostly about scope, independence, judgment under ambiguity, raising the team's output and reliable follow-through, not about writing more code.
- Own outcomes, not tasks: for "guest progress survives sign-up" that means design, implementation, tests, monitoring, docs and checking after release.
- Decide reversible things quickly and slow down for irreversible ones; match effort to real consequences and prefer boring, well-understood technology.
- When the spec is silent, choose the simplest option that fits the product's principles, log it in `DECISIONS.md` with a reason and a "revisit if," and make it easy to change.
- Say "I don't know" and "I was wrong" plainly, leave code better than you found it, and fix systems instead of playing the hero.

## Try it

Pick a feature you recently finished. Write the outcome it serves in one sentence, then build a table like the one in this chapter with rows for design, implementation, tests, monitoring, docs and follow-up. Mark which rows are truly done. Pick the weakest row and fix it this week. Then find one place in your current project where the spec or ticket was silent and you made a choice without recording it. Write the decision entry, using the format above, and add it to your team's decision log. For a Hoist-specific version, do this for the merge after completing [Exercise 8: Design the guest merge and property-test it](../07-practice/08-guest-merge-property-tests.md).

## Senior signals

- Their "done" updates mention tests, monitoring, docs and known gaps, not only that the pull request merged.
- When requirements are silent, they make a choice, write a short decision record with a reason and a "revisit if," and keep moving without waiting to be told.
- They publicly correct their own earlier statements when evidence contradicts them, and they arrange for others to learn the areas only they understand.

---

Next: [Career ladders and how to use them](06-career-ladders.md)
