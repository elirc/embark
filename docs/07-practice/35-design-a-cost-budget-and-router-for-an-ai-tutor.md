# Exercise 35: Design a cost budget and model router for an AI tutor

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [Exercise 15: Design a rate limiter](15-design-a-rate-limiter.md), [Cost and latency engineering](../10-ai-engineering/10-cost-and-latency-engineering.md) and its sections on [model routing](../10-ai-engineering/10-cost-and-latency-engineering.md#model-routing) and [caching](../10-ai-engineering/10-cost-and-latency-engineering.md#caching)
> **Summary:** Design the AI tutor behind Hoist's AssistantProvider so it stays within a per-learner budget: token estimates, a router between a small and a large model, caching of stable context, batch precomputation and a free fallback.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for the cost side of an AI tutor behind Hoist's `AssistantProvider`. Back it with a deterministic simulator that replays a generated month of hint requests under three router policies and reports spend, fallback rate and p95 latency.

The argument you are testing: model cost is a capacity problem measured in tokens. You control it by design (what context you send, which model answers, what you precompute and when you say no), not by hoping usage stays low.

## Background

SPEC.md section 3 puts an AI tutor out of scope and asks for "a clearly named extension point in the hint panel, switched off". It lives in `lib/workspace/assistant.ts`. `AssistantContext` carries only what the learner already sees: `kind` (`"task"` or `"exercise"`), `itemId`, `instruction`, `files`, an optional `lastFailure` (the first failing check's message) and `hintsShown`. `AssistantProvider` has one method, `suggestHint(ctx)`, which resolves to a string or `null` ("nothing to add"). The default, `NoopAssistantProvider`, always returns `null`, and the file's header says learner code "never leaves the browser unless a provider chooses to send it".

`AssistantHint` in `components/workspace/HintPanel.tsx` shows an "Ask the assistant" button only when the provider is not the no-op. Code and fix exercises in lessons (`components/exercises/CodeExercise.tsx`, about 300 of the 500 lesson exercises) and project tasks (`components/workspace/ProjectWorkspace.tsx`) pass a context; the other lesson exercise types do not. Challenges do not: `ChallengeSchema` in `lib/content/schemas.ts` has no `hints` field and the solver has no hint panel, so a tutor for challenges needs a new `kind`.

The free fallback already exists. Every task and lesson exercise carries three authored hints (`HintsSchema` in `lib/content/schemas-base.ts`, SPEC 5.8). The curriculum has 91 lessons, 39 projects and 300 challenges (`lib/content/standards.ts`, PROGRESS.md); a count of `hints:` under `content/tracks/` gives about 425 project tasks and 500 lesson exercises.

Four vendor features matter. Each is described generically and was checked against one vendor's documentation (Anthropic's API, October 2026; see [Building with the Claude API and the Agent SDK](../10-ai-engineering/17-building-with-the-claude-api-and-agent-sdk.md)):

| Feature | What it does | Details on that vendor |
|---|---|---|
| Prompt caching of a stable prefix | A request starting with the same bytes as a recent one reads that prefix at a reduced rate; writing it costs more than normal input | Entries live 5 minutes, renewed by each read; caches belong to one model; the minimum prefix is 512 to 4,096 tokens, by model |
| Batch interface | Requests submitted together, results collected later, at a discount | Half price; usually within an hour, at most 24 hours; results in any order, so key each by your own id |
| Token counting | Counts a request's input tokens before sending | Lets you charge a budget before the call |
| Usage fields | Each response reports input, output, cache-write and cache-read tokens | Ground truth for settling budgets and checking cache hits |

Keep prices as symbols so the doc does not go stale. Take each value from the vendor's price page on the day you run the numbers:

| Symbol | Meaning | Example value used below |
|---|---|---|
| `p_in`, `p_out` | Small model's price per million input and output tokens | None; keep them symbolic |
| `ρ` | `p_out / p_in` | 5 (an assumption) |
| `κ` | Large model's price as a multiple of the small model's | 10 (an assumption) |
| `m_w`, `m_r` | Cache write and read price as multiples of `p_in` | 1.25 and 0.1, as for that vendor's 5-minute cache on many of its models (some newer ones read for less) |
| `d_b` | Batch price as a fraction of the normal price | 0.5 |

A **weighted token** is one input token's worth of money: `input + ρ × output`. A large-model call weighs `κ` times as much. A budget written in weighted tokens survives a price change; only its conversion to money changes.

## Constraints

- Keep the `AssistantProvider` contract: a string or `null`, where `null` means the authored hints. You may fill fields that are empty today (both callers pass `hintsShown: []`), but add nothing the learner cannot see.
- No learner code leaves the browser unless a signed-in learner turned the feature on. Without that opt-in, serve only answers that contain no learner data. Decide the opt-in on the server, as [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) requires for any gate.
- The model call, the API key and the budget live on the server. The browser provider calls a Hoist route and never holds a key.
- Set a **monthly cost ceiling** per active learner and for the whole service, in weighted tokens and as a formula in `p_in`.
- Set a **p95 latency target**: 95% of model-answered hints finish under it.
- When a budget is spent, stop hard: `suggestHint` returns `null` within 50 ms, and the panel says the authored hints are still there. Today `AssistantHint` renders nothing for `null`, so list that UI change as work.
- Be fair. One learner cannot spend another's share, and learners who arrive late in the month still get service.
- The simulator reads every price symbol from one config object, uses a seeded random number generator and a virtual clock, and replays a month offline in under 5 seconds.

## Steps

1. **Estimate, with the arithmetic shown.** Split each request's tokens into four parts. These figures, from [Cost and latency engineering](../10-ai-engineering/10-cost-and-latency-engineering.md), are assumptions for you to redo.

   | Part | Tokens | Shared by |
   |---|---|---|
   | Stable prefix `S`: instructions and examples | 990 | Every request |
   | Task context `T`: instruction, last failure, hints shown | 380 | Mostly everyone on the item |
   | Learner files `F` | 1,000 | One learner |
   | Output `O`, capped | 120 | One learner |

   Use the 300,000 monthly active learners (MAL) from [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md). Assume 10% opt in, each active on 8 days a month with 2 requests a day.

   ```text
   opted-in learners:      300,000 × 10%           = 30,000
   requests a month:       30,000 × 8 × 2          = 480,000   (16,000 a day)
   input tokens a month:   480,000 × 2,370         = 1,137,600,000
   output tokens a month:  480,000 × 120           = 57,600,000
   cost a month:           1,137.6 × p_in + 57.6 × p_out   (dollars, prices per million)
   weighted per request:   2,370 + 120 × ρ = 2,370 + 600   = 2,970
   weighted a month:       480,000 × 2,970         ≈ 1.43 billion, so cost ≈ 1,426 × p_in
   ```

   Now add caching. With hit rate `h` on the stable prefix, the prefix costs `S × (h × m_r + (1 − h) × m_w)` weighted tokens instead of `S`. At `h = 0.9`, that is 990 × (0.09 + 0.125) ≈ 213. A request drops from 2,970 to 2,193 weighted tokens, about 26% less.

   Check rate and latency too. At 3 times the average, 16,000 ÷ 86,400 × 3 ≈ 0.56 requests a second, about 83,000 raw tokens a minute; compare that with your account's per-minute limit. Throughput is small; the budget binds. That chapter's latency assumptions give 0.5 s + 120 ÷ 50 = 2.9 s for one small-model call, so a p95 target of 4 s leaves room for queueing but not for a second call.

   Turn this into ceilings. One defensible set: 29,700 weighted tokens a day per learner (10 typical requests), 150,000 a month (about 50), and a service ceiling of 1.25 times the expected small-model month, about 1.78 billion, paced as daily slices of about 59 million. Redo these after step 2, because routing changes the expected month.

2. **Design the router, rules first.** A **router** picks who answers each request. Write explicit rules before you consider a model that classifies requests. A starting table to argue with:

   | Order | Condition | Answer | Reason |
   |---|---|---|---|
   | 1 | Not opted in | Precomputed hint, or `null` | No learner code may leave |
   | 2 | The last run threw an error that `explainError` (`lib/checker/explain-error.ts`) already explains | `null` | Hoist already shows that explanation for free; `lastFailure` holds only the check message, so the route needs the error too |
   | 3 | First request on the item, precomputed hint exists | Precomputed hint | No model cost, instant |
   | 4 | Learner budget below one large request | Small model | Degrade before stopping |
   | 5 | Three or more failed checks on the item, after a small-model hint there | Large model | Evidence the small model did not help |
   | 6 | Otherwise | Small model | Cheapest answer that is good enough |

   Write down how you will know the small model is good enough. Online, use that chapter's proxy: the learner's next run passes the failing check within ten minutes. Offline, grade a fixed set of at least 50 contexts against a rubric. [Exercise 38](38-eval-suite-for-error-explanations.md) builds a fuller eval suite; your design must work without it. Routing has a hidden cost: caches belong to one model, so the large model gets fewer cache hits.

   Price the policies, with an escalation share `e = 0.15` and `κ = 10`:

   ```text
   small only:    1.00 × 1,426 × p_in                ≈ 1,426 × p_in
   rules router:  (0.85 + 0.15 × 10) × 1,426 × p_in  ≈ 3,350 × p_in
   large only:    10 × 1,426 × p_in                  ≈ 14,260 × p_in
   ```

   The rules router's expected month is above the step 1 service ceiling of about 1,780 × `p_in`. Raise the ceiling, lower `e`, or accept the fallback rate the simulator reports, and say which.

   A position to test: for Hoist I would ship the rules router with the small model as the default. Hoist learners are stuck on small, well-specified tasks that already have three authored hints, so a large model's extra skill matters mostly for persistent failures. Rule 5 bounds its share; the budget bounds the rest. It gives up quality on a learner's first model hint. Revisit if small-model hints lead to passing runs clearly less often than large-model hints.

3. **Lay out the prompt for cache reuse.** Order it from most shared to least: stable prefix, item context, then the learner's files, failure and hints shown. Put the cache boundary at the end of the shared part. List what would silently break the match, such as a timestamp or the learner's name in the prefix, or keys serialized in a different order. Alert when the cache-read share in the usage fields falls below your assumed `h`. Check the prefix against each model's minimum; 990 tokens may not cache at all.

4. **Precompute or generate on demand.** A precomputed first hint for each item and failing check contains no learner code, so it can be served without the opt-in, offline and after review. Estimate a full run, assuming 2.5 hint targets per item (count the real checks and visible tests):

   ```text
   items:            300 + 425 + 300       = 1,025   (challenges, tasks, code and fix exercises)
   hints:            1,025 × 2.5           ≈ 2,560
   weighted each:    750 in + 100 × ρ      = 1,250
   full run:         2,560 × 1,250 × d_b   ≈ 1.6 million weighted tokens
   one live day:     16,000 × 2,970        ≈ 47.5 million
   ```

   A full run costs about 3% of one day of live traffic. If precomputed hints answer 40% of live requests (an assumption to measure), they remove up to 40% of live spend. State what they give up (they cannot see the learner's code) and when they are regenerated (on each content release that changes an item).

5. **Enforce the budget.** Give each learner a **token bucket**, as in [Exercise 15](15-design-a-rate-limiter.md), but count it in weighted tokens, not requests: capacity 29,700, refilling at the daily allowance, with the monthly ceiling as a second bucket. Before a call, count the input tokens and **reserve** the worst case (input plus the output cap times `ρ`). After the call, **settle** with the usage fields and give back what was not used. Exercise 15's `RateLimiter.take` spends one token per call; its first stretch goal asks how one check can spend many, and so must you.

   Above the learners sits a global **circuit breaker** ([Resilience patterns](../08-system-design/09-resilience-patterns.md)): closed (normal), degraded (small model only, shorter output cap) or open (every request returns `null`). It trips on the daily slice, provider errors and provider latency. Degrading everyone equally is fairer than first-come service, which favours learners who study early in the day or the month.

   *Illustrative sketch, not code from the repository. `ModelClient` and `PromptParts` are your own types, not a vendor SDK.*

   ```ts
   export interface ModelUsage {
     inputTokens: number;
     outputTokens: number;
     cacheWriteTokens: number;
     cacheReadTokens: number;
   }

   export interface ModelClient {
     readonly tier: "small" | "large";
     countInputTokens(prompt: PromptParts): Promise<number>;
     complete(
       prompt: PromptParts,
       opts: { maxOutputTokens: number; timeoutMs: number },
     ): Promise<{ text: string; usage: ModelUsage }>;
   }

   export interface Budget {
     /** False when the learner's buckets or the global slice cannot cover `weighted`. */
     reserve(learnerId: string, weighted: number, now: number): Promise<boolean>;
     settle(learnerId: string, reserved: number, actual: number, now: number): Promise<void>;
   }
   ```

   A server route routes, reserves, calls with a timeout, checks the reply, settles and returns the text or `null`. Every failure path must settle, or a run of errors leaks budget.

6. **Write the simulator.** Generate a month of opted-in learners with a heavy tail (most ask a few times, a few ask hundreds of times) and a daily cycle. Draw token sizes from step 1 with some spread. Model latency as time to first token plus output tokens divided by tokens per second, per model. Model the cache per model too. Replay the month under three policies and fill in a table like this one:

   | Policy | Spend (weighted tokens) | Spend in `p_in` | Fallback rate | p95 latency | Spend by top 1% of learners |
   |---|---|---|---|---|---|
   | Small only | | | | | |
   | Large only | | | | | |
   | Rules router | | | | | |

   The **fallback rate** is the share of requests answered with `null` because of a budget, the breaker or an error; report each reason separately.

7. **Inject failures.** Add three scenarios to the simulator and to the template's failure-mode table:

   - **Provider outage.** Errors for two hours at peak. Expect the breaker to open, the fallback rate to rise for those hours only, and no budget to leak.
   - **Price change.** `p_out` doubles mid-month, so `ρ` doubles and each request weighs more. Show what the month costs if the meter keeps the old `ρ`.
   - **Runaway loop.** A bad release makes clients retry at 10 requests a second: 600 × 2,970 ≈ 1.78 million weighted tokens a minute per client. Without buckets, one such client empties the 59-million daily slice in about 33 minutes, and 33 of them do it in one minute. The per-learner bucket stops each after 10 requests; a retry loop on the server bypasses it, which is why the breaker exists.

   One row, to show the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Runaway retry on the server | Weighted spend per minute above 3 times the expected peak | Hints keep arriving until the breaker trips | Breaker opens on the per-minute rate; retries count against the original reservation | Authored hints only, until a person resets the breaker |

## Acceptance criteria

- [ ] Every estimate shows its arithmetic, with each invented input marked as an assumption.
- [ ] Ceilings are stated in weighted tokens and as formulas in `p_in`; no vendor price appears.
- [ ] The p95 target is a number, and the simulator reports p95 for each policy against it.
- [ ] The router is a table of ordered rules, with a stated measure of "good enough" for the small model.
- [ ] The prompt layout names the cache boundary and at least three things that would break the match.
- [ ] Precomputation is priced with `d_b`, and the doc states what precomputed hints cannot do.
- [ ] Budgets reserve before the call and settle from usage fields on every path, including failures.
- [ ] No learner files reach the model without an opt-in checked on the server, and no key reaches the browser.
- [ ] The simulator is seeded, runs in under 5 seconds and reports spend, fallback rate by reason and p95 for three policies.
- [ ] The outage, price change and runaway loop appear in the simulator and in the failure-mode table.

## Stretch goals

- **Exact response caching.** Serve one stored hint to every learner on the same item and check, keyed on item, check label, prompt version and model id. Measure its hit rate on your simulated month.
- **Batch for slow feedback.** Move feedback that can wait, such as a weekly summary of mistakes, to the batch interface, and show how the budget and the privacy case change.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates | No numbers, or no working | Tokens, requests and monthly cost estimated | Weighted tokens throughout, assumptions marked, each decision tied to the number that drove it |
| Router | One model for everything | Rules route between two models | Rules ordered and justified, escalation priced, quality measure defined before shipping |
| Caching and precomputation | Not considered | Stable content first; precomputation mentioned | Boundary, invalidators and minimum length checked; precomputation priced against live traffic, limits stated |
| Budget enforcement | A monthly total someone watches | Per-learner caps | Reserve and settle, a breaker with a degraded state, fairness across the month, no leaks on failure |
| Privacy and fallback | Code sent by default | An opt-in exists | Server-side opt-in, precomputed hints for others, visible fallback within 50 ms |
| Simulator and failure modes | None | One policy over one month | Three policies, three injected failures, and results that changed at least one decision |

## Reflection questions

1. Which lever moved your monthly spend most: context size, routing, caching, precomputation or the caps? Did you expect that?
2. Your p95 target and your budget pull against each other for the large model. Which did you protect, and what did a learner lose?
3. A learner hits the monthly ceiling on day 20 while working hard on a capstone. What does your design show them, and would you change the ceiling?
4. The price page changes overnight. Which numbers in your doc must change, and which stay the same because they are in weighted tokens?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
