# Exercise 25: Design a feature-flag platform

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [Approaching a system design](../08-system-design/01-approaching-a-design.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md)
> **Summary:** Grow Hoist's single BILLING_ENABLED switch into a flag platform with targeting, percentage rollouts, kill switches and an audit log, without flags that disagree between a static page and the server.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for a feature-flag platform serving Hoist as N server instances, about 910 prerendered pages, a service worker and devices that go offline for days. Back it with two prototypes in a scratch project: a pure evaluation function with property tests for its bucketing, and a deterministic simulator that shows how long instances disagree after a change.

The argument: the `if` statement is the easy part. A flag platform is a distributed configuration system, and its hard problems are consistency (does every instance, page and device agree right now, and if not, for how long?) and hygiene (does anyone remove the flag when its job is done?).

## Background

Hoist has exactly one flag today, and it is an environment variable read on the server:

- `isBillingEnabled` in `lib/access/flags.ts` returns true only for the exact string `"true"` in `BILLING_ENABLED`. `"1"`, `"yes"` and `"false"` all mean off.
- `resolveBillingEnabled` in the same file lets a cookie named `hoist-billing-override` replace the variable for one request, but only when `billingOverrideAllowed` sees `NODE_ENV` set to `development` or `test`, because in production it would be a paywall bypass (point 7 of the "Milestone 11" entry in `DECISIONS.md`).
- Server components call `billingEnabled()` in `lib/access/server.ts`. In production it never reads cookies, so pages that do not need the learner stay static.
- The flag is not `NEXT_PUBLIC_`. The root layout, `app/layout.tsx`, writes it as `data-billing` on `<body>`, and pages pass it to client components as a prop. Static pages read it at build time, so changing it needs a rebuild (point 6 of the same entry).

`PROGRESS.md`, under "Full end-to-end run and performance check", records a production build of 910 static pages in 115 seconds. Those pages cannot be re-rendered per request. Two more layers hold old copies. The service worker (`lib/offline/caching.ts`) answers navigations network first, but when the network fails it serves a cached copy of one of up to `MAX_PAGES` (60) visited pages, with whatever flag value was baked into that HTML. And an open tab keeps the props it was rendered with until the learner reloads.

[Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) covers the kinds of flag, one deciding function, server-side enforcement and hygiene. [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) covers the parts of a platform, kill-switch arithmetic, safe defaults and experiment statistics. Link them; do not repeat them. This exercise asks for what they leave open: Hoist's build-time flag, a bucketing function you prove, a simulator that measures disagreement, and decisions about static pages, offline devices, audit and removal.

## Constraints

- Design for four kinds of flag: release, experiment, ops kill switch and permission, each with its own evaluation location, default and lifetime.
- Target by plan (`users.plan` is `"free"` or `"pro"` in `lib/db/schema.ts`), by cohort (a named list or a rule on account attributes) and by percentage, with **sticky bucketing**: a learner's bucket depends only on their account id and the flag, so it never changes between requests, instances or days.
- Say what a guest gets. Guests have no id on the server; the id from `getLocalUserId` in `lib/progress/local.ts` is random per browser, lives in its storage, and reaches the server only once, inside the snapshot the sync client sends when a guest first signs in (`lib/progress/sync.ts`).
- State a propagation target as a number, such as "a kill switch reaches every instance within 30 seconds". Your simulator must check it.
- A permission flag is never decided only in the browser. Locked content must not leave the server (point 2 of the "Milestone 11" entry in `DECISIONS.md`).
- Every change goes into an append-only **audit log** (a record that is only added to, never edited): who, when, which flag, before and after, and why. Hoist has no admin roles today, so say where "who" comes from.
- Every temporary flag has an owner and an expiry date, and something fails loudly when the date passes.
- Prototypes use injected time and a seeded random number generator. No real clock, no real network, no sleeps. The test suite runs in under 5 seconds.

## Steps

1. **Requirements and estimates.** Fill in the template's requirements, constraints and estimates first, with the arithmetic shown. Here is a starting point; replace every assumption with your own.

   *Evaluations a second.* Assume 100,000 daily learners and 40 server requests a day each that evaluate flags: dynamic renders and API calls, since static pages evaluate nothing at request time (an assumption). That is 4,000,000 a day, and 4,000,000 / 86,400 s ≈ 46 a second, or about 140 at a peak factor of 3. At 20 flags a request (an assumption), the peak is 140 × 20 = 2,800 evaluations a second. At about 1 microsecond each in memory (an assumption; measure yours), that is under 3 ms of CPU a second across all instances. Evaluation cost is not the problem.

   *Payload.* Assume 50 flags with about 400 bytes of rules each as JSON: 50 × 400 = 20 KB for the full rule set. The decided values for one learner, a name and a value per flag, are about 50 × 25 = 1.25 KB.

   *Fan-out.* With 4 instances (an assumption) polling every 30 seconds, the store serves 4 / 30 ≈ 0.13 reads a second, about 2.7 KB a second. Pushing one change to browsers means one message per open tab: [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) estimates about 6,300 learners online at peak, so with one tab each and the full decided set in every message, 6,300 × 1.25 KB ≈ 7.9 MB per change (about 160 KB if each message carries only the changed flag). A build-time flag fans out as one rebuild of 910 pages, about 115 seconds on the machine `PROGRESS.md` used, plus the deploy.

   Say which number drove which decision. Small numbers everywhere tell you the hard parts are agreement and failure, not throughput.

