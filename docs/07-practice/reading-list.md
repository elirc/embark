# Reading list

This list pairs the handbook's chapters with books, papers, talks and specifications that go deeper. Every item is a real, widely known work. The descriptions are short, in our own words, and say why the item is worth your time as a working engineer moving toward senior, and which chapter it pairs with. They do not summarize the works' arguments in detail; read the originals for that.

You do not need to read everything. Pick by need: the chapter you found hardest, the exercise that stretched you most, or the part of your job that worries you. "How to read these" at the end has some suggestions.

Back to the [Practice set](README.md).

## Foundations and craft

### *The Pragmatic Programmer*

David Thomas and Andrew Hunt, 1999; 20th anniversary edition 2019.

A collection of short, practical sections on the habits of effective programmers: owning your work, automating the boring parts, keeping knowledge in one place, and treating your tools as worth learning well. Each section stands alone, so it suits reading in small pieces between other work. Juniors often find it names habits they have seen in good colleagues but could not describe. Read it alongside [How to use this material](../00-how-to-use-this.md) and [Ownership and judgment](../06-people/05-ownership-and-judgment.md).

### *Code Complete*

Steve McConnell, 1993; second edition 2004.

A long, thorough book about the construction part of software: naming, routines, control flow, defensive programming, and how to make code readable for the next person. It is big enough to be a reference rather than a cover-to-cover read. Dip into the chapters that match whatever you are reviewing or writing this week. It pairs with [Reading an unfamiliar codebase](../01-foundations/01-reading-an-unfamiliar-codebase.md), because knowing what well-built code looks like makes unfamiliar code faster to read.

### *Debugging: The 9 Indispensable Rules for Finding Even the Most Elusive Software and Hardware Problems*

David J. Agans, 2002.

A short book that sets out a disciplined approach to finding faults, with stories drawn from hardware and software work. Its value for this audience is that it treats debugging as a method you can learn and practice deliberately rather than a talent. The rules are general enough to apply to a flaky browser test or a production incident. Read it with [The debugging method](../01-foundations/02-the-debugging-method.md) and then do [Exercise 1: Bisect a regression](01-bisect-a-regression.md).

### *Effective TypeScript*

Dan Vanderkam, 2019; second edition 2024.

Organized as a set of specific, numbered items, each about one way to use TypeScript's type system better. It explains how the type checker thinks, which helps you stop fighting it. Many items are directly useful for designing types around runtime validation, as Hoist does with Zod. It pairs with [TypeScript at scale](../01-foundations/05-typescript-at-scale.md) and [Exercise 3: A versioned message protocol](03-message-protocol-validator.md).

### *You Don't Know JS Yet*

Kyle Simpson.

A book series that explains how JavaScript actually works underneath: scope, closures, `this`, objects and prototypes. It is written for people who already use the language daily and want to stop guessing. It is especially useful before you work on anything that transforms or instruments JavaScript, such as a loop guard or a tracer. Read it with [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md).

### *The Effective Engineer*

Edmond Lau, 2015.

A book about where an engineer's time produces the most value, with a focus on leverage: work that keeps paying off after it is done, such as tooling, faster feedback loops and good onboarding. It gives you language for choosing between tasks rather than just doing whatever is next. Juniors who feel busy but not effective will find it useful. It pairs with [Ownership and judgment](../06-people/05-ownership-and-judgment.md).

## Design

### *A Philosophy of Software Design*

John Ousterhout, 2018.

A short book about managing complexity, which it treats as the central problem of software design. It offers a vocabulary for discussing module design, interfaces and information hiding that is very handy in code review. It is opinionated, and some of its positions differ from other popular advice, which makes it a good prompt for forming your own view. Read it with [Designing for change](../02-design/01-designing-for-change.md).

### *Domain-Driven Design*

Eric Evans, 2003.

A book about modeling software around the problem domain, and about building a shared language between engineers and domain experts. It is long and sometimes dense, but the ideas about naming, boundaries between models and keeping the model honest have spread far beyond the book. For Hoist, think about how words like "completion", "step" and "task" must mean the same thing in content, code and database. It pairs with [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md).

