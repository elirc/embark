# Model operations for app teams

> **Reading time:** 20 minutes
> **Prerequisites:** [Evals: testing components that do not give the same answer twice](08-evals.md), [Observability and tracing for model-backed features](09-observability-for-model-features.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)
> **Summary:** Treat a model and its prompt as a versioned dependency: pin it, migrate on purpose, shadow and canary new versions against evals, roll back with a flag, and watch for drift.

Suppose you ship a hint feature this month. It calls a hosted model, the prompt is tuned, the evals pass, and learners like it. Within a year, the model behind it will change. The vendor will release a newer version, announce that yours is going away, or adjust something on their side without telling you. Your code will be the same before and after. The feature's behaviour will not.

**Model operations** is the work of running a model-backed feature through those changes: choosing when a new model goes live, proving it is at least as good, releasing it gradually, turning it off when it misbehaves, and noticing when it changes without a release. This chapter argues one idea. **The prompt, the model identifier and the eval set form one versioned unit, and you release that unit with the same care as a schema migration.** A schema migration has a version, a test, a rollout plan and a way back. So should a model change.

[Evals](08-evals.md) covers building datasets and graders, and [chapter 09](09-observability-for-model-features.md) covers what to record on every call. This chapter uses both to make release decisions.

The worked example is the AI tutor that Hoist has left room for but not built. `lib/workspace/assistant.ts` defines an `AssistantProvider` interface with one method, `suggestHint`, and a default `NoopAssistantProvider` whose `suggestHint` returns `null`. `components/workspace/HintPanel.tsx` shows an "Ask the assistant" button only when a provider other than the no-op is registered. Everything below about a hosted provider, a hint route or a release file is a design for that future feature.

## The model is a dependency

[Dependency management and upgrades](../05-delivery/03-dependency-management.md) treats each npm package as something you chose, pinned and will one day upgrade. A hosted model is the same kind of thing, with differences that make it harder to manage.

| Property | An npm package | A hosted model |
|---|---|---|
| How you name a version | An exact version in `package-lock.json` | A model identifier string in your config |
| Can you keep the old version? | Yes, for as long as you like | Only until the vendor retires it |
| Who can change behaviour under a fixed name? | Nobody; a published version never changes | The vendor, in some cases (see below) |
| What tells you about breaking changes | Semver, a changelog, a migration guide | Release notes, a migration guide, deprecation notices |
| How you test an upgrade | Run the test suite; same input gives same output | Run the eval suite several times; read rates, not single results |
| What a rollback needs | The previous lockfile | The previous prompt, the previous model still being served, and a switch |

The middle rows are the hard part. You cannot freeze a hosted model in your lockfile. The vendor runs it, and the vendor decides when it stops running.

### Pin the most specific identifier you can

A **model identifier** is the string you send with each request to say which model should answer. Vendors offer two kinds. A **snapshot** identifier names one fixed release of a model. An **alias** is a convenience name that the vendor may point at a newer snapshot later. If you send an alias, the model behind your feature can change on the vendor's schedule, with no commit on your side.

So pin. Use the most specific identifier your vendor offers, read the vendor's documentation to learn which kind each string is, and put that string in exactly one place in your code. Nothing else in the codebase should spell a model name. This is the same rule as creating the SQLite connection in one module under `lib/db/`: one place decides, and everything else imports it.

### Read deprecation notices as dates on your calendar

Hosted models move through a lifecycle. A model is **active** when you can use it freely. It becomes **deprecated** when the vendor announces that it will be retired, usually with a date; it still works, but you are being told to move. It is **retired** on that date, and requests that name it fail.

A deprecation notice is a deadline someone else set for your team. Treat it like a certificate expiry. When the notice arrives, put the retirement date in the team calendar, open a ticket with an owner, and plan to finish the migration with at least half the remaining time to spare. The spare time matters for a reason you will see in the rollback section: once the old model is retired, rolling back to it is impossible.

### Someone owns the upgrade

The most common failure is not a bad migration. It is no migration: the notice went to an inbox nobody reads, and the feature broke on retirement day. Name an owner for each model-backed feature, the same person or rota that owns its runbook, who reads the vendor's notices and runs the migration as planned work with an estimate, like a major framework upgrade.

