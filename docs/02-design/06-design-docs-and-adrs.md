# Writing design docs and ADRs

> **Reading time:** 13 minutes
> **Prerequisites:** [Designing for change](01-designing-for-change.md), [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md)
> **Summary:** Write a design doc to think through a large change with others before you build it, write an ADR to record one important decision and why, and keep both short enough that people actually read them.

## Why write anything down

Code shows what a system does. It rarely shows why. Six months from now, someone will look at Hoist's runner and ask why console mode runs in a Web Worker while dom mode runs in an iframe, or why `completions` has no id column. If the answer lives only in someone's memory, it is lost when they move teams, and the next person may "fix" a deliberate choice.

Writing also improves the decision itself. A design that seems obvious in your head often shows gaps the moment you try to explain it in plain sentences to someone who was not in the room. A written proposal lets several people review it asynchronously, in their own time, which is cheaper and more inclusive than a long meeting.

There are two main documents for this: the design doc and the architecture decision record (ADR). They have different jobs.

## Design doc, ADR, or nothing

Choose by the size of the change and how hard it is to reverse.

| Situation | Write | Example from Hoist |
|---|---|---|
| A local, reversible choice | Nothing beyond a clear PR description | Renaming a helper, moving a component |
| The spec is silent and the choice is small | A line in `DECISIONS.md` | Choosing a debounce delay for sync |
| One decision that is costly to reverse, with real alternatives | An ADR | How the console-mode worker gets an isolated origin |
| A multi-part change, several decisions, weeks of work, or more than one team | A design doc, which may spawn ADRs | The whole progress and sync system in milestone 6 |

The middle rows overlap, and that is fine. The test is simple: will someone later need to know why, and would getting it wrong cost more than an hour to undo? If yes, write it down. [Designing for change](01-designing-for-change.md) covers how to spot the irreversible decisions that deserve this care.

## Anatomy of a good design doc

A design doc proposes how to build something before you build it. Its readers are your reviewers now, and the next maintainer later. The sections below are the ones that pull their weight.

**Context.** What exists today and what problem we are solving. Link to the spec or ticket instead of copying it. Two or three paragraphs.

**Goals and non-goals.** Goals are the outcomes that define success. Non-goals are things a reader might expect the design to do that it deliberately does not. Non-goals are the most underrated section, because they stop scope creep and save reviewers from asking. For Hoist's sync design, a sensible non-goal is "real-time collaborative editing of one file from two devices".

**Proposal.** The design itself: components, data shapes, interfaces, a diagram if it helps. Be concrete enough that a reviewer can find a flaw. Vague proposals get vague approval and then fail in code review.

**Alternatives considered.** Two or three other approaches and why you did not pick them. This is where reviewers gain trust in your proposal. If you cannot name a reasonable alternative, you probably have not thought about the problem enough.

**Risks.** What could go wrong, and how you will notice and limit the damage. Include security, data loss, performance and accessibility where they apply.

**Rollout.** How the change reaches users safely: feature flags (see [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)), migrations in expand/contract steps, tests that must pass, and how to roll back.

**Open questions.** What you do not know yet. Listing them honestly invites help and prevents reviewers from assuming you have answers you lack.

### Design doc template

The handbook keeps a copy at [Template: design doc](../templates/design-doc.md). Here it is in full.

```markdown
# Design: <short name>

- **Author:** <name>
- **Reviewers:** <names, and what you want from each>
- **Status:** Draft | In review | Approved | Implemented | Abandoned
- **Last updated:** <YYYY-MM-DD>

## Context
<What exists today. What problem we are solving and for whom. Links to the spec, tickets and prior docs.>

## Goals
- <Outcome that defines success, measurable where possible>

## Non-goals
- <Something a reader might expect that this design deliberately does not do>

## Proposal
<The design. Components and their responsibilities, interfaces and data shapes,
a diagram if it helps. Enough detail that a reviewer can find a flaw.>

## Alternatives considered
### <Alternative A>
<What it is, and why we are not choosing it.>
### <Alternative B>
<What it is, and why we are not choosing it.>

## Risks and mitigations
| Risk | Likelihood | Impact | Mitigation | How we will notice |
|---|---|---|---|---|

## Rollout and rollback
<Flags, migrations, ordering of deploys, tests that must pass, how to undo.>

## Testing
<What will be tested at each level, and what would prove the design works.>

## Open questions
- <Question, and who can answer it>

## Decisions made
- <Link to each ADR this design produced>
```

