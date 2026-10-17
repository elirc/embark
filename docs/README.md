# Hoist engineering handbook

This folder is a course in becoming a senior software engineer, and in working beyond senior. It is written for working engineers on the Hoist team and anyone else who wants to grow from junior to senior and then take on staff-level design work. It is not part of the product. The product teaches JavaScript to beginners. This handbook teaches engineering to engineers. It has 140 chapters in eleven sections, 42 graded exercises and 14 templates.

Most of the examples come from Hoist itself. Hoist runs untrusted code in the browser, transforms syntax trees, validates a large body of content, stores progress locally and merges it into an account, works offline, and has to make a code editor usable with a keyboard and a screen reader. Those are hard, real problems. You will learn more from them than from toy examples, because they come with real trade-offs. The system design section then asks what would have to change for Hoist to serve a million learners in several regions, which is a problem it does not have yet but could. Twenty case studies apply the same method to well-known systems outside Hoist, from a URL shortener to a payments ledger. The last two sections treat a language model as a component you engineer around: how models behave, how to test, secure, observe and pay for features built on them, and eight designs that would add model-backed features to Hoist without breaking its promises.

The codebase exists, and the chapters point at it: real paths such as `lib/runner/`, `lib/checker/`, `lib/progress/`, `app/` and `components/`, the design in `SPEC.md`, and the records in `PROGRESS.md` and `DECISIONS.md`. A few of the earliest chapters were written against `SPEC.md` before the code landed, so they describe the design more than they cite files. Any code block that simplifies the real code is marked as an illustrative sketch. When a sketch and the real code differ, work out why. That comparison is a good exercise in itself.

## Who this is for

- **Junior engineers** (roughly the first two years) who can ship a ticket with help and want to ship a feature without it.
- **Mid-level engineers** who ship features on their own and want to own systems, lead small projects and raise the level of the people around them.
- **Senior engineers** who mentor others. The skills matrix and the exercises give you a shared language for feedback.
- **Senior engineers preparing for staff-level design work.** Sections 8 and 9 and the Level 4 exercises are about designing across many machines, teams and regions, with numbers to back each choice. They also prepare you for system design interviews, from both sides of the table.
- **Engineers adding model-backed features**, meaning features where a language model writes some of the output. Sections 10 and 11 and the Level 5 exercises cover evals, structured output, retrieval, agents, safety, privacy, cost and running a model as a versioned dependency.

You should be comfortable with JavaScript, have used TypeScript a little, and have shipped something to production, even something small.

## How to use this handbook

