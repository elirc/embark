# Experimentation and feature platforms

> **Reading time:** 18 minutes
> **Prerequisites:** [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Capacity, cost and SLOs](10-capacity-cost-and-slos.md), [Data pipelines and analytics](20-data-pipelines-and-analytics.md)
> **Summary:** From a flag to a platform: config distribution and evaluation, assignment and exposure, A/B test statistics with worked sample sizes, common pitfalls, guardrail metrics, and experiments without surveillance.

## Two systems that fail quietly

A feature flag platform and an experiment look like one product, because the same "variant" value drives both. They are different kinds of system.

A **flag platform** is a distributed configuration system. It stores values, sends them to many processes and devices, and decides a value for each request. Its failures are engineering failures: a kill switch that takes ten minutes to reach every server, an outage that turns every feature off, a rule that leaks an unreleased feature's name to every browser.

An **experiment** is a measurement. It splits learners into groups, shows each group something different, and asks whether an outcome changed by more than chance would explain. Its failures are statistical: a test stopped the first day it looked good, a "win" that was one metric out of twenty, a split that was never really 50/50.

Neither failure raises an error. The switch still flips, eventually; the dashboard still shows a green number.

[Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) covered the four kinds of flag and Hoist's `BILLING_ENABLED` entitlement gate. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) covered percentage rollouts, stable bucketing, dark launches and kill switches. Neither is repeated here. The practice set asks you to [design a feature flag platform](../07-practice/25-design-a-feature-flag-platform.md), so the first section stays at the level of parts and trade-offs.

## From a flag to a platform

Today Hoist has one flag, and it is not dynamic at all. `isBillingEnabled` in `lib/access/flags.ts` returns true only for the exact string `"true"` in `BILLING_ENABLED`. The comment at the top of that file, and point 6 of the billing entry in `DECISIONS.md`, describe how it behaves: the value is read on the server, and static pages read it at build time, so changing it needs a rebuild. `PROGRESS.md` repeats this in the steps for enabling billing later: "rebuild, because static pages read the flag at build time".

That is a fine design for a switch that changes once in the life of a deployment. It would be a poor design for a kill switch. The difference is not the flag. It is **where the flag is evaluated**, and that decides how fast it can change.

### The parts of a platform

Every flag platform, bought or built, has five parts.

1. **A config store.** The source of truth for each flag: name, kind, owner, default and rules, usually in a database table with an audit log.
2. **A targeting rule language.** Rules match on attributes of the request (signed in or guest, plan, account age, client version); the first match wins, and the last rule is a default. A percentage split is one kind of rule.
3. **An evaluator.** Code that takes the rules and a context (the attributes for this request) and returns a value. It runs inside an **SDK**, a library the application calls with something like `flag("hint-after-two", context)`.
4. **Distribution.** How changed rules reach every evaluator. The time this takes is the **propagation delay**.
5. **A fallback.** What the evaluator returns when it has no rules at all.

With **local evaluation**, the SDK holds a cached copy of the rules and decides in memory, with no network call. With **remote evaluation**, it asks the flag service for each decision, which adds a round trip and puts the flag service on every request's critical path. Servers usually evaluate locally. In browsers, local evaluation has a hidden cost: every targeting rule, flag name and attribute value is visible in the network panel. A rule that says "staff emails get the new billing page" publishes both the staff list and the unreleased feature.

### Where evaluation happens

| Where the flag is evaluated | Time for a change to take effect | Cost per decision | If the config source is down | Hoist example |
|---|---|---|---|---|
| At build time | A full rebuild and deploy, typically minutes | None | Nothing changes; the build fails instead | `BILLING_ENABLED` on static pages |
| On the server, read at startup | A restart of every instance | None after startup | The process may refuse to start | Environment configuration in general |
| On the server, cached rules refreshed by polling | Up to one polling interval | A memory lookup | Last known rules keep working | Proposed below |
| On the server, rules pushed by streaming | About one network delay, seconds | A memory lookup | Last known rules keep working | Possible, not needed yet |
| In the browser, rules fetched at page load | Until the next page load, which can be days | A memory lookup in the browser | The compiled-in default | Hoist's client code updates only on Reload |
| Remote call per decision | Immediate | A network round trip | Every decision falls back | Not recommended |