### What this looks like on one vendor's platform

The ideas above apply to any hosted model API. As one concrete example, on Anthropic's platform:

- The model overview lists each model with a status. Some older models have both a dated identifier, such as `claude-haiku-4-5-20251001`, and a shorter alias, `claude-haiku-4-5`; current models have a single identifier each, such as `claude-opus-5-5`. Never construct an identifier yourself.
- Models move from active, to deprecated (usually with a published retirement date), to retired, after which requests that name them fail with a not-found error.
- The Models API (`GET /v1/models/{id}`) returns a model's context window, maximum output and capabilities, which a startup check can compare with what your release sends.
- The migration notes show what to look for in any upgrade. A new model string means the prompt cache starts empty, so cost per call rises until it is warm. A newer tokenizer can count the same text as more tokens; the notes for one recent small model give about 30% more. And a default can change: Claude Opus 5.5 defaults its effort setting to `medium`, where Claude Opus 5 defaults to `high`.

The last point leads to a rule for every vendor: **set every parameter that affects behaviour explicitly**, in the release file described next, so a new default cannot change your feature quietly. [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md) covers that platform in depth.

## Prompt plus model plus eval as one release unit

A prompt is tuned against a model: you wrote its examples and limits by watching how one model responded. An eval threshold, such as "'points at the bug' stays above 80%", was chosen because that prompt and model scored there. Change any one of the three and the evidence for the other two is out of date.

So bundle them. A **release unit** is one immutable record that names the prompt version, the model identifier, every request parameter that affects output, and the eval evidence that justified shipping that combination. A schema migration works the same way: the SQL file, the code that reads the new shape and the test fixtures travel together.

*Illustrative sketch, not code from the repository. `lib/assistant/release.ts` does not exist, and the model string is a placeholder.*

```ts
export interface AssistantRelease {
  id: string;                  // never reused: "hint-r7"
  promptId: "hint";
  promptVersion: number;       // from the prompt file's changelog
  model: string;               // the pinned identifier, written only here
  params: { maxOutputTokens: number; timeoutMs: number }; // every setting, even defaults
  evalDataset: string;         // dataset id and version the evidence came from
  evidence: {
    runId: string;             // the CI or scheduled run that passed
    hardRuleViolations: 0;     // the type says it: a release with violations cannot exist
    slices: Record<string, { passRate: number; cases: number }>;
  };
}

export const RELEASES: Record<string, AssistantRelease> = {
  "hint-r6": {
    id: "hint-r6",
    promptId: "hint",
    promptVersion: 4,
    model: "vendor-model-snapshot-a",
    params: { maxOutputTokens: 120, timeoutMs: 4_000 },
    evalDataset: "hint-eval@3",
    evidence: { runId: "eval-2026-09-30", hardRuleViolations: 0, slices: {} },
  },
};
```

Four rules make the unit useful.

- **Releases are immutable.** Changing any field creates a new release id: "hint-r6 with a different model" is hint-r7.
- **Every request records its release id,** which ties the call record from chapter 09 to the evidence.
- **The eval runs when any field changes.** The release file is the "model setting" in the path filter that [Evals](08-evals.md) suggests for the small suite.
- **The previous release stays deployable.** You cannot roll back to a record you deleted.

Write down what each kind of change obliges you to rerun, because people underestimate the small ones.

| What changed | What you must rerun | Why |
|---|---|---|
| Prompt wording | Small suite on every change, full suite before release | The prompt was the thing tuned |
| Model identifier | Full suite with the old prompt, then with any retuned prompt, plus cost and latency | Everything was calibrated against the old model |
| An explicit parameter, such as the output cap | Full suite, cost and latency | A shorter cap can cut hints off mid-sentence |
| The judge's model | Judge agreement with people, then the full suite | Scores from a different judge are not comparable |
| The eval dataset | Full suite on the current release, recorded as the new baseline | Scores are only comparable on one dataset version |
| Content under `content/` | `npm run validate:content`, plus the eval slices for the changed tracks | The inputs changed; see the drift section |

## Migrating to a new model

A migration has five steps. Do them in order, because each one tells you how to read the next.