## Anatomy of an ADR

An architecture decision record captures one decision, with its context and consequences, at the moment it was made. Michael Nygard popularized the format in a 2011 blog post, and most teams use a version of his structure:

- **Title:** a short noun phrase naming the decision, with a sequence number.
- **Status:** Proposed, Accepted, Deprecated, or Superseded by another ADR.
- **Context:** the forces at play: constraints, requirements, what is known and unknown.
- **Decision:** what we will do, stated in full sentences, in the active voice.
- **Consequences:** what becomes easier, what becomes harder, and what we must now do because of this choice. Good and bad.

An ADR is short, often under a page. It does not argue every detail. It records enough that a future reader can understand why the choice made sense at the time, and judge whether it still does.

### ADR template

The handbook keeps a copy at [Template: architecture decision record](../templates/adr.md). Here it is in full.

```markdown
# ADR <NNNN>: <Decision as a short noun phrase>

- **Status:** Proposed | Accepted | Deprecated | Superseded by ADR <NNNN>
- **Date:** <YYYY-MM-DD>
- **Deciders:** <names>
- **Related:** <design doc, spec section, other ADRs>

## Context
<The problem and the forces at play: requirements, constraints, risks,
what we know and what we do not. Neutral in tone; no decision yet.>

## Options considered
1. **<Option A>:** <one or two sentences, main pro and con>
2. **<Option B>:** <one or two sentences, main pro and con>
3. **<Option C>:** <one or two sentences, main pro and con>

## Decision
<What we will do, in full sentences. "We will ...">

## Consequences
- **Positive:** <what becomes easier or safer>
- **Negative:** <what becomes harder, slower or riskier>
- **Follow-up:** <work, tests or checks this decision requires>

## Verification
<How we will know the decision is working, and what result would make us revisit it.>
```

The "Options considered" and "Verification" sections are additions to the classic format. They are cheap, and they answer the two questions reviewers ask most: what else did you consider, and how will we know if this was wrong?

## From a DECISIONS.md line to an ADR

The spec tells the builder to log every choice made where the spec is silent in `DECISIONS.md` at the repo root. That is a good habit, and most entries should stay as one or two lines. But some entries turn out to carry real risk, and those deserve to become ADRs.

Here is the kind of entry that might appear during milestone 2:

```text
- Console mode: worker is created from inside the sandboxed iframe rather than by the
  host page, so learner code does not run in Hoist's origin.
```

That line is fine as a reminder, but it hides a lot. Why does the origin matter? What else was considered? What has to be true for this to work? A reader cannot tell whether it is a security decision or a matter of taste. Here is the same decision as an ADR.

### Worked example

```markdown
# ADR 0004: Start the console-mode worker inside the opaque-origin sandbox frame

- **Status:** Proposed
- **Date:** 2026-10-01
- **Deciders:** runner owners
- **Related:** SPEC.md section 4 (Code runner), section 10 (Quality)

## Context
SPEC.md runs console mode in a Web Worker that the host terminates after 5 seconds.
A worker created by the host page runs in Hoist's own origin. Learner code in it could
open Hoist's IndexedDB (guest progress, the sync queue) or send same-origin requests,
which the acceptance criteria forbid. The dom and canvas iframe already has an opaque
origin and a CSP that blocks network access.

## Options considered
1. **Host-created worker with globals removed before learner code runs.** Simple, but
   it is a deny-list: any global we forget is an escape.
2. **Run console mode in the sandbox iframe, no worker.** One sandbox, but a hang the
   loop guard misses may share the host's main thread and freeze the page.
3. **Create the worker from inside the opaque-origin frame.** The worker inherits the
   opaque origin and the frame's restrictions, and can still be terminated.

## Decision
We will create the console-mode worker from inside the sandboxed iframe. The frame
relays protocol messages between worker and host, and terminates the worker on the
host's instruction or after 5 seconds. The host can also remove the whole frame.

## Consequences
- **Positive:** learner code never runs in Hoist's origin in any mode; one isolation
  model to reason about.
- **Negative:** an extra message hop; a little more startup time; the relay must
  validate and size-cap messages like any other protocol endpoint.
- **Follow-up:** Playwright tests in Chromium, Firefox and WebKit that try to read
  IndexedDB, cookies and the parent page, and to fetch, from console-mode code.

## Verification
Accept this ADR only if the tests above pass in all three engines. If any engine
refuses to start a worker from an opaque origin, revisit and compare options 1 and 2.
```