1. Read [How to use this material](00-how-to-use-this.md) first. It explains how to study so that the reading turns into skill: deliberate practice, writing to learn, keeping a decision log and finding a reviewer.
2. Follow one of the three [reading paths](#reading-paths) below. Start with the 18-week core path, then take the system design path, the AI engineering path, or both. Or jump to the chapter that matches the problem in front of you this week. Each chapter stands alone, and each lists its prerequisites at the top.
3. Do the "Try it" exercise at the end of every chapter. It usually takes under an hour.
4. Do one exercise from the [practice set](07-practice/README.md) each week. Each has acceptance criteria and a self-review rubric.
5. Every week, fill in the [weekly self-review](templates/weekly-self-review.md) and compare yourself against the skills matrix at the bottom of this page.

Every chapter has the same shape. At the top: reading time, prerequisites and a one-sentence summary. At the bottom: five key takeaways, one exercise, and three "senior signals". A senior signal is something a senior engineer does on that topic that you could see them do. Use those signals to set goals and to give feedback. The exercises in the practice set have a shape of their own, described in [its README](07-practice/README.md#the-shape-of-every-exercise).

## Contents

The handbook has four parts. Each part has its own reading path, except the practice set, whose exercises are spread across all three paths.

| Part | Sections | Chapters | Exercises | Reading path |
|---|---|---|---|---|
| The core | Start here, and 1 Foundations to 6 People | 64 | 18 at Levels 1 to 3 | [An 18-week path](#an-18-week-path) |
| Practice | 7 Practice | 42 exercises and a reading list | All five levels | Spread across the three paths |
| System design | 8 System design, 9 System design case studies | 46 | 16: Level 4 designs 15 to 18 and 25 to 34, plus exercises 20 and 21 | [The system design path](#the-system-design-path) |
| AI engineering | 10 AI engineering, 11 AI system design | 30 | 8: Level 5 AI 37 to 42, plus Level 4 designs 35 and 36 | [The AI engineering path](#the-ai-engineering-path) |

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
| [Text, Unicode and encodings](01-foundations/08-text-unicode-and-encodings.md) | Bytes, code units, code points and grapheme clusters, UTF-8 and UTF-16, normalisation and case, and the bugs they cause in lengths, limits, search and links. |
| [Time, dates and time zones](01-foundations/09-time-dates-and-time-zones.md) | Instants, local dates, durations and clocks are different things, and keeping them apart keeps streaks, schedules and timeouts correct across time zones, daylight saving and wrong device clocks. |
| [Numbers and floating point](01-foundations/10-numbers-and-floating-point.md) | How IEEE 754 doubles behave, where JavaScript numbers lose precision, and how to compare, round, store money and serialise numbers correctly. |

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
| [State machines and workflows](02-design/09-state-machines-and-workflows.md) | Model anything with a lifecycle as explicit states, events and transitions, so impossible states cannot be represented and every path, including failure and cancellation, is designed rather than discovered. |
| [Designing CLIs, SDKs and developer tools](02-design/10-designing-developer-tools.md) | Treat the tools other engineers use as products: predictable commands, honest exit codes, errors that say what to do next, safe defaults, and libraries that are hard to misuse. |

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
| [Flaky tests and test reliability](03-quality/09-flaky-tests-and-test-reliability.md) | Treat a flaky test as a bug with a cause, find which kind of nondeterminism it is, fix the cause or the test, and run the suite so a red build always means something. |
| [Contract and consumer-driven testing](03-quality/10-contract-testing.md) | When two programs ship separately, test the agreement between them directly: shared schemas, consumer-written expectations and compatibility fixtures that catch a breaking change before either side deploys. |
| [Load, soak and chaos testing](03-quality/11-load-and-chaos-testing.md) | Test how a system behaves under heavy, long and broken conditions on purpose, with a question, a hypothesis and a stopping rule, so its first real overload or outage is not a surprise. |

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
| [Memory and leaks in long-lived pages](04-systems/09-memory-and-leaks.md) | Measure memory before guessing, read a heap snapshot and its retainer paths, and fix the leaks that grow in single-page apps, workers, iframes and editors that stay open for hours. |
| [Secrets, keys and configuration](04-systems/10-secrets-keys-and-configuration.md) | Separate configuration from code, keep secrets out of bundles, logs and repositories, validate configuration at startup, and design so a leaked key can be rotated in minutes. |
| [Containers and orchestration for app engineers](04-systems/11-containers-and-orchestration-basics.md) | What a container image and a running container really are, how to build small reproducible images, and what an orchestrator does with health checks, restarts, rollouts and state, using a containerised Hoist as the example. |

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
| [Trunk-based development, merge queues and monorepos](05-delivery/09-trunk-based-development-and-monorepos.md) | Keep many engineers integrating into one main branch every day without breaking it: small changes, merge queues, stacked changes, code ownership and tooling that runs only what a change affects. |
| [Infrastructure as code for app teams](05-delivery/10-infrastructure-as-code.md) | Describe servers, DNS, storage, backups and pipelines in reviewed, versioned files, apply changes only after reading the plan, and keep environments alike enough that staging tells you something. |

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
| [Giving and receiving feedback](06-people/10-giving-and-receiving-feedback.md) | Give feedback that is specific, timely and about behaviour and its effect, receive it without defending, and make it flow in every direction on a team, including upward and in writing. |
| [Writing a promotion case](06-people/11-writing-a-promotion-case.md) | Turn a year of work into a short, evidence-backed document that shows a committee you already work at the next level, written for readers who do not know your system. |

### 7. Practice

The level shows how much ambiguity an exercise asks you to handle. The [practice set README](07-practice/README.md#how-the-exercises-are-graded) defines each one.

| Page | Level | What it covers |
|---|---|---|
| [Practice set](07-practice/README.md) | All | How the 42 graded exercises work, across five levels, and how to grade yourself. |
| [Exercise 1: Bisect a regression](07-practice/01-bisect-a-regression.md) | 1 Foundation | Find the commit that broke a function with `git bisect run` and a test script. |
| [Exercise 2: Build the error explanation engine](07-practice/02-error-explanation-engine.md) | 1 Foundation | Map raw engine errors to plain-language explanations, with a fallback and fixtures. |
| [Exercise 3: A versioned message protocol](07-practice/03-message-protocol-validator.md) | 1 Foundation | A Zod-validated, versioned host-to-sandbox protocol with a handshake and stale-run rejection. |
| [Exercise 4: Write a loop guard AST transform](07-practice/04-loop-guard-transform.md) | 2 Intermediate | Rewrite every loop so it stops with a friendly error after 3 seconds, and prove it changes nothing else. |
| [Exercise 5: Audit the editor for accessibility](07-practice/05-accessible-editor-audit.md) | 2 Intermediate | Automated and manual audit of a code editor page, with findings mapped to WCAG criteria. |
| [Exercise 6: Enforce a performance budget in CI](07-practice/06-performance-budget-in-ci.md) | 2 Intermediate | Measure editor-interactive time, set budgets, fail CI on regressions, then fix one. |
| [Exercise 7: Write an ADR for the SQLite driver](07-practice/07-adr-sqlite-driver.md) | 2 Intermediate | Compare SQLite drivers against real criteria and record the decision. |
| [Exercise 8: Design the guest merge and property-test it](07-practice/08-guest-merge-property-tests.md) | 3 Advanced | Specify the merge rules and prove their invariants with generated inputs. |
| [Exercise 9: Build an idempotent offline queue](07-practice/09-idempotent-offline-queue.md) | 3 Advanced | Ordered replay, idempotency keys, backoff and poison-message handling. |
| [Exercise 10: Threat-model the sandbox](07-practice/10-threat-model-the-sandbox.md) | 3 Advanced | A full STRIDE threat model with a test for each mitigation. |
| [Exercise 11: Cut a 12-step project to 6](07-practice/11-cut-a-project-in-half.md) | 3 Advanced | Scope a guided project down by half without losing its arc. |
| [Exercise 12: Run an incident drill and write the postmortem](07-practice/12-incident-drill-and-postmortem.md) | 3 Advanced | A tabletop incident drill followed by a blameless postmortem. |
| [Exercise 13: Profile and fix a slow page](07-practice/13-profile-and-fix-a-slow-page.md) | 3 Advanced | Trace a slow Hoist page at 4x CPU, find the real cost, fix one cause and prove the gain with repeated measurements. |
| [Exercise 14: Expand, migrate, contract a schema change](07-practice/14-expand-migrate-contract.md) | 3 Advanced | Move saved code from a JSON column to one row per file while old servers, old tabs and offline queues keep working. |
| [Exercise 15: Design a rate limiter for the Hoist API](07-practice/15-design-a-rate-limiter.md) | 4 Design | A rate limiter that holds across many instances: a design doc, plus a simulator for the core. |
| [Exercise 16: Design search and recommendations over 18,000 practice variants](07-practice/16-design-search-and-recommendations.md) | 4 Design | Decide what happens to in-browser search at full catalog size and how to suggest what to practise next, backed by measurements. |
| [Exercise 17: Design the content release pipeline](07-practice/17-design-the-content-release-pipeline.md) | 4 Design | Validate, build and deliver new content to every learner, including offline devices and learners in the middle of a project. |
| [Exercise 18: Design sync for a million learners across regions](07-practice/18-design-sync-across-regions.md) | 4 Design | Take single-server sync to three regions, keep the merge guarantees, and prove them with a partition simulation. |
| [Exercise 19: Triage and fix a flaky test](07-practice/19-triage-a-flaky-test.md) | 3 Advanced | Prove a test is flaky with repeated runs, find the real cause among timing, ordering, shared state and product races, fix it and show with numbers that it stays fixed. |
| [Exercise 20: Contract-test the sync client and server](07-practice/20-contract-test-the-sync-protocol.md) | 3 Advanced | Consumer-driven contract tests that prove old and new versions of Hoist's sync client and server still understand each other, including events that sat in an offline queue for a week. |
| [Exercise 21: Load-test the sync API](07-practice/21-load-test-the-sync-api.md) | 3 Advanced | An honest load test of `POST /api/progress/sync` on a production build: find the knee of the latency curve and explain it with Little's law and SQLite's single writer. |
| [Exercise 22: Run a chaos drill on the offline queue](07-practice/22-chaos-drill-the-offline-queue.md) | 3 Advanced | Inject real faults into Hoist's sync queue against a defined steady state, and turn every surprise into a test or a fix. |
| [Exercise 23: Write and rehearse a secrets rotation runbook](07-practice/23-secrets-rotation-runbook.md) | 3 Advanced | Inventory Hoist's secrets now and after billing, mail, Postgres and an AI tutor arrive, write rotation runbooks with an overlap window, and rehearse a rotation and an emergency revocation. |
| [Exercise 24: Write a promotion case](07-practice/24-write-a-promotion-case.md) | 3 Advanced | Turn months of evidence into a promotion case a committee can decide on, test it in a mock calibration, and leave with a plan for the gaps. |
| [Exercise 25: Design a feature-flag platform](07-practice/25-design-a-feature-flag-platform.md) | 4 Design | Grow Hoist's single `BILLING_ENABLED` switch into a flag platform with targeting, percentage rollouts, kill switches and an audit log. |
| [Exercise 26: Design a privacy-preserving metrics pipeline for learner events](07-practice/26-design-a-learner-metrics-pipeline.md) | 4 Design | Turn learner events into trustworthy product metrics at a million learners, without collecting learner code or identities you do not need. |
| [Exercise 27: Design notification fan-out to a million learners](07-practice/27-design-notification-fan-out.md) | 4 Design | Deliver announcements and personal digests across email, web push and in-app channels within provider limits, respecting preferences and never sending twice. |
| [Exercise 28: Design a job scheduler for the content validator](07-practice/28-design-a-job-scheduler-for-the-validator.md) | 4 Design | Priorities, leases, heartbeats, cancellation of superseded runs, retries of flaky browser jobs and fair sharing of workers between many authors. |
| [Exercise 29: Design a CDN strategy for the sandbox runtime](07-practice/29-design-a-cdn-strategy-for-the-sandbox-runtime.md) | 4 Design | Get the sandbox runtime to every learner fast, never mix versions with the page that runs it, keep it working offline, and prove it with a version-skew test. |
| [Exercise 30: Design a search cluster for learners' own code](07-practice/30-design-a-search-cluster.md) | 4 Design | Server-side search over every learner's saved code and the catalog, with per-learner isolation, near-real-time updates from sync, and deletes that really disappear. |
| [Exercise 31: Design a billing ledger](07-practice/31-design-a-billing-ledger.md) | 4 Design | An append-only double-entry ledger fed by idempotent payment webhooks, with refunds, reconciliation and entitlements derived from it. |
| [Exercise 32: Design a tenancy model for schools](07-practice/32-design-school-tenancy.md) | 4 Design | Teachers see their learners' progress, schools pay for many seats, and no school can read another's data, without breaking personal accounts or the guest merge. |
| [Exercise 33: Design a data deletion pipeline](07-practice/33-design-a-data-deletion-pipeline.md) | 4 Design | Keep "delete account removes everything" true across replicas, backups, a search index, a metrics store, a mail provider and caches, and prove it with a verification job. |
| [Exercise 34: Design a multi-region deployment for Hoist](07-practice/34-design-a-multi-region-deployment.md) | 4 Design | Take the whole application to three regions: routing, sessions, staggered deploys, data residency and a regional failover rehearsed on paper. |
| [Exercise 35: Design a cost budget and model router for an AI tutor](07-practice/35-design-a-cost-budget-and-router-for-an-ai-tutor.md) | 4 Design | Keep an AI tutor behind Hoist's `AssistantProvider` within a per-learner budget, with token estimates, a router between a small and a large model, caching, batch precomputation and a free fallback. |
| [Exercise 36: Run a shadow deployment of a new model version](07-practice/36-shadow-deploy-a-new-model-version.md) | 4 Design | Send a copy of tutor requests to a candidate model without showing its answers, compare quality, latency, cost and safety, and decide with written promotion criteria. |
| [Exercise 37: Validate structured model output, with retries](07-practice/37-validate-structured-model-output.md) | 5 AI | Make a model return a typed hint object, validate it with Zod at the trust boundary, repair or retry within a budget, check meaning as well as shape, and fall back cleanly. |
| [Exercise 38: Write an eval suite for error explanations](07-practice/38-eval-suite-for-error-explanations.md) | 5 AI | A versioned eval set and graders for model-written error explanations, with Hoist's hand-written ones as the reference, run as a regression gate that copes with run-to-run variation. |
| [Exercise 39: Build a model-as-judge grader and measure its agreement with humans](07-practice/39-model-as-judge-agreement.md) | 5 AI | Turn a human rubric for hint helpfulness into a model-as-judge grader, measure whether it agrees with people as well as people agree with each other, and find its biases. |
| [Exercise 40: Instrument a model-backed feature with traces](07-practice/40-trace-a-model-backed-feature.md) | 5 AI | Traces, metrics and logs that explain why a hint was slow, expensive, rejected or wrong, without recording learner code or identities. |
| [Exercise 41: Build and evaluate a RAG answerer over this handbook](07-practice/41-rag-answerer-over-the-handbook.md) | 5 AI | Answer questions from this handbook with retrieval plus generation, cite the chapter and section for every claim, refuse when the handbook is silent, and measure retrieval and answers separately. |
| [Exercise 42: Design and red-team a prompt-injection defence for a tool-using agent](07-practice/42-red-team-a-prompt-injection-defence.md) | 5 AI | Layered defences for a tutor agent with read-only tools against instructions hidden in code, content and tool output, with the attack success rate measured before and after. |
| [Reading list](07-practice/reading-list.md) | All | Books, papers, talks and specifications worth your time, each with a reason. |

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
| [Storage internals an engineer must know](08-system-design/13-storage-internals.md) | What happens below the query: write-ahead logs and fsync, MVCC and bloat, compaction strategies, write stalls and object-store semantics, and which of them shape Hoist's storage choices. |
| [Consensus and replication in practice](08-system-design/14-consensus-and-replication-in-practice.md) | How leader election and Raft-style replicated logs work, what majorities cost in latency and availability, and why you should buy consensus rather than build it. |
| [Multi-region and geo-distribution](08-system-design/15-multi-region-and-geo-distribution.md) | Why and when to run in several regions: latency physics, active-passive versus active-active, home regions, data that must stay global, conflict handling, data residency and failover drills. |
| [API gateways and the edge](08-system-design/16-api-gateways-and-the-edge.md) | What the layers in front of your code can see and decide (CDN compute, API gateways, edge auth, routing and edge rate limits), and how little of Hoist's logic belongs there. |
| [Real-time systems](08-system-design/17-real-time-systems.md) | Long-lived connections at scale: choosing a transport, planning for connections rather than requests, fan-out, presence, per-connection backpressure and resumable delivery. |
| [Search systems](08-system-design/18-search-systems.md) | Inverted indexes, text analysis, BM25 scoring, fuzzy and prefix matching, autocomplete and measuring relevance, using Hoist's MiniSearch index as the seed. |
| [Workflow and job orchestration](08-system-design/19-workflow-and-job-orchestration.md) | Multi-step work that must finish: schedulers, DAGs and critical paths, per-step retries and heartbeats, effectively-once steps, durable execution and fan-out/fan-in, with Hoist's build and validator as examples. |
| [Data pipelines and analytics](08-system-design/20-data-pipelines-and-analytics.md) | Batch versus streaming, getting data out safely, event schemas as contracts, columnar warehouses, event time and late data from offline devices, data quality and privacy. |
| [Experimentation and feature platforms](08-system-design/21-experimentation-and-feature-platforms.md) | From a flag to a platform: config distribution and evaluation, assignment and exposure, A/B test statistics with worked sample sizes, common pitfalls, guardrail metrics, and experiments without surveillance. |
| [Observability at scale](08-system-design/22-observability-at-scale.md) | Telemetry from many services as a data system: cardinality budgets, head and tail sampling, trace context across services and queues, and SLO alerting that works at low traffic. |
| [Multi-tenant SaaS architecture](08-system-design/23-multi-tenant-saas-architecture.md) | Pool, bridge and silo models, carrying tenant context end to end, noisy neighbours, per-tenant limits and quotas, tenant lifecycle and partitioning by tenant versus by user. |
| [Cost engineering](08-system-design/24-cost-engineering.md) | Cost as a design property: cost models, pricing a single feature, right-sizing, data-transfer architecture, storage lifecycle, hidden lines such as telemetry and CI, and making cost visible to the people who decide. |
| [Migrating between systems](08-system-design/25-migrating-between-systems.md) | Replace one system with another while it runs: inventory, backfill, keeping both in step, verification, shadow traffic, cutover with rollback, decommissioning, and three Hoist migrations worth rehearsing. |
| [Privacy, compliance and the data lifecycle by design](08-system-design/26-privacy-compliance-and-data-lifecycle.md) | Privacy as a design constraint: testable requirements, a data inventory, retention as code, deletion that reaches every copy, export, audit trails and regional law as an input to architecture. |

### 9. System design case studies

Each case study applies the method from [Approaching a system design](08-system-design/01-approaching-a-design.md) to a well-known system outside Hoist, from requirements and estimates to failure modes and the trade-offs it chose.

| Case study | What it covers |
|---|---|
| [A URL shortener](09-system-design-case-studies/01-url-shortener.md) | Billions of redirects a day: id generation across many writers, the redirect path and its caches, click analytics off the hot path, and abuse. |
| [A rate limiter as a service](09-system-design-case-studies/02-rate-limiter-service.md) | A shared rate limiter for many APIs and teams: algorithms and their memory cost, a sub-millisecond decision path, failure policy, and limits that span regions. |
| [A distributed key-value store](09-system-design-case-studies/03-key-value-store.md) | Consistent hashing with virtual nodes, quorums you can tune, versions and conflicts, a log-structured storage engine, and repair. |
| [A distributed cache](09-system-design-case-studies/04-distributed-cache.md) | A shared in-memory cache tier in front of a database: sharding and routing, memory and eviction, consistency with the source of truth, hot keys, and surviving a cold start. |
| [A leaderboard](09-system-design-case-studies/05-leaderboard.md) | Global, friends and weekly leaderboards for tens of millions of players: sorted sets, exact versus approximate rank, sharding by score, period resets, and scores you can trust. |
| [A news feed](09-system-design-case-studies/06-news-feed.md) | A home feed over a follow graph: fan-out on write, on read and the hybrid, feed storage and pagination, where ranking plugs in, and deletes that reach every copy. |
| [A chat system](09-system-design-case-studies/07-chat-system.md) | One-to-one and group chat with offline delivery and many devices per person: connection gateways, per-conversation ordering, idempotent send, storage, and sync from a cursor. |
| [A notification service](09-system-design-case-studies/08-notification-service.md) | Push, email, SMS and in-app messages for many product teams: preferences and frequency caps, priority lanes, provider failover, deduplication and feedback loops. |
| [Typeahead and search autocomplete](09-system-design-case-studies/09-typeahead-autocomplete.md) | Suggestions on every keystroke within 100 ms: a top-k prefix structure built offline from query logs, served from memory and the edge, blended with what is trending now. |
| [A file sync service](09-system-design-case-studies/10-file-sync-service.md) | Identical folders across a person's devices: chunked, content-addressed uploads, a metadata journal with cursors, change notification, conflicts, deletes and restores. |
| [A video streaming service](09-system-design-case-studies/11-video-streaming-service.md) | On-demand video from upload to playback: a transcoding pipeline, adaptive bitrate streaming, CDN egress as the dominant cost, view counts and resume points, and live streaming next. |
| [Ride matching and dispatch](09-system-design-case-studies/12-ride-matching-and-dispatch.md) | High-rate location ingestion, a geospatial index in memory, matching by arrival time, a trip state machine that assigns exactly one driver, and regional failure. |
| [A payments ledger](09-system-design-case-studies/13-payments-ledger.md) | Money that is never created or lost: double-entry postings, integer amounts, idempotency with a payment provider, unknown outcomes, webhooks, hot accounts and daily reconciliation. |
| [A booking and inventory system](09-system-design-case-studies/14-booking-and-inventory.md) | Sell limited things without selling any twice: concurrency control for the last unit, expiring holds, a waiting room for on-sale spikes, and availability you may show stale but must recheck. |
| [A collaborative editor](09-system-design-case-studies/15-collaborative-editor.md) | Past the playground case: operational transformation and CRDT internals, op logs and snapshots, undo, cursors across edits, and documents with a thousand viewers. |
| [A code execution service](09-system-design-case-studies/16-code-execution-service.md) | Past Hoist's remote runner case: isolation layers, resource accounting, scheduling and fairness under contest spikes, and grading you can trust. |
| [A continuous integration system](09-system-design-case-studies/17-continuous-integration-system.md) | A hosted CI platform for thousands of repositories: triggers and pipeline graphs, ephemeral runners and their cost, untrusted pull requests and secrets, caches, live logs and flaky tests. |
| [A metrics and monitoring system](09-system-design-case-studies/18-metrics-and-monitoring.md) | Series and the cardinality that sinks them, a compressed write path, downsampling and retention, percentiles done right, and alerting that works when everything else is down. |
| [Ad click aggregation](09-system-design-case-studies/19-ad-click-aggregation.md) | Count billions of clicks accurately enough to bill: event time and watermarks, late events, deduplication, effectively-once counting, skewed keys, and reconciliation against a batch recount. |
| [A recommendation system](09-system-design-case-studies/20-recommendation-system.md) | Candidate generation and ranking stages, offline and online features without leakage, a latency budget, cold start, and feedback loops you must measure. |

### 10. AI engineering

| Chapter | What it covers |
|---|---|
| [How large language models work, for engineers](10-ai-engineering/01-how-llms-work-for-engineers.md) | Tokens, context windows, sampling, why the same prompt gives different answers, and what models are reliably bad at, as properties of a component you engineer around. |
| [Prompt design as engineering](10-ai-engineering/02-prompt-design-as-engineering.md) | Prompts as specifications with structure, examples and delimited inputs, kept in version control with reviews, tests and a changelog. |
| [Structured outputs and tool use](10-ai-engineering/03-structured-outputs-and-tool-use.md) | Typed data instead of prose, validated at the trust boundary anyway, careful retries, and tool calls the model proposes and your code decides whether to run. |
| [Retrieval-augmented generation](10-ai-engineering/04-retrieval-augmented-generation.md) | Ground answers in your own content: chunking, embeddings, vector and lexical search, hybrid fusion, re-ranking, context assembly and citations that point at real sources. |
| [Evaluating retrieval-augmented generation](10-ai-engineering/05-evaluating-rag.md) | Measure retrieval and generation separately, with a labelled question set, recall and ranking metrics you can compute by hand, groundedness and citation checks, and a failure taxonomy. |
| [Building agents](10-ai-engineering/06-building-agents.md) | A model choosing tools in a loop until a stop condition holds: tools, planning, memory, stopping rules and human approval, and when a fixed workflow is the better choice. |
| [Agent reliability](10-ai-engineering/07-agent-reliability.md) | Make agents safe to run unattended with idempotent tools, sandboxed execution, budgets, timeouts, checkpoints and a trace of every step. |
| [Evals: testing components that do not give the same answer twice](10-ai-engineering/08-evals.md) | Eval datasets, programmatic, rubric and model-as-judge graders and the judge's biases, numbers read with their noise, and a regression suite in CI. |
| [Observability and tracing for model-backed features](10-ai-engineering/09-observability-for-model-features.md) | What to record for every model call and tool step, tracing a request through prompts, retrieval and tools, the dashboards and alerts that matter, and what you must not log. |
| [Cost and latency engineering for model calls](10-ai-engineering/10-cost-and-latency-engineering.md) | What a model-backed feature costs per learner, cut with context budgets, caching, batching, streaming, precomputation and model routing, measured per completed task. |
| [Choosing between prompting, retrieval and fine-tuning](10-ai-engineering/11-prompting-retrieval-or-fine-tuning.md) | Diagnose what is missing (instructions, knowledge, behaviour at scale, or no model at all) and pick the cheapest technique that closes the gap, in a fixed order. |
| [Fine-tuning and distillation for app teams](10-ai-engineering/12-fine-tuning-and-distillation-basics.md) | What fine-tuning and distillation change and do not change, building and cleaning the training data, proving the tuned model beats a well-prompted baseline, and the cost of owning one. |
| [Safety and security of model-backed features](10-ai-engineering/13-safety-and-security-of-model-features.md) | The model as an untrusted component behind a trust boundary: prompt injection, data exfiltration, tool misuse and unsafe output handling, threat-modelled with a test for each defence. |
| [Privacy and data governance for AI features](10-ai-engineering/14-privacy-and-data-governance-for-ai.md) | Where data goes when a feature calls a model, sending the minimum, consent, vendor retention and training terms, and logs, deletion, regions and younger users. |
| [Designing products around uncertainty](10-ai-engineering/15-designing-products-around-uncertainty.md) | Make a sometimes-wrong component safe and useful with honest confidence signals, deterministic fallbacks, human checkpoints and interfaces that keep the core path working. |
| [AI in the development workflow](10-ai-engineering/16-ai-in-the-development-workflow.md) | Use coding agents, review bots and generated tests well: specs and guardrails, harder review than a person's work gets, decisions written down, and keep learning yourself. |
| [Building with the Claude API and the Agent SDK](10-ai-engineering/17-building-with-the-claude-api-and-agent-sdk.md) | The section's ideas on one vendor's platform: the Messages API, tool use and the tool runner, structured outputs, streaming, prompt caching, batches, token counting, errors, and when to use the Agent SDK or managed agents instead. |
| [Multimodal inputs and document understanding](10-ai-engineering/18-multimodal-and-document-understanding.md) | Images, screenshots, PDFs and scans as model inputs: encoding and billing, extraction versus native input, tables and layout, page citations, evaluation, and when deterministic checks beat a vision model. |
| [Model operations for app teams](10-ai-engineering/19-model-operations-for-app-teams.md) | A model and its prompt as a versioned dependency: pin it, migrate on purpose, shadow and canary new versions against evals, roll back with a flag, and watch for drift. |
| [The economics and ethics of AI features](10-ai-engineering/20-economics-and-ethics-of-ai-features.md) | When not to build an AI feature, checking the unit economics, licensing and disclosure obligations, and harm to the people the feature is meant to help. |
| [Case study: an AI tutor inside Hoist, end to end](10-ai-engineering/21-case-study-an-ai-tutor-in-hoist.md) | The AI tutor Hoist left room for: where it plugs into `lib/` and `app/`, what it may and may not do, its prompt, tools, guardrails, evals, rollout, cost and privacy, traced to the real code. |
| [An AI engineering career path and interview questions](10-ai-engineering/22-ai-engineering-career-and-interviews.md) | The roles that build with models, what separates junior from senior in this work, collecting evidence and staying current without chasing hype, and the interview questions you should be able to answer. |

### 11. AI system design

Eight designs that would add model-backed features to Hoist, each worked through with the method from section 8 and the techniques from section 10.

| Chapter | What it covers |
|---|---|
| [AI case 1: a tutor that explains a failing check without giving the answer](11-ai-system-design/01-ai-tutor-for-failing-checks.md) | Plug a tutor into Hoist's existing `AssistantProvider` seam so it explains why a check failed, never leaks the solution, and keeps the privacy promise. |
| [AI case 2: a code-feedback assistant that reviews a project step against a rubric](11-ai-system-design/02-code-feedback-on-project-steps.md) | Combine Hoist's deterministic checks with model judgement against an authored rubric, and prove the grader agrees with human reviewers. |
| [AI case 3: semantic search and recommendations over 18,000 practice variants](11-ai-system-design/03-semantic-search-over-practice-variants.md) | Add embeddings and hybrid retrieval to Hoist's MiniSearch index, with vector sizes, offline behaviour and a judged relevance score worked out in numbers. |
| [AI case 4: a lesson-authoring agent with the content validator in the loop](11-ai-system-design/04-lesson-authoring-agent.md) | An agent that drafts a lesson as typed content files, runs the content validator after each draft, repairs what fails, and stops at a human review gate. |
| [AI case 5: a support assistant over this handbook, with citations](11-ai-system-design/05-handbook-support-assistant.md) | Answer engineers' questions from the handbook, where every claim links to a heading that really says it and the assistant declines when the handbook does not. |
| [AI case 6: an evaluation platform for model-backed features](11-ai-system-design/06-evaluation-platform.md) | The shared system that stores datasets, runs graders, tracks scores over time and blocks a release in CI when a model-backed feature gets worse. |
| [AI case 7: a safe gateway for agent tools](11-ai-system-design/07-agent-tool-gateway.md) | The service every agent calls tools through: typed and sandboxed tools, per-run budgets, human approval for risky actions, and an audit log you can replay. |
| [AI case 8: a personalised review scheduler with an offline evaluation](11-ai-system-design/08-model-chosen-review-scheduler.md) | Let a model choose what each learner studies next from a deterministic candidate list, and prove offline that it beats Hoist's five-box schedule before any learner sees it. |

### Templates

| Template | Use it when |
|---|---|
| [Design doc](templates/design-doc.md) | A change is big enough that others must agree before you build it. |
| [System design doc](templates/system-design-doc.md) | A design spans several components, needs numbers to justify it, or changes how Hoist scales, fails or costs. |
| [RFC for a cross-team change](templates/rfc.md) | A change affects code, data or workflows that other teams own, and you need their comments and agreement before a decision is made. |
| [Architecture decision record](templates/adr.md) | You made a decision that someone will later ask "why?" about. |
| [Capacity plan](templates/capacity-plan.md) | You need to show, on a regular schedule or before a launch, that the system can carry next quarter's load, and what to buy or change before it cannot. |
| [Runbook](templates/runbook.md) | You own a feature or service, and someone who did not build it may have to diagnose and fix it at an inconvenient hour. |
| [Postmortem](templates/postmortem.md) | Something went wrong for users and you want it not to happen again. |
| [AI eval plan](templates/ai-eval-plan.md) | You are about to ship or change a feature whose output comes from a language model, and you need to know whether it is good enough and stays that way. |
| [Threat model for an AI feature](templates/ai-threat-model.md) | A feature sends user data to a language model, shows model output to users, or lets a model call tools, and you need to find what can go wrong before attackers do. |
| [Code review checklist](templates/code-review-checklist.md) | You are reviewing a pull request, especially in the sandbox, sync or auth code. |
| [Pull request description](templates/pr-description.md) | You are opening a pull request. |
| [System design interview scorecard](templates/system-design-interview-scorecard.md) | You are interviewing a candidate in a system design round and need to record evidence and scores a hiring committee can check. |
| [One-on-one notes](templates/one-on-one-notes.md) | You meet regularly with a mentor, manager or mentee. |
| [Weekly self-review](templates/weekly-self-review.md) | It is the end of your week. |

## Reading paths

There are three paths. Everyone starts with the core path. The two themed paths build on it: take them in either order, or take only the one that matches your work. Every chapter and every exercise appears in exactly one path.

| Path | Length | Chapters | Exercises | Who it is for |
|---|---|---|---|---|
| [An 18-week path](#an-18-week-path) (the core path) | 18 weeks | Start here and sections 1 to 6 | 1 to 14, 19, 22, 23 and 24 | Everyone, from junior to senior |
| [The system design path](#the-system-design-path) | 16 weeks | Sections 8 and 9 | 15 to 18, 20, 21 and 25 to 34 | Senior engineers preparing for staff-level design work |
| [The AI engineering path](#the-ai-engineering-path) | 9 weeks | Sections 10 and 11 | 35 to 42, then a capstone design | Engineers adding model-backed features |

All three together take 43 weeks. The exercises are not done in number order. Their numbers show when they were written and, within a level, roughly how hard they are; the paths order them so each one follows the chapters it needs.

## An 18-week path

This is the core path. It covers the opening chapter, every chapter in sections 1 to 6, and eighteen exercises in eighteen weeks, at about five to seven hours a week: two to three hours of reading and "Try it" work, and three to four hours on the weekly exercise. It has three parts:

- **Weeks 1 to 12, the core.** Every row of the skills matrix below except System design and AI engineering, with one exercise a week.
- **Weeks 13 and 14, going deeper.** The machinery under a running product (network, text encoding, build and database), and how to change that product while people are using it.
- **Weeks 15 to 18, operating at the next level.** Tests a team can trust, failure injected on purpose, secrets and infrastructure, and the feedback and evidence that carry you to the next level.

If you have less time, stretch it to 36 weeks and take a fortnight per row. Do not compress it. The building and the reflection are where the learning happens.

### Week 1: Learning to learn, and finding your way

- **Read:** [How to use this material](00-how-to-use-this.md), [Reading an unfamiliar codebase](01-foundations/01-reading-an-unfamiliar-codebase.md), [The debugging method](01-foundations/02-the-debugging-method.md).
- **Build:** [Exercise 1: Bisect a regression](07-practice/01-bisect-a-regression.md). Start your decision log and your weekly self-review file.
- **Self-assess:** Can you draw, from memory, the path from a learner pressing Check to the feedback appearing? Can you describe your last real bug as hypothesis, experiment and confirmation, rather than as a story of things you tried?

### Week 2: The runtime and the type system

- **Read:** [Reading stack traces and specs](01-foundations/03-reading-stack-traces-and-specs.md), [Mental models of the JavaScript runtime](01-foundations/04-the-javascript-runtime.md), [Concurrency models and race conditions](01-foundations/06-concurrency-and-race-conditions.md), [TypeScript at scale](01-foundations/05-typescript-at-scale.md), [Numbers and floating point](01-foundations/10-numbers-and-floating-point.md).
- **Build:** [Exercise 2: Build the error explanation engine](07-practice/02-error-explanation-engine.md).
- **Self-assess:** Can you predict the log order of a snippet that mixes `setTimeout`, promises and `queueMicrotask`, and explain it? Can you point to one place in code you know where two async operations could finish in the wrong order, and say what would go wrong? Can you explain why `unknown` is safer than `any` at a trust boundary, with an example from your own code? Can you say why `0.1 + 0.2 === 0.3` is false, and how you would compare two such numbers instead?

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
- **Self-assess:** Score yourself against every row of the skills matrix except System design and AI engineering, with one piece of evidence per row. Compare it with the scores you gave yourself in week 1. Choose two rows to focus on during weeks 13 to 18 and tell your mentor or manager.

### Week 13: Under a running product

- **Read:** [Networking for application engineers](01-foundations/07-networking-for-application-engineers.md), [Text, Unicode and encodings](01-foundations/08-text-unicode-and-encodings.md), [Build systems and bundling](04-systems/08-build-systems-and-bundling.md), [Databases for application engineers](04-systems/07-databases-for-application-engineers.md).
- **Build:** [Exercise 13: Profile and fix a slow page](07-practice/13-profile-and-fix-a-slow-page.md).
- **Self-assess:** Can you list, in order, the requests a cold visit to the editor page makes before a learner can run code? Did your gain hold across repeated, interleaved runs, or only in one? For one query in a feature you know, can you say which index it uses and how you checked? For one length limit in code you know, can you say whether it counts bytes, code units or characters a person would see?

### Week 14: Changing a system while people use it

- **Read:** [Domain modelling and boundaries](02-design/07-domain-modelling-and-boundaries.md), [Zero-downtime migrations and progressive rollouts](05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Operating what you ship](05-delivery/08-operating-what-you-ship.md), [Leading a technical project](06-people/08-leading-a-technical-project.md).
- **Build:** [Exercise 14: Expand, migrate, contract a schema change](07-practice/14-expand-migrate-contract.md). Plan it as a project you lead: write the milestones and the risk list before the first migration.
- **Self-assess:** At each phase, which versions of the server, the browser tab and the offline queue could be running at the same time, and what does each one read and write? If a phase failed in the middle of the night, could someone else roll it back from what you wrote down? Which risk on your list actually happened?

### Week 15: Tests and tools you can trust

- **Read:** [Flaky tests and test reliability](03-quality/09-flaky-tests-and-test-reliability.md), [Time, dates and time zones](01-foundations/09-time-dates-and-time-zones.md), [Trunk-based development, merge queues and monorepos](05-delivery/09-trunk-based-development-and-monorepos.md), [Designing CLIs, SDKs and developer tools](02-design/10-designing-developer-tools.md).
- **Build:** [Exercise 19: Triage and fix a flaky test](07-practice/19-triage-a-flaky-test.md).
- **Self-assess:** How many repeated runs did it take to show the test was flaky, and how many after the fix to show it was not? Which kind of nondeterminism was it: timing, ordering, shared state or a real race in the product? Does every script you wrote this week exit with a non-zero code when it fails, and say what to do next?

### Week 16: Breaking it on purpose

- **Read:** [Contract and consumer-driven testing](03-quality/10-contract-testing.md), [Load, soak and chaos testing](03-quality/11-load-and-chaos-testing.md), [State machines and workflows](02-design/09-state-machines-and-workflows.md), [Memory and leaks in long-lived pages](04-systems/09-memory-and-leaks.md).
- **Build:** [Exercise 22: Run a chaos drill on the offline queue](07-practice/22-chaos-drill-the-offline-queue.md).
- **Self-assess:** Did you write the steady state and a hypothesis for each fault before you injected the first one? Which surprise became a test, and which became a fix? Can you draw the queue's states and name the transition each fault exercised?

### Week 17: Secrets and infrastructure

- **Read:** [Secrets, keys and configuration](04-systems/10-secrets-keys-and-configuration.md), [Containers and orchestration for app engineers](04-systems/11-containers-and-orchestration-basics.md), [Infrastructure as code for app teams](05-delivery/10-infrastructure-as-code.md).
- **Build:** [Exercise 23: Write and rehearse a secrets rotation runbook](07-practice/23-secrets-rotation-runbook.md), using the [runbook template](templates/runbook.md).
- **Self-assess:** From the moment a key leaks, how long until the old key stops working, and did your rehearsal measure that or guess it? Which secret would be hardest to rotate, and what design change would make it easier? Could someone who did not write your runbook follow it at an inconvenient hour?

### Week 18: Feedback and the next level

- **Read:** [Giving and receiving feedback](06-people/10-giving-and-receiving-feedback.md), [Interviewing and hiring as an engineer](06-people/09-interviewing-and-hiring.md), [Writing a promotion case](06-people/11-writing-a-promotion-case.md). Re-read the skills matrix below.
- **Build:** [Exercise 24: Write a promotion case](07-practice/24-write-a-promotion-case.md).
- **Self-assess:** Score yourself again on every row of the skills matrix except System design and AI engineering, with one piece of evidence per row, and compare with weeks 1 and 12. Which claim in your promotion case did the mock calibration challenge hardest, and what evidence would settle it? What feedback did you give this month that named a specific behaviour and its effect?

After week 18, take the system design path, the AI engineering path, or both.

## The system design path

This path is for engineers who have finished the core path, or have the same experience, and want to design systems that span many machines, teams and regions. Take it if you are preparing for staff-level design work or for system design interviews. It covers every chapter in sections 8 and 9 and sixteen exercises in sixteen weeks. Fourteen of the exercises are design documents backed by numbers; exercises 20 and 21 test the real Hoist sync API. Most take eight to fifteen hours, so plan on six to eight hours a week, and take two weeks over an exercise rather than skip its write-up. Write every design exercise with the [system design doc template](templates/system-design-doc.md).

- **Weeks 1 to 4, the foundations.** The method, the building blocks and the failure modes, applied to Hoist.
- **Weeks 5 to 8, below and around the service.** Storage engines, sync protocols, consensus and regions, and the edge.
- **Weeks 9 to 13, platforms.** Search, workflows, data pipelines, experimentation and fan-out.
- **Weeks 14 to 16, organisations, money and data.** Tenants, ledgers, migrations and privacy.

### Week 1: Designing for scale

- **Read:** [Approaching a system design](08-system-design/01-approaching-a-design.md), [From one box to many](08-system-design/02-from-one-box-to-many.md), [Data at scale](08-system-design/03-data-at-scale.md), [Caching layers and invalidation](08-system-design/04-caching-and-invalidation.md).
- **Build:** [Exercise 16: Design search and recommendations over 18,000 practice variants](07-practice/16-design-search-and-recommendations.md).
- **Self-assess:** Did you write the requirements and the estimates before you drew anything? Which of your numbers are measured and which are assumed, and does the doc say which is which? For each cache in your design, what makes an entry stale, and who would notice?

### Week 2: Work off the request path

- **Read:** [Asynchronous work: queues, workers and the outbox](08-system-design/05-asynchronous-work.md), [Consistency and coordination](08-system-design/06-consistency-and-coordination.md), [Event-driven architecture and streaming](08-system-design/08-event-driven-architecture.md).
- **Build:** [Exercise 17: Design the content release pipeline](07-practice/17-design-the-content-release-pipeline.md).
- **Self-assess:** For each message in your design, is delivery at most once or at least once, and what makes its consumer safe to run twice? Where does your design trust a clock, and what happens when that clock is wrong? Which event-driven pattern did you decide not to use, and why?

### Week 3: Boundaries and failure

- **Read:** [Service boundaries and contracts](08-system-design/07-service-boundaries-and-contracts.md), [Resilience patterns](08-system-design/09-resilience-patterns.md), [Security and multi-tenancy at scale](08-system-design/11-security-and-multi-tenancy.md), [Case study: a rate limiter as a service](09-system-design-case-studies/02-rate-limiter-service.md).
- **Build:** [Exercise 15: Design a rate limiter for the Hoist API](07-practice/15-design-a-rate-limiter.md).
- **Self-assess:** What does your limiter do when the shared store it depends on is slow or down, and does the doc say so? Does every retry in your design have a timeout, a cap and jitter? Can one noisy client use up the budget that is meant to protect everyone else?

### Week 4: Putting the foundations together

- **Read:** [Capacity, cost and SLOs](08-system-design/10-capacity-cost-and-slos.md), [Four worked case studies](08-system-design/12-case-studies.md), [Case study: a URL shortener](09-system-design-case-studies/01-url-shortener.md).
- **Build:** [Exercise 18: Design sync for a million learners across regions](07-practice/18-design-sync-across-regions.md).
- **Self-assess:** Does your partition simulation check the same merge guarantees Hoist has today, and did any of them fail the first time you ran it? What does one learner cost to serve per month in your design, and which number drives that cost? Pick one decision in the four worked case studies that you would make differently at ten times the load, and say why.

### Week 5: Below the query

- **Read:** [Storage internals an engineer must know](08-system-design/13-storage-internals.md), [Case study: a distributed key-value store](09-system-design-case-studies/03-key-value-store.md), [Case study: a distributed cache](09-system-design-case-studies/04-distributed-cache.md).
- **Build:** [Exercise 21: Load-test the sync API](07-practice/21-load-test-the-sync-api.md), recording the result in the [capacity plan template](templates/capacity-plan.md).
- **Self-assess:** Where is the knee of your latency curve, and does Little's law explain the queue you saw there? Were all your numbers taken from a production build? Which storage detail, such as the write-ahead log, fsync or a single writer, best explains the ceiling you found?

### Week 6: Sync, ordering and versions

- **Read:** [Case study: a chat system](09-system-design-case-studies/07-chat-system.md), [Case study: a file sync service](09-system-design-case-studies/10-file-sync-service.md), [Case study: a collaborative editor](09-system-design-case-studies/15-collaborative-editor.md).
- **Build:** [Exercise 20: Contract-test the sync client and server](07-practice/20-contract-test-the-sync-protocol.md).
- **Self-assess:** Which pairs of client and server versions do your contract tests cover, and which did you leave out on purpose? Would your tests catch an event that waited a week in an offline queue and arrived in an old shape? In the chat and file sync case studies, what does a device send to resume where it left off, and what is the nearest equivalent in Hoist's sync?

### Week 7: Agreement and regions

- **Read:** [Consensus and replication in practice](08-system-design/14-consensus-and-replication-in-practice.md), [Multi-region and geo-distribution](08-system-design/15-multi-region-and-geo-distribution.md), [Case study: ride matching and dispatch](09-system-design-case-studies/12-ride-matching-and-dispatch.md).
- **Build:** [Exercise 34: Design a multi-region deployment for Hoist](07-practice/34-design-a-multi-region-deployment.md).
- **Self-assess:** For each kind of request in your design, which region serves it and where is its data written? What happens to a learner's session in the first minute of a regional failover, and have you walked through it on paper step by step? Which data must stay in one region, and how does your routing enforce that?

### Week 8: The edge and what it costs

- **Read:** [API gateways and the edge](08-system-design/16-api-gateways-and-the-edge.md), [Cost engineering](08-system-design/24-cost-engineering.md), [Case study: a video streaming service](09-system-design-case-studies/11-video-streaming-service.md).
- **Build:** [Exercise 29: Design a CDN strategy for the sandbox runtime](07-practice/29-design-a-cdn-strategy-for-the-sandbox-runtime.md).
- **Self-assess:** Can a learner's page ever load one version of the sandbox runtime and run another, and which test shows it cannot? What does each cache layer key on, and what makes an entry stale? What would a month of runtime downloads cost in data transfer at a million learners, and which number drives that cost?

### Week 9: Search

- **Read:** [Search systems](08-system-design/18-search-systems.md), [Case study: typeahead and search autocomplete](09-system-design-case-studies/09-typeahead-autocomplete.md), [Case study: a leaderboard](09-system-design-case-studies/05-leaderboard.md).
- **Build:** [Exercise 30: Design a search cluster for learners' own code](07-practice/30-design-a-search-cluster.md).
- **Self-assess:** Where is it enforced that one learner's query never reads another learner's code? How long after a sync does new code become searchable, and how long after a delete does it stop being findable, in every copy? How did you measure relevance, rather than judge it by eye?

### Week 10: Work that must finish

- **Read:** [Workflow and job orchestration](08-system-design/19-workflow-and-job-orchestration.md), [Case study: a code execution service](09-system-design-case-studies/16-code-execution-service.md), [Case study: a continuous integration system](09-system-design-case-studies/17-continuous-integration-system.md).
- **Build:** [Exercise 28: Design a job scheduler for the content validator](07-practice/28-design-a-job-scheduler-for-the-validator.md).
- **Self-assess:** What happens to a validation job whose worker dies halfway, and how long until another worker picks it up? When an author saves again, how does your scheduler cancel the superseded run? Can one busy author starve everyone else's jobs?

### Week 11: Data you can trust

- **Read:** [Data pipelines and analytics](08-system-design/20-data-pipelines-and-analytics.md), [Observability at scale](08-system-design/22-observability-at-scale.md), [Case study: a metrics and monitoring system](09-system-design-case-studies/18-metrics-and-monitoring.md).
- **Build:** [Exercise 26: Design a privacy-preserving metrics pipeline for learner events](07-practice/26-design-a-learner-metrics-pipeline.md).
- **Self-assess:** Which fields in your event schema could identify a learner, and why does each one need to be there? How do events from a device that was offline for a week land in the right day's numbers? Which check would catch a client that silently stopped sending an event?

### Week 12: Experiments and flags

- **Read:** [Experimentation and feature platforms](08-system-design/21-experimentation-and-feature-platforms.md), [Case study: ad click aggregation](09-system-design-case-studies/19-ad-click-aggregation.md), [Case study: a recommendation system](09-system-design-case-studies/20-recommendation-system.md).
- **Build:** [Exercise 25: Design a feature-flag platform](07-practice/25-design-a-feature-flag-platform.md).
- **Self-assess:** Can a static page and the server ever evaluate the same flag differently for one learner, and what stops it? How long does a kill switch take to reach every client, and how did you work that out? For an A/B test of a change to the hint panel, what sample size would you need, and which guardrail metric would stop it early?

### Week 13: Reaching everyone

- **Read:** [Real-time systems](08-system-design/17-real-time-systems.md), [Case study: a news feed](09-system-design-case-studies/06-news-feed.md), [Case study: a notification service](09-system-design-case-studies/08-notification-service.md).
- **Build:** [Exercise 27: Design notification fan-out to a million learners](07-practice/27-design-notification-fan-out.md).
- **Self-assess:** If the send job crashes halfway through a million learners, what stops anyone getting the announcement twice? How does your design stay within each provider's limits, and what happens when a provider fails? Where are preferences checked: when a message is queued, when it is sent, or both?

### Week 14: Tenants

- **Read:** [Multi-tenant SaaS architecture](08-system-design/23-multi-tenant-saas-architecture.md).
- **Build:** [Exercise 32: Design a tenancy model for schools](07-practice/32-design-school-tenancy.md). If your design changes code other teams own, write the proposal as an [RFC](templates/rfc.md) as well.
- **Self-assess:** Where is the tenant checked on every read, and which test proves a teacher cannot see another school's learners? What happens to a learner's personal progress when they join a school, and when they leave? Which per-tenant limit protects other schools from one very large one?

### Week 15: Money

- **Read:** [Case study: a payments ledger](09-system-design-case-studies/13-payments-ledger.md), [Case study: a booking and inventory system](09-system-design-case-studies/14-booking-and-inventory.md).
- **Build:** [Exercise 31: Design a billing ledger](07-practice/31-design-a-billing-ledger.md).
- **Self-assess:** Does every transaction in your ledger balance, and which test proves it with generated inputs? What happens when the same payment webhook arrives three times, or out of order? What does a learner see while a payment's outcome is still unknown?

### Week 16: Changing systems and forgetting data

- **Read:** [Migrating between systems](08-system-design/25-migrating-between-systems.md), [Privacy, compliance and the data lifecycle by design](08-system-design/26-privacy-compliance-and-data-lifecycle.md).
- **Build:** [Exercise 33: Design a data deletion pipeline](07-practice/33-design-a-data-deletion-pipeline.md).
- **Self-assess:** List every copy of a learner's data in your design. How does deletion reach each one, including backups? What does your verification job do when it finds a copy that survived? Score yourself again on every row of the skills matrix, including System design, and compare with your scores from the core path.

## The AI engineering path

This path is for engineers adding model-backed features to a product. It covers every chapter in sections 10 and 11 and exercises 35 to 42 in nine weeks, and ends with a capstone design. Finish the core path first, and at least weeks 1 to 4 of the system design path: exercises 35 and 41 build on exercises 15 and 16 from those weeks, and several chapters assume you know resilience patterns and capacity planning. Plan on six to eight hours a week.

The Level 5 exercises test their harness against a scripted fake model, so the tests never call the network. Exercises 38 and 39 also need some runs against a real model API for their measurements, and the others offer real runs as an option. Real runs cost money: set a spending limit before the first one, and keep the key out of the repository.

- **Weeks 1 to 4, a model as a component.** How models behave, typed output, evals and tracing.
- **Weeks 5 and 6, retrieval and agents.** Answers grounded in sources, tools, and the attacks that come with them.
- **Weeks 7 to 9, running it.** Cost, model versions, economics and ethics, and a capstone design.

### Week 1: A model as an unreliable component

- **Read:** [How large language models work, for engineers](10-ai-engineering/01-how-llms-work-for-engineers.md), [Prompt design as engineering](10-ai-engineering/02-prompt-design-as-engineering.md), [Structured outputs and tool use](10-ai-engineering/03-structured-outputs-and-tool-use.md), [Safety and security of model-backed features](10-ai-engineering/13-safety-and-security-of-model-features.md).
- **Build:** [Exercise 37: Validate structured model output, with retries](07-practice/37-validate-structured-model-output.md).
- **Self-assess:** What does your code do with a reply that is valid JSON in the wrong shape, and with one in the right shape that means the wrong thing? How many attempts does your budget allow, and what does the learner see when they run out? Which text in your prompt comes from the learner, and how is it kept apart from your instructions?

### Week 2: Measuring what you cannot predict

- **Read:** [Evals: testing components that do not give the same answer twice](10-ai-engineering/08-evals.md), [Designing products around uncertainty](10-ai-engineering/15-designing-products-around-uncertainty.md), [AI case 1: a tutor that explains a failing check without giving the answer](11-ai-system-design/01-ai-tutor-for-failing-checks.md).
- **Build:** [Exercise 38: Write an eval suite for error explanations](07-practice/38-eval-suite-for-error-explanations.md), with its plan written from the [AI eval plan template](templates/ai-eval-plan.md).
- **Self-assess:** How many cases are in your eval set, and how did you choose them? How much does the score move between two runs of the same version, and how big must a drop be before your gate fails? Did you fix the thresholds before you saw the first results?

### Week 3: Judging the judges

- **Read:** [AI case 2: a code-feedback assistant that reviews a project step against a rubric](11-ai-system-design/02-code-feedback-on-project-steps.md), [AI case 3: semantic search and recommendations over 18,000 practice variants](11-ai-system-design/03-semantic-search-over-practice-variants.md), [AI case 6: an evaluation platform for model-backed features](11-ai-system-design/06-evaluation-platform.md).
- **Build:** [Exercise 39: Build a model-as-judge grader and measure its agreement with humans](07-practice/39-model-as-judge-agreement.md).
- **Self-assess:** Does your judge agree with people as well as people agree with each other, and which statistic did you use to say so? Which bias did you find, such as a preference for the first answer shown or for longer answers? Which decisions would you still not let the judge make alone?

### Week 4: Seeing inside a model call

- **Read:** [Observability and tracing for model-backed features](10-ai-engineering/09-observability-for-model-features.md), [Privacy and data governance for AI features](10-ai-engineering/14-privacy-and-data-governance-for-ai.md), [Multimodal inputs and document understanding](10-ai-engineering/18-multimodal-and-document-understanding.md).
- **Build:** [Exercise 40: Instrument a model-backed feature with traces](07-practice/40-trace-a-model-backed-feature.md).
- **Self-assess:** Given one slow, expensive hint, can you find from your traces which step caused it? Which fields did you decide not to record, and which test enforces that? If the feature sent screenshots or documents to a model, what would you have to add to your data map?

### Week 5: Grounding answers in sources

- **Read:** [Retrieval-augmented generation](10-ai-engineering/04-retrieval-augmented-generation.md), [Evaluating retrieval-augmented generation](10-ai-engineering/05-evaluating-rag.md), [AI case 5: a support assistant over this handbook, with citations](11-ai-system-design/05-handbook-support-assistant.md).
- **Build:** [Exercise 41: Build and evaluate a RAG answerer over this handbook](07-practice/41-rag-answerer-over-the-handbook.md).
- **Self-assess:** What are your retrieval recall and your answer groundedness, measured separately? Does every citation point at a heading that really says what the answer claims? Of the questions the handbook cannot answer, what share does your answerer correctly decline?

### Week 6: Agents and their attackers

- **Read:** [Building agents](10-ai-engineering/06-building-agents.md), [Agent reliability](10-ai-engineering/07-agent-reliability.md), [AI case 4: a lesson-authoring agent with the content validator in the loop](11-ai-system-design/04-lesson-authoring-agent.md), [AI case 7: a safe gateway for agent tools](11-ai-system-design/07-agent-tool-gateway.md).
- **Build:** [Exercise 42: Design and red-team a prompt-injection defence for a tool-using agent](07-practice/42-red-team-a-prompt-injection-defence.md), with the [threat model template for an AI feature](templates/ai-threat-model.md).
- **Self-assess:** What was the attack success rate before and after your defences, and over how many attempts? Which defence would still hold if the model obeyed every injected instruction? Which tool calls can run without a person approving them, and why is each one safe?

### Week 7: Paying for it

- **Read:** [Cost and latency engineering for model calls](10-ai-engineering/10-cost-and-latency-engineering.md), [Choosing between prompting, retrieval and fine-tuning](10-ai-engineering/11-prompting-retrieval-or-fine-tuning.md), [Fine-tuning and distillation for app teams](10-ai-engineering/12-fine-tuning-and-distillation-basics.md), [Building with the Claude API and the Agent SDK](10-ai-engineering/17-building-with-the-claude-api-and-agent-sdk.md).
- **Build:** [Exercise 35: Design a cost budget and model router for an AI tutor](07-practice/35-design-a-cost-budget-and-router-for-an-ai-tutor.md).
- **Self-assess:** What does one learner cost per month at your budget, worked out from token estimates you can show? Which requests go to the small model, and how do you know quality holds for them? What does the tutor do when a learner's budget runs out, and is that fallback still useful?

### Week 8: Changing the model under a running feature

- **Read:** [Model operations for app teams](10-ai-engineering/19-model-operations-for-app-teams.md), [AI in the development workflow](10-ai-engineering/16-ai-in-the-development-workflow.md), [The economics and ethics of AI features](10-ai-engineering/20-economics-and-ethics-of-ai-features.md), [AI case 8: a personalised review scheduler with an offline evaluation](11-ai-system-design/08-model-chosen-review-scheduler.md).
- **Build:** [Exercise 36: Run a shadow deployment of a new model version](07-practice/36-shadow-deploy-a-new-model-version.md).
- **Self-assess:** Did you write the promotion criteria and date them before you saw any results? How would you roll back within minutes if the promoted model got worse? For the review scheduler in AI case 8, what offline result would convince you to show it to learners?

### Week 9: Putting it together

- **Read:** [Case study: an AI tutor inside Hoist, end to end](10-ai-engineering/21-case-study-an-ai-tutor-in-hoist.md), [An AI engineering career path and interview questions](10-ai-engineering/22-ai-engineering-career-and-interviews.md).
- **Build:** A capstone. Take the design doc from the case study's "Try it" to review standard: write it with the [system design doc template](templates/system-design-doc.md), and attach an [AI eval plan](templates/ai-eval-plan.md) and an [AI threat model](templates/ai-threat-model.md) for the same tutor. Ask someone who did not read this section to review it.
- **Self-assess:** Which part of the design would you cut first if the cost came in at twice your estimate? Which claims about Hoist in your doc did you check against the code, and which did you assume? Score yourself on every row of the skills matrix, including AI engineering, and compare with your earlier scores.

## After the paths

Go back to the [reading list](07-practice/reading-list.md) and pick one book per quarter. Repeat the exercises you scored lowest on a year from now, without looking at your old answers.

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
| **AI engineering** | Calls a model API and shows the reply to users as it comes back. Judges quality by trying a few prompts by eye. | Validates model output at the trust boundary and has a fallback when it fails. Keeps prompts in version control with tests. Builds a small eval set before changing a prompt, and knows what a call costs. | Decides first whether a model belongs in the feature at all. Treats the model as an untrusted, versioned dependency: evals as a release gate, budgets, a threat model for injection, and the minimum data sent to a vendor. Keeps the core path working when the model is wrong, slow or unavailable. Measures quality and cost per completed task. |
| **Delivery** | Opens large PRs. Commit messages say what changed. Treats CI as someone else's job. | Ships small, reviewable changes. Uses rebase and bisect. Keeps CI green. | Designs the release process: gates, migrations, rollbacks, flags. Leads incidents calmly and makes sure postmortem actions are done. |
| **Scope and estimation** | Gives a single number, often low. Discovers unknowns late. | Breaks work into pieces of a day or two. Gives ranges. Flags risk early. | Spikes unknowns first. Writes "done when" tests. Cuts scope while keeping the core value. Negotiates trade-offs openly with product. |
| **Communication** | Gives status when asked. Long messages that bury the point. | Writes clear PR descriptions and weekly updates. Draws diagrams to explain designs. | Leads with the conclusion. Writes for the reader's decision. Makes complex trade-offs clear to engineers and non-engineers alike. |
| **Collaboration and influence** | Works on assigned tasks. Raises disagreement rarely, or bluntly. | Works well with product and design. Disagrees constructively. | Changes team direction through prototypes, data and well-made proposals. Builds agreement. Disagrees and commits. Gives credit freely. |
| **Ownership and judgment** | Owns tasks. Waits for direction when the path is unclear. | Owns features end to end, including tests and docs. | Owns outcomes beyond the ticket. Makes reversible decisions quickly and irreversible ones carefully. Logs decisions. Says "I was wrong" quickly. Leaves things better than they found them. |
| **Mentoring** | Asks good questions of others. | Helps newer teammates when asked. Pairs well. | Grows other engineers on purpose. Plans first changes for new people. Gives specific, timely feedback. Measures success by the team's output, not their own. |