**1. Read the migration notes before touching anything.** Look for request shapes the new model rejects (fix them in code), defaults that changed (pin them in the release file) and tokenizer changes (note them for step 4).

**2. Run the current prompt, unchanged, on the candidate.** Run the full eval suite, three runs per case. This shows what the model change alone did. If you retune first, you cannot tell which change caused which result.

**3. Retune the prompt, on the development set only.** A newer model often needs less instruction, and a rule in capital letters that once fixed a problem may now be followed too strictly. Use the ablation method from [Prompt design as engineering](02-prompt-design-as-engineering.md): remove a line, run the cases, and keep the line only if results get worse. Run the held-out set once, when you are about to decide.

**4. Compare cost and latency per completed task.** Measure tokens in and out, retries and repairs, and the 95th percentile of total time. A model that writes 30% longer hints costs more and makes learners wait longer, even at the same price per token ([Cost and latency engineering for model calls](10-cost-and-latency-engineering.md)).

**5. Check every slice, not the total.** A **slice** is a subset of eval cases that share a property, such as difficulty or run mode, scored separately. A candidate that improves the total and breaks one slice is a regression for the learners in that slice.

Here is how the comparison might look. Every number is **hypothetical**, invented to show how to read the table, not measured.

| Slice | Cases | Current release (hint-r6) | Candidate, old prompt | Candidate, retuned (hint-r7) |
|---|---|---|---|---|
| Easy | 120 | 88% | 91% | 92% |
| Medium | 120 | 82% | 85% | 86% |
| Hard | 60 | 70% | 63% | 73% |
| Adversarial: fix leaks (hard rule) | 20 | 0 leaks | 1 leak | 0 leaks |
| Output tokens per hint, median | all | 84 | 109 | 88 |
| Total time, 95th percentile | all | 2.9 s | 2.6 s | 2.5 s |

Read it starting from the biggest risk. The candidate with the old prompt leaked a fix once, which fails a hard rule on its own, and its "hard" slice fell 7 points while the total rose. The retuned version clears the hard rule, recovers the hard slice and brings hint length back near the old median. The overall pass rate would have hidden the first two problems. Then apply the sign test from [Evals](08-evals.md) to the paired cases that flipped between hint-r6 and hint-r7, because a 3-point gain on 60 cases is only two cases and can be noise.

A passing candidate becomes a release record, not yet a release. The eval set holds only what you thought of; the next two stages test what learners actually send.

## Shadow deployments

A **shadow deployment** sends a copy of some real requests to the candidate as well as to the current release. Learners see only the current release's answer; you store both and compare them offline with your eval graders. It is the dark launch from [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), applied to a model.

In Hoist, the shadow would live on the server. `HintPanel` calls `provider.suggestHint` in the browser, but a vendor key cannot live in the browser, so a hosted provider would call a Hoist route that calls the vendor. The route answers from the current release first, then, for a sampled request, calls the candidate after the response has gone.

*Illustrative sketch, not code from the repository. `bucket` is the stable hash from the rollout chapter; `callRelease`, `storeShadowPair` and `afterResponse` are hypothetical.*

```ts
export async function handleHint(ctx: AssistantContext, learnerId: string) {
  const live = await callRelease(RELEASES[ACTIVE], ctx);   // what the learner sees
  if (SHADOW && bucket(learnerId, `shadow:${SHADOW}`) < SHADOW_PERCENT) {
    afterResponse(async () => {
      const candidate = await callRelease(RELEASES[SHADOW], ctx, { timeoutMs: 8_000 });
      await storeShadowPair({ releaseA: ACTIVE, releaseB: SHADOW, itemId: ctx.itemId, live, candidate });
    });
  }
  return live;
}
```

What matters is that the shadow call never delays the learner's answer, has its own budget and failure handling, and never reaches a learner, not even through a shared cache.

### How big a sample?

Here is an estimate with the arithmetic shown. It uses the scenario of 300,000 monthly active learners from [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md): 900,000 hint requests a month, or about 30,000 a day. The other inputs are assumptions.