The browser row matters for Hoist: learners keep tabs open for hours, and new client code applies only on reload, as the rollouts chapter explains. A kill switch read only at page load does nothing for the learner who loaded the page this morning.

### Kill-switch arithmetic

A **kill switch**, a flag that turns a behaviour off without a deploy, is only as fast as its propagation delay. Put numbers on it with the traffic from [Approaching a system design](01-approaching-a-design.md): about 300 sync requests a second at peak, an assumption carried over from that chapter.

With each server instance polling the config store every 30 seconds, a change lands at a random point in each instance's polling cycle. The average wait is half the interval, 15 seconds; the worst case is the full 30 seconds plus the time of the fetch.

| Propagation | Average delay | Worst delay | Requests on the old value, average | Requests on the old value, worst |
|---|---|---|---|---|
| Polling every 30 s | 15 s | 30 s | 300 × 15 = 4,500 | 300 × 30 = 9,000 |
| Polling every 5 s | 2.5 s | 5 s | 300 × 2.5 = 750 | 300 × 5 = 1,500 |
| Streaming push | about 1 s (assumed) | a few seconds | about 300 | about 1,000 |
| Rebuild and deploy, 5 minutes (assumed) | 300 s | longer | 300 × 300 = 90,000 | more |

Whether 9,000 requests is acceptable depends on what the switch protects: thousands of learners' files if it stops a sync change that corrupts saved code, nothing much if it hides a slow dashboard widget. Streaming costs a long-lived connection per instance and a reconnect protocol ([Real-time systems](17-real-time-systems.md) covers what those cost); polling costs one small read per instance per interval. Choose the interval from the worst damage per second, not from habit.

### Safe defaults

The flag service will be unreachable some day. Two rules keep that from becoming an incident. First, **keep the last known good rules**: an SDK that has fetched rules once keeps using them when a refresh fails, and reports the age of its copy as a metric. Second, **compile a default into the code for each flag**, chosen by kind, for when no rules were ever fetched. The flags chapter gave the reasoning for kill switches and entitlement rules; the table adds the other two kinds.

| Flag kind | Default with no rules | Why |
|---|---|---|
| Release flag | Off | Unfinished work stays hidden |
| Experiment | Control, and log no exposure | The learner sees the product as it was, and the outage does not pollute the results |
| Kill switch | Normal operation | An outage of the flag service must not switch features off for everyone |
| Entitlement rule | Deny, inside the rule | A paid item is not given away because a lookup failed |

Write the default next to the flag's definition, and test the "no rules" path the same way you test the others.

## Assignment and exposure

An experiment needs every learner in it to see the same variant every time, on every request, without the server storing a table of who got what. **Deterministic hashing** does this: hash a stable id together with the experiment's name, and map the result to a variant. The same inputs always give the same output, so any process can work out any learner's variant on its own.

Hoist already uses this idea in two places, without any server. The daily challenge in `lib/challenges/daily.ts` picks one challenge per local date with `seededHash`, which is FNV-1a (a simple, fast, non-cryptographic hash) followed by the murmur3 finaliser, a few multiply-and-shift steps that spread nearby inputs so consecutive dates do not walk through the list in order. `lib/studio/shuffle.ts` has `fnv1a` and `stableShuffle`, which shuffle items by a string key so the server and the browser produce the same order. In both cases, everyone who computes the function with the same key gets the same answer. That is the property assignment needs.

The rollouts chapter used SHA-256 for its buckets. Assignment does not need a cryptographic hash, because nobody gains by predicting their variant and Hoist's user ids are random UUIDs. It needs an even spread, and assignments that are independent across experiments.

*Illustrative sketch, not code from the repository.* It reuses `seededHash`; a real version would move the hash into a shared module rather than import it from the daily challenge.

```ts
import { seededHash } from "@/lib/challenges/daily";

export type Variant = "control" | "treatment";

/** Stable for a given learner and experiment; independent across experiments. */
export function assign(userId: string, experiment: string, treatmentPercent = 50): Variant {
  const bucket = seededHash(`exp:${experiment}:${userId}`) % 100;
  return bucket < treatmentPercent ? "treatment" : "control";
}
```

