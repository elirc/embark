# Code review

> **Reading time:** 12 minutes
> **Prerequisites:** [Testing strategy and the pyramid](01-testing-strategy.md), [Refactoring safely](04-refactoring-safely.md)
> **Summary:** How to give and receive code review so it builds shared understanding and catches the defects that matter, with a review checklist tailored to Hoist's sandbox, content, sync and UI code.

## What review is for

Code review has four jobs, roughly in this order of value:

1. **Shared understanding.** After review, at least two people understand the change, why it was made, and how it fits. That matters more over a year than any single bug caught.
2. **Finding defects.** Especially the kinds tests miss: wrong requirements, unhandled error paths, race conditions, security holes at trust boundaries.
3. **Spreading knowledge.** Reviewers learn parts of the codebase they do not own; authors learn techniques and context from reviewers.
4. **Keeping the codebase coherent.** Consistent patterns, names and boundaries, so the next person can predict where things live.

Review is not gatekeeping. It is not a place to prove you are clever, to enforce personal taste, or to block work until it matches how you would have written it. A team where review feels like an exam gets large, rare, defensive pull requests, which are exactly the hardest kind to review well.

## Giving review

### Read the description and the tests first

Start with the pull request description. What problem does this solve? What did the author decide, and why? What is out of scope? If the description does not say, ask before reading the code; reviewing code without knowing its goal means you can only check style.

Then read the tests. Tests tell you what the author believes the code does. A missing test for an obvious case is often the most important review comment, and you will see it faster here than by reading the implementation.

### Review in passes

Trying to see everything in one read means you mostly see typos. Make several passes, each with one question:

1. **Does it do the right thing?** Does the change solve the problem in the description? Does it match the spec? For Hoist, that might mean checking that a new exercise type passes "only when all checks pass" and shows only the first failing message, as section 5.7 of `SPEC.md` requires.
2. **Design.** Is the change in the right place? Does it respect module boundaries, such as components talking to the runner only through its public interface? Will the next feature in this area be easier or harder?
3. **Correctness.** Error paths, edge cases, off-by-one, null and undefined, concurrency, time zones.
4. **Security, performance and accessibility.** Trust boundaries, input validation, work on the main thread, bundle size, keyboard and screen reader behavior.
5. **Readability.** Names, comments where the code cannot speak for itself, dead code.

Most valuable comments come from the first three passes. Most comments in weak reviews come from the last one.

### Label the intent of every comment

The author cannot tell how much you care unless you say. Prefix comments with a label:

| Label | Meaning | Author's obligation |
|---|---|---|
| **blocking** | This must change before merge: a bug, a security issue, a spec violation | Fix it, or discuss until you agree |
| **suggestion** | I think this would be better, for this reason | Consider it; either is fine |
| **question** | I do not understand; please explain | Answer, and consider whether the code or a comment should answer it instead |
| **nit** | Tiny, optional, often style | Take it or leave it |

Labels remove guessing. They also keep you honest: if you find yourself writing "blocking" on a naming preference, reconsider.

### Ask, explain, and be specific

Ask questions when you are unsure, instead of asserting. "What happens if the worker is terminated while this message is in flight?" invites the author to think and may reveal you missed something. Explain why when you request a change: "Please validate this payload with the protocol schema, because the frame is learner-controlled and anything it sends is untrusted" teaches; "validate this" does not.

Praise specifics. "Splitting the linker into a planning step made the cycle test trivial, nice" tells the author what to keep doing. A generic "looks good" tells them nothing.

Compare a weak and a strong comment on the same line:

```text
Weak:   This is wrong.
Strong: blocking: If two tabs are open, both run this migration on the same
        IndexedDB store. Could we guard it with a version check inside the
        transaction? Happy to pair on it.
```

### Approve with comments, and respond quickly

If the remaining comments are suggestions and nits, approve and say so: "Approving; the two suggestions are optional." Holding a pull request hostage for nits costs the author a context switch for little gain.

Respond quickly. A review that sits for two days forces the author to stack new work on unmerged code or sit idle. A practical team norm is a first response within one working day, even if that response is "I will need until tomorrow afternoon for a full read".

## Receiving review

**Keep pull requests small.** Small changes get careful reviews; large ones get skimmed. If a change is big, split it: tidying commits first, then the behavior change, as described in [Refactoring safely](04-refactoring-safely.md).

**Write a good description.** Problem, approach, alternatives considered, how you tested it, what to look at closely, screenshots for UI changes. The [pull request description template](../templates/pr-description.md) gives a starting shape.

**Review your own diff first.** Read it in the review tool before requesting reviewers. You will catch debug logs, stray files and at least one thing you want to explain. Leave comments on your own lines where a reviewer will likely have a question.

**Do not take it personally.** Comments are about the code, and most reviewers are trying to help. If a comment reads as harsh, assume haste rather than hostility, and if it keeps happening, raise it privately.

**Resolve disagreement with data or a call.** If a thread goes back and forth more than twice, stop typing. Write a quick test or benchmark that settles the question, or have a ten-minute call. Then write the outcome in the thread so the next reader knows what was decided and why. If the decision is architectural, it may deserve an ADR; see [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md).

## What seniors look for

Experienced reviewers spend their attention on the defects that are expensive later and hard to see in a diff.

**Hidden coupling.** A component that imports from `lib/runner/worker-host` instead of the runner's public entry point. A check that reads a field only the `dom` mode sets. A content schema change that silently changes what the validator accepts. Ask: what else breaks if this changes?