- **Smallest slice you care about.** Say DOM-mode tasks, where the entry file is `index.html` (`DEFAULT_ENTRY` in `lib/content/constants.ts`), are 8% of hint requests.
- **Pairs needed per slice.** [Evals](08-evals.md) shows that about 384 cases measure a rate near 90% to within 3 points. Round it to 400.
- **Sample rate.** At 3%, the route shadows 30,000 × 0.03 = 900 requests a day. DOM-mode pairs: 900 × 0.08 = 72 a day, so 400 ÷ 72 ≈ 5.6 days.
- **Cost.** Chapter 10's hypothetical rates, which are illustrative rates and not any vendor's price (for real numbers, read your vendor's current price list), give about $0.0043 for one hint call. A pairwise judge call of about 1,000 input and 60 output tokens at the same rates costs 1,000 × $1.50 ÷ 1,000,000 + 60 × $6.00 ÷ 1,000,000 ≈ $0.0019. One graded pair is about $0.0062. Seven days at 3% is 900 × 7 = 6,300 pairs, about $39.

Ten percent for two days gives 3,000 × 2 = 6,000 pairs at about the same cost, because cost follows the number of pairs, not the rate. The rate changes how many learners' code goes to a second model, the extra load on your rate limit, and how many days you wait.

For Hoist, I would shadow 3% for seven full days. A full week covers weekdays and weekends, school hours and evenings, whose inputs differ. It gives 504 DOM-mode pairs (6,300 × 0.08), above the 400 target, while copying as few learners' requests as a week allows. The trade-off is calendar time: a week of waiting for evidence that two days could give. That is a good trade when the retirement date is months away.

### Privacy

A shadow copy is a second processing of a learner's data. The header of `lib/workspace/assistant.ts` makes a promise: a provider receives only what the learner already sees, and "learner code never leaves the browser unless a provider chooses to send it". Shadowing doubles the copies that leave, and it stores two generated answers that may quote the learner's code.

- **Consent must cover it.** A learner who agreed to send code to the hint feature agreed to a purpose and a vendor. A candidate from the same vendor under the same terms usually fits. A different vendor, or different retention terms, does not: update the disclosure first, or do not shadow.
- **Shadow only requests the learner chose to send,** and never accounts excluded from the feature, such as younger learners if your policy excludes them.
- **Keep pairs briefly.** Keep the scores and delete the text after a short, fixed period, such as 30 days.

[Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) covers consent, retention and vendor terms in full.

### What a shadow cannot tell you

Learners never see the candidate's answer, so you learn nothing about whether its hints helped them pass. And you cannot shadow anything with side effects: an agent that writes to a database cannot safely run twice ([Agent reliability](07-agent-reliability.md) covers those). Outcome signals need real exposure, which is what a canary gives you.

## Canary and progressive rollout

A **canary** release gives the candidate to a small group of real users and compares them with everyone else, so a problem reaches a few people before it reaches all of them. A **cohort** is a named group of users chosen for one stage. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) covers the kinds of rollout and shows a stable bucketing function. [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) covers release flags. Here is how they apply to a model.

**Choose the release on the server, per request.** Hoist's client updates spread over days, because a new service worker waits for the learner to press Reload. If the release were chosen in the browser, you could not stop a rollout for tabs already open. The hint route should pick a release from the learner's bucket on every request, so changing the plan on the server changes every tab at once.

A plan for moving hints from hint-r6 to hint-r7 might look like this.

| Stage | Cohort | Share of hint requests | Minimum time | Move on when |
|---|---|---|---|---|
| 1 | Staff accounts | A few dozen people | 2 days | No hard-rule violations; staff report nothing serious |
| 2 | Learners who joined the beta | About 2% | 3 days | All stop criteria below are clear |
| 3 | Random bucket | 10% | 3 days | Same |
| 4 | Random bucket | 50% | 2 days | Same |
| 5 | Everyone | 100% | - | Keep hint-r6 deployable for two more weeks |

Decide the stop criteria before stage 1, and compare the canary group with the rest over the same hours, not with last week.

