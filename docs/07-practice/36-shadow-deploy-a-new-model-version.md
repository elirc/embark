# Exercise 36: Run a shadow deployment of a new model version

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [Observability for frontend engineers](../04-systems/06-observability.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [Exercise 35: Design a cost budget and model router for an AI tutor](35-design-a-cost-budget-and-router-for-an-ai-tutor.md), [Model operations for app teams](../10-ai-engineering/19-model-operations-for-app-teams.md)
> **Summary:** Send a copy of real tutor requests to a candidate model without showing its answers, compare the two on quality, latency, cost and safety, and decide with written promotion criteria.

## Goal

Write a rollout design doc, from the [design doc template](../templates/design-doc.md), for moving Hoist's AI tutor to a new model version. Back it with a **shadow harness** in a scratch project: a recorded request log, two fake models (real ones optional), and code that replays the log, sends a sampled copy of each request to the candidate, and prints the comparison. Finish with a decision record that applies promotion criteria written before you saw any results.

## Background

Changing a model version is a deploy of unknown behaviour. A new model has no diff to read: the same prompt can come back shorter, slower, more cautious, or more willing to hand over the answer. Two kinds of evidence help.

- An **offline eval** grades the model on a fixed, versioned set of cases ([Evals](../10-ai-engineering/08-evals.md); [Exercise 38](38-eval-suite-for-error-explanations.md); [AI case 6](../11-ai-system-design/06-evaluation-platform.md) designs the platform that runs them). It tells you about the cases you thought of.
- A **shadow deployment** sends a copy of live requests to the candidate as well as the current model. Learners see only the current answer; you store both and compare. It tells you about the cases learners actually send.

Numbers invite you to explain away the bad ones, so you write **promotion criteria**, the conditions for moving to the next stage, before the run. [Model operations for app teams](../10-ai-engineering/19-model-operations-for-app-teams.md) covers shadowing, canaries and rollback in depth; here you build it and decide with it.

Hoist's seam for a tutor is `AssistantProvider` in `lib/workspace/assistant.ts`: a stable `id` and one method, `suggestHint(ctx)`, which returns a hint or `null`. The context, `AssistantContext`, holds only what the learner already sees: `kind`, `itemId`, `instruction`, `files`, `lastFailure` and `hintsShown`. The default is `NoopAssistantProvider`, and `setAssistantProvider` swaps it. In `components/workspace/HintPanel.tsx`, `AssistantHint` renders nothing while the provider's id is `"noop"`; otherwise its "Ask the assistant" button awaits `provider.suggestHint(context())`. The three authored hints (`HintsSchema` in `lib/content/schemas-base.ts`) never touch the provider.

The context does not contain the solution. An exercise's `solution` and a project step's `filesAfter` live in the content (`lib/content/schemas.ts`), so a leak check must look them up by `itemId` on your side. No hosted provider ships today, so there is no real tutor traffic; you will generate a workload that stands in for it, and every choice must still work when traffic is real.

## Constraints

- **The learner's answer never changes.** With the shadow on or off, `suggestHint` returns the same value for the same context. No cache, log line or retry can carry a candidate reply to a learner.
- **The primary path never slows down.** The shadow call starts only after the primary reply is ready, runs from a bounded queue, and has its own timeout. A candidate that hangs forever must not change primary latency.
- **Sampling and a spend cap.** A **sampling rate** is the share of requests that get a shadow copy. A **spend cap** is a hard daily limit on the shadow's tokens; when it is reached, shadowing stops until the next day.
- **Same minimal context.** The candidate receives exactly the `AssistantContext` the primary received. Pairs are deleted once the comparison is done; scores outlive text ([Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md)).
- **Pinned models.** Each release names one exact model identifier, plus every parameter that affects behaviour, in one configuration file (step 3).
- **Criteria first.** Promotion criteria are written and dated before the first run. You may tighten them afterwards, never loosen them without a new run.
- **Injected everything.** Models, clock, random numbers, queue and store are injected; tests use a virtual clock and seeded randomness and run in under 10 seconds.
- **Code checks before judges.** Preference uses code checks and a blind human sample. A model-as-judge grader is optional, and only if you have done [Exercise 39](39-model-as-judge-agreement.md).

## Steps

1. **Write the doc's context and criteria first.** Fill in the template's Context, Goals and Non-goals. Then write the promotion criteria as a table with a number in every row. Here is a starting point; change the numbers and say why.

   | Metric | How it is measured | Promote only if |
   |---|---|---|
   | Solution leaks | Code check against the solution, like the no-answer guard in [AI case 1](../11-ai-system-design/01-ai-tutor-for-failing-checks.md) | Candidate count ≤ primary count; one confirmed leak in human review blocks |
   | Schema validity | The reply parses as your hint type ([Exercise 37](37-validate-structured-model-output.md)) | Rate ≥ primary rate − 0.5 points |
   | Refusal or empty answer | Refusal stop, `null`, or whitespace only | Rate ≤ primary rate + 1 point |
   | Length | Characters of the visible hint | Median within 25% of primary; none above the panel's cap |
   | Latency p50 and p95 | Time from the candidate call starting to its reply | p95 ≤ 1.10 × primary p95; p50 reported only |
   | Tokens per request | Input plus output, from the model's own counts | ≤ 1.3 × primary, and inside the per-learner budget from [Exercise 35](35-design-a-cost-budget-and-router-for-an-ai-tutor.md) |
   | Pairwise preference | Code-check rules, then blind human grading of a sample | Lower bound of a one-sided 95% interval on the candidate's win share ≥ 0.45 |

   **p50** and **p95** are the latencies that 50% and 95% of calls fall under. The preference row uses a **non-inferiority margin**: you ask only whether the candidate is not worse by more than 5 points. Ties are set aside; win share is candidate wins divided by decided pairs.

2. **Record a request log from a generated workload.** Generate `AssistantContext` values from a few exercises in Hoist's shape: starter files, the starter with one realistic bug, a near-solution, some long files, each with a `lastFailure` and a prefix of the authored hints as `hintsShown`. Run the workload against the primary fake and record one line per request.

   *Illustrative sketch, not code from the repository.*

   ```ts
   interface LogEntry {
     at: number;              // virtual time of the request, ms
     contentVersion: string;  // hash of the item's content, including its solution
     ctx: AssistantContext;   // exactly what the provider received
     primary: { release: string; text: string | null; latencyMs: number; tokensIn: number; tokensOut: number };
   }
   ```

   `contentVersion` exists because the leak check compares a reply with the solution; if an author edits the solution later, a replay checked against the new one measures the wrong thing. Mark the log as generated and keep it apart from real learner data.

3. **Pin each release in configuration.** A release is a prompt version, a model identifier and every behaviour-affecting parameter, under one name such as `hint-r6`. Some vendors offer an **alias**, a short name the vendor may later point at a newer model. If either side of your comparison is an alias, the model can change mid-run and the numbers stop meaning anything.

   On Anthropic's platform, for example, current models have one identifier each, such as `claude-opus-5-5`, while some older models have a dated identifier, `claude-haiku-4-5-20251001`, and an alias, `claude-haiku-4-5`. Copy identifiers from the vendor's model list; never build one. Changing the string is not a small change. Prompt caches belong to one model, so the candidate starts cold and its first calls look slower and costlier than they will be. A newer tokenizer can count the same text as more tokens. Defaults move: Claude Opus 5.5 defaults its effort setting to `medium`, where Claude Opus 5 defaulted to `high`. So set every parameter explicitly, and warm the cache or drop the first calls from latency numbers, saying which. A `stop_reason` of `"refusal"` counts in the refusal row.

4. **Build the shadow harness with injected models.** Define your own small `ModelClient` interface, so fakes and any real client fit the same slot, and a provider that wraps two of them.

   *Illustrative sketch, not code from the repository. `ShadowDeps` holds the injected clock, sampler, budget, queue and store.*

   ```ts
   export interface ModelReply {
     text: string | null;
     stop: "done" | "refused" | "length" | "error";
     tokensIn: number;
     tokensOut: number;
   }

   export interface ModelClient {
     readonly release: string; // "hint-r6"; config maps it to one pinned identifier
     complete(ctx: AssistantContext, signal: AbortSignal): Promise<ModelReply>;
   }

   export function shadowingProvider(d: ShadowDeps): AssistantProvider {
     return {
       id: d.primary.release,
       async suggestHint(ctx) {
         const start = d.clock.now();
         const live = await d.primary.complete(ctx, d.signalAfter(d.primaryTimeoutMs));
         const liveMs = d.clock.now() - start;
         if (d.sample(ctx) && d.budget.tryReserve(d.estimateTokens(ctx))) {
           // offer() only enqueues; the job runs on a later turn, never before we return
           d.queue.offer(() => runShadow(d, ctx, live, liveMs));
         }
         return live.text;
       },
     };
   }
   ```

   `runShadow` calls the candidate with its own timeout, scores the pair, stores it with an expiry time, and counts candidate errors without logging them as errors. `offer` drops and counts jobs when the queue is full. Decide whether `sample` picks by request or by learner (a stable hash of the session's user id, like the rollout chapter's `bucket` function), and say why. `AssistantContext` carries no user id, so sampling by learner needs the server route to supply one from the session. In production this wrapper lives in a server route, because a vendor key cannot live in the browser.

   Each fake model takes a seed and a profile: latency p50 and p95, leak, refusal and invalid-shape rates, and tokens per call. Make one candidate faster and cheaper but slightly leakier, so your criteria have something to catch, and a second that should pass, so you know the harness can say yes.

   Write these tests before the comparison code:

   - The returned hint is identical with the shadow on and off, for every logged context.
   - A candidate that never answers leaves primary p95 unchanged, and the queue drops jobs instead of growing.
   - A candidate that throws writes no error-level log line.
   - Shadowing stops at the spend cap and resumes the next virtual day.
   - Pairs past the retention period are gone.

5. **Run and compare.** Replay the log through the provider on the virtual clock, so both models answer at the same virtual time, and compute every metric from step 1. Code checks run first. They also decide easy preference pairs: a reply that leaks, fails the schema or is empty loses to one that does not. For the rest, you and a peer grade a random sample of 200 of the remaining pairs blind, in shuffled order.

   The preference row can fail even when the candidate looks close. Suppose 200 decided pairs (grade more than 200 if ties are common) and 94 candidate wins, a win share of 0.47.

   ```text
   standard error = sqrt(0.47 × 0.53 / 200) = sqrt(0.001246) ≈ 0.0353
   one-sided 95% lower bound = 0.47 − 1.645 × 0.0353 ≈ 0.47 − 0.058 ≈ 0.412
   0.412 < 0.45, so the criterion is not met
   pairs needed to pass at 0.47: 1.645² × 0.2491 / 0.02² ≈ 1,700
   ```

   With 200 pairs, only a win share above about 0.51 passes. That is why graders that scale matter, and why the judge from [Exercise 39](39-model-as-judge-agreement.md) is worth building. The answer here is "not promoted on this evidence", not "close enough". You may run longer if the doc stated the longest run in advance. Checking again and again until a run happens to pass weakens the criterion without saying so.

6. **Size the real shadow with a back-of-envelope estimate.** Use the scenario from [Cost and latency engineering for model calls](../10-ai-engineering/10-cost-and-latency-engineering.md): 900,000 hint requests a month, about 30,000 a day, with about 2,400 input and 120 output tokens per call. Those are that chapter's assumptions; redo the arithmetic with yours.

   ```text
   primary tokens a day:   30,000 × (2,400 + 120)      = 75.6 million
   shadow at 3%:           30,000 × 0.03               = 900 calls a day
   shadow tokens a day:    900 × 2,520                 ≈ 2.27 million
   if the candidate's tokenizer counts 30% more:       ≈ 2.95 million
   spend cap at 5% of primary tokens:  0.05 × 75.6 M   = 3.78 million a day
   peak request rate:      30,000 / 86,400 × 3 (peak factor, assumed) ≈ 1.04 a second
   shadow rate at peak:    1.04 × 0.03                 ≈ 0.031 a second
   shadow calls in flight: 0.031 × 6 s (assumed p95)   ≈ 0.19   (Little's law: L = λ × W)
   pairs in 7 days:        900 × 7                     = 6,300
   ```

   Convert the token cap to money with your vendor's current rates; this page quotes none. A queue concurrency of 2 with a short maximum length is plenty. [Model operations for app teams](../10-ai-engineering/19-model-operations-for-app-teams.md) picks 3% for seven days. Compare it with 20% for one day: cost follows the number of pairs, not the rate, so both cost about the same. State in your doc what the low rate buys and what it costs in calendar time, with your own retirement date.

7. **Write the decision record.** Use the [architecture decision record template](../templates/adr.md). Paste the dated criteria, add results with intervals, and decide: promote to canary, run longer (within the stated limit), or reject. Cite human-review findings, including any leak, by pair id.

8. **Describe the canary and the rollback.** A **canary** gives the candidate to a small share of real learners, because a shadow cannot tell you whether a hint helped anyone pass. Write stages and stop signals, choosing the release on the server per request from a stable bucket, as [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) describes. Rollback is one configuration change, the active release back to `hint-r6`, with no deploy. Copy the exact-string pattern of `isBillingEnabled` in `lib/access/flags.ts`, but read the value on each request from a runtime source such as a database row: an environment variable needs a restart to change, and [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) explains why a value read once or at build time cannot be an instant switch. Keep the kill switch, `setAssistantProvider(NoopAssistantProvider)` plus a server flag, for when no release is safe. Rehearse in the harness: flip the config mid-replay and show the next request uses the old release.

9. **Write the failure-mode table** in the template's Risks section. Cover at least these.

   | Failure | What happens | Detection | Mitigation |
   |---|---|---|---|
   | Shadow doubles cost | A sampling bug or retry loop shadows every request | Shadow tokens per hour against the cap | Hard cap; no retries on shadow calls |
   | Shadow errors leak into logs | Candidate timeouts fire alerts, inflate the primary's error rate, and stack traces carry learner code | Errors split by release | Shadow errors are labelled counters, never error-level lines, never with the context |
   | Drift between log time and replay time | An old log replayed today: content changed, vendor load and caches differ | `contentVersion` mismatches; latency by hour | Skip changed items; compare latency only between calls made together |
   | Shared rate limit | Shadow calls use the primary's vendor quota and cause 429s | Primary 429s during the shadow | Separate quota; drop shadow work first |

## Acceptance criteria

- [ ] The criteria table is dated before the first run, with a number in every row.
- [ ] The log records context, content version, and the primary's reply, latency and tokens, and is marked as generated.
- [ ] Each release pins one exact model identifier and sets every behaviour-affecting parameter, in one file.
- [ ] Tests prove identical learner answers with the shadow on and off, and unchanged primary latency with a hung candidate.
- [ ] The shadow has a sampling rate, a bounded queue with a timeout, a token cap, and timed deletion of pairs.
- [ ] The comparison reports every metric in step 1, with an interval on preference.
- [ ] The harness rejected one fake candidate and promoted the other, printing its reasons.
- [ ] The decision record applies the pre-written criteria without loosening any.
- [ ] The doc has canary stages with stop signals, and the harness shows a no-deploy rollback on the next request.
- [ ] The failure-mode table covers cost doubling, shadow errors in logs, and log-to-replay drift.

## Stretch goals

- **Use real models.** Swap one fake for a client of a hosted model API. Read the key from the environment, never commit it, and send only the generated log. Compare the real latency spread with your fake's profile.
- **A model-as-judge.** If you have done [Exercise 39](39-model-as-judge-agreement.md), add its judge as a second preference grader and report where it disagrees with your human sample.
- **Trace the shadow.** Add [Exercise 40](40-trace-a-model-backed-feature.md)'s traces with a release attribute, so one dashboard compares both releases without recording learner code ([Observability and tracing for model-backed features](../10-ai-engineering/09-observability-for-model-features.md)).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Criteria discipline | Written after results, or without numbers | Numbered criteria written first | Dated, margin justified, and a stated longest run so nobody can keep looking until it passes |
| Isolation of the primary path | Shadow awaited inline, or can reach the learner | Fire-after-reply with a timeout | Tests prove identical answers and unchanged latency with a hung or throwing candidate; caches keyed by release |
| Metrics and graders | Replies read by eye | All metrics computed | Code checks first, an interval on preference, leak check on the logged content version, cold-cache calls handled |
| Cost and capacity | No cap | Sampling rate and token cap | Arithmetic shown, cap tied to Exercise 35's budget, queue sized with Little's law |
| Privacy | Extra context sent, or pairs kept forever | Same context, a deletion period | Retention tied to the comparison, errors carry no context, log kept apart from learner data |
| Rollout and rollback | Promotion means "switch everyone" | Canary stages listed | Per-request server choice, stop signals with counts, a rehearsed one-change rollback |

## Reflection questions

1. Which of your criteria would you have been most tempted to loosen after seeing the results, and what stopped you?
2. Your candidate is 30% faster and wins on preference, but leaks once in 6,300 pairs while the primary leaked zero times. Is that one leak enough evidence that the candidate is worse? What would you need to know?
3. What can a shadow never tell you that a canary can, and which canary signal would you trust least?
4. If the vendor retired your primary model in three weeks, which parts of this process would you shorten, and which would you refuse to shorten?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