### *Designing Data-Intensive Applications*

Martin Kleppmann, 2017.

A clear tour of how data systems work: storage engines, replication, partitioning, transactions, consistency and stream processing. It explains trade-offs rather than selling a technology, which makes it age well. Even if you never run a distributed database, its chapters on replication and consistency will change how you think about sync between a browser and a server. Read it with [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) and [Exercise 8: Design the guest merge and property-test it](08-guest-merge-property-tests.md).

### *Documenting Architecture Decisions*

Michael Nygard, 2011 (blog post).

The short post that popularized the architecture decision record as a lightweight format. It is quick to read and explains the reasoning for keeping small, numbered decision documents next to the code. Many teams' ADR templates, including this handbook's, descend from the idea. It pairs with [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) and [Exercise 7: Write an ADR for the SQLite driver](07-adr-sqlite-driver.md).

## Testing and refactoring

### *Test-Driven Development: By Example*

Kent Beck.

The book that walks through test-driven development by building small examples in tiny steps. Its value is in watching the rhythm of the practice up close, including the moments where the author deliberately takes a shortcut and comes back later. Read it actively, typing the examples in your own language. It pairs with [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md).

### *Refactoring*, second edition

Martin Fowler, 2018.

A catalogue of named, small, behavior-preserving changes to code, with the reasoning for each. The second edition uses JavaScript for its examples, which makes it especially approachable for web engineers. Learning the names of refactorings makes code review conversations faster and more precise. Read it with [Refactoring safely](../03-quality/04-refactoring-safely.md).

### *Working Effectively with Legacy Code*

Michael Feathers, 2004.

A practical book about getting untested code under test so that you can change it safely. It is full of techniques for breaking dependencies, finding places to insert tests, and making progress without a rewrite. Its ideas apply just as well to new code that was written in a hurry. It pairs with [Writing testable code](../03-quality/03-writing-testable-code.md).

### *Tidy First?*

Kent Beck, 2023.

A short book about small structural improvements to code, and about when to make them: before a change, after it, later, or never. It connects everyday tidying to the economics of software, which helps you explain to others why a small cleanup is worth doing now. It also offers useful guidance on separating structural changes from behavior changes in pull requests. Read it with [Code review](../03-quality/05-code-review.md).

## Systems, security and reliability

### *Release It!*

Michael Nygard, 2007; second edition 2018.

A book about building software that survives production, with patterns such as timeouts, circuit breakers and bulkheads, and the failure modes they guard against. It is written from experience with real outages, which makes the patterns memorable. Frontend engineers benefit too: retries, backoff and graceful degradation are exactly what an offline-capable app needs. It pairs with [Offline and resilience](../04-systems/05-offline-and-resilience.md) and [Exercise 9: Build an idempotent offline queue](09-idempotent-offline-queue.md).

### *Site Reliability Engineering: How Google Runs Production Systems*

Edited by Betsy Beyer, Chris Jones, Jennifer Petoff and Niall Richard Murphy, 2016.

A collection of chapters on how one large organization runs production systems: service level objectives, error budgets, monitoring, incident handling and postmortems. Not every practice fits a small team, but the reasoning behind them transfers well. The chapters on postmortem culture and on monitoring are the best starting points. Read them with [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) and [Observability for frontend engineers](../04-systems/06-observability.md).

### *Building Secure and Reliable Systems*

Heather Adkins and co-authors at Google, 2020.

A book that treats security and reliability as two views of the same discipline, covering design, implementation, testing and response. It is broad, so read selectively: the parts on least privilege, designing for understandability and handling incidents are a good start. It helps you see security as an engineering property you design in, rather than a review at the end. It pairs with [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).

### *Threat Modeling: Designing for Security*

Adam Shostack, 2014.