| Signal | Stop if, in the canary group compared with the rest |
|---|---|
| Fix leaks caught by the output gate | Any rise; one confirmed leak shown to a learner stops the rollout |
| Validation failure rate | More than 1.5 times the control rate for an hour |
| Fallback rate (the learner got only the authored hints) | More than double the control rate for an hour |
| Refusal rate | Any sustained rise; a coding hint should almost never be refused |
| Total time, 95th percentile | Above the timeout minus one second |
| Tokens per completed request | More than 1.3 times control |
| Next check passes within ten minutes of a hint | Clearly lower over a full day |
| Learner reports of a bad hint | Two or more about the same task |

Will the canary see problems in time? At stage 3, 10% of 30,000 is 3,000 hint requests a day. If the fallback rate is normally 3%, the canary expects about 90 fallbacks a day; a broken candidate that doubles it gives about 180. Over four hours, that is about 15 against 30, a gap large enough to act on. At stage 2, with 600 requests a day, the same doubling shows as about 3 against 6 in four hours, too few to tell from noise. So stage 2 lasts days and catches only large problems. Plan each stage's length from the counts you expect, not from habit.

"Next check passes" is the only signal that measures whether the hint helped, and it can mislead: a hint that gives the answer away raises it. Read it only together with the leak gate, as [Evals](08-evals.md) advises.

## Rollback and kill switches

You need two different levers, and you should know which one you are pulling.

- **Rollback** moves traffic back to the previous release: from hint-r7 to hint-r6. The feature stays on. Use it when the new release is worse but the old one is fine.
- **A kill switch** turns the feature off. Use it when no release is safe: the vendor is down, a leak is spreading, or the bill is climbing and nobody knows why.

Rollback has a precondition people forget: the previous model must still be served. Finish a deprecation migration a week before retirement, and a week later the kill switch is your only lever. That is why you finish with half the notice period to spare.

### Hoist's kill switch, and what it still needs

Hoist already has the off position. `setAssistantProvider(NoopAssistantProvider)` restores the no-op, and the comment on that function says so: "pass `NoopAssistantProvider` to switch the feature off again". With the no-op registered, `AssistantHint` in `HintPanel.tsx` returns `null`, so the "Ask the assistant" button disappears the next time the panel renders (the provider is a module variable, not React state, so changing it does not by itself cause a render). The authored hint ladder, three hints shown one at a time plus "Show solution", is rendered by `HintPanel` itself and never touches the provider. `tests/unit/workspace-store.test.tsx` checks that registering a provider turns `isAssistantEnabled()` on and that registering the no-op turns it off again.

That is the right shape: one switch, and the product keeps working when it is off. But it is a function call inside the browser's JavaScript, and nothing in Hoist calls it today except that test. To be a kill switch, something must make that call at runtime, without a deploy. Two pieces are missing.

**A flag decided in one place, on the server.** `lib/access/flags.ts` shows the pattern. `isBillingEnabled` returns `env.BILLING_ENABLED === "true"`, so only that exact string turns billing on; the file's comment explains that `z.coerce.boolean()` would read `"false"` as true. The flag is read on the server only and passed to client components as a prop. An assistant flag should copy that: one function, exact strings, a safe default of off. The same comment notes that static pages read the flag at build time, so a kill switch read there would need a rebuild to flip. Check it in the request path instead, from a runtime source such as a database row, because an environment variable needs a restart to change ([Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md) makes the same point).

**A server answer for tabs already open.** A tab that registered a provider on Monday keeps it until the learner reloads, so the hint route must also obey the switch and answer with no hint. The existing component already handles that: `AssistantHint` shows a hint only when `answer?.text` is truthy, so a `null` result shows nothing.

*Illustrative sketch, not code from the repository. `readRuntimeFlag` stands for a lookup of one database row, cached for a few seconds.*

```ts
type AssistantMode = "off" | "on";

/** Exact strings only, like isBillingEnabled. Anything unexpected means off. */
export function parseAssistantMode(value: string | undefined | null): AssistantMode {
  return value === "on" ? "on" : "off";
}

export function assistantMode(): AssistantMode {
  // Runtime row first, so the switch works without a restart; the environment is the default.
  return parseAssistantMode(readRuntimeFlag("assistant_mode") ?? process.env.ASSISTANT_MODE);
}

export async function handleHintRequest(ctx: AssistantContext, learnerId: string) {
  if (assistantMode() === "off") return { hint: null };   // old tabs show nothing
  return { hint: await handleHint(ctx, learnerId) };
}
```

