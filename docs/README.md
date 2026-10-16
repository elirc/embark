# Hoist engineering handbook

This folder is a course in becoming a senior software engineer. It is written for working engineers on the Hoist team and anyone else who wants to grow from junior to senior. It is not part of the product. The product teaches JavaScript to beginners. This handbook teaches engineering to engineers.

Most of the examples come from Hoist itself. Hoist runs untrusted code in the browser, transforms syntax trees, validates a large body of content, stores progress locally and merges it into an account, works offline, and has to make a code editor usable with a keyboard and a screen reader. Those are hard, real problems. You will learn more from them than from toy examples, because they come with real trade-offs. The system design section then asks what would have to change for Hoist to serve a million learners in several regions, which is a problem it does not have yet but could.

The codebase exists, and the chapters point at it: real paths such as `lib/runner/`, `lib/checker/`, `lib/progress/`, `app/` and `components/`, the design in `SPEC.md`, and the records in `PROGRESS.md` and `DECISIONS.md`. A few of the earliest chapters were written against `SPEC.md` before the code landed, so they describe the design more than they cite files. Any code block that simplifies the real code is marked as an illustrative sketch. When a sketch and the real code differ, work out why. That comparison is a good exercise in itself.

## Who this is for

- **Junior engineers** (roughly the first two years) who can ship a ticket with help and want to ship a feature without it.
- **Mid-level engineers** who ship features on their own and want to own systems, lead small projects and raise the level of the people around them.
- **Senior engineers** who mentor others. The skills matrix and the exercises give you a shared language for feedback.

You should be comfortable with JavaScript, have used TypeScript a little, and have shipped something to production, even something small.

## How to use this handbook

1. Read [How to use this material](00-how-to-use-this.md) first. It explains how to study so that the reading turns into skill: deliberate practice, writing to learn, keeping a decision log and finding a reviewer.
2. Follow the 18-week path below, or jump to the chapter that matches the problem in front of you this week. Each chapter stands alone, and each lists its prerequisites at the top.
3. Do the "Try it" exercise at the end of every chapter. It usually takes under an hour.
4. Do one exercise from the [practice set](07-practice/README.md) each week. Each has acceptance criteria and a self-review rubric.
5. Every week, fill in the [weekly self-review](templates/weekly-self-review.md) and compare yourself against the skills matrix at the bottom of this page.

