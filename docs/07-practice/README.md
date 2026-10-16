# Practice set

Reading about engineering builds vocabulary. Practice builds judgment. The eighteen exercises in this folder turn the chapters of this handbook into work you can finish, show to someone, and score. Most are small enough to do in an evening or a weekend; the design exercises at Level 4 take longer. Each one is shaped like a real task from the Hoist build described in `SPEC.md`, or from running and scaling it afterwards.

You do not need the Hoist repository for most of them, in case you are reading this from somewhere else entirely. They can be done in a scratch project (usually Node with TypeScript and Vitest), in a plain HTML page, or on paper. Where an exercise needs a piece of Hoist, it tells you how to build a small stand-in. The one exception is [Exercise 13](13-profile-and-fix-a-slow-page.md), which profiles a real Hoist page and needs a copy of the repository. The Level 4 exercises read Hoist's real code and records, so keep a copy open beside you, but you build their prototypes in a scratch project.

Back to the [Hoist engineering handbook](../README.md).

## How the exercises are graded

The exercises come in four levels. The level describes how much ambiguity you have to handle, not how much code you write.

- **Level 1 Foundation (exercises 1 to 3).** The problem is well defined. You practice a core skill with a clear right answer: bisecting, mapping inputs to outputs, validating messages.
- **Level 2 Intermediate (exercises 4 to 7).** The problem has edge cases you have to find yourself, or a choice you have to defend. You write tests that would convince a reviewer, and you explain your trade-offs.
- **Level 3 Advanced (exercises 8 to 14).** The problem is partly about deciding what the problem is. You write rules that did not exist before, model failure, and produce documents other people would act on.
- **Level 4 Design (exercises 15 to 18).** The problem is a system that does not exist yet, at a scale Hoist does not have yet. The main deliverable is a [system design doc](../templates/system-design-doc.md) a team could build from. A small prototype, simulation or calculation makes its numbers trustworthy. There is no single right answer; you are graded on whether your requirements, estimates and trade-offs hold together.