2. **Compare delivery models.** Build a table like this one and extend it. It asks who can disagree with whom, the question this exercise cares about.

   | Delivery model | Who can disagree, and for how long | Static pages | Offline devices | Rules visible to learners? |
   |---|---|---|---|---|
   | Build time (today) | Old pages with a newer server, until the next build and deploy | Correct by construction | Keep the value in cached HTML | No |
   | Server polling | Instance with instance, up to one interval | Not reached without a rebuild | Keep the last page loaded | No |
   | Push stream to servers | Instance with instance, one network delay; longer after a dropped connection | Not reached without a rebuild | Keep the last page loaded | No |
   | Edge evaluation | Edge locations with each other, until each has new rules | Picks between prebuilt variants | Not reached | No, if only decided values leave the edge |
   | Client SDK with cached rules | Each open tab with the server, until the tab refetches | Changes a static page after load | Use rules from the last fetch | Yes: every rule, flag name and cohort |

   Prebuilt variants for the edge multiply pages: each two-valued flag doubles them, so three flags give 910 × 2³ = 7,280 pages, and if build time grows with page count, the build goes from about 115 s to 115 × 8 = 920 s, over 15 minutes. Decide how many build-time flags Hoist can afford.

   Step 1 showed that each instance polling every 30 seconds costs almost nothing at Hoist's size, and polling keeps rules off learners' devices. That makes it a strong default for runtime flags. It is a reason, not the answer: polling does nothing for static pages or offline devices, so choose per kind.

3. **Decide where each kind is evaluated.** Write one row per kind: release, experiment, kill switch, permission. Give the location, the default when no rules are available, and the propagation target. The permission row must say why the browser can only display a decision, never make one: anything decided in the browser can be changed in its developer tools, and anything sent there to be hidden is already sent. Then decide the guest rule: a fixed guest default, bucketing in the browser by the local id for display-only flags, or a random guest cookie set by the server, which makes every page that reads it dynamic. Say what happens when a learner signs in and their account id lands in a different bucket from their guest id.

4. **Resolve the build-time conflict.** Today a static page and the server agree only because both read `BILLING_ENABLED` from the same build. Once the server reads flags from a store that changes at runtime, a page built with billing off can link to a route that now says billing is on. Choose, per flag: keep it build-time and reject runtime changes; render the affected pages per request and measure the cost; render a neutral page and fill in the flag-dependent part after load from an endpoint that returns decided values; or prebuild variants and choose at the edge. Then say what the service worker's cached copy shows an offline learner after the change, and how an open tab learns its props are stale.