Every chapter has the same shape. At the top: reading time, prerequisites and a one-sentence summary. At the bottom: five key takeaways, one exercise, and three "senior signals". A senior signal is something a senior engineer does on that topic that you could see them do. Use those signals to set goals and to give feedback. The exercises in the practice set have a shape of their own, described in [its README](07-practice/README.md#the-shape-of-every-exercise).

## Contents

### Start here

| Chapter | What it covers |
|---|---|
| [How to use this material](00-how-to-use-this.md) | How to study so reading turns into skill: deliberate practice, writing to learn, a decision log, and getting a reviewer. |

### 1. Foundations

| Chapter | What it covers |
|---|---|
| [Reading an unfamiliar codebase](01-foundations/01-reading-an-unfamiliar-codebase.md) | Find the entry points, follow one user action end to end, and build a map you can test. |
| [The debugging method](01-foundations/02-the-debugging-method.md) | Reproduce, form a hypothesis, bisect, confirm the cause, fix, and lock it in with a test. |
| [Reading stack traces and specs](01-foundations/03-reading-stack-traces-and-specs.md) | Get the most out of an error trace, and learn to read MDN, the ECMAScript and HTML specs, WCAG and spec documents like `SPEC.md`. |
| [Mental models of the JavaScript runtime](01-foundations/04-the-javascript-runtime.md) | The call stack, heap, event loop, microtasks, workers, references and memory, and why Hoist needs a worker and a loop guard. |
| [TypeScript at scale](01-foundations/05-typescript-at-scale.md) | Strict mode, discriminated unions, inference over annotation, and Zod schemas as the single source of truth for types. |
| [Concurrency models and race conditions](01-foundations/06-concurrency-and-race-conditions.md) | Threads, event loops, message passing and processes, and how to find and remove races in async JavaScript, across tabs and in the database. |
| [Networking for application engineers](01-foundations/07-networking-for-application-engineers.md) | What happens between `fetch()` and a response: DNS, TCP, TLS, HTTP versions, connections, proxies and timeouts, and how each shows up in a real product. |

### 2. Design

| Chapter | What it covers |
|---|---|
| [Designing for change](02-design/01-designing-for-change.md) | Boundaries, interfaces and dependency direction, shown through the runner, the checker and Hoist's extension points. |
| [Data modelling and schema design](02-design/02-data-modelling-and-schema-design.md) | Keys, constraints, JSON columns, time, deletion and migrations, built around Hoist's tables and the guest-to-account merge. |
| [API design and versioned protocols](02-design/03-api-design-and-versioned-protocols.md) | The HTTP API and the host-to-sandbox `postMessage` protocol: validation, versioning, correlation ids and compatibility. |
| [State management and local-first sync](02-design/04-state-management-and-local-first-sync.md) | Kinds of state, one source of truth, local-first writes, sync, conflicts and multiple open tabs. |
| [Error handling as design](02-design/05-error-handling-as-design.md) | Error types, boundaries and user-facing messages, with Hoist's 25 plain-language error explanations as the case study. |
| [Writing design docs and ADRs](02-design/06-design-docs-and-adrs.md) | When to write one, what goes in it, how to get feedback, and full templates. |
| [Domain modelling and boundaries](02-design/07-domain-modelling-and-boundaries.md) | Find the real concepts of a product, name them precisely, group them into bounded contexts with clear owners, and notice when a boundary is leaking. |
| [Registries and plugin contracts](02-design/08-registries-and-plugin-contracts.md) | Extension points that many contributors plug into: typed registries, stable inputs, validation and additive evolution, using Hoist's check registry, helper libraries and content definitions. |

### 3. Quality

| Chapter | What it covers |
|---|---|
| [Testing strategy and the pyramid](03-quality/01-testing-strategy.md) | What unit, integration and end-to-end tests each buy you, and where each of Hoist's risks gets tested. |
| [TDD and property-based thinking](03-quality/02-tdd-and-property-thinking.md) | Red, green, refactor on real Hoist logic, then invariants and property tests for the merge and the loop guard. |
| [Writing testable code](03-quality/03-writing-testable-code.md) | A pure core with a thin shell around it, injected time, randomness and storage, and fakes rather than mocks. |
| [Refactoring safely](03-quality/04-refactoring-safely.md) | Characterisation tests, small green steps, separating refactors from behavior changes, and branch by abstraction. |
| [Code review](03-quality/05-code-review.md) | How to give and receive review, what seniors look for, and a Hoist-specific checklist. |
| [Linting, formatting and types as a team contract](03-quality/06-linting-formatting-and-types.md) | Automate taste away, lint for bugs, encode project rules in custom lint rules, and tighten strictness step by step. |
| [Debugging production issues](03-quality/07-debugging-production-issues.md) | Find bugs that only happen with real users, real clocks, real builds and real load, when you cannot attach a debugger. |
| [Managing technical debt](03-quality/08-managing-technical-debt.md) | Tell deliberate debt from accidental mess, measure its interest, record it where people will see it, and pay it down in ways the business will fund. |

### 4. Systems

| Chapter | What it covers |
|---|---|
| [Performance engineering](04-systems/01-performance.md) | Budgets, measuring before optimising, Core Web Vitals, bundle analysis and the 2-second editor target. |
| [Security fundamentals for web engineers](04-systems/02-web-security-fundamentals.md) | XSS, CSP, iframe sandboxing, cookie flags, CSRF and Origin checks, sessions, password hashing, reset tokens and rate limits. |
| [Threat modelling the Hoist sandbox](04-systems/03-threat-modelling-the-sandbox.md) | A step-by-step threat model of the code runner, with a test for each mitigation. |
| [Accessibility as engineering](04-systems/04-accessibility-as-engineering.md) | WCAG 2.2 AA as engineering requirements: focus, keyboard traps in a code editor, live regions, canvas alternatives and auditing. |
| [Offline and resilience](04-systems/05-offline-and-resilience.md) | Service workers, caching strategies, offline queues, idempotency, backoff and honest sync status. |
| [Observability for frontend engineers](04-systems/06-observability.md) | Logs, metrics and traces, what to measure in a frontend like Hoist, and how to do it without hurting privacy. |
| [Databases for application engineers](04-systems/07-databases-for-application-engineers.md) | Indexes, query plans, transactions, isolation and migration mechanics on a single database, using Hoist's SQLite schema and Drizzle setup. |
| [Build systems and bundling](04-systems/08-build-systems-and-bundling.md) | How a bundler turns modules into chunks, why chunk loading and evaluation order matter, and how Hoist's build steps, generated code and a real chunk-order bug fit together. |

### 5. Delivery

| Chapter | What it covers |
|---|---|
| [Git mastery](05-delivery/01-git-mastery.md) | Git's model, history editing, rescue with reflog, investigating with pickaxe and bisect, and commit messages that explain why. |
| [CI/CD and release discipline](05-delivery/02-ci-cd-and-release-discipline.md) | Pipeline design, required gates, trunk-based development, migrations, backups, rollbacks and service worker versioning. |
| [Dependency management and upgrades](05-delivery/03-dependency-management.md) | Judging a dependency before you add it, semver, lockfiles, supply-chain risk and a steady upgrade habit. |
| [Feature flags and gating](05-delivery/04-feature-flags-and-gating.md) | Kinds of flags, `BILLING_ENABLED` as an entitlement gate, server-side checks, test matrices and keeping flags tidy. |
| [Incident response and postmortems](05-delivery/05-incident-response-and-postmortems.md) | Stabilise first, communicate early, keep a timeline, then write a blameless postmortem whose actions actually get done. |
| [Estimating, scoping and cutting](05-delivery/06-estimating-scoping-and-cutting.md) | Estimate to make decisions, spike the unknowns, write "done when" tests, and cut scope without losing the point. |
| [Zero-downtime migrations and progressive rollouts](05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) | Change schemas, protocols and behavior while old code, old browsers and offline queues are still running, and release changes to a few users before all of them. |
| [Operating what you ship](05-delivery/08-operating-what-you-ship.md) | Runbooks, on-call, alert hygiene, toil and the running cost of every feature, so the system stays healthy after launch day. |

### 6. People

| Chapter | What it covers |
|---|---|
| [Communicating technical ideas](06-people/01-communicating-technical-ideas.md) | Lead with the conclusion, draw useful diagrams, and write status updates people act on. |
| [Influence without authority](06-people/02-influence-without-authority.md) | Change a team's direction by doing the work, making change easy, and running small experiments. |
| [Mentoring and pairing](06-people/03-mentoring-and-pairing.md) | Pairing styles, asking rather than telling, a first-change plan for new teammates, and how to be mentored well. |
| [Running meetings and design reviews](06-people/04-meetings-and-design-reviews.md) | Agendas with outcomes, decision owners, review etiquette, and recording what was decided. |
| [Ownership and judgment](06-people/05-ownership-and-judgment.md) | What "senior" means: owning outcomes, deciding under ambiguity, and knowing when good enough is good enough. |
| [Career ladders and how to use them](06-people/06-career-ladders.md) | How to read a ladder, collect evidence, and grow without chasing checkboxes. |
| [Working with product and design](06-people/07-working-with-product-and-design.md) | Understand the why, bring options with costs, handle out-of-scope requests, and own the edge cases together. |
| [Leading a technical project](06-people/08-leading-a-technical-project.md) | Take a multi-week project with several engineers from kickoff to landing: goals, milestones, a risk list, delegation, status and handover. |
| [Interviewing and hiring as an engineer](06-people/09-interviewing-and-hiring.md) | Run fair, structured interviews, write feedback a hiring committee can use, and prepare for interviews yourself, including system design rounds. |

### 7. Practice

| Page | What it covers |
|---|---|
| [Practice set](07-practice/README.md) | How the 18 graded exercises work, across four levels, and how to grade yourself. |
| [Exercise 1: Bisect a regression](07-practice/01-bisect-a-regression.md) | Find the commit that broke a function with `git bisect run` and a test script. |
| [Exercise 2: Build the error explanation engine](07-practice/02-error-explanation-engine.md) | Map raw engine errors to plain-language explanations, with a fallback and fixtures. |
| [Exercise 3: A versioned message protocol](07-practice/03-message-protocol-validator.md) | A Zod-validated, versioned host-to-sandbox protocol with a handshake and stale-run rejection. |
| [Exercise 4: Write a loop guard AST transform](07-practice/04-loop-guard-transform.md) | Rewrite every loop so it stops with a friendly error after 3 seconds, and prove it changes nothing else. |
| [Exercise 5: Audit the editor for accessibility](07-practice/05-accessible-editor-audit.md) | Automated and manual audit of a code editor page, with findings mapped to WCAG criteria. |
| [Exercise 6: Enforce a performance budget in CI](07-practice/06-performance-budget-in-ci.md) | Measure editor-interactive time, set budgets, fail CI on regressions, then fix one. |
| [Exercise 7: Write an ADR for the SQLite driver](07-practice/07-adr-sqlite-driver.md) | Compare SQLite drivers against real criteria and record the decision. |
| [Exercise 8: Design the guest merge and property-test it](07-practice/08-guest-merge-property-tests.md) | Specify the merge rules and prove their invariants with generated inputs. |
| [Exercise 9: Build an idempotent offline queue](07-practice/09-idempotent-offline-queue.md) | Ordered replay, idempotency keys, backoff and poison-message handling. |
| [Exercise 10: Threat-model the sandbox](07-practice/10-threat-model-the-sandbox.md) | A full STRIDE threat model with a test for each mitigation. |
| [Exercise 11: Cut a 12-step project to 6](07-practice/11-cut-a-project-in-half.md) | Scope a guided project down by half without losing its arc. |
| [Exercise 12: Run an incident drill and write the postmortem](07-practice/12-incident-drill-and-postmortem.md) | A tabletop incident drill followed by a blameless postmortem. |
| [Exercise 13: Profile and fix a slow page](07-practice/13-profile-and-fix-a-slow-page.md) | Trace a slow Hoist page at 4x CPU, find the real cost, fix one cause and prove the gain with repeated measurements. |
| [Exercise 14: Expand, migrate, contract a schema change](07-practice/14-expand-migrate-contract.md) | Move saved code from a JSON column to one row per file while old servers, old tabs and offline queues keep working. |
| [Exercise 15: Design a rate limiter for the Hoist API](07-practice/15-design-a-rate-limiter.md) | A rate limiter that holds across many instances: a design doc, plus a simulator for the core. |
| [Exercise 16: Design search and recommendations over 18,000 practice variants](07-practice/16-design-search-and-recommendations.md) | Decide what happens to in-browser search at full catalog size and how to suggest what to practise next, backed by measurements. |
| [Exercise 17: Design the content release pipeline](07-practice/17-design-the-content-release-pipeline.md) | Validate, build and deliver new content to every learner, including offline devices and learners in the middle of a project. |
| [Exercise 18: Design sync for a million learners across regions](07-practice/18-design-sync-across-regions.md) | Take single-server sync to three regions, keep the merge guarantees, and prove them with a partition simulation. |
| [Reading list](07-practice/reading-list.md) | Books, papers, talks and specifications worth your time, each with a reason. |

### 8. System design

| Chapter | What it covers |
|---|---|
| [Approaching a system design](08-system-design/01-approaching-a-design.md) | A repeatable method: requirements and constraints, estimates with simple arithmetic, a first sketch, then named trade-offs, in its interview and real-world versions. |
| [From one box to many](08-system-design/02-from-one-box-to-many.md) | Find hidden state, make app servers stateless, add load balancing, move static work to the edge, and plan Hoist's move from SQLite to Postgres. |
| [Data at scale](08-system-design/03-data-at-scale.md) | Storage models, index structures, partitioning and replication, and exactly which consistency guarantees each reader gets. |
| [Caching layers and invalidation](08-system-design/04-caching-and-invalidation.md) | Where caches sit, which pattern fits which data, how to invalidate safely and what must never be cached, using Hoist's static content, search index and service worker. |
| [Asynchronous work: queues, workers and the outbox](08-system-design/05-asynchronous-work.md) | Move slow or unreliable work off the request path, choose a delivery guarantee, make consumers idempotent, and keep state and messages in step with an outbox. |
| [Consistency and coordination](08-system-design/06-consistency-and-coordination.md) | CAP and PACELC stated precisely, transactions across services, locks and leases, clocks and conflict resolution, with Hoist's merge, tombstones and clock clamp. |
| [Service boundaries and contracts](08-system-design/07-service-boundaries-and-contracts.md) | When a modular monolith should become services and when it should not, and how to keep contracts stable: versioning, pagination, rate limits and idempotency keys. |
| [Event-driven architecture and streaming](08-system-design/08-event-driven-architecture.md) | Logs, pub/sub, change data capture, event sourcing and CQRS: what each solves, what each costs, and why Hoist mostly does not need them. |
| [Resilience patterns](08-system-design/09-resilience-patterns.md) | Timeouts, retries with backoff and jitter, circuit breakers, bulkheads, load shedding and graceful degradation, and how Hoist keeps teaching when parts of it fail. |
| [Capacity, cost and SLOs](08-system-design/10-capacity-cost-and-slos.md) | Capacity models, load tests that mean something, error budgets that drive decisions, sensible autoscaling, and what each learner costs to serve. |
| [Security and multi-tenancy at scale](08-system-design/11-security-and-multi-tenancy.md) | Identity and authorisation across services, secrets, abuse at scale, tenant isolation in data, and what running untrusted code on servers would take. |
| [Four worked case studies](08-system-design/12-case-studies.md) | The method applied end to end: short share links, learner notifications, a collaborative playground, and a remote code-execution service. |

### Templates

| Template | Use it when |
|---|---|
| [Design doc](templates/design-doc.md) | A change is big enough that others must agree before you build it. |
| [System design doc](templates/system-design-doc.md) | A design spans several components, needs numbers to justify it, or changes how Hoist scales, fails or costs. |
| [Architecture decision record](templates/adr.md) | You made a decision that someone will later ask "why?" about. |
| [Postmortem](templates/postmortem.md) | Something went wrong for users and you want it not to happen again. |
| [Code review checklist](templates/code-review-checklist.md) | You are reviewing a pull request, especially in the sandbox, sync or auth code. |
| [Pull request description](templates/pr-description.md) | You are opening a pull request. |
| [One-on-one notes](templates/one-on-one-notes.md) | You meet regularly with a mentor, manager or mentee. |
| [Weekly self-review](templates/weekly-self-review.md) | It is the end of your week. |

## An 18-week path

This path covers every chapter and every exercise in eighteen weeks, at about five to seven hours a week: two to three hours of reading and "Try it" work, and three to four hours on the weekly exercise. It has three parts:

- **Weeks 1 to 12, the core.** Every row of the skills matrix below except System design, with one exercise a week.
- **Weeks 13 and 14, going deeper.** The machinery under a running product (network, build and database), and how to change that product while people are using it.
- **Weeks 15 to 18, system design.** What changes when Hoist outgrows one server. These weeks assume the first fourteen, and their exercises are design documents backed by numbers rather than finished code.

If you have less time, stretch it to 36 weeks and take a fortnight per row. Do not compress it. The building and the reflection are where the learning happens.

The exercises are not done in number order. Their numbers show difficulty; the path orders them so each one follows the chapters it needs.

### Week 1: Learning to learn, and finding your way

- **Read:** [How to use this material](00-how-to-use-this.md), [Reading an unfamiliar codebase](01-foundations/01-reading-an-unfamiliar-codebase.md), [The debugging method](01-foundations/02-the-debugging-method.md).
- **Build:** [Exercise 1: Bisect a regression](07-practice/01-bisect-a-regression.md). Start your decision log and your weekly self-review file.
- **Self-assess:** Can you draw, from memory, the path from a learner pressing Check to the feedback appearing? Can you describe your last real bug as hypothesis, experiment and confirmation, rather than as a story of things you tried?

### Week 2: The runtime and the type system

- **Read:** [Reading stack traces and specs](01-foundations/03-reading-stack-traces-and-specs.md), [Mental models of the JavaScript runtime](01-foundations/04-the-javascript-runtime.md), [Concurrency models and race conditions](01-foundations/06-concurrency-and-race-conditions.md), [TypeScript at scale](01-foundations/05-typescript-at-scale.md).
- **Build:** [Exercise 2: Build the error explanation engine](07-practice/02-error-explanation-engine.md).
- **Self-assess:** Can you predict the log order of a snippet that mixes `setTimeout`, promises and `queueMicrotask`, and explain it? Can you point to one place in code you know where two async operations could finish in the wrong order, and say what would go wrong? Can you explain why `unknown` is safer than `any` at a trust boundary, with an example from your own code?

### Week 3: Boundaries and contracts

- **Read:** [Designing for change](02-design/01-designing-for-change.md), [API design and versioned protocols](02-design/03-api-design-and-versioned-protocols.md), [Registries and plugin contracts](02-design/08-registries-and-plugin-contracts.md), [Error handling as design](02-design/05-error-handling-as-design.md).
- **Build:** [Exercise 3: A versioned message protocol](07-practice/03-message-protocol-validator.md).
- **Self-assess:** Pick a module you wrote recently. Which way do its dependencies point? What would break if you swapped its storage or transport? Could a new teammate change it without reading its internals?

### Week 4: Testing with intent

- **Read:** [Testing strategy and the pyramid](03-quality/01-testing-strategy.md), [TDD and property-based thinking](03-quality/02-tdd-and-property-thinking.md), [Writing testable code](03-quality/03-writing-testable-code.md).
- **Build:** [Exercise 4: Write a loop guard AST transform](07-practice/04-loop-guard-transform.md).
- **Self-assess:** For each test you wrote this week, would it fail if the code were wrong? Did you inject the clock, or did you wait for real time to pass?

### Week 5: Data, state and writing it down

- **Read:** [Data modelling and schema design](02-design/02-data-modelling-and-schema-design.md), [State management and local-first sync](02-design/04-state-management-and-local-first-sync.md), [Writing design docs and ADRs](02-design/06-design-docs-and-adrs.md), [Communicating technical ideas](06-people/01-communicating-technical-ideas.md).
- **Build:** [Exercise 7: Write an ADR for the SQLite driver](07-practice/07-adr-sqlite-driver.md). Then write a one-page design note for the guest merge, which you will build next week.
- **Self-assess:** Would someone who missed every meeting understand your ADR? Does it name the alternatives you rejected and say why? Does the first paragraph state the decision?

### Week 6: Proving it and reviewing it

- **Read:** [Refactoring safely](03-quality/04-refactoring-safely.md), [Code review](03-quality/05-code-review.md), [Linting, formatting and types as a team contract](03-quality/06-linting-formatting-and-types.md), [Mentoring and pairing](06-people/03-mentoring-and-pairing.md).
- **Build:** [Exercise 8: Design the guest merge and property-test it](07-practice/08-guest-merge-property-tests.md). Ask someone to review it with the [code review checklist](templates/code-review-checklist.md).
- **Self-assess:** Look at the review comments you left this week. How many were labelled (blocking, suggestion, question, nit)? How many explained why? Did any of your property tests find a bug your example tests missed?

### Week 7: Speed and shipping

- **Read:** [Performance engineering](04-systems/01-performance.md), [Git mastery](05-delivery/01-git-mastery.md), [CI/CD and release discipline](05-delivery/02-ci-cd-and-release-discipline.md).
- **Build:** [Exercise 6: Enforce a performance budget in CI](07-practice/06-performance-budget-in-ci.md).
- **Self-assess:** Did you measure before you changed anything? Can you show the before and after numbers? Do your commit messages from this week explain why, not only what?

### Week 8: Everyone can use it

- **Read:** [Accessibility as engineering](04-systems/04-accessibility-as-engineering.md), [Working with product and design](06-people/07-working-with-product-and-design.md), [Running meetings and design reviews](06-people/04-meetings-and-design-reviews.md).
- **Build:** [Exercise 5: Audit the editor for accessibility](07-practice/05-accessible-editor-audit.md).
- **Self-assess:** Did you complete the whole flow with the keyboard alone? With a screen reader on? Which of your findings did axe catch, and which did only the manual pass catch?

### Week 9: Thinking like an attacker

- **Read:** [Security fundamentals for web engineers](04-systems/02-web-security-fundamentals.md), [Threat modelling the Hoist sandbox](04-systems/03-threat-modelling-the-sandbox.md), [Influence without authority](06-people/02-influence-without-authority.md).
- **Build:** [Exercise 10: Threat-model the sandbox](07-practice/10-threat-model-the-sandbox.md).
- **Self-assess:** Does every mitigation in your model have a test that tries the attack and confirms it fails? Which finding would you need to persuade the team about, and how would you do it?

### Week 10: When the network goes away

- **Read:** [Offline and resilience](04-systems/05-offline-and-resilience.md), [Observability for frontend engineers](04-systems/06-observability.md), [Dependency management and upgrades](05-delivery/03-dependency-management.md).
- **Build:** [Exercise 9: Build an idempotent offline queue](07-practice/09-idempotent-offline-queue.md).
- **Self-assess:** What happens if the server applies an event and the response is lost? Can you prove, with a test, that the replay does not apply it twice? What would you measure in production to know the queue is healthy?

### Week 11: Deciding what to build

- **Read:** [Feature flags and gating](05-delivery/04-feature-flags-and-gating.md), [Estimating, scoping and cutting](05-delivery/06-estimating-scoping-and-cutting.md), [Managing technical debt](03-quality/08-managing-technical-debt.md), [Ownership and judgment](06-people/05-ownership-and-judgment.md).
- **Build:** [Exercise 11: Cut a 12-step project to 6](07-practice/11-cut-a-project-in-half.md).
- **Self-assess:** Can you write a "done when" test for your current task that a stranger could check? When you last cut scope, did you say clearly what was cut and why? Which piece of debt in your area would you ask product to fund first, and what is it costing the team now?

### Week 12: When things go wrong, and what comes next

- **Read:** [Incident response and postmortems](05-delivery/05-incident-response-and-postmortems.md), [Debugging production issues](03-quality/07-debugging-production-issues.md), [Career ladders and how to use them](06-people/06-career-ladders.md). Re-read the skills matrix below.
- **Build:** [Exercise 12: Run an incident drill and write the postmortem](07-practice/12-incident-drill-and-postmortem.md).
- **Self-assess:** Score yourself against every row of the skills matrix, with one piece of evidence per row. Compare it with the scores you gave yourself in week 1. Choose two rows to focus on during weeks 13 to 18 and tell your mentor or manager.

### Week 13: Under a running product

- **Read:** [Networking for application engineers](01-foundations/07-networking-for-application-engineers.md), [Build systems and bundling](04-systems/08-build-systems-and-bundling.md), [Databases for application engineers](04-systems/07-databases-for-application-engineers.md).
- **Build:** [Exercise 13: Profile and fix a slow page](07-practice/13-profile-and-fix-a-slow-page.md).
- **Self-assess:** Can you list, in order, the requests a cold visit to the editor page makes before a learner can run code? Did your gain hold across repeated, interleaved runs, or only in one? For one query in a feature you know, can you say which index it uses and how you checked?

### Week 14: Changing a system while people use it

- **Read:** [Domain modelling and boundaries](02-design/07-domain-modelling-and-boundaries.md), [Zero-downtime migrations and progressive rollouts](05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Operating what you ship](05-delivery/08-operating-what-you-ship.md), [Leading a technical project](06-people/08-leading-a-technical-project.md).
- **Build:** [Exercise 14: Expand, migrate, contract a schema change](07-practice/14-expand-migrate-contract.md). Plan it as a project you lead: write the milestones and the risk list before the first migration.
- **Self-assess:** At each phase, which versions of the server, the browser tab and the offline queue could be running at the same time, and what does each one read and write? If a phase failed in the middle of the night, could someone else roll it back from what you wrote down? Which risk on your list actually happened?

### Week 15: Designing for scale

- **Read:** [Approaching a system design](08-system-design/01-approaching-a-design.md), [From one box to many](08-system-design/02-from-one-box-to-many.md), [Data at scale](08-system-design/03-data-at-scale.md), [Caching layers and invalidation](08-system-design/04-caching-and-invalidation.md).
- **Build:** [Exercise 16: Design search and recommendations over 18,000 practice variants](07-practice/16-design-search-and-recommendations.md), written up with the [system design doc template](templates/system-design-doc.md).
- **Self-assess:** Did you write the requirements and the estimates before you drew anything? Which of your numbers are measured and which are assumed, and does the doc say which is which? For each cache in your design, what makes an entry stale, and who would notice?

### Week 16: Work off the request path

- **Read:** [Asynchronous work: queues, workers and the outbox](08-system-design/05-asynchronous-work.md), [Consistency and coordination](08-system-design/06-consistency-and-coordination.md), [Event-driven architecture and streaming](08-system-design/08-event-driven-architecture.md).
- **Build:** [Exercise 17: Design the content release pipeline](07-practice/17-design-the-content-release-pipeline.md).
- **Self-assess:** For each message in your design, is delivery at most once or at least once, and what makes its consumer safe to run twice? Where does your design trust a clock, and what happens when that clock is wrong? Which event-driven pattern did you decide not to use, and why?

### Week 17: Boundaries and failure

- **Read:** [Service boundaries and contracts](08-system-design/07-service-boundaries-and-contracts.md), [Resilience patterns](08-system-design/09-resilience-patterns.md), [Security and multi-tenancy at scale](08-system-design/11-security-and-multi-tenancy.md).
- **Build:** [Exercise 15: Design a rate limiter for the Hoist API](07-practice/15-design-a-rate-limiter.md).
- **Self-assess:** What does your limiter do when the shared store it depends on is slow or down, and does the doc say so? Does every retry in your design have a timeout, a cap and jitter? Can one noisy client use up the budget that is meant to protect everyone else?

### Week 18: Putting it together

- **Read:** [Capacity, cost and SLOs](08-system-design/10-capacity-cost-and-slos.md), [Four worked case studies](08-system-design/12-case-studies.md), [Interviewing and hiring as an engineer](06-people/09-interviewing-and-hiring.md).
- **Build:** [Exercise 18: Design sync for a million learners across regions](07-practice/18-design-sync-across-regions.md).
- **Self-assess:** Does your partition simulation check the same merge guarantees Hoist has today, and did any of them fail the first time you ran it? What does one learner cost to serve per month in your design, and which number drives that cost? Score yourself again on every row of the skills matrix, including System design, and compare with weeks 1 and 12.

After week 18, go back to the [reading list](07-practice/reading-list.md) and pick one book per quarter. Repeat the exercises you scored lowest on, a year from now, without looking at your old answers.

## Senior engineer skills matrix

Use this to place yourself, set goals and give feedback. Each cell describes things you could *observe* someone doing. Most people are at different levels in different rows. That is normal. A promotion rarely needs every row at the next level. It needs a clear, steady pattern of operating at that level in most of them. [Career ladders and how to use them](06-people/06-career-ladders.md) explains how to turn this into a growth plan.

| Skill area | Junior | Mid | Senior |
|---|---|---|---|
| **Reading code** | Reads the files named in the ticket. Asks where things live. | Traces a user action across modules without help. Reads tests to learn intended behavior. | Builds a working map of an unfamiliar system in a day or two and writes it down for others. Spots where the code and the spec disagree. |
| **Debugging** | Tries changes until the symptom goes away. Asks for help after a long struggle, or very early. | Reproduces first, changes one thing at a time, and adds a regression test. | Forms explicit hypotheses and bisects code, data and history. Finds the cause, not just a fix. Writes up what was learned so the same class of bug gets caught earlier next time. |
| **JavaScript and TypeScript** | Writes working code. Uses `any` or casts to silence errors. | Models data with unions and lets inference work. Knows the event loop well enough to avoid common async bugs. | Designs types that make illegal states unrepresentable. Puts runtime validation at every trust boundary. Explains runtime behavior (microtasks, workers, memory) to others accurately. |
| **Design** | Implements a given design. Adds code where it is easiest to add. | Designs a module with a clear interface. Keeps dependencies pointing one way. | Chooses boundaries that let the system change cheaply where change is likely. Says no to abstractions that have no second use. Writes design docs that others can review and act on. |
| **Data and APIs** | Adds a column or an endpoint as asked. | Designs tables with the right keys and constraints. Validates request bodies and returns typed errors. | Designs for merges, retries and versioning from the start. Plans migrations with expand and contract. Thinks about deletion, privacy and compatibility before shipping. |
| **Testing** | Writes tests after the code, often for the happy path only. | Chooses the right level of test for each risk. Injects time and randomness. Keeps tests deterministic. | Shapes the test strategy for a system. Uses property tests where invariants matter. Treats flaky tests as bugs with owners. Knows what not to test. |
| **Code review** | Approves or requests changes without explaining why. Takes comments on own code personally. | Reviews for correctness and design. Labels comments by severity. Keeps own PRs small and well described. | Reviews for risk: trust boundaries, races, migrations, rollback, accessibility. Uses review to teach. Unblocks people quickly. Resolves disagreements with evidence. |
| **Security** | Relies on the framework to be safe. | Knows XSS, CSRF and cookie flags. Validates input and hashes passwords with a vetted library. | Threat-models new features. Finds the gap between what a sandbox is meant to block and what it actually blocks. Writes tests that attempt the attack. |
| **Accessibility** | Adds `alt` text and labels when reminded. | Builds keyboard-accessible components, manages focus, runs axe. | Treats WCAG criteria as requirements in design and review. Tests with a screen reader. Solves hard cases such as editors, canvases and drag and drop. |
| **Performance and reliability** | Optimises by intuition, or not at all. | Measures before optimising. Knows the Core Web Vitals. Uses lazy loading. | Sets budgets and enforces them in CI. Designs for offline, retries and idempotency. Instruments the right things and alerts on symptoms users would feel. |
| **System design** | Draws boxes before asking how many users, requests or bytes there are. Treats scale as someone else's problem. | Turns requirements into rough numbers before drawing. Knows what load balancers, caches, queues and replicas each buy and cost. Finds the hidden state that stops a server being copied. | Designs from requirements, estimates and failure modes, and names the trade-offs out loud. Says which consistency each reader gets. Picks the simplest design that meets the numbers and writes down when to revisit it. |
| **Delivery** | Opens large PRs. Commit messages say what changed. Treats CI as someone else's job. | Ships small, reviewable changes. Uses rebase and bisect. Keeps CI green. | Designs the release process: gates, migrations, rollbacks, flags. Leads incidents calmly and makes sure postmortem actions are done. |
| **Scope and estimation** | Gives a single number, often low. Discovers unknowns late. | Breaks work into pieces of a day or two. Gives ranges. Flags risk early. | Spikes unknowns first. Writes "done when" tests. Cuts scope while keeping the core value. Negotiates trade-offs openly with product. |
| **Communication** | Gives status when asked. Long messages that bury the point. | Writes clear PR descriptions and weekly updates. Draws diagrams to explain designs. | Leads with the conclusion. Writes for the reader's decision. Makes complex trade-offs clear to engineers and non-engineers alike. |
| **Collaboration and influence** | Works on assigned tasks. Raises disagreement rarely, or bluntly. | Works well with product and design. Disagrees constructively. | Changes team direction through prototypes, data and well-made proposals. Builds agreement. Disagrees and commits. Gives credit freely. |
| **Ownership and judgment** | Owns tasks. Waits for direction when the path is unclear. | Owns features end to end, including tests and docs. | Owns outcomes beyond the ticket. Makes reversible decisions quickly and irreversible ones carefully. Logs decisions. Says "I was wrong" quickly. Leaves things better than they found them. |
| **Mentoring** | Asks good questions of others. | Helps newer teammates when asked. Pairs well. | Grows other engineers on purpose. Plans first changes for new people. Gives specific, timely feedback. Measures success by the team's output, not their own. |