The modulo adds a negligible bias: 2³² divided by 100 leaves 96, so buckets 0 to 95 each get one extra value out of about 43 million. Independence is easy to test: hash 200,000 random UUIDs under two experiment names. In one such run, each split within half a percent of 50/50, and about 24.8% of ids landed in treatment for both, close to the 25% independence predicts.

### The unit of randomisation

The **unit of randomisation** is the thing you assign: a learner, a device or a session. Choose it from where the change is visible and where the outcome is measured.

| Unit | Stable across | Good for | Problem in Hoist |
|---|---|---|---|
| Signed-in learner (`users.id`) | Every device and session | Anything the learner sees more than once | Only signed-in learners have one |
| Device | One browser profile | Guest experiments | A learner on a laptop and a phone is two units and may see both variants |
| Session | One visit | Changes with no memory, such as server timing | A learner sees different variants on different visits, which is confusing for anything visible |

Guests have no id that crosses devices. `getLocalUserId` in `lib/progress/local.ts` creates a random id per browser and keeps it until the site's data is cleared: a device id, not a person id. With it, a learner with two devices counts twice, and clearing data starts them again in a possibly different variant. For anything a learner should see consistently, assign signed-in learners only.

### Log exposure when the variant is shown

**Assignment** is which variant a learner would get. **Exposure** is the moment the learner actually sees something that differs between the variants. Count learners from exposure, not from assignment.

The reason is arithmetic. Suppose you assign every signed-in learner to a test of a new hint panel, but only 30% of them open a project during the experiment. The other 70% see nothing different, yet they sit in both groups and pull both averages toward each other. If the change helps exposed learners by 2 points, the difference across everyone assigned is about 0.3 × 2 = 0.6 points. Sample size grows with one over the square of the effect (the next section shows why), so you would need about (2 ÷ 0.6)², roughly 11 times as many learners, to detect the same change. This is called **dilution**.

Log exposure for both groups at the same point: the moment where treatment would differ. If treatment shows the hint control after a second failed attempt, log a control exposure at the second failed attempt too, even though the control screen does not change. Otherwise the control group includes learners who never failed twice, and the groups are no longer alike.

Log exposure once per learner per experiment, and only after the variant is on screen. Logging when the evaluator runs counts learners whose page failed to load.

## Statistics you need

You need six ideas, and the discipline to fix your plan before you look at results.

**Hypothesis.** A specific statement that the data could prove wrong, written before the experiment: "Showing the first exercise earlier in a lesson raises the share of exposed learners who complete that lesson." It names one **primary metric**, the measure the decision rests on.

**Control and treatment.** The **control** group sees the current product; the **treatment** group sees the change. Random assignment makes the groups alike on average in everything else, so a difference between them can be put down to the change.

**The null hypothesis and the p-value.** The **null hypothesis** is that the change has no effect. The **p-value** is the probability of seeing a difference at least as large as the one you observed if the null hypothesis were true. A p-value of 0.03 says "if nothing were going on, a gap this big would turn up about 3% of the time". It does not say there is a 97% chance the treatment works, and it says nothing about how large the effect is. The threshold below which you call a result significant is **α** (alpha), usually 0.05: the false-positive rate you accept when there is no real effect.

**Confidence intervals.** A **95% confidence interval** is a range built by a method that, over many repeated experiments, contains the true effect 95% of the time. It tells you the size of the effect and how uncertain it is, which a p-value does not. Report the interval, not only the word "significant".

For a difference between two proportions, the **standard error** (the typical size of the random wobble in the difference) is the square root of p₁(1 − p₁) ÷ n₁ + p₂(1 − p₂) ÷ n₂. Suppose control completes at 40.0% and treatment at 42.1%, with 9,600 learners in each. The standard error is √(0.24 ÷ 9,600 + 0.2437 ÷ 9,600) = √0.0000504 ≈ 0.0071, or 0.71 points. The interval is 2.1 ± 1.96 × 0.71, from about 0.7 to 3.5 points. The effect is probably positive, but it could be anywhere from small to quite large.

**Power and the minimum detectable effect.** **Power** is the probability that the experiment detects an effect of a given size if that effect is real. Eighty percent is the usual target, which means one real effect in five of that size is missed. The **minimum detectable effect** (MDE) is the smallest effect the experiment has that power to detect. You choose it before you start, from the smallest change that would be worth shipping.

### Worked sample size