Then write the commands into the runbook and rehearse them: for example, `npm run assistant:set -- --mode off` to switch off and `npm run assistant:set -- --release hint-r6` to roll back. Neither script exists in Hoist today. Test the off state end to end as well, with the no-op, a provider that always throws and one that never answers, as [Designing products around uncertainty](15-designing-products-around-uncertainty.md) describes.

## Drift

**Drift** is a change in a feature's behaviour over time with no release on your side. It comes in three kinds, and each needs a different response.

**Input drift** means what you send to the model changes. In Hoist, content is the biggest source. The validator's `--strict-totals` flag in `scripts/validate-content.ts` expects 11 tracks, 91 lessons, 39 projects and 300 challenges, and `PROGRESS.md` records those tracks arriving milestone by milestone, each bringing new task text, file shapes and failure messages. The practice bank that [Evals](08-evals.md) uses as its first dataset is built from array, text and record function families (`lib/practice/catalog.ts`), with no DOM-mode task, so it says nothing about DOM hints until you add cases. Learners drift too: a new school cohort brings different mistakes and comments in other languages.

**Output drift** means the model's answers to the same inputs change: hints get longer, refusals become more common, or the style shifts.

**Silent vendor changes** cause most output drift. An alias moves to a new snapshot, safety filters are updated, or serving infrastructure changes. Even under a pinned identifier, a vendor may change things around the model. Your deploy log will be empty, so only your own measurements can show it.

The defence against output drift is a **scheduled eval run used as a canary**: the full suite, run on a timer against the active release and compared with that release's stored evidence. The release has not changed, so results should match within noise; a clear drop with no commit on your side is drift. Run it weekly while the feature is new and nightly once learners rely on it, and alert the owner when the paired flips are clearly lopsided.

The defence against input drift is to treat a content change as a reason to re-check the model feature. `npm run ci` already runs `npm run validate:content`, which runs every reference solution and checks that every wrong example fails. Add one step: when a pull request adds or changes a track, run the hint eval's slices for that track and add cases from the new content. Its `wrongExample` fields, already proven to fail, are ready-made cases. The validator's `--only` flag narrows its report to a path prefix such as `tracks/the-dom/lessons`, and the same idea can scope the eval run.

| Kind of drift | Example in Hoist | How you notice | What you do |
|---|---|---|---|
| Input: new content | A new track adds DOM-mode tasks | A content pull request; slice scores for the new items | Add cases from the new track; run its slices before merging |
| Input: new learners | A school cohort writes comments in another language | Call record fields such as file size, split by cohort | Add cases; check the prompt's assumptions |
| Output | Median hint length rises from 84 to 110 tokens | Scheduled eval; output tokens per call on the dashboard | Compare with the release evidence; ask the vendor if your identifier is pinned |
| Silent vendor change | Refusal rate rises one morning | Refusal rate alert; scheduled eval | Check the vendor's status page and notes; roll back or switch off if harm is likely |

## Outages

A hosted model will sometimes be unavailable. The vendor has an outage, you hit a **rate limit** (a cap on requests or tokens per minute, usually answered with HTTP status 429), or responses become very slow. Your feature must then fall back to the deterministic path: what the product does with no model at all.

For Hoist, that path already exists and is good. The three authored hints, "Show solution" and the error explanations never depend on a model. So the rule is simple: when the model cannot answer in time, the provider returns `null`, and the learner sees what they would have seen before the feature existed.

Three behaviours make that fallback clean.

- **A time limit on every call.** The release file holds `timeoutMs`; when it passes, return `null`.
- **A circuit breaker.** A **circuit breaker** stops calling a failing service for a while after repeated failures, then tries again with a single request. For example: if half of the last 20 calls failed, return `null` at once for 60 seconds. Learners stop waiting for timeouts, and your rate limit is spared a burst of retries ([Resilience patterns](../08-system-design/09-resilience-patterns.md)).
- **Retries that respect the vendor.** Retry a 429 or a server error once, after the delay the vendor asks for, and only if the learner is still waiting.