A thorough, practical guide to threat modeling, including how to use STRIDE and how to make threat modeling a normal part of design work rather than a specialist activity. It is written for engineers, not only security specialists. Use it as a companion while doing a real threat model rather than reading it straight through. It pairs with [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) and [Exercise 10: Threat-model the sandbox](10-threat-model-the-sandbox.md).

### *The Tangled Web: A Guide to Securing Modern Web Applications*

Michal Zalewski, 2011.

A deep look at how browsers actually behave: URL parsing, the same-origin policy, content handling and the many historical quirks that create security problems. Some details have changed since it was written, so check current behavior against the specifications, but the way of thinking about the browser as a security boundary has lasted. It is especially relevant to anyone working on iframes, origins and sandboxes. Read it with [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).

## Accessibility and the web platform

### *Inclusive Components*

Heydon Pickering.

A book (which grew from a blog of the same name) that works through common interface components, such as toggles, menus, tabs and notifications, and shows how to build each one accessibly. Its strength is that it reasons from what users of assistive technology need, rather than listing rules. Web engineers can apply it the same day. It pairs with [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) and [Exercise 5: Audit the editor for accessibility](05-accessible-editor-audit.md).

## Delivery and teams

### *Accelerate: The Science of Lean Software and DevOps*

Nicole Forsgren, Jez Humble and Gene Kim, 2018.

A book that presents research into what distinguishes high-performing software delivery organizations, and the practices associated with them. It is useful for understanding why fast, small, reversible releases matter, and for giving you vocabulary when arguing for better CI and deployment. Read the methodology section as well as the findings, so you know what kind of evidence it offers. It pairs with [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md).

### *Software Engineering at Google: Lessons Learned from Programming Over Time*

Titus Winters, Tom Manshreck and Hyrum Wright (editors), 2020.

A book about what changes when code must live for a long time and many people work on it: code review, testing, documentation, dependency management and large-scale changes. Its framing of software engineering as programming integrated over time is a useful lens for any team. The chapters on dependency management and on code review are good entry points. Read it with [Dependency management and upgrades](../05-delivery/03-dependency-management.md).

### *Team Topologies*

Matthew Skelton and Manuel Pais, 2019.

A book about organizing teams around the flow of change, with a small set of team types and interaction modes. It helps engineers understand why team boundaries shape software boundaries, and how to reduce the load each team carries. Even if you have no say in org charts, it helps you see why some cross-team work is slow. It pairs with [Influence without authority](../06-people/02-influence-without-authority.md).

### *The Mythical Man-Month*

Fred Brooks, 1975; anniversary edition 1995.

A classic set of essays on managing software projects, written from experience on a large operating system project. Some details are dated, but its observations about communication cost, estimation and conceptual integrity keep being rediscovered. The anniversary edition adds reflections and includes the "No Silver Bullet" essay. Read it with [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md).

### *Peopleware: Productive Projects and Teams*

Tom DeMarco and Timothy Lister, 1987.

A book about the human side of software work: working environments, team formation, interruptions and the management habits that help or harm them. It is short, readable, and still relevant to anyone who has tried to do deep work in a noisy week. Reading it helps you argue for conditions that let a team think. It pairs with [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md).

## Career and leadership

### *The Staff Engineer's Path*

Tanya Reilly, 2022.

A practical guide to the work of senior and staff engineers: seeing the big picture, running projects that cross team lines, and raising the level of the people around you. It is grounded in everyday situations rather than abstract leadership advice. Mid-level engineers will find it useful for understanding what the next levels actually involve. Read it with [Career ladders and how to use them](../06-people/06-career-ladders.md).

### *Staff Engineer: Leadership Beyond the Management Track*

Will Larson, 2021.

A book about the staff-plus role, combining the author's guidance with interviews of engineers in such roles. It discusses different shapes the role can take and how people grew into it. It is useful for building a realistic picture of technical leadership without managing people. It pairs with [Influence without authority](../06-people/02-influence-without-authority.md).

### *An Elegant Puzzle: Systems of Engineering Management*

Will Larson, 2019.