For a proportion metric, α = 0.05 (two-sided) and 80% power, a widely used approximation for the number of learners needed in each group is:

n per group ≈ 16 × p(1 − p) ÷ δ²

where p is the baseline rate and δ (delta) is the absolute effect you want to detect. The 16 is a rule-of-thumb rounding of 2 × (1.96 + 0.84)², which is about 15.7: 1.96 is the z-value for α = 0.05 two-sided, and 0.84 the z-value for 80% power. It is an approximation; a calculator that uses the exact variance of each group gives a slightly different answer, usually within a few percent for small effects.

Take a baseline of 40% lesson completion and a hoped-for absolute gain of 2 points, from 40% to 42%.

| Step | Arithmetic | Result |
|---|---|---|
| Variance term | 0.40 × 0.60 | 0.24 |
| Effect squared | 0.02² | 0.0004 |
| Learners per group | 16 × 0.24 ÷ 0.0004 | 9,600 |
| Total, two groups | 9,600 × 2 | 19,200 exposed learners |

Notice the δ² in the denominator. Halving the effect you want to detect, to 1 point, quadruples the sample to 38,400 per group. Small effects are expensive, and that single fact decides which experiments a product of Hoist's size can run.

### How long would it take at Hoist's scale?

Hoist has no traffic history, so every number below is an **assumption**, labelled as such, built on the estimate in [Approaching a system design](01-approaching-a-design.md).

| Input | Value | Source |
|---|---|---|
| Daily learners | 100,000 | Assumption from chapter 1 |
| Share signed in | 70%, so 70,000 a day | Assumption from chapter 1 |
| Days a signed-in learner visits per week | 2.5 | Assumption |
| Unique signed-in learners per week | 70,000 × 7 ÷ 2.5 = 196,000, call it 200,000 | Arithmetic |
| Share who opt in to experiments | 20%, so 40,000 a week | Assumption |

Here are two candidate experiments.

**Experiment A: the first exercise earlier in each lesson.** Exposure is the first lesson page the learner opens during the experiment. Assume 60% of opted-in learners open a lesson in a given week: 40,000 × 0.6 = 24,000 new entrants in the first week. The sample size is the 19,200 computed above, reached in about 19,200 ÷ 24,000 × 7 ≈ 5.6 days. Round up to one full week of entry, so that every weekday is represented, then allow seven days after each learner's exposure to measure completion. Total: two weeks. **Feasible.**

**Experiment B: the hint control after two failed attempts instead of three.** `SPEC.md` asks for the hint control to become more prominent after three failed attempts on one task; this tests two. The primary metric is project completion within 14 days of exposure. Assume a baseline of 20% and a hoped-for gain of 1 point. Exposure is a second failed attempt on a project task; assume 10% of opted-in learners reach one in a week, so 4,000 entrants.

| Step | Arithmetic | Result |
|---|---|---|
| Learners per group | 16 × (0.20 × 0.80) ÷ 0.01² = 16 × 0.16 ÷ 0.0001 | 25,600 |
| Total | 25,600 × 2 | 51,200 |
| Weeks of entry | 51,200 ÷ 4,000 | 12.8 weeks, if every week brought 4,000 new learners |
| Plus the 14-day window | 12.8 + 2 | about 15 weeks |

The real figure is worse, because later weeks bring fewer new learners than the first. Fifteen weeks is long enough for the content, the hint text and the learners to change underneath the experiment. **Not feasible as specified.**

Run the formula backwards. Four weeks of entry gives 16,000 learners, 8,000 per group, so δ = √(16 × 0.16 ÷ 8,000) = √0.00032 ≈ 0.018, about 1.8 points. If the change could plausibly move completion by 2 points or more, a four-week test might be worth it. If you expect about 1 point, the test will most likely end inconclusive after a month. A usability session, covered at the end of this chapter, would teach you more.

## Pitfalls

**Peeking.** Checking results every day and stopping the first time p drops below 0.05 makes false positives far more common than 5%, because every look is another chance for noise to cross the line. A short simulation shows the size of it. Run **A/A tests** (experiments in which both groups see the same thing, so any "effect" is noise) with 9,600 learners per group and a 40% baseline, and stop at the first significant look. With one look at the end, about 5% falsely declare a winner, as designed. With 14 daily looks it is about 22%; with 28, about 27%. Fix the sample size in advance and decide at the end. If you must be able to stop early, use a **sequential test**, a method designed for repeated looks that spends α across them, and choose it before you start.