Do them in order if you are early in your career. If you are already comfortable with the Level 1 skills, skim those exercises, try the stretch goals, and move on. Leave Level 4 until you have read the [system design](../08-system-design/01-approaching-a-design.md) chapters each exercise draws on; the [18-week path](../README.md#an-18-week-path) gives one order.

## The shape of every exercise

Each exercise file has the same sections:

1. **Goal.** One or two sentences on what you will have at the end.
2. **Background.** Why this matters, with a pointer into Hoist's design.
3. **Constraints.** The rules of the game. Stick to them; they are where most of the learning is.
4. **Steps.** A suggested path. You may deviate if you can say why.
5. **Acceptance criteria.** A checklist of observable, yes-or-no outcomes. If you cannot tick an item, the exercise is not done.
6. **Stretch goals.** Extra depth for when the core is finished.
7. **Self-review rubric.** A table you use to score your own work.
8. **Reflection questions.** Three or four questions to answer in writing.

## How to self-grade

First, go through the acceptance criteria. They are binary. Every box must be ticked before you score anything else. If one box is not ticked, go back and finish it.

Then score yourself against the rubric. Each row is a criterion, and you give it 0, 1 or 2:

| Score | Meaning |
|---|---|
| 0 — not yet | The work is missing, or it works only by accident. |
| 1 — working | The work is correct and complete for the stated case. A reviewer would approve it with comments. |
| 2 — senior | The work is correct, handles the cases you were not told about, and is easy for someone else to read, change and trust. A reviewer would learn something from it. |

A **passing** score means no row is at 0 and at least half of the rows are at 2. A score of all 1s means you finished, which is good, but it is not yet a pass: the gap between 1 and 2 is the thing these exercises are trying to close. If every row is at 2, or all but one, treat the exercise as done at a senior level and move on.

Be strict. When you are unsure whether a row deserves a 2, it is a 1. Write one sentence of evidence next to each score (a test name, a commit, a paragraph in your write-up). Scores without evidence do not count.

Finally, answer the reflection questions in writing. Keep the answers. They are useful material for the [weekly self-review](../templates/weekly-self-review.md) and for conversations about [career ladders](../06-people/06-career-ladders.md).

## How to get a reviewer

Self-grading gets you far, but a second reader catches what you cannot see. Some ways to get one:

- **Ask a more senior colleague for 30 minutes.** Send them the exercise file, your work, your rubric scores with evidence, and your reflection answers. Ask them to score the rubric themselves before reading your scores. Then compare. The rows where you disagree are the most useful part of the conversation.
- **Swap with a peer.** Two people at a similar level do the same exercise and review each other's work against the rubric. Use the [code review checklist](../templates/code-review-checklist.md) for the code parts.
- **Open a real pull request.** If your team allows it, put the work in a branch with a description written from the [pull request template](../templates/pr-description.md). Reviewing a PR is a normal thing to ask for; reviewing "my homework" can feel awkward to ask.

Whoever reviews, make the request specific. "Is my backoff logic correct, and would you trust this queue with real progress data?" gets a better answer than "any thoughts?". The chapters on [code review](../03-quality/05-code-review.md) and [mentoring and pairing](../06-people/03-mentoring-and-pairing.md) cover how to give and receive this kind of feedback.

## The exercises

| # | Exercise | Level | Time | Draws on |
|---|---|---|---|---|
| 1 | [Bisect a regression](01-bisect-a-regression.md) | 1 Foundation | 1.5 to 3 hours | [The debugging method](../01-foundations/02-the-debugging-method.md), [Git mastery](../05-delivery/01-git-mastery.md) |
| 2 | [Build the error explanation engine](02-error-explanation-engine.md) | 1 Foundation | 4 to 6 hours | [Error handling as design](../02-design/05-error-handling-as-design.md), [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md) |
| 3 | [A versioned message protocol](03-message-protocol-validator.md) | 1 Foundation | 3 to 5 hours | [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md) |
| 4 | [Write a loop guard AST transform](04-loop-guard-transform.md) | 2 Intermediate | 8 to 12 hours | [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md), [Writing testable code](../03-quality/03-writing-testable-code.md) |
| 5 | [Audit the editor for accessibility](05-accessible-editor-audit.md) | 2 Intermediate | 4 to 6 hours | [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) |
| 6 | [Enforce a performance budget in CI](06-performance-budget-in-ci.md) | 2 Intermediate | 6 to 10 hours | [Performance engineering](../04-systems/01-performance.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) |
| 7 | [Write an ADR for the SQLite driver](07-adr-sqlite-driver.md) | 2 Intermediate | 3 to 5 hours | [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md), [Dependency management and upgrades](../05-delivery/03-dependency-management.md) |
| 8 | [Design the guest merge and property-test it](08-guest-merge-property-tests.md) | 3 Advanced | 6 to 10 hours | [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md) |
| 9 | [Build an idempotent offline queue](09-idempotent-offline-queue.md) | 3 Advanced | 8 to 12 hours | [Offline and resilience](../04-systems/05-offline-and-resilience.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Observability for frontend engineers](../04-systems/06-observability.md) |
| 10 | [Threat-model the sandbox](10-threat-model-the-sandbox.md) | 3 Advanced | 6 to 10 hours | [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) |
| 11 | [Cut a 12-step project to 6](11-cut-a-project-in-half.md) | 3 Advanced | 2 to 4 hours | [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md), [Working with product and design](../06-people/07-working-with-product-and-design.md) |
| 12 | [Run an incident drill and write the postmortem](12-incident-drill-and-postmortem.md) | 3 Advanced | 3 to 5 hours | [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md), [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md), [Ownership and judgment](../06-people/05-ownership-and-judgment.md) |
| 13 | [Profile and fix a slow page](13-profile-and-fix-a-slow-page.md) | 3 Advanced | 6 to 10 hours | [Performance engineering](../04-systems/01-performance.md), [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) |
| 14 | [Expand, migrate, contract a schema change](14-expand-migrate-contract.md) | 3 Advanced | 8 to 12 hours | [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) |
| 15 | [Design a rate limiter for the Hoist API](15-design-a-rate-limiter.md) | 4 Design | 6 to 10 hours | [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [From one box to many](../08-system-design/02-from-one-box-to-many.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) |
| 16 | [Design search and recommendations over 18,000 practice variants](16-design-search-and-recommendations.md) | 4 Design | 8 to 12 hours | [Approaching a system design](../08-system-design/01-approaching-a-design.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Performance engineering](../04-systems/01-performance.md) |
| 17 | [Design the content release pipeline](17-design-the-content-release-pipeline.md) | 4 Design | 8 to 12 hours | [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md) |
| 18 | [Design sync for a million learners across regions](18-design-sync-across-regions.md) | 4 Design | 10 to 15 hours | [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md) |

The time estimates assume you have read the chapters first. Your first attempt at a Level 3 or Level 4 exercise may take longer. That is fine; note how long it actually took, because comparing estimates with actuals is itself a skill (see [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md)).

## Templates you will use

Several exercises ask for a written deliverable. Use the templates so your output looks like something a team would recognize:

- [Template: design doc](../templates/design-doc.md) for exercise 8 if you write up your merge rules formally, and for the phase plan in exercise 14.
- [Template: system design doc](../templates/system-design-doc.md) for exercises 15 to 18.
- [Template: architecture decision record](../templates/adr.md) for exercise 7.
- [Template: postmortem](../templates/postmortem.md) for exercise 12.
- [Template: pull request description](../templates/pr-description.md) for any exercise you submit as a pull request, including the write-up for exercise 13.

## Going further

When you finish a level, pick one book or paper from the [reading list](reading-list.md) that pairs with the exercise you found hardest. Read it with your own work open beside it. You will notice things in the reading that you would have skimmed past before you did the work.

Back to the [Hoist engineering handbook](../README.md).