5. **Prototype the evaluation function.** Write a pure function from rules and a context to a value, with no I/O. Bucket with a hash of the flag key and account id, as the rollouts chapter does, but into 10,000 buckets so a rollout moves in steps of 0.01%.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface FlagContext {
     accountId: string | null; // null for a guest on the server
     plan: "free" | "pro" | null;
     cohorts: readonly string[];
   }

   /** 0 to 9,999. Depends only on the flag key and the account id. `hash` must return a non-negative integer. */
   export function bucketOf(flagKey: string, accountId: string, hash: (s: string) => number): number {
     return hash(`${flagKey}:${accountId}`) % 10_000;
   }

   /** In the rollout when the bucket is below the threshold, so raising the percentage only adds learners. */
   export function inRollout(bucket: number, percent: number): boolean {
     return bucket < Math.round(percent * 100);
   }
   ```

   Then write property tests (see [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md)) for four properties:

   - **Stable:** the same flag and account id give the same bucket on every call, in a fresh process too.
   - **Monotonic:** everyone in at 5% is still in at 10%.
   - **Within tolerance:** for 100,000 random UUIDs at 10%, the count in the rollout is near 10,000. Its standard deviation is √(100,000 × 0.1 × 0.9) = √9,000 ≈ 95, so a tolerance of 4 standard deviations, about ±380, should almost never fail by chance. Show the arithmetic for any other tolerance.
   - **Independent across flags:** with two flags at 50%, about 25% of ids are in both.

   Break the function on purpose (bucket on the account id alone, or use `Math.random()`) and show which test fails.

6. **Write the consistency simulator.** It runs N simulated instances, each polling a fake store at interval P with a random phase and a random fetch delay. It changes one flag at a chosen virtual time and records when each instance applies it. Report when the first and last instances switched and the **disagreement window** between them, over many seeds, at the median and the 99th percentile.

   Check the simulator against arithmetic before you trust it. With phases spread at random over P, the expected time until the last instance switches is P × N / (N + 1), and the expected window is P × (N − 1) / (N + 1). With N = 4 and P = 30 s, that is 24 s and 18 s before fetch delays. Your simulated means should land close.

   Then add a learner whose requests go to instances in turn, and count how often they see the flag go on, off and on again inside the window. That **flapping** is the inconsistency learners notice. Propose a fix, such as numbering each rule-set version and having an instance that receives a request carrying a newer number fetch before it answers, and show in the simulator that it removes the flapping.

7. **Write the failure-mode table.** Use the template's columns. Cover at least: the store is down; it is slow; a rule set fails validation; an instance starts during an outage; a push connection drops silently; clocks disagree about when a scheduled change starts. One row, which settles a question the safe-defaults table leaves open:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | New instance starts while the store is down and a kill switch is on | Readiness check finds no rules; age-of-rules metric missing | With only coded defaults, the killed feature comes back on | Ship a rules snapshot with each deploy and keep the last fetched copy on disk; do not report ready without rules younger than a stated age | Serves the last known rules and reports their age |

   For each kind of flag, say whether it fails to the last known value or to the coded default, and why.

8. **Design hygiene and audit.** Specify the audit log table, where the operator's identity comes from, and whether permission-flag changes need a second approver. Then design stale-flag detection: an expiry date in the flag registry that fails CI once passed, a count of evaluations per flag and value that reports a flag returning one value for 30 days, and a search for the key in the code so a removed flag cannot linger. Say who gets the report and what the removal pull request must contain.

## Acceptance criteria

- [ ] The doc follows the template, and its estimates show the arithmetic with every invented input marked as an assumption.
- [ ] A table compares build time, server polling, push, edge evaluation and a client SDK, and the doc chooses per kind of flag.
- [ ] Each kind has an evaluation location, a default, a lifetime and a propagation target in numbers.
- [ ] The doc explains why a permission flag is never decided only in the browser, and says what a guest gets.
- [ ] The build-time conflict is resolved per flag, including what cached pages and open tabs show after a change.
- [ ] The evaluation function is pure; property tests prove a stable bucket, a monotonic ramp, a split within a stated tolerance and independence across flags, and a broken version fails them.
- [ ] The simulator runs on injected time, matches the P × (N − 1) / (N + 1) arithmetic, reports the window at the median and 99th percentile, and shows your fix removing flapping.
- [ ] The failure-mode table covers a cold start during an outage, and each kind's choice of last known value or coded default has a reason.
- [ ] The audit log and stale-flag detection could be built from the doc, including where "who" comes from.

## Stretch goals

- **Scheduled changes.** Let an operator schedule "turn on at 09:00 UTC". Decide whose clock starts it, and show in the simulator what happens when one instance's clock runs 40 seconds fast. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) covers clocks.
- **Exposure logging.** Log an exposure only when a learner actually sees the variant. [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) explains why the moment matters.
- **Migrate `BILLING_ENABLED`.** Write the plan that moves it into the platform, or the case for leaving it an environment variable, and decide the fate of the override cookie.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Requirements and estimates | No numbers, or numbers without working | Evaluations, payload and fan-out estimated | Arithmetic shown, assumptions marked, and the doc says which number drove which decision |
| Delivery and evaluation location | One model for every flag | Models compared in a table | Location chosen per kind, with permission flags enforced on the server and the guest case decided |
| Static pages and caches | Not addressed | Build-time conflict named | Resolved per flag, with page count and build cost, cached HTML and open tabs accounted for |
| Bucketing correctness | Random or unstable assignment | Hash of flag and account id | Property tests prove all four properties and were seen failing on a broken version |
| Consistency under change | Assumes every instance switches at once | Propagation target stated | Simulator matches the arithmetic, reports the disagreement window, and removes per-learner flapping |
| Failure, audit and hygiene | Not addressed | Defaults chosen; changes logged | Cold start in an outage handled, "who" has a source, and stale flags are found and removed on a schedule |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Which flags did you keep build-time, and what does that cost an operator who must change one during an incident?
2. Your simulator's 99th-percentile disagreement window is longer than its median. What causes the tail, and does your propagation target describe the median or the tail?
3. A learner says a feature appeared and vanished twice in one minute. How would your audit log and metrics tell flapping between instances from a real rollback?
4. Which flag in your design is most likely to be forgotten, and what exactly will remind someone to remove it?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