**Many metrics.** With 20 independent metrics, each tested at α = 0.05 and no real effect anywhere, the chance that at least one shows "significance" is 1 − 0.95²⁰ ≈ 64%. Name one primary metric in advance. Treat the rest as guardrails or as ideas for the next experiment. If several metrics must count, divide α among them (with 20 metrics, test each at 0.05 ÷ 20 = 0.0025, the **Bonferroni correction**) and accept that you now need a larger sample.

**Sample ratio mismatch.** A **sample ratio mismatch** (SRM) is when the groups' sizes differ from the planned split by more than chance allows. It means something other than random assignment decides who is counted, and every other result from the experiment is then suspect. Common causes in a product like Hoist: treatment code that throws before exposure is logged, a treatment page that loads slowly so more learners leave before exposure, or a cache that serves one variant's page to the other group.

Check it with a **chi-square test**, which compares observed counts with expected counts. Suppose a 50/50 experiment logs 10,200 learners in control and 9,700 in treatment, 19,900 in all. Each group was expected to hold 9,950.

| Step | Arithmetic | Result |
|---|---|---|
| Difference per group | 10,200 − 9,950, and 9,700 − 9,950 | +250 and −250 |
| Each term, (observed − expected)² ÷ expected | 250² ÷ 9,950 = 62,500 ÷ 9,950 | 6.28 |
| Chi-square, the sum of both terms | 6.28 + 6.28 | 12.56 |
| p-value, one degree of freedom | From a chi-square table or library | about 0.0004 |

A 51.3% to 48.7% split looks close to even, but if assignment really were 50/50 a gap that large would turn up about 4 times in 10,000 experiments. Because the check runs on every experiment, teams commonly use a strict threshold such as p < 0.001 to limit false alarms; this one fails even that. Stop and find the cause before you read any outcome. A split of 10,050 to 9,950 gives a chi-square of 0.50 and p ≈ 0.48: no concern.

**Novelty effects.** A visible change attracts attention because it is new, and the effect fades as learners get used to it; the reverse also happens. Run for at least one full week and compare the effect in the first and second weeks. An effect that shrinks steadily is probably novelty.

**Interference between learners.** Randomisation assumes one learner's variant does not change another's outcome. Shared resources break that. If treatment syncs twice as often, its load slows `POST /api/progress/sync` for everyone, control's latency rises too, and the comparison hides the harm. When a change touches shared capacity, compare against the period before the experiment as well as against control.

**Simpson's paradox.** A trend that holds in every segment can reverse when the segments are combined, if the groups contain different mixes of segments. Suppose a mistake in a ramp-up gives treatment mostly mobile learners.

| Segment | Control | Treatment |
|---|---|---|
| Desktop | 600 of 1,000 complete, 60% | 190 of 300, 63% |
| Mobile | 60 of 300, 20% | 220 of 1,000, 22% |
| All | 660 of 1,300, 51% | 410 of 1,300, 32% |

Treatment is better on desktop and on mobile, yet worse overall, because mobile learners complete less and treatment has more of them. A fixed random split prevents this; changing the split partway through, while the device mix shifts between weekdays and weekends, brings it back.

## Guardrail metrics and stop rules

The primary metric says whether the change helped. **Guardrail metrics** say whether it broke anything: things that must not get worse, whatever the primary metric does. For Hoist, the best guardrails already exist as ideas: the learner-felt indicators in [Capacity, cost and SLOs](10-capacity-cost-and-slos.md).

| Guardrail | Definition from chapter 10, or from the rollouts chapter | Stop the experiment if, in treatment |
|---|---|---|
| Sync freshness | Share of queued events acknowledged within 60 s while online; example SLO 99% | It falls more than 1 point below control over 24 hours |
| Editor ready | Share of lesson loads where the editor accepts input within 2 s; example SLO 90% | It falls more than 2 points below control over 24 hours |
| Run outcome | Share of runs that end in output or a learner-facing message; example SLO 99.9% | It drops below 99.9% over any 24 hours with at least 1,000 runs |
| Sign-in | Share of valid log-ins answered without a server error; example SLO 99.9% | Any sustained rise in 5xx responses on log-in |
| Rejected sync events | The 400 responses watched during rollouts | Any increase at all, because each one is lost learner work |