A book of short essays on engineering management: team sizing, planning, migrations, and the systems that make organizations work. It is aimed at managers, but engineers gain from understanding the constraints their managers work under. The sections on migrations and on planning are relevant to anyone leading technical work. Read it with [Ownership and judgment](../06-people/05-ownership-and-judgment.md).

### *The Manager's Path*

Camille Fournier, 2017.

A guide that follows the path from being managed, through mentoring and tech leadership, to managing teams and beyond. The early chapters on being a good report and on mentoring are valuable for every engineer, whether or not they plan to manage. It also helps you understand what to expect from your own manager. It pairs with [Mentoring and pairing](../06-people/03-mentoring-and-pairing.md).

### *On Writing Well*

William Zinsser, 1976.

A classic guide to clear non-fiction writing, focused on simplicity, cutting clutter and writing for a reader. It is not about software, but engineers write constantly: pull request descriptions, design docs, postmortems, messages. Its advice on removing unnecessary words is directly applicable to technical writing. Read it with [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md).

## System design

These go with the [system design](../08-system-design/01-approaching-a-design.md) section and the Level 4 exercises. If you have not read *Designing Data-Intensive Applications*, listed under Design above, start there. Most of the section builds on the ideas it explains.

### *Understanding Distributed Systems*

Roberto Vitillo, 2021; second edition 2022.

A compact introduction to what goes wrong when a system runs on more than one machine: communication, coordination, scaling and resilience. It is shorter and more direct than most books on the subject, which makes it a good first read for an application engineer. Each part maps closely to a chapter in this section. Read it alongside [Approaching a system design](../08-system-design/01-approaching-a-design.md) and [Resilience patterns](../08-system-design/09-resilience-patterns.md).

### *Database Internals*

Alex Petrov, 2019.

A book in two halves: how a storage engine lays data out on disk and finds it again, and how distributed databases replicate data and agree on it. The first half explains why one index makes a query fast and another does not. The second gives you the vocabulary to read a database's consistency claims critically. It pairs with [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) and [Data at scale](../08-system-design/03-data-at-scale.md).

### *Building Microservices*

Sam Newman, 2015; second edition 2021.

A practical book about splitting a system into independently deployed services, and about the costs that come with doing so. It is balanced about when not to split, which is the question most teams should ask first. The chapters on boundaries, contracts and migrating away from a monolith are the most useful for Hoist. Read it with [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md) and [Domain modelling and boundaries](../02-design/07-domain-modelling-and-boundaries.md).

### *System Design Interview: An Insider's Guide*

Alex Xu, 2020.

A collection of common interview design problems, each worked through with diagrams. It is useful for learning the shape of an interview round and the building blocks interviewers expect you to know. Treat each worked design as one possible answer under stated assumptions, not as a template to memorise. It pairs with [Approaching a system design](../08-system-design/01-approaching-a-design.md) and [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md).

### *The Site Reliability Workbook*

Edited by Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara and Stephen Thorne, 2018.

The practical companion to *Site Reliability Engineering*, listed above. Its chapters on choosing service level objectives and on using error budgets to make decisions are the parts to read first, because they show worked examples rather than principles alone. Read them with [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) and [Operating what you ship](../05-delivery/08-operating-what-you-ship.md).

### *Dynamo: Amazon's Highly Available Key-value Store*

Giuseppe DeCandia and co-authors, SOSP 2007.

A paper describing a storage system built to keep accepting writes when parts of it fail, and the techniques it combines to do so: partitioning by hashing, replication, versioning and conflict resolution on read. Many later databases borrowed from it. It is a good example of a design that states which guarantees it gives up and why. It pairs with [Data at scale](../08-system-design/03-data-at-scale.md) and [Exercise 18: Design sync for a million learners across regions](18-design-sync-across-regions.md).

### *Consistency Tradeoffs in Modern Distributed Database System Design*

Daniel Abadi, 2012.

A short article that argues the trade-off between latency and consistency matters more day to day than the one CAP describes, which applies only during a network partition. It is the source of the PACELC framing. Read it before you describe any system as "CP" or "AP". It pairs with [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md).

