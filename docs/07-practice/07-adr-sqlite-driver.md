# Exercise 7: Write an ADR for the SQLite driver

> **Level:** 2 Intermediate
> **Time:** 3 to 5 hours
> **Draws on:** [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md), [Dependency management and upgrades](../05-delivery/03-dependency-management.md)
> **Summary:** Compare SQLite drivers against real criteria and record the decision.

## Goal

Write an architecture decision record (ADR) choosing how Hoist's server talks to SQLite. Compare better-sqlite3, the spec's choice, with at least two alternatives against explicit criteria, back at least two claims with your own small experiments, and reach a decision you could defend in a design review.

## Background

An ADR is a short document recording one significant decision: context, choice, consequences and rejected options. Its value appears later, when someone asks "why did we do it this way?" and the answer is a link instead of a guess.

`SPEC.md` says Hoist uses SQLite through Drizzle ORM and better-sqlite3, with the file at `./data/hoist.db`. It does not say why. It also says a fresh clone must run with `npm install && npm run dev` and no other setup. That rule matters for a database driver, because some drivers are native add-ons: compiled code that must match your operating system, CPU and Node version. When no prebuilt binary fits, `npm install` tries to compile one, which needs a C++ toolchain many machines (Windows ones especially) lack.

This is a good ADR subject because the trade-offs are real and the landscape moves. Check current facts rather than trusting anyone's memory, including this exercise's.

## Constraints

- Use the [ADR template](../templates/adr.md). One ADR, 600 to 1,500 words.
- Compare at least three options. Suggested:
  - **better-sqlite3**: a synchronous API over a native add-on.
  - **`node:sqlite`**: the SQLite module built into recent Node versions. It is relatively new; check its current stability status in the Node documentation for the version you would ship on, and record what you found and when.
  - **libSQL client** (`@libsql/client`): an asynchronous client for libSQL, a fork of SQLite, usable with a local file or a remote server.
  - **sql.js**: SQLite compiled to WebAssembly. No native build, but the database lives in memory and you must persist it yourself.
- Judge all options on the same criteria: synchronous versus asynchronous API inside Next.js route handlers; native build on Windows, macOS and Linux; Drizzle support (check Drizzle's documentation today); deployment (single server, serverless, containers); performance for Hoist's workload; maintenance health.
- Every factual claim is either checked against the library's own documentation or repository (with the date), or measured by you. No invented numbers.

## Steps

1. **Describe the workload.** From the spec: users, sessions, completions, saved code, review cards, activity days, achievements, certificates; mostly small reads and writes; a sync endpoint that applies a batch of events and returns merged state; one server process by default. This becomes your context section.

2. **Turn the workload into weighted criteria.** "The sync endpoint applies a batch atomically" points at transactions. "Runs with `npm install && npm run dev`" points at install reliability. Saying which criteria matter most is the heart of the decision.

3. **Research each option.** Read installation notes, supported platforms, open installation issues and release history. For `node:sqlite`, read the stability index on its documentation page. Date everything.

4. **Run two experiments** on the claims your decision depends on most. For example: install each driver in a clean folder (and in a container for a second operating system); time creating a table, inserting 10,000 rows in one transaction and reading them back, reporting hardware and versions; or connect each driver through Drizzle with the same schema and one query.

5. **Write the comparison table**, options as columns and criteria as rows, with short text rather than ticks.

6. **Decide** in one sentence. Agreeing or disagreeing with the spec are both fine. Name the trigger for revisiting it, such as "`node:sqlite` becomes stable in the Node LTS line we ship on and Drizzle supports it".

7. **Write the consequences**, positive, negative and neutral, including what CI, a Windows contributor and a Node major upgrade each need.

8. **Get it reviewed.** Ask someone to read only the decision and consequences and name the main risk. If they name something you missed, add it.

## Acceptance criteria

- [ ] The ADR has every template section: number, title, status, date, context, decision, consequences (positive, negative, neutral), alternatives considered and review date.
- [ ] At least three options are compared on the same written, weighted criteria.
- [ ] The `node:sqlite` entry records its stability status, the Node version and the date checked.
- [ ] Drizzle support for each option is stated with source and date.
- [ ] At least two claims are backed by your own experiment, with hardware, versions and method.
- [ ] The decision is one clear sentence with a revisit trigger.
- [ ] No claim relies on memory or unattributed numbers.

## Stretch goals

- Write a thin repository interface (for example `ProgressStore` with `applyEvents` and `snapshot`) and show how much code a driver switch would touch.
- Write a second, shorter ADR on a decision the first one forced, such as how migrations run on start-up.
- Present the ADR in a 10-minute review and record the questions asked. See [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Context | "We need a database" | Describes Hoist's workload | Workload and constraints drive the criteria directly |
| Criteria | Unstated or one-dimensional | Several, applied evenly | Weighted, with weights justified by the spec's rules |
| Evidence | Opinion and memory | Documentation checked, dated | Key claims tested, with method and limits stated |
| Alternatives | Straw men | Fair summaries | Each at its strongest, with when it would be right |
| Consequences | Positives only | Positive and negative | Operational, onboarding and upgrade effects, plus a revisit trigger |
| Writing | Long and hedged | Clear | A reader who skips to the decision understands it |

## Reflection questions

1. Which criterion did you weight highest, and what in the spec made you do so?
2. What did your experiments show that the documentation did not?
3. A synchronous driver blocks the Node event loop during each query. Under what load would that matter for Hoist, and how would you notice? (See [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md).)

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