The thresholds are illustrative choices, like chapter 10's objectives. What matters is that they are written down before the experiment starts, in the same document as the hypothesis and the sample size.

A **stop rule** is that written decision. It has two halves, and they are deliberately unequal.

- **Stopping for harm is allowed at any time.** If a guardrail is breached, stop, even on day one. A false alarm costs a restart, not a wrong decision shipped to everyone.
- **Stopping for success is not.** The primary metric is read once, when the planned sample is reached. A good-looking early result is exactly what peeking produces.

Per-variant guardrails need each client report and server log line in the experiment to carry the variant label: "control" or "treatment", not a user id, so it adds no tracking. [Observability at scale](22-observability-at-scale.md) covers keeping labels like this within a cardinality budget.

## Experiments without surveillance

Hoist's privacy page (`app/privacy/page.tsx`) lists what Hoist does not do, starting with "No analytics, advertising or third-party trackers." Guests keep everything in their own browser; signed-in learners' progress is stored on the server to keep devices in step. A platform that logs every learner's exposures and outcomes would break that promise.

The server already holds `completions` rows for signed-in learners, with item types such as `lesson` and `project` (`COMPLETION_ITEM_TYPES` in `lib/db/schema.ts`). Joining those rows to assignments is tempting, but it would use data collected for sync for a purpose the privacy page does not mention. Any experiment programme needs an updated privacy page and an explicit choice from the learner.

There are four techniques, and they combine.

| Technique | What leaves the device | What it costs |
|---|---|---|
| Opt-in | Nothing changes until the learner agrees; only opted-in learners are assigned | A smaller, self-selected population whose behaviour may differ from everyone else's |
| On-device aggregation | The device works out its own outcome (exposed, then completed within 7 days or not) and sends one small report | The device must keep a little state and report later, possibly after being offline |
| Per-variant aggregate counts | The server increments counters per experiment, variant and day, and keeps no per-learner rows | You cannot later slice by a dimension you did not count |
| Minimum cohort sizes | Results are shown only for groups of at least, say, 100 learners | Small segments cannot be analysed at all |

The key fact is that aggregate counts are enough for the statistics above. For a yes-or-no metric such as completion, the test needs two numbers per group: learners exposed and learners who completed. For a numeric metric such as minutes practised, it needs the count, the sum and the sum of squares. None of these says which learner contributed what. Counting each learner once is handled on the device, which remembers that it has already reported for this experiment. A learner who is exposed on two devices could still be counted twice; if that matters, sync one "reported" marker per learner and experiment, which records no outcome. [Data pipelines and analytics](20-data-pipelines-and-analytics.md) covers the path such counts take, including late reports from devices that were offline, and [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md) covers retention and deletion for whatever is stored.

Then the honest conclusion. At Hoist's assumed traffic, Experiment A is feasible and Experiment B is not, and most user-experience questions look like B: a small change to a less common moment, with an effect of a point or two. For those, a **usability session**, in which you watch five or six learners try a task and say aloud what they are thinking, finds the large problems faster and needs no pipeline. It cannot tell you that completion rose 1.8 points. It can tell you that four of six learners never noticed the hint control, which is often more useful. [Working with product and design](../06-people/07-working-with-product-and-design.md) covers doing that kind of work with your design partners.

## Config-fetch load

One more estimate decides where Hoist's flags should be evaluated. Suppose every open browser tab polled a flag endpoint every 30 seconds.

| Step | Arithmetic | Result |
|---|---|---|
| Active learner-seconds a day | 100,000 learners × 30 minutes × 60 s (chapter 1 assumes 30 active minutes) | 180,000,000 |
| Average learners online at once | 180,000,000 ÷ 86,400 | about 2,100 |
| Peak online at once, three times average | 2,100 × 3 | about 6,300 |
| Polls a second at peak, one every 30 s | 6,300 ÷ 30 | about 210 a second |
| Bytes a second for a 5 KB rules file, uncached (assumed size) | 210 × 5 KB | about 1 MB a second |

That is about 70% of the peak sync load, spent asking "has anything changed?" when the answer is almost always no. An **ETag**, a version tag that lets the server answer "not modified" in a few hundred bytes, cuts the bytes but not the requests.

