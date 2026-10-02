# Template: pull request description

**How to use.** Paste the template into the pull request body and fill in every section; write "None" or "Not applicable" rather than deleting a section, so reviewers know you considered it. Write the "what and why" for someone who has not seen the issue, and keep the whole description short enough to read in two minutes. A good description is the cheapest way to get a fast, useful review; see [Code review](../03-quality/05-code-review.md) and [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md).

---

## What and why

<!-- One or two sentences on what this change does, then one or two on why it is needed now. Link the spec section, issue or incident. -->

## How

<!-- The approach, in a few bullets. Point reviewers at the file or function where the important logic lives, and at anything you are unsure about. Mention alternatives you rejected if a reviewer is likely to suggest them. -->

## Screenshots or recordings

<!-- Required for any UI change. Before and after, light and dark theme, and narrow width if layout changed. For keyboard or screen reader changes, describe what is announced. Write "Not applicable" for non-UI changes. -->

## Testing done

<!-- What you ran and what you checked by hand. Name new tests. Say what is not tested and why. -->

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run test:e2e` (if flows or UI changed)
- [ ] `npm run validate:content` (if content or schemas changed)

## Risk and rollback

<!-- What could go wrong in production, how you would notice, and how to undo it. Note any data change that a revert would not undo. -->

## Checklist

- [ ] The change is focused on one thing; unrelated tidying is in a separate pull request.
- [ ] New behavior has tests that fail without the change.
- [ ] User-facing text is plain, specific and kind.
- [ ] Keyboard and screen reader behavior checked for UI changes.
- [ ] Documentation and `DECISIONS.md` updated where needed.
- [ ] No secrets, debug logging or commented-out code left behind.

## Linked issue or milestone

<!-- For example: Closes #123. Milestone 4: Lesson player and workspace. -->

---

## Example (illustrative, for Hoist)

### What and why

Adds a plain-language explanation for the loop timeout error. Today, when the loop guard stops a loop after 3 seconds, learners see only the raw `LoopTimeoutError` message. Section 5.8 of `SPEC.md` lists loop timeout among the errors that must have an explanation, a likely cause and the offending line highlighted.

### How

- Adds a `loop-timeout` rule to the error explanation table in `lib/runner/errors/`. It matches on the error name `LoopTimeoutError`, not on message text, because Hoist produces this error itself.
- The explanation names the line of the loop that ran too long (carried on the error by the loop guard) and suggests checking that the loop's condition can become false.
- The editor highlights that line using the existing error-line decoration.
- Considered: showing the loop's condition in the message. Rejected for now because conditions can be long and the highlight already points at it.

### Screenshots or recordings

Before and after of the console pane for `while (true) {}` in light and dark themes, and at 360 px wide. Screen reader check: the console live region announces "Error: This loop kept running for more than 3 seconds" once, followed by the explanation.

### Testing done

- New unit tests: rule matches `LoopTimeoutError` and reports the loop's line; nested loops report the inner loop's line.
- New e2e test: runs an infinite loop in console and DOM modes and checks the explanation and highlighted line.
- Manual: keyboard-only run and dismiss; NVDA with Firefox.
- All five commands above pass locally.

### Risk and rollback

Low. The change only adds a rule and display text. If the rule misfires, learners see the generic fallback, as they do today. Revert is safe; no stored data changes.

### Checklist

All items ticked.

### Linked issue or milestone

Milestone 4: Lesson player and workspace (error explanations).
