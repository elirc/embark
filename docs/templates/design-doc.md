# Template: design doc

**How to use.** Copy everything below the line into a new file, replace the italic guidance with your own text, and delete any guidance you no longer need. Write the context, goals and non-goals first and get a reviewer to agree on them before you write the proposal; most design disagreements are really goal disagreements. For when to write a design doc and how to run the review, see [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) and [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md).

---

# Design: <short name of the change>

| Field | Value |
|---|---|
| Author | *Your name* |
| Status | *Draft, In review, Approved, Implemented, or Abandoned* |
| Reviewers | *Names, and what you want from each (for example "security review of the token flow")* |
| Date | *Date of the current revision* |
| Related | *Issue, milestone, earlier docs or ADRs* |

## Context

*What is true today, and why it is a problem or an opportunity. Facts, not the solution. A reader who knows the codebase but not this problem should understand it after this section. Link to the spec section or incident that started this.*

## Goals

*A short list of outcomes this design must achieve. Make each one checkable: "a guest's completions survive sign-up" rather than "good sync".*

## Non-goals

*Things a reasonable reader might expect this design to do, which it deliberately does not. This section prevents scope creep and wasted review comments.*

## Proposal

*The design itself. Start with a one-paragraph overview, then the details: data shapes, interfaces, sequence of events, where code lives. Use a diagram or a numbered sequence where flow matters. Be specific enough that two engineers would build roughly the same thing.*

## Alternatives considered

*At least two real alternatives, each described at its strongest, and why you did not choose it. "Do nothing" is often a valid alternative and worth stating.*

## Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| *What could go wrong* | *Low, medium, high* | *Low, medium, high* | *What reduces it, or why you accept it* |

## Cross-cutting considerations

### Security and privacy

*New data stored or sent? New trust boundary crossed? Input that must be validated? Who can read what? See [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).*

### Accessibility

*Any user-facing change: keyboard path, screen reader announcements, focus management, motion. Write "No user-facing change" if true.*

### Performance

*Effect on bundle size, start-up, request count, database load. Name any budget this touches.*

## Testing plan

*Which levels of test cover which risks: unit, property, integration, end to end, manual. Name the tests that would fail if the design were implemented wrongly.*

## Rollout and rollback

*How this reaches users: behind a flag, in stages, all at once. What you will watch after release. How to undo it, including any data that cannot be undone.*

## Open questions

*Questions you need answered before or during implementation, each with an owner if possible. Remove them as they are answered and record the answers in the decision log.*

## Decision log

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| *Date* | *What was decided* | *Why* | *Who* |

---

## Example excerpt (illustrative, for Hoist)

*This example shows the level of detail expected in a few sections. It is not a complete document.*

**Context.** Hoist lets guests learn without an account. Their completions, saved code and review cards live in IndexedDB under a local user id. `SPEC.md` (section 5.16) says that on sign-up or log-in this data merges into the account with three rules: union of completions, highest XP per item, most recently edited code per file. The spec does not say how to merge `solution_revealed` or review cards, and the `saved_code` table stores one `updated_at` per scope rather than per file.

**Goals.**
- Every completion recorded as a guest appears in the account after merge.
- No item's XP goes down because of a merge.
- Running the merge twice, for example after a retried request, gives the same result as running it once.

**Non-goals.**
- Merging two signed-in accounts.
- Real-time collaboration or conflict resolution across simultaneously active devices.

**Proposal (overview).** The client sends its full guest snapshot to `POST /api/progress/sync` with a merge flag and an idempotency key. The server runs a pure `merge(account, guest)` function inside one transaction and returns the merged state. The client replaces its local store with the response and clears the guest id. Per-file timestamps are added inside the `files` JSON so that "most recent per file" can be honored without a schema change to the table's columns.

**Open questions.**
- If one side revealed the solution and the other did not, which XP and flag win? Owner: product. Proposed rule: take both from the record that supplies the higher XP, so the stored pair stays consistent.

**Decision log.**

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| 2026-03-12 | Review cards present on both sides keep the lower box | Errs toward more review; a learner loses nothing but a few extra questions | Design review |