Server-side evaluation costs almost nothing in comparison: with 4 instances (an assumption) each reading the config table every 30 seconds, 4 ÷ 30 ≈ 0.13 reads a second. Hoist today is one Node.js process with one SQLite file (`lib/db/client.ts`), where reading a small table on every request would also be fine. The cache starts to matter when several instances share one Postgres database.

## What I would choose for Hoist

No third-party flag or experiment platform. A hosted platform would receive learner identifiers or attributes on every evaluation, which contradicts the privacy page, and Hoist's needs are small.

- **Flags:** a small `flags` table (name, kind, owner, default, rules as JSON, updated time), read on the server into an in-process cache refreshed every 30 seconds, keeping the last good copy when a refresh fails. Servers evaluate; browsers receive decided values, the way `BILLING_ENABLED` already reaches the client as `data-billing` on `<body>` in `app/layout.tsx` and as props. No rules file goes to browsers. A decided value sent with a page is fixed until that page reloads, and on a prerendered page it is fixed at build time, so a kill switch must act where the server handles the request, such as the sync route, not only in what the page was given. A kill switch reaches every instance within 30 seconds, at most about 9,000 sync requests at peak, which is acceptable for every switch Hoist has discussed. If one appears that is not, shorten its interval or push that one flag.
- **`BILLING_ENABLED` stays as it is.** It changes once in a deployment's life, and static pages that read it at build time stay cheap. Not every flag needs to be dynamic.
- **Experiments:** only signed-in learners who have opted in, assigned by hashing user id plus experiment name as in the sketch above, with exposure logged where the variants diverge. Results as aggregated daily counts per experiment and variant, no per-learner experiment rows, and no result shown for a group under 100 learners.
- **A one-page plan for every experiment**, written before it starts: hypothesis, primary metric, MDE, sample size and duration with the arithmetic, guardrails with thresholds, and the stop rule. Any test that would need more than about four weeks goes to usability sessions instead.

The trade-off: Hoist gives up targeting by detailed attributes, results for guests and slicing after the fact. It keeps its privacy promise and a system one engineer can understand completely.

## Key takeaways

- A flag platform is a configuration system: where a flag is evaluated decides how fast it can change, from a rebuild for `BILLING_ENABLED` on static pages to 30 seconds for a polled server cache.
- Give each flag a compiled-in default chosen by kind, and keep the last known good rules when the config source is unreachable; an experiment falls back to control and logs nothing.
- Assign by hashing a stable id with the experiment name, as `seededHash` and `stableShuffle` already do for other purposes, and count learners from exposure at the point where the variants diverge, or dilution multiplies the sample you need.
- Sample size grows with one over the effect squared: about 16 × p(1 − p) ÷ δ² per group, so 9,600 per group for 40% to 42% but 25,600 for 20% to 21%; compute it and the duration before you build anything.
- Fix the primary metric, sample size, guardrails and stop rule in writing first, check the sample ratio on every experiment, and at modest traffic answer most user-experience questions with usability sessions rather than a test that cannot finish.

## Try it

Pick two experiments you would like to run on Hoist, one on a common moment (opening a lesson, running code) and one on a rare one (finishing a project, earning a certificate). For each, write the hypothesis, the unit of randomisation, the exposure point and a baseline you state as an assumption. Compute the sample size per group with the 16 × p(1 − p) ÷ δ² approximation, then the duration, using the traffic table in this chapter or your own labelled assumptions. Decide which one is feasible within four weeks. For that one, write guardrails from chapter 10's indicators with numeric thresholds, and a stop rule that separates stopping for harm from reading the primary metric. For the other, compute the smallest effect it could detect in four weeks and say whether a usability session would answer the question better. One page, under an hour.

## Senior signals

- Before agreeing to a kill switch, they ask where it is evaluated and work out how many requests run on the old value while the change propagates.
- Before an experiment is built, they produce the sample size and duration with the arithmetic shown, and cancel tests that cannot reach their sample in a reasonable time.
- They check the sample ratio before reading any result, refuse to stop early for a good-looking number, and write guardrails and stop rules into the plan before the first learner is assigned.

---

Next: [Observability at scale](22-observability-at-scale.md)