### *Life beyond Distributed Transactions: an Apostate's Opinion*

Pat Helland, CIDR 2007.

A paper about building systems that grow too large for one transaction to cover, and what you have to design for instead: entities with clear identities, messages between them, and operations that are safe to repeat. It explains why idempotency keeps appearing in this handbook. It pairs with [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md).

### *The Tail at Scale*

Jeffrey Dean and Luiz André Barroso, 2013.

A short article about why the slowest few percent of responses come to dominate once a request fans out to many servers, and about techniques that reduce their effect. It changes how you read a latency percentile. It pairs with [Resilience patterns](../08-system-design/09-resilience-patterns.md) and [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md).

### *The Log: What every software engineer should know about real-time data's unifying abstraction*

Jay Kreps, 2013 (blog post).

A long post that treats an ordered, append-only log as the common idea behind database replication, messaging and stream processing. It is the clearest way into event-driven designs, and it also helps you see when a plain table is enough. Read it with [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md).

## Papers

### *On the Criteria To Be Used in Decomposing Systems into Modules*

David Parnas, 1972.

A short, foundational paper about how to split a system into modules, and the idea that each module should hide a design decision likely to change. It compares two ways of decomposing the same small system, which makes the argument concrete. Reading it is a good way to see that many modern design ideas have a long history. It pairs with [Designing for change](../02-design/01-designing-for-change.md).

### *No Silver Bullet: Essence and Accident in Software Engineering*

Fred Brooks, 1986.

An essay that separates the difficulties inherent in software from those we create for ourselves, and argues about what kinds of progress to expect. It is a useful corrective whenever a new tool promises to transform everything. It is also included in the anniversary edition of *The Mythical Man-Month*. Read it with [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md).

### *Out of the Tar Pit*

Ben Moseley and Peter Marks, 2006.

A paper about complexity in software, focusing on state and control flow as major sources of it, and proposing a way of structuring systems to minimize accidental complexity. Its framing will feel familiar to anyone who has used reducers or immutable state in frontend code. It is long for a paper, but the first half alone is worth the time. It pairs with [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md).

### *Hints for Computer System Design*

Butler Lampson, 1983.

A collection of advice on designing systems, drawn from the author's experience building them, organized around functionality, speed and fault tolerance. The hints are short and practical, and many apply directly to API and interface design today. It rewards rereading at different points in a career. Read it with [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md).

### *Time, Clocks, and the Ordering of Events in a Distributed System*

Leslie Lamport, 1978.

A foundational paper about ordering events when there is no single shared clock, introducing logical clocks. It is more mathematical than the others here, but the core idea is accessible. Anyone who writes "most recent wins" in a sync design should understand why wall-clock time across devices is not as simple as it looks. It pairs with [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) and [Exercise 8: Design the guest merge and property-test it](08-guest-merge-property-tests.md).

### *Local-first software: You own your data, in spite of the cloud*

Martin Kleppmann, Adam Wiggins, Peter van Hardenberg and Mark McGranaghan, 2019.

An essay-style paper that sets out ideals for software that keeps data on the user's device while still supporting sync and collaboration, and surveys techniques for getting there. It gives a name and a framework to the approach Hoist takes with guest progress. It also discusses the hard parts honestly. Read it with [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md).

### *How Complex Systems Fail*

Richard Cook, 1998.

A short paper, written from the study of failures in medicine and other complex systems, that lists observations about how failures arise and how people keep systems running. It is widely read in software operations because it changes how you think about root causes and blame. It takes only a few minutes to read and is worth rereading after every incident you are part of. It pairs with [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) and [Exercise 12: Run an incident drill and write the postmortem](12-incident-drill-and-postmortem.md).

### *Simple Testing Can Prevent Most Critical Failures*

Ding Yuan and co-authors, OSDI 2014.