Then write the runbook entry before launch. [Operating what you ship](../05-delivery/08-operating-what-you-ship.md) gives the five parts: symptom, impact, checks, actions and escalation. The [runbook template](../templates/runbook.md) gives the format.

```text
Runbook: assistant hints failing or slow

Symptom:    Alert "hint requests ending in shown below objective", or fallback
            rate above 10% for 15 minutes.
Impact:     Learners see only the authored hints. No progress or code is at risk.
            Low urgency unless leaks or cost are involved.
Checks:     1. Vendor status page: is an incident in progress?
            2. Errors by status: mostly 429 (rate limit) or 5xx and timeouts (vendor)?
            3. Split by release id: one release only, or all of them?
            4. Tokens per completed request and the daily spend: rising?
Actions:    Vendor incident: confirm the circuit breaker is open; wait; record it.
            429s: look for a retry loop or a traffic spike; set the shadow
                  sample to 0; contact the vendor if limits changed.
            One release only: roll back (npm run assistant:set -- --release <previous>).
            Leaks or runaway cost: switch off (npm run assistant:set -- --mode off).
Escalation: Feature owner after 1 hour of degraded hints; at once for leaks or cost.
```

The runbook never asks anyone to fix the vendor. During a vendor outage your job is to keep the product working and to know when the outage is over.

## What I would choose for Hoist

If Hoist ships a hosted hint provider, I would ship the operations in the same pull request: one release file with the pinned model and every parameter, a server-side release choice per request, a runtime kill switch the hint route obeys, and a scheduled eval against the active release. Every model change would follow one path: the full eval with the old prompt, a retune, a seven-day shadow at 3%, then the five canary stages.

- **Why:** the authored hint ladder makes the off position cheap for learners, so the switch can be pulled early, and the practice bank gives an eval set from day one.
- **What it gives up:** about three weeks per model change. A team that wants every new model within days will find that slow.
- **When to revisit:** when several features share models, move release files into a shared service, as the [evaluation platform design](../11-ai-system-design/06-evaluation-platform.md) describes; and shorten canary stages once real traffic gives enough outcome data.

## Key takeaways

- A hosted model is a dependency you cannot freeze: pin the most specific identifier, keep it in one place, and treat every deprecation notice as a dated task with an owner.
- The prompt version, the model identifier, every behaviour-affecting parameter and the eval evidence form one immutable release unit; changing any one of them makes a new release.
- Migrate in order: read the notes, run the old prompt on the new model, retune on the development set, compare cost and latency per completed task, and check every slice.
- Shadow a small, consented sample to test on real inputs without exposing learners, then canary by cohort with stop criteria written before you start, choosing the release on the server.
- Keep one kill switch that turns the feature off and leaves the product working, finish migrations early enough to roll back, and run scheduled and content-triggered evals to catch drift.

## Try it

Write the migration plan for moving Hoist's hint feature from release hint-r6 to a new model version, as if the vendor had just announced that hint-r6's model retires in 120 days. Keep it to one page, and use the hypothetical numbers in this chapter where you need them. Include:

1. **Eval gates:** which suites run, on which dataset version, and the exact pass conditions, including the hard rules and the slices you will check.
2. **Shadow sample:** the rate and duration, with the arithmetic for your smallest slice, and the consent condition that must hold.
3. **Canary cohorts:** the stages, the share of hint requests in each and the minimum time, justified by the counts you expect to see.
4. **Stop criteria:** a table of signals and thresholds, compared against the control group.
5. **The rollback command and the kill switch command,** and the date after which rollback to hint-r6 is no longer possible.

Then check your plan against the calendar: does it finish with at least 60 days of notice left? Allow about 45 minutes. [Exercise 36](../07-practice/36-shadow-deploy-a-new-model-version.md) takes the shadow stage further.

## Senior signals

- They treat a model upgrade as planned work with an owner and a date, act on deprecation notices the day they arrive, and finish with enough notice left to roll back.
- They refuse to judge a model change on the overall pass rate, and ask for the slice table, the paired flips, cost per completed request and the hard-rule results.
- They make sure the feature has a tested off position that leaves the product working, and they can name the exact command that turns it off.

---

Next: [The economics and ethics of AI features](20-economics-and-ethics-of-ai-features.md)
