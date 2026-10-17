# Template: RFC for a cross-team change

**How to use.** An RFC (request for comments) is a proposal you send to every team a change touches, with a fixed comment period and one named person who decides. Use it when a change affects code, data or workflows that other teams own, so you need their comments and agreement before anyone decides. It is not a [design doc](design-doc.md). A design doc asks one team's reviewers "is this the right design?" An RFC asks everyone affected "can you live with this, and what will it cost you?" So its main extra parts are the affected-parties table, the migration burden on others, the comment process and the decision record. If only your team is affected, write a design doc. If the decision is already made and you only need to record it, write an [ADR](adr.md). Send the RFC out early as a draft, before you are attached to the answer. Set a comment deadline one to two weeks away, and give a written response to every comment, even when the response is "no, because...". Read [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) for the document family, [Influence without authority](../06-people/02-influence-without-authority.md) for winning agreement from people who do not report to you, [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md) for the review meeting that often closes the comment period, and [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) for carrying out a change while old and new versions are both still in use. Copy everything below the line and replace the italic guidance.

---

# RFC <number>: <proposal as a short phrase>

| Field | Value |
|---|---|
| Author | *Your name* |
| Status | *Draft, Open for comments, Final comment period, Accepted, Rejected, or Withdrawn* |
| Decider | *One named person who makes the call when the comment period ends. Name a person, not a group, so that someone clearly owns the call.* |
| Comment deadline | *A date one to two weeks after the RFC opens. The final comment period is the last few days before it, announced so no one is surprised.* |
| Affected teams | *Every team or group named in the affected-parties table* |
| Related | *Issue, spec section, design docs or ADRs this builds on or replaces* |

## Summary

*Three sentences a busy reader can act on: what you propose, who it affects, and what you need from them by when. Many readers will stop here, so the ask must be in this section.*

## Motivation

*The problem, with evidence: counts, incidents, support requests, a spec gap, a limit someone hit. Say what happens if nobody acts. Keep the solution out of this section.*

## Proposal

*The change itself, specific enough that each affected team can estimate its own work. Give data shapes, interfaces and the order of events. If a full design exists, link the design doc and summarise it here rather than repeating it.*

## Affected parties

*One row per team or group whose code, data or workflow changes. Ask each one to check its own row. A row you filled in without asking them is a guess.*

| Team or group | What changes for them | Effort required | Who must approve | Sign-off status |
|---|---|---|---|---|
| *Name* | *Concrete: files, commands, habits* | *Rough size, in their estimate, not yours* | *A named person* | *Not asked, Asked, Approved, or Objects* |

## Compatibility and migration

*This section is about the cost to other people. Answer four questions.*

- *What breaks? List every consumer that stops working, compiling or validating on the day the change lands.*
- *What is the deprecation window? Say how long the old form keeps working after the new one ships, and what tells people it is going away.*
- *In what order do the owners change things? Number the steps and name an owner for each. Usually the readers of the data change first, then the writers, and the old form is removed last.*
- *How do old and new coexist? Describe the period when both forms are valid, and how you will know it is safe to end it.*

## Alternatives considered

*At least two real alternatives, each described at its strongest, plus "do nothing". For each one, say what it would cost the affected teams, not only what it would cost you.*

## Costs and risks

*Total effort across all teams, not only yours. The risks to each party, and what reduces each one. Name anything that cannot be undone.*

## Unresolved questions

*Questions the comment period should answer, each addressed to the person or team best placed to answer it. Move each one to the comment log once it is answered.*

## Comment log

*Every comment gets a written response here, whether you accept it, decline it or defer it. Someone who commented should be able to find their point and see what happened to it without asking you. Summarise each comment and link to the original thread.*

| Date | Who | Comment summary | Response | Resolved |
|---|---|---|---|---|
| *Date* | *Name and team* | *The point in one or two sentences* | *What changed in the RFC, or why nothing did* | *Yes or no* |

## Decision

*Filled in by the decider when the comment period ends: who decided, what they decided, and why. Record any dissent by name, with the objection stated the way the dissenter would state it. Note whether they chose to disagree and commit, which means putting the objection on the record and then helping the accepted plan succeed. Say what evidence would reopen the decision.*

## Follow-up work

| Task | Owner | Team | Due |
|---|---|---|---|
| *One piece of work the decision creates* | *A named person* | *Team* | *Date or milestone* |

---

## Example excerpt (illustrative, for Hoist)

*This example shows three sections. It is not a complete RFC. Hoist is built by one small group, so the "teams" below are areas of ownership, treated as if a different person owned each one. The proposal is invented; the code it describes is real.*

**Background, checked against the code.** Every hint list in Hoist has exactly three entries. `HintsSchema` in `lib/content/schemas-base.ts` is a three-item tuple: a nudge, a concept reminder and a near-solution, as `SPEC.md` section 5.8 requires. Lesson exercises and project tasks both use it in `lib/content/schemas.ts`. `npm run validate:content` (`scripts/validate-content.ts`) parses every content module against these schemas and checks that each hint compiles as inline Markdown. Practice variants do not use the schema: `lib/practice/types.ts` declares its own `hints: [string, string, string]`, and `lib/practice/catalog.ts` builds the three strings. The hint panel, `components/workspace/HintPanel.tsx`, already accepts `readonly string[]` and shows "(n of total)", so the display copes with any length today. The AI tutor extension point in `lib/workspace/assistant.ts` receives the hints revealed so far. A search for `hints:` under `content/` finds over 900 matching lines, so any format change touches a lot of authored text. Do not confuse learner hints with `scripts/compile-hints.ts`, which deals with V8 compile hints, an unrelated performance feature.

**Summary.** RFC 014 proposes that each hint carry a tag (`nudge`, `concept` or `near-solution`) and that a list hold one to five hints instead of exactly three, so short tasks can have one hint and hard ones can have extra concept reminders. Content authors, the content validator, the workspace UI and practice generation are affected; existing three-item lists stay valid for one release while a codemod (a script that rewrites source files) converts them. We need each owner's effort estimate and any objection by 2026-10-30.

**Affected parties.**

| Team or group | What changes for them | Effort required | Who must approve | Sign-off status |
|---|---|---|---|---|
| Content authors (`content/`) | New hint shape in lesson and project files; three-item lists still accepted until removal | None during the window; review the codemod's output | Curriculum lead | Asked |
| Content tooling (`lib/content/`, `scripts/validate-content.ts`) | Schema accepts both shapes; new rules such as "the near-solution hint comes last" | About 2 days, their estimate | Tooling owner | Approved |
| Workspace UI (`components/workspace/HintPanel.tsx`) | Label each hint by its tag instead of "Hint 1"; the "stuck" prompt after three failed attempts is unchanged | About 1 day | UI owner | Approved |
| Practice generation (`lib/practice/`) | Its own tuple type in `types.ts`; three hints built in `catalog.ts` | About half a day to add tags, if it keeps three hints | Practice owner | Objected; approved after the 2026-10-21 change |

**Comment log (two rows).**

| Date | Who | Comment summary | Response | Resolved |
|---|---|---|---|---|
| 2026-10-21 | Practice owner | Generated variants always need all three kinds; one to five hints adds choice with no benefit here | Agreed: practice keeps exactly three, now tagged. The RFC no longer asks `lib/practice/` to support other lengths | Yes |
| 2026-10-23 | Curriculum lead | If a task has only one hint, learners lose the concept link that `SPEC.md` section 5.8 promises | Open. Proposed rule: the validator requires one `concept` hint in every list. This needs a spec change, so the decider will rule on it | No |