A study of failures in production distributed systems that looks closely at the role of error-handling code. It is a strong argument for testing the paths your code takes when things go wrong, not only the happy path. Read the paper itself for its methods and findings rather than relying on summaries. It pairs with [Error handling as design](../02-design/05-error-handling-as-design.md).

## Talks

### *Simple Made Easy*

Rich Hickey, Strange Loop 2011.

A talk that distinguishes between things that are simple (not intertwined) and things that are easy (familiar or close at hand), and argues for choosing simplicity. It gives you precise language for design discussions where people talk past each other. It is an hour well spent early in your career and again later. It pairs with [Designing for change](../02-design/01-designing-for-change.md).

### *What the heck is the event loop anyway?*

Philip Roberts, JSConf EU 2014.

A talk that explains the JavaScript event loop, the call stack and the callback queue with clear visualizations. It is one of the most common ways web developers first build a correct mental model of asynchronous JavaScript. Hoist's own event loop view in the visualizer serves the same purpose for learners. Watch it with [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md).

### *In The Loop*

Jake Archibald, JSConf.Asia 2018.

A talk that goes further into the browser's event loop, covering tasks, microtasks, and how rendering fits in, including `requestAnimationFrame`. It is the natural follow-up once the basic model is in place. It is directly relevant to performance work and to understanding why a long task makes a page feel stuck. It pairs with [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md) and [Performance engineering](../04-systems/01-performance.md).

### *Boundaries*

Gary Bernhardt, 2012.

A talk about structuring programs with a core of pure logic surrounded by a thin layer that deals with the outside world, and what that does for testing. It explains why code that takes its inputs as values is so much easier to test than code that reaches out for them. The idea shows up throughout this handbook's exercises, wherever a clock or network is injected. Watch it with [Writing testable code](../03-quality/03-writing-testable-code.md).

## Specifications

### *ECMAScript Language Specification*

Ecma International, TC39.

The standard that defines JavaScript. It is not light reading, but learning to look up how an operation is defined (for example, how `for...of` gets an iterator, or when a `ReferenceError` is thrown) ends many arguments quickly. Start by reading one algorithm you already think you understand. It pairs with [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md).

### *HTML Living Standard*

WHATWG.

The standard for HTML and much of the browser platform, including the event loop, iframes and their `sandbox` attribute, `postMessage` and origins. When you need to know exactly what an opaque origin is, or what `allow-scripts` permits, this is the source. Use its search rather than reading it straight through. It pairs with [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) and [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md).

### *Web Content Accessibility Guidelines (WCAG) 2.2*

W3C, 2023.

The standard that Hoist's spec targets at level AA. Each success criterion has supporting "Understanding" and "Techniques" documents that explain intent and give examples, and those are often more useful day to day than the criteria alone. Look up the exact criterion whenever you write an accessibility finding. Read it with [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md).

### *OWASP Cheat Sheet Series*

OWASP Foundation.

A set of concise, practical guides on specific security topics, such as session management, password storage, cross-site request forgery and content security policy. They are a good first stop when you implement something security-sensitive and want to check you have not missed a known pitfall. Check each sheet's guidance against your framework's current behavior. It pairs with [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).

### *MDN Web Docs*

Mozilla and contributors.

The most widely used reference for web platform APIs, with browser compatibility tables and examples. It is easier to read than the specifications and usually links to them. Use it for quick lookups, then go to the specification when the details matter. It pairs with [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md).

## How to read these

- **Read with a question.** Before you open a book, write down the problem you hope it will help with. You will read faster and remember more.
- **Read one thing at a time, alongside real work.** A chapter of a book next to the exercise or task it relates to is worth more than a whole book read in isolation.
- **Take short notes in your own words.** A paragraph per chapter is enough. If you cannot summarize it, reread the part you skimmed.
- **Talk about it.** Explaining an idea to a colleague, or arguing with it in a team reading group, is the fastest way to find out whether you understood it.
- **Do not treat any of it as scripture.** These works disagree with each other in places. Forming your own view, with reasons, is the point.

Back to the [Practice set](README.md).