Notice that the status is Proposed, not Accepted. The decision depends on browser behavior that must be proven with tests, so the ADR says so and names the test that would make it Accepted. Being honest about what you have not verified is a strength in a design document, not a weakness. [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) looks at the threats behind this choice.

## Getting useful feedback

A design doc that nobody reads is a diary. To get real review:

1. **Share early.** Send a one-page draft with the context, goals, and a rough proposal before you have written any code. Changing a paragraph is cheaper than changing a pull request.
2. **Ask specific people specific questions.** "Ana, can you check the merge rules for data loss? Ravi, does the rollout plan work with the service worker cache?" A general "any thoughts?" gets general silence.
3. **Review asynchronously first.** Let people comment in the doc. Hold a meeting only for disagreements that comments cannot settle, and come with the options written down. [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md) covers how to run that meeting.
4. **Close the loop.** Record the outcome in the doc: what changed because of feedback, which open questions were answered, and which ADRs were written.

Separate disagreement about facts ("WebKit does not allow this") from disagreement about values ("we care more about simplicity than isolation here"). Facts are settled by testing. Values are settled by the person who owns the decision, after hearing everyone.

## How documents age

Every design document starts going out of date the day it is approved. Plan for that rather than pretending otherwise.

**ADRs are immutable once accepted.** Do not edit an accepted ADR to reflect a new decision. Write a new ADR, mark the old one "Superseded by ADR 0009", and link back from the new one. The chain of records is the history, and the history is the point.

**Design docs are snapshots.** After implementation, set the status to Implemented and add a short note at the top listing any places where the build diverged from the plan. Do not rewrite the body to match the code; the code is the current truth, and the doc explains how you got there.

**Keep them near the code.** A folder such as `adr/` in the repository, reviewed in pull requests like code, ages better than a wiki page nobody can find.

## Keeping them short

Long documents do not get read, and unread documents do not get reviewed. A few habits keep length down:

- Aim for one to three pages for a design doc and under one page for an ADR.
- Let non-goals do the cutting. Every non-goal is a section you do not have to write.
- Link instead of copying. Point at `SPEC.md` sections, other ADRs and tickets.
- Use a table or a small diagram where prose would take three paragraphs.
- Put the decision near the top. Readers should learn what you propose in the first minute.

If a design doc keeps growing, that is often a sign the change should be split into smaller pieces, each with its own short doc.

## Key takeaways

- Match the document to the decision: nothing for reversible local choices, a `DECISIONS.md` line for small gaps, an ADR for one costly decision, a design doc for a multi-part change.
- A good design doc states context, goals and non-goals, a concrete proposal, alternatives, risks, rollout and open questions.
- An ADR records one decision with its status, context, decision and consequences, and stays under a page.
- Promote a `DECISIONS.md` line to an ADR when the choice carries risk or is hard to reverse, and say plainly what still needs verifying.
- Get feedback early from named reviewers with specific questions, supersede ADRs rather than editing them, and keep every document short.

## Try it

Take one decision from the Hoist spec that you think is costly to reverse, such as using SQLite through Drizzle and better-sqlite3. Write the one-line `DECISIONS.md` entry first. Then expand it into an ADR using the template above, with at least three options considered and a Verification section that names a concrete test or measurement. Ask one colleague to review it with a single specific question. [Exercise 7: Write an ADR for the SQLite driver](../07-practice/07-adr-sqlite-driver.md) gives you a fuller brief for this task.

## Senior signals

- They write a short design doc before starting multi-week work, share it with named reviewers and specific questions, and change the plan in response.
- They record costly decisions as ADRs with real alternatives and consequences, including the downsides of the option they chose.
- They mark old ADRs as superseded and link the replacement, instead of silently editing history or leaving stale docs in place.

---

Next: [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
