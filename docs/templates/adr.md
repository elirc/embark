# Template: architecture decision record

**How to use.** Write one ADR per significant decision: one that is costly to reverse, that affects more than one part of the system, or that people will later ask "why?" about. Keep ADRs short (one or two pages), number them in order, store them next to the code, and never edit an accepted ADR's decision; write a new one that supersedes it. See [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) for when to choose an ADR over a design doc, and [Exercise 7: Write an ADR for the SQLite driver](../07-practice/07-adr-sqlite-driver.md) for practice.

---

# ADR <number>: <decision as a short imperative phrase>

| Field | Value |
|---|---|
| Status | *Proposed, Accepted, Deprecated, or Superseded by ADR-<n>* |
| Date | *Date the status last changed* |
| Deciders | *Who made or approved the decision* |
| Review date | *When to check whether this still holds, or the event that should trigger a review* |

## Context

*The forces at play: the problem, the constraints (from the spec, the platform, the team), and anything that makes this decision necessary now. Write it so that a reader in a year, who does not remember any of the discussion, understands why a decision was needed. Facts and constraints only; the choice comes next.*

## Decision

*One or two sentences, in active voice: "We will ...". Then any details needed to apply the decision consistently.*

## Consequences

### Positive

*What becomes easier or better.*

### Negative

*What becomes harder, slower, riskier or more expensive. Be honest; an ADR with no negatives has not been thought through.*

### Neutral

*Changes that are neither good nor bad but that people need to know about: new conventions, new files, things to update in onboarding.*

## Alternatives considered

*Each real alternative with a sentence or two on what it offered and why it was not chosen. Describe each at its strongest. Include the conditions under which you would choose it instead.*

| Option | Strengths | Why not chosen |
|---|---|---|
| *Option* | *What it does well* | *The deciding reason* |

## Notes

*Optional: links to experiments, benchmarks you ran (with method and environment), documentation you checked and the date you checked it.*

---

## Example (illustrative, for Hoist)

### ADR 0004: Use IndexedDB via idb-keyval for guest progress

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 2026-02-03 |
| Deciders | Runner and progress owners |
| Review date | When guest data needs querying by anything other than its key, or when the guest store's size becomes a support issue |

**Context.** Hoist lets anyone learn without an account (`SPEC.md` sections 3 and 5.16). Guest completions, saved code and review cards must survive closing the browser, and must later merge into an account. Saved code for a multi-file project can be tens of kilobytes, and a learner may have many projects. The data is read and written from the main thread and possibly from workers. The spec names IndexedDB through idb-keyval in its stack table, and this ADR records why that choice holds.

**Decision.** We will store guest data in IndexedDB using idb-keyval, with one key per logical record (for example `completion:task:<id>` and `code:project:<slug>`), each value validated with the same Zod schemas as the server's API bodies when read back.

**Consequences.**

*Positive.*
- Asynchronous API, so large saves do not block the main thread.
- Stores structured values directly, without manual JSON string handling.
- A very small dependency with a simple promise-based API that is easy to fake in unit tests.
- Available in workers as well as pages.

*Negative.*
- idb-keyval is a key-value store over a single object store. There are no secondary indexes, so "all completions for a track" means reading keys by prefix and filtering in code.
- Browsers may evict site storage under pressure unless persistence is granted. We will request persistent storage after the first completion, and the merge on sign-up remains the only durable backup.
- Changes to the shape of stored values need a version in the key or value and a migration on read, because idb-keyval does not expose IndexedDB's upgrade hook.

*Neutral.*
- A `GuestStore` interface wraps idb-keyval, so tests use an in-memory implementation and a future switch touches one module.

**Alternatives considered.**

| Option | Strengths | Why not chosen |
|---|---|---|
| localStorage | Simplest API; synchronous | Synchronous writes block the main thread; strings only; small per-origin quota; not available in workers |
| Raw IndexedDB API | No dependency; full feature set | Verbose, event-based API that is easy to misuse; we do not need indexes yet |
| idb (promise wrapper with full IndexedDB features) | Indexes, transactions, versioned upgrades | More than we need today; a reasonable upgrade path if we need indexes |
| SQLite compiled to WebAssembly over the Origin Private File System | Same query language as the server | Large download for every guest; more components to run; harder to test |

**Notes.** Before this ADR moves to Accepted, run a size and timing check (for example, saving a ten-file project many times in a local test page in two browsers) and link the method and results here.
