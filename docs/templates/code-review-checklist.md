# Template: code review checklist

**How to use.** Use the general section on every review, then add the Hoist sections that match the files the change touches. This is a prompt for your attention, not a form to fill in: you do not need to tick every box in a comment, but you should be able to say you considered each one that applies. Put the most important comments first, label each comment's weight (blocking, suggestion, question, nit), and see [Code review](../03-quality/05-code-review.md) for how to write comments that help.

---

## Before you read the code

- [ ] I know what problem this change solves, why now, and which milestone, issue or spec section it relates to.
- [ ] The change is small enough to review well, or I have asked for it to be split.
- [ ] I have run the branch or opened the preview if the change is user-facing.

## General

### Intent

- [ ] The code does what the description says, and nothing surprising beyond it.
- [ ] Any behavior change not mentioned in the description is called out.

### Design

- [ ] The change fits the existing structure, or the description explains why it departs from it.
- [ ] New modules have a clear single purpose and a small interface.
- [ ] Nothing is built for a need the spec does not have.
- [ ] Decisions that are hard to reverse are recorded (an ADR, or a line in `DECISIONS.md`).

### Correctness

- [ ] Edge cases are handled: empty, one, many, duplicates, very large.
- [ ] Asynchronous code handles ordering, cancellation and stale results.
- [ ] Equality uses `===`; types are not widened to `any` or asserted without a reason.

### Errors

- [ ] Failures are handled where something useful can be done, propagated otherwise, and never swallowed silently.
- [ ] Errors shown to users are specific and kind; errors logged for engineers carry enough context to debug.

### Tests

- [ ] New behavior has tests at the right level (unit for logic, end to end for flows).
- [ ] Tests would fail if the change were reverted (I checked one).
- [ ] Tests are deterministic: no real clock, randomness or network without control.

### Naming and readability

- [ ] Names say what things are or do, in the domain's words (task, step, completion).
- [ ] A newcomer could follow the main path; comments explain why, not what.

### Documentation

- [ ] README, `docs/` or inline docs are updated where behavior, setup, scripts or environment variables changed.

## Hoist-specific

### Sandbox and runner (`lib/runner/`)

- [ ] Learner code still runs only in the worker or the `sandbox="allow-scripts"` iframe; `allow-same-origin` is not added.
- [ ] The frame's Content-Security-Policy still blocks network access.
- [ ] Every new message type is in the versioned protocol schema and validated on receipt; the host checks `event.source`.
- [ ] Loop guard, timeouts and console limits still apply to any new run path.
- [ ] Security tests that attempt cookie, storage, parent and network access still pass.

### Content schema and validator (`lib/content/`, `scripts/validate-content.ts`)

- [ ] Types are inferred from Zod schemas, not written twice.
- [ ] New content fields are validated, with a clear error message naming the file and field.
- [ ] `npm run validate:content` passes, and any new validator rule has a deliberately broken fixture that fails.
- [ ] Checks remain pure functions over a run result, each with its own failure message.

### Progress and sync (`lib/progress/`)

- [ ] Merge and sync logic stays pure and is covered by property tests where rules apply to all inputs.
- [ ] Replayed events are idempotent; idempotency keys are created at enqueue time.
- [ ] XP values match section 5.15 of the spec, and solution reveal still halves task XP.
- [ ] Guest and account stores keep the same shapes.

### Auth and API (`app/api/`, `lib/auth/`)

- [ ] Every request body is validated with Zod, and errors are typed JSON.
- [ ] Mutating routes check the Origin header; auth routes are rate-limited.
- [ ] No secret, token or password hash is logged or returned.
- [ ] Session cookie flags (httpOnly, SameSite=Lax, Secure in production) are unchanged or deliberately changed.

### UI and accessibility (`components/`)

- [ ] Every control is reachable and operable by keyboard, with visible focus.
- [ ] Controls have accessible names; status changes use live regions.
- [ ] Colors come from tokens and meet contrast in both themes.
- [ ] Motion is under 200 ms and respects reduced-motion settings.
- [ ] The layout works at 360 px wide and below 900 px uses the tabbed workspace.
- [ ] axe in Playwright reports no serious or critical issues on affected routes.

### Performance

- [ ] No heavy dependency is added to the first-load bundle; heavy features are lazy-loaded.
- [ ] Bundle and Lighthouse budgets still pass in CI.
- [ ] No unbounded work on the main thread during typing (live preview remains debounced).

## Before you approve

- [ ] Blocking comments are labelled, and everything else is clearly optional.
- [ ] I have said specifically what is good about the change.
