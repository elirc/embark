# Approaching a system design

> **Reading time:** 18 minutes
> **Prerequisites:** [Designing for change](../02-design/01-designing-for-change.md), [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** A repeatable method for any design problem: pin down requirements and constraints, estimate with simple arithmetic, sketch, then name the trade-offs, with the interview version and the real-world version side by side.

## What system design is

System design is choosing components, deciding how data flows between them, and deciding how each part behaves when something fails, so that the whole meets its requirements under its constraints.

- **Components** are the things that run or store: a browser tab, a server process, a database file, a cache, a queue.
- **Data flow** is what moves between components, in which direction, how often and how large.
- **Failure behaviour** is what each part does when another part is slow, wrong or gone.

Code design, the subject of section 2, asks how to arrange modules so that changes stay cheap. System design asks where each piece of work happens, and what the user sees when one of those places is unavailable.

Hoist's progress sync is a small, complete example. The components are the IndexedDB store, a sync queue in a second IndexedDB database (`hoist-sync`), the `POST /api/progress/sync` route and the SQLite file. The data flow is in `lib/progress/sync.ts`: each local change becomes an event, the queue is flushed one second after the last change in batches of up to 200, and the server answers with the ids it applied. The failure behaviour is explicit: offline, the queue waits for the browser's `online` event; a 401 pauses sync while changes keep queueing; a rejected batch is resent one event at a time so one bad event does not block the rest; other failures back off from 1 to 60 seconds. Nobody asked for a queue. It followed from the requirements and constraints.

The method has five steps, used by every later chapter in this section and by [Four worked case studies](12-case-studies.md): pin down requirements as numbers, list the constraints, estimate with simple arithmetic, sketch the components and boundaries, and name the trade-offs. The second half of the chapter shows two ways to run them: the timeboxed interview version and the slower version used on a real team.

## Requirements: functional and non-functional

A **functional requirement** says what the system does, usually with an actor and a verb: "a signed-in learner can resume a project on a second device". A **non-functional requirement** says how well it does it: how fast, how reliably, how fresh, how private. Functional requirements decide which boxes exist; non-functional ones decide how they are built, and take most of the effort.

Non-functional requirements usually arrive vague: "we cannot lose progress", "search should feel instant". A vague goal cannot be tested, so it cannot guide a design. Turn each one into a number with a way to measure it.

Five qualities come up in almost every design:

| Quality | Plain question | Vague goal | Number (example for Hoist) | How to measure |
|---|---|---|---|---|
| Latency | How long does one action take? | "Search should feel instant." | Results update within 50 ms of a keystroke once the index has loaded, at the 95th percentile. | Time from input event to rendered results, recorded in the browser. |
| Availability | How often does it work when asked? | "Sync should always work." | 99.9% of sync requests in a 30-day month get a non-5xx answer. | Count of 5xx responses over total requests. |
| Durability | Once saved, how sure are we it stays saved? | "Never lose progress." | No acknowledged event is ever lost. Unacknowledged events survive a tab close. | The client deletes only the event ids the server acknowledged; test by closing the tab mid-batch. |
| Freshness | How old can the data be when someone reads it? | "Other devices should be up to date." | A completion on device A shows on device B at B's next page load. | Two browser contexts in an end-to-end test. |
| Privacy | Who may see which fields? | "Keep learner data safe." | The public certificate response has exactly four fields: id, display name, track title, issue date. | A test on the response shape. |

The privacy row is real: `app/api/certificates/[id]/route.ts` returns `{ id, displayName, trackTitle, issuedAt }`. So is durability: `lib/progress/sync.ts` deletes exactly the acknowledged ids, and the queue in IndexedDB outlives the tab. Freshness is close to the real design: a signed-in page load waits at most 4 seconds for the account pull before reading (`DECISIONS.md`, "Sync protocol"). The latency and availability rows are examples. Hoist's clearest latency number is the SPEC 8 budget of an editor interactive within 2 seconds, covered in [Performance engineering](../04-systems/01-performance.md).

Three habits make these numbers useful.

**Use percentiles, not averages.** The 95th percentile (p95) is the value 95% of measurements fall under. An average hides the slow tail, and the slow tail is what people complain about.

**Translate availability into time.** A 30-day month has 43,200 minutes. 99.9% availability allows 0.1% of that: 43.2 minutes of failure a month. 99.99% allows 4.3 minutes. Each extra nine costs far more than the last, so ask whether users would notice. With an offline queue, a short sync outage is invisible.

**Write the requirement from the user's side.** "The server responds in 200 ms" describes a component. "A learner never sees a spinner on a lesson they have visited before" is a requirement, and it points at the service worker rather than server speed.

Error budgets and alerts built on these numbers belong to [Capacity, cost and SLOs](10-capacity-cost-and-slos.md). Here they only need to be precise enough to choose between designs.

## Constraints you inherit

A **constraint** is something the design must respect and cannot trade away, at least in this project. Requirements say what you want; constraints say what you may not change. Constraints often shape a design more than requirements do, so write them down before drawing.

Hoist's constraints are stated in `SPEC.md` and the README's "Architecture" section:

| Constraint | Where it is stated | What it rules out | What it pushes you toward |
|---|---|---|---|
| One Next.js app holds the site, the API and the content | SPEC 4 opening line; README "Architecture" | Separate services, a separate API server | A modular monolith with clear module boundaries in `lib/` |
| SQLite through Drizzle and better-sqlite3, one file at `data/hoist.db` | SPEC 4 stack table; `lib/db/client.ts` | A database server, more than one writing process | Short write transactions; designs that keep writes small |
| Learner code is never executed on the server | SPEC 4 ("Learner code never reaches the server; it runs in a browser sandbox") and SPEC 3 "Out of scope" | Server-side runners and graders | The sandboxed iframe and worker in `lib/runner/`, with checks run in the browser |
| No runtime calls to third-party hosts | SPEC 4 stack table, fonts row; the `connect-src 'self'` policy in `next.config.ts` | Hosted fonts, analytics scripts, third-party search | Self-hosted assets, a search index built at build time |
| Must work offline after the first visit | SPEC 5.18; SPEC 3 principle "Local first" | Designs where the UI waits on the server to read progress | The IndexedDB store as the source the UI reads; the service worker in `lib/offline/sw.ts` |
| No paid services, API keys or accounts | SPEC 1 ("It must run with `npm install && npm run dev`") | Managed queues, hosted databases, paid email | Interfaces such as `Mailer` with a console implementation |

Two of these are easy to misread.

"Learner code never reaches the server" is about execution. A signed-in learner's saved code does travel to the server as text inside sync events, and the server stores it. The server never runs it. So storage, size caps and privacy apply to saved code, but server-side sandboxing does not.

"One SQLite file" is partly a performance limit, but its bigger effect is on shape. SQLite allows one writer at a time. better-sqlite3 is synchronous, so while a query runs, the Node.js process does nothing else. State kept in process memory, such as the rate-limit buckets in `lib/auth/rate-limit.ts`, is correct only with exactly one process, as `DECISIONS.md` ("Request checks") notes. [From one box to many](02-from-one-box-to-many.md) works through what breaks with two servers.

In an interview you are given the constraints; at work you inherit them. List them even when they feel obvious, because changing one is a project of its own.

## Back-of-envelope estimates

A **back-of-envelope estimate** is arithmetic rough enough to do by hand in a few minutes. Its purpose is to find out which numbers are large, so your design effort goes there. Within a factor of three is good enough to tell one machine from fifty.

The method is a chain:

1. **Users.** How many exist, and how many are active in a day?
2. **Actions to requests.** What does an active user do, and how many requests does that cause? Divide by 86,400 seconds for an average rate, then multiply by a peak factor.
3. **Bytes.** Multiply request size for bandwidth and per-user data for storage.
4. **Compare.** Hold each result against what one machine, disk or network link can do.

Keep units on every line, round freely, and write down each assumption so someone can challenge it.

### A worked estimate for Hoist

Suppose Hoist grows to 1 million registered learners and 100,000 daily learners. Every user number below is an **assumption**, invented to show the method. The protocol numbers are real and cited.

| Input | Value | Source |
|---|---|---|
| Registered learners | 1,000,000 | Assumption |
| Daily learners | 100,000 | Assumption |
| Share of daily learners signed in | 70% | Assumption; guests never call the sync API |
| Active minutes per learner per day | 30 | Assumption |
| Sync requests while active | one per 15 s | Assumption, informed by the two real timers below |
| Autosave delay to IndexedDB | 300 ms after typing stops | `lib/workspace/use-saved-files.ts` (`AUTOSAVE_DELAY_MS`) |
| Sync debounce | 1 s after the last change | `lib/progress/sync.ts` (`SYNC_DEBOUNCE_MS`) |
| Events per sync batch | up to 200 | `lib/progress/sync.ts` (`SYNC_BATCH_SIZE`) |
| Average sync body | 6 KB | Assumption; a saved-code event carries the whole file set |
| Body caps | 16 KiB default, 4 MiB for code, 8 MiB for sync | `DECISIONS.md`, "Request checks"; `app/api/progress/sync/route.ts` |
| Peak factor | 3 times the average | Assumption; learners cluster in evenings |
| Search index | about 875 KiB (895,553 bytes), about 213 KiB with gzip | `public/search-index.json` on disk; gzip measured locally |

**Sync requests.** Only signed-in learners sync: 100,000 × 0.7 = 70,000 learners. Thirty active minutes are 1,800 seconds. At one request per 15 seconds, that is 1,800 / 15 = 120 requests per learner per day. So 70,000 × 120 = 8,400,000 requests a day. Divided by 86,400 seconds, that is about 97 requests a second on average, and about 300 a second at peak.

Why one per 15 seconds? The autosave writes to IndexedDB 300 ms after typing stops, and sync sends 1 second after the last change, so any pause longer than about 1.3 seconds causes a request. If one per 5 seconds is closer, the peak triples to about 900 a second. Write that range down; it is part of the answer.

**Bandwidth.** 8,400,000 × 6 KB = about 50 GB a day coming in. At peak, 300 × 6 KB = 1.8 MB a second, about 14 Mbit/s. Any server link handles that.

**Database writes.** Each sync request is at least one write transaction on a file with one writer. Suppose a transaction takes 2 ms, including the merge in `lib/progress/merge.ts` (an assumption; measure it). At 300 requests a second, the writer is busy 300 × 2 ms = 600 ms of every second: 60% of the only writer. Because better-sqlite3 is synchronous, it is also 60% of the only Node.js process, and page requests wait meanwhile. This is the first number close to a limit, so the design work goes here.

**Worst case per request.** The body caps bound memory. If 50 sync requests at the 8 MiB cap arrive at once, the server holds 50 × 8 MiB = 400 MiB of text before parsing any JSON. Caps defend against abuse, and they also turn "how much memory might this use?" into a multiplication. The 200-event batch cap works the same way: a device back after days offline with 1,000 queued events sends 5 ordered batches, never one huge one.

**Storage.** Assume 100 KB of saved code and progress per registered learner, averaged over active and inactive accounts: 1,000,000 × 100 KB = 100 GB. That fits on one disk, though backing up a live 100 GB file needs care. Storage grows with registered learners; traffic grows with daily learners. Keep the two populations apart.

**Search index.** The client fetches `/search-index.json` on the first Ctrl+K of a page load (`lib/search/client.ts`), and the service worker serves it stale-while-revalidate (`lib/offline/caching.ts`): later opens get the cached copy while a background request checks for a newer one. Suppose 20% of daily learners search once a day: 20,000 opens. If each moved the whole file, that is 20,000 × 875 KiB = about 16.7 GiB a day, or 4.1 GiB with gzip. On a 10 Mbit/s connection the file takes 875 × 1,024 × 8 / 10,000,000 = about 0.7 seconds. Cheap for the server, but a visible wait for the learner: a candidate for a content delivery network ([Caching layers and invalidation](04-caching-and-invalidation.md)). Also check the HTTP cache headers, which decide whether each revalidation costs 875 KiB or a few hundred bytes.

**What the estimate says.** Bandwidth and storage are comfortable. The single synchronous writer is the first limit, about 60% busy under these assumptions. The next design question is "how do we make each sync write cheaper, or move writes off the process that serves pages?", not "how do we add a cache?"

### Orders of magnitude to keep in your head

You need a few reference costs to compare against. The values below are **orders of magnitude**, rounded to about the nearest power of ten. Real hardware varies by several times either way, so measure when the answer matters.

| Operation | Rough cost |
|---|---|
| Read a value from main memory | 100 nanoseconds |
| Read a small row from SQLite when its page is in memory | 10 microseconds |
| Random read from an SSD | 100 microseconds |
| Commit a write that must reach the disk | 1 millisecond |
| Network round trip inside one data centre | 0.5 milliseconds |
| Network round trip across a continent | 50 milliseconds |
| Network round trip to the other side of the world | 200 milliseconds |
| Download 1 MB on a 10 Mbit/s connection | 1 second |

The pattern matters more than any one value. Memory is about a thousand times faster than an SSD, and a disk commit is much cheaper than a round trip across a continent. That is why Hoist reads progress from IndexedDB on the device and talks to the server only in the background. Capacity models and load tests are the subject of [Capacity, cost and SLOs](10-capacity-cost-and-slos.md).

## Sketch the first diagram

Draw the first diagram early, before you are sure of it. A diagram makes gaps visible: an arrow with no label, a box nobody owns, a store that two components write.

The README's "Architecture" section has a real example: a Mermaid flowchart with four groups, the build-time content pipeline, the app page (the host), the sandbox and the server. It shows three things worth copying.

**Boxes are things that run or store.** `lib/runner host`, `public/sandbox/runtime.js`, `lib/db: Drizzle + better-sqlite3, data/hoist.db`. You could point at each one in the repository.

**Arrows are labelled with what flows.** The host-to-sandbox arrow says "MessagePort, protocol v1 (run, evalRequest, replay)". The progress-to-API arrow says "debounced batches, offline queue, merge on sign-in". An unlabelled arrow hides a decision.

**Groups show trust boundaries.** A **trust boundary** is a line where data passes from a place you control less to a place you control more, so it must be checked as it crosses. The sandbox group, "opaque-origin srcdoc iframe, CSP blocks all network", is one: learner code runs inside it, and every message from it is validated (`lib/runner/types.ts`). The browser-to-server line is another, guarded by the Origin check, Zod schemas and body caps.

For a new design, draw a smaller version first. *Illustrative sketch, simplified from the README diagram.*

```mermaid
flowchart LR
  subgraph browser [Browser: Hoist host page]
    UI[Lesson, workspace, playground]
    Store[(IndexedDB progress store)]
    Queue[(Sync queue)]
    UI --> Store --> Queue
  end
  subgraph sandbox [Sandbox: opaque origin, no network]
    Run[runtime.js runs learner code]
  end
  subgraph server [Server: one Next.js process]
    API[POST /api/progress/sync]
    DB[(data/hoist.db)]
    API --> DB
  end
  UI -- "MessagePort, validated messages" --> Run
  Run -- "console, helper calls, done" --> UI
  Queue -- "batches up to 200 events, 1 s debounce" --> API
```

Then check it against each requirement. Where does durability live? In the queue and the acknowledged ids. Where does privacy live? At the browser-to-server boundary and in the certificate route. A requirement with no place on the diagram is not yet met. [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md) has more on diagrams others can read.

## Naming trade-offs

A **trade-off** is a choice where more of one good thing means less of another. Every design has several. A design presented as if it had none makes reviewers suspicious. Name each one in a sentence with a fixed shape:

> We chose X, giving up Y, because Z.

The "because" must point at a requirement or a constraint. If it points at taste, the trade-off is not yet justified. Three come up in almost every system.

**Consistency versus availability.** **Consistency** here means every reader sees the latest write. **Availability** means every request gets a useful answer, even when parts of the system cannot reach each other. For progress, Hoist chose availability, giving up the guarantee that two devices show the same progress at the same moment, because learning must work offline (SPEC 5.18) and the merge in `lib/progress/merge.ts` is commutative, associative and idempotent, so devices converge once they sync. The 4-second read gate is a small, deliberate step back toward consistency, because showing old code and then autosaving over newer code would lose work. [Consistency and coordination](06-consistency-and-coordination.md) states this precisely.

**Latency versus cost.** Faster usually costs money, memory or complexity. For search, Hoist chose a static index built at build time and searched in the browser, giving up a fast first open on slow connections (about 0.7 seconds at 10 Mbit/s), because it needs no server work per query, works offline and needs no third-party service. A search endpoint would return a small answer instead of a large file, but it would fail offline and load the one process.

**Simplicity versus flexibility.** A simpler design has fewer parts and fewer ways to fail; a flexible one can grow in more directions. For storage, Hoist chose one SQLite file in one process, giving up several app servers sharing one database, because the app must run with `npm install && npm run dev` and no paid services. The estimate above says when to revisit: when the single writer nears full use.

Write each trade-off down with the signal that would make you change it:

| Trade-off | Hoist chose | Gave up | Because | Revisit when |
|---|---|---|---|---|
| Consistency versus availability | Device store first, merge later | Same view on all devices at once | Offline is a requirement; the merge always converges | Learners report confusing progress jumps between devices |
| Latency versus cost | Static search index in the browser | Fast first open on slow links | No per-query server cost; works offline | The index grows past its 950 KiB budget in `scripts/perf-budgets.ts` |
| Simplicity versus flexibility | One SQLite file, one process | Several app servers | Runs with no services or setup | The writer is busy for more than about half of each second at peak |

The "revisit when" column turns a trade-off from an opinion into a plan. It is also the first draft of an alert.

## The interview method

A system design interview gives you an open problem, such as "design a URL shortener", and about 45 minutes. The interviewer is not looking for one right answer. They watch how you move from a vague request to a defended design. A timeboxed sequence stops you spending 30 minutes on one box.

| Step | Minutes | What you produce |
|---|---|---|
| 1. Clarify | 5 | Functional requirements, three to five non-functional numbers, what is out of scope |
| 2. Estimate | 5 | Daily users, requests per second at peak, storage after a year |
| 3. API | 5 | The main endpoints or messages with their inputs and outputs |
| 4. Data model | 5 | The main entities, their keys, and which queries must be fast |
| 5. High-level design | 10 | The first diagram, walked through for one request end to end |
| 6. Deep dive | 10 | One or two hard parts in detail, usually chosen by the interviewer |
| 7. Bottlenecks | 5 | What breaks first as load grows, and what you would do about it |

**Clarify.** Ask until you can write the requirements as numbers: who the users are, how many, which actions matter, what may be slow or stale. Say what you will leave out. Many weak interviews fail here, because drawing starts before anyone knows what the system is for.

**Estimate and API.** Run the estimate chain out loud and round freely; you are looking for the one large number. Then write three to five endpoints in the style of `POST /api/progress/sync`: method, path, body, response. An API forces you to decide what the client knows and what the server decides ([API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md)).

**Data model.** Name the tables, their keys and the queries that must be fast. A key that every query includes is a natural way to split data later ([Data at scale](03-data-at-scale.md)).

**High-level design and deep dive.** Draw the boxes, then follow one real request end to end: "the learner presses Check, the sandbox runs the code, the result goes to IndexedDB, the queue sends it a second later". Walking a request exposes missing parts faster than staring at boxes. In the deep dive, go into retries, duplicates and outages for the part the interviewer picks.

**Bottlenecks.** A **bottleneck** is the part that limits how much work the whole system can do. Use your estimate to say which part fails first and what you would change, then state your trade-offs in the "we chose X" form.

If the interviewer pulls you off the sequence, follow them. The timebox stops you drifting on your own; it should not stop a conversation.

## The real-world method

At work the same five steps apply, but almost everything around them differs. Above all, you rarely start on an empty page. There is a system already, with users, data and people who know it.

**Start from the system that exists.** Read the code, the decision log and recent incidents first. For Hoist, `DECISIONS.md` records why sync events are state-based and why the review-card merge departs from the original brief. A design that ignores those reasons repeats old mistakes.

**Plan the migration, not only the end state.** A **migration** is the sequence of changes that moves a running system to a new design without stopping it. Hoist's schema changes are additive migrations in `drizzle/`, applied when the server opens the database (`lib/db/client.ts`). Every design needs such a path: what ships first, how old and new run side by side, how to roll back.

**Fit the team's skills and the budget.** A design the team cannot operate at 3 a.m. is a bad design. If nobody has run Postgres in production, moving off SQLite includes learning to, and the plan must allow time for it. Money is a constraint too; for Hoist, "no paid services" is written down.

**Choose an incremental path.** Prefer small, reversible steps that each deliver and teach something over one large change ([Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md)).

**Write a design doc, and record decisions as ADRs.** A design doc lets others find problems before you build. An **ADR** (architecture decision record) is a short note recording one decision, the options and why one won ([Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md)).

| Dimension | Interview method | Real-world method |
|---|---|---|
| Starting point | An empty page | A running system with users and data |
| Time | About 45 minutes | Days to weeks, plus review |
| Requirements | Gathered by asking the interviewer | Gathered from users, product, incidents and metrics |
| Estimates | Invented numbers, rounded freely | Measured numbers from logs and metrics where possible |
| Output | A diagram and a spoken explanation | A design doc, ADRs, a migration plan, tickets |
| Unknowns | Stated as assumptions and moved past | Reduced with spikes and prototypes before committing |
| Change path | Straight to the end state | Small, reversible steps from the current state |
| People | You and one interviewer | Reviewers, operators, the team that will own it |
| Success | A clear, defended design in the time | The system works in production and the team can run it |

The interview method is still a useful drill at work: 45 minutes alone gives you a first draft for the real process. The danger is the reverse, shipping an interview-style end state with no migration.

## Writing it down

A design that lives only in your head cannot be reviewed. Two templates give you a structure.

- The [system design doc template](../templates/system-design-doc.md) follows this chapter's steps: requirements with numbers, constraints, an estimate with its assumptions, a diagram and a trade-off table.
- The [design doc template](../templates/design-doc.md) suits any change others must agree to first, including rollout, rollback and testing.

Once the design is agreed, record each important decision with the [ADR template](../templates/adr.md) or in a decision log like Hoist's `DECISIONS.md`. [Running meetings and design reviews](../06-people/04-meetings-and-design-reviews.md) covers the review itself.

## Key takeaways

- System design is choosing components, data flow and failure behaviour to meet requirements under constraints; failure behaviour is part of the design.
- Turn every vague goal into a measurable number: latency at a percentile, availability as minutes a month, durability, freshness and privacy as testable statements.
- List inherited constraints before you draw; in Hoist, one process and one SQLite file shape the design more than any traffic number.
- Estimate from users to requests to bytes, label every assumption, and find the one number close to a limit.
- State each trade-off as "we chose X, giving up Y, because Z" with a signal for revisiting it; drill with the interview sequence, ship with the real-world method.

## Try it

Set a timer for 45 minutes and apply the interview method to **add teacher-led classrooms to Hoist**: a teacher creates a class, invites learners with a code, assigns lessons and projects with due dates, and sees each learner's progress.

1. Clarify (5 minutes): functional requirements and at least four non-functional numbers. May the teacher read saved code, or only completions?
2. Estimate (5 minutes): assume 10,000 classes of 30 learners. How often is the teacher's view loaded, and how many rows does it read?
3. API and data model (10 minutes): the endpoints and the new tables.
4. High-level design (10 minutes): the diagram with trust boundaries. Where does the teacher's view get data that devices sync minutes late?
5. Deep dive and bottlenecks (10 minutes): the hardest part, then what breaks first.
6. Trade-offs (5 minutes): three in the "we chose X, giving up Y, because Z" form.

Then spend ten more minutes listing what the real-world method would change. Which tables and routes would you touch? What would the migration in `drizzle/` look like? Which SPEC 4 constraint makes the teacher view harder? What privacy question needs an answer first, given that classrooms often include children?

## Senior signals

- They write requirements as numbers with a measurement before drawing anything, and they ask "from the user's side, what would this feel like?" for each one.
- Their estimates show every assumption and its source, give a range where they are unsure, and end with one sentence about which number matters.
- Their designs name each trade-off and the signal for revisiting it, and they propose an incremental path from the system that exists rather than only an end state.

---

Next: [From one box to many](02-from-one-box-to-many.md)