**Error paths.** The happy path gets tested. What happens when the sync request fails, the IndexedDB quota is exceeded, the worker never answers, or the content file fails Zod validation? Does the learner see a specific, calm message, and is their code safe?

**Concurrency and races.** Hoist has a classic one. Code autosaves on every change, debounced. "Reset step" restores the step's starting files after confirmation. Consider this change under review:

*Illustrative sketch, not code from the repository.*

```ts
async function resetStep(step: Step): Promise<void> {
  workspace.setFiles(step.startFiles);
  await codeStore.save({ scope: "project", scopeId: projectId, files: step.startFiles });
}
```

If the learner typed just before pressing reset, a debounced autosave of their old code is still pending. It fires after the reset and overwrites the restored files. The test that resets with no pending edits passes. The fix is to cancel the pending autosave before resetting, or to stamp every save with an increasing revision number and have the store ignore writes older than the latest one. A senior reviewer asks "what is still in flight when this runs?" on every function that writes state.

**Trust boundaries.** Anything crossing `postMessage` from the sandbox, any API request body, any data loaded from a share link, and any guest data being merged into an account is untrusted. Check that it is validated against a schema at the boundary. For sandbox messages, check that the host verifies `event.source` is the frame's `contentWindow` and does not rely on the origin string, which is `"null"` for an opaque-origin frame. [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) covers the full picture.

**Migrations and rollback.** If this change alters the database schema, the shape of `saved_code.files`, the IndexedDB guest store or the message protocol: can old data still be read? What happens if we roll back the deploy after new data was written? Is this expand-and-contract, or a one-way door?

**Test quality.** For each new test, ask: would this test fail if the code were wrong? Mentally break the implementation (flip a condition, return early) and see whether any test notices. Tests that assert only that a function was called, or that a component rendered, often would not.

**Accessibility.** New interactive elements need a role and an accessible name, keyboard operation, visible focus and correct announcements. Status changes such as "task passed" need a live region. For anything in the editor, check that the escape from Tab capture still works. [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) has the details.

**Naming.** Names are the cheapest documentation. A function called `process` or a variable called `data2` will cost every future reader a minute. Suggest a better name when you can think of one.

## A review checklist for Hoist

Use the full [code review checklist template](../templates/code-review-checklist.md) as a base. These are the Hoist-specific additions by area.

**Sandbox and runner changes (`lib/runner/`, `lib/helpers/`)**

- [ ] The iframe still uses `sandbox="allow-scripts"` only, never `allow-same-origin`, and the CSP inside the frame still blocks all network.
- [ ] Every message in either direction is validated against the versioned protocol schema; unknown versions are rejected clearly.
- [ ] The host checks `event.source` against the expected frame or worker, not `event.origin`.
- [ ] The worker is still terminated after 5 seconds, and late messages from a terminated run are ignored.
- [ ] The loop guard still covers every loop form, and error line numbers still map to the learner's source.
- [ ] Attack-style tests exist for any new capability: cookies, storage, parent access and network attempts all fail.

**Content schema changes (`lib/content/schemas.ts`, the validator)**

- [ ] Existing content still validates, or the pull request migrates it in the same change.
- [ ] New fields have defaults or are optional, so content authors are not broken mid-track.
- [ ] The validator checks the new rule, including a deliberately broken fixture that fails with a clear reason.
- [ ] Types are inferred from the schema, not written by hand alongside it.

**Progress and sync changes (`lib/progress/`, `/api/progress`)**

- [ ] The merge stays idempotent, never loses a completion, never lowers XP, and keeps the most recent code per file; property tests still pass.
- [ ] The offline queue still replays in order, and replaying an event twice is harmless.
- [ ] API bodies are validated with Zod and errors are typed JSON.
- [ ] Old guest data in IndexedDB can still be read and merged.

**UI changes (`app/`, `components/`)**

- [ ] Works by keyboard alone, with visible focus and no trap.
- [ ] Works at 360 px wide, and below 900 px the workspace tabs and sticky Check still behave.
- [ ] Respects reduced motion, and motion stays under 200 ms.
- [ ] Colors come from tokens; any new text and background pair passes AA contrast in both themes.
- [ ] Red is used only for real errors.

## Key takeaways

- Review exists for shared understanding first and defect finding second; it is not a gate for personal taste.
- Read the description and tests first, then review in passes from "right thing" through design and correctness to readability.
- Label every comment's intent, explain why, ask instead of assert, praise specifics and respond within a day.
- Seniors spend attention on hidden coupling, error paths, races, trust boundaries, migrations, test quality, accessibility and naming.
- Authors make review work by keeping changes small, describing them well, reviewing their own diff first and settling disagreements with data or a call.

## Try it

Pick a merged pull request from your team that touched state, such as a save, a cache or a sync. Review it again using the passes in this chapter and the Hoist checklist adapted to your codebase. Write at least one comment for each of the first three passes, label each comment, and include one question about something still in flight when the code runs. Then compare your comments with the original review. For a deeper drill on trust boundaries, follow up with [Exercise 3: A versioned message protocol](../07-practice/03-message-protocol-validator.md).

## Senior signals

- Their review comments carry intent labels and a reason, and the blocking ones point to concrete failure scenarios such as a pending autosave overwriting a reset.
- They review the tests as carefully as the code and ask whether each test would fail if the implementation were wrong.
- They return a first review within a working day, approve with optional comments when nothing is blocking, and move long threads to a short call with the outcome written back.

---

Next: [Linting, formatting and types as a team contract](06-linting-formatting-and-types.md)
