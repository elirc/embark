# Exercise 40: Instrument a model-backed feature with traces

> **Level:** 5 AI
> **Time:** 6 to 10 hours
> **Draws on:** [Observability for frontend engineers](../04-systems/06-observability.md), [Exercise 37: Validate structured model output, with retries](37-validate-structured-model-output.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Observability and tracing for model-backed features](../10-ai-engineering/09-observability-for-model-features.md)
> **Summary:** Add traces, metrics and logs to the hint feature so you can answer why a hint was slow, expensive, rejected or wrong, without recording learner code or identities.

## Goal

Make the hint pipeline from [Exercise 37](37-validate-structured-model-output.md) (context assembly, model call, parse, semantic checks, retries, fallback) explain itself. Design the span tree for one hint request, derive five metrics from the spans, carry one correlation id from the "Ask the assistant" click through every attempt, and write three alerts on things a learner would feel. Then break the pipeline five ways with a fake model and show which signal caught each fault, and how fast. A redaction test proves that no learner file content leaves in an exported span.

## Background

A model-backed feature fails quietly. A retry loop that ignores its cap makes every hint cost more. A cache stops hitting because someone put the date at the top of the prompt. A new prompt version doubles reply length. A validation failure rate creeps from 3% to 12% in a week. None of these throws, so each needs a signal designed in advance.

[Observability for frontend engineers](../04-systems/06-observability.md) covers the three signal types, structured logs, [correlation ids](../04-systems/06-observability.md#correlation-ids) and [privacy as a design constraint](../04-systems/06-observability.md#privacy-is-a-design-constraint). [Observability and tracing for model-backed features](../10-ai-engineering/09-observability-for-model-features.md) adds the call record and quality signals. Here you apply them to one feature and prove they work. A **span** is one timed step with a name, a parent and **attributes** (key and value pairs). A **trace** is the tree of spans one request produced, joined by a shared trace id.

**The privacy line already exists in Hoist.** `AssistantContext` in `lib/workspace/assistant.ts` holds `kind`, `itemId`, `instruction`, `files`, an optional `lastFailure` and `hintsShown`. Its module comment says learner code never leaves the browser unless a provider chooses to send it. A hint provider sends it to the model; it must not also send it to your trace store. `lastFailure` is a trap: `lib/checker/feedback.ts` appends a "Found: …" clause of up to `MAX_FOUND_LENGTH` (220) characters describing what the learner's run produced, which can echo their own string values. The privacy page (`app/privacy/page.tsx`) says code is not sent to Hoist's server unless the learner is signed in, and then only to save it. Your traces must keep that true.

**What Hoist has today.** No provider ships, so there is no real traffic, and `package.json` has no tracing library. `components/workspace/HintPanel.tsx` awaits `provider.suggestHint(context())` inside `try`/`finally` with no `catch`. The correlation precedent is `newRunId` in `lib/checker/request.ts`, which makes ids such as `check-3-1a2b3c4d` for each check run.

## Constraints

- A scratch project: TypeScript in strict mode, Vitest, and your Exercise 37 code, or a stand-in with the same stages and failure kinds.
- A minimal in-memory tracer you write (step 1), or an OpenTelemetry-style library whose calls you take from its own documentation.
- Every span attribute appears in one table with its span, a reason and a privacy class. An attribute missing from the table fails a test.
- Content capture is off by default. Prompt, reply, file, instruction and failure text never appear as an attribute, a log field or an exception message on a span.
- The fake model controls latency, input, output and cache token counts, stop reasons and failure modes, on a virtual clock with seeded randomness. A simulated day of 5,000 requests runs in under 10 seconds.
- A real model is optional. Its key comes from an environment variable, `.env` is ignored, and it never runs inside `vitest run`.

## Steps

1. **Design the span tree for one hint request.** Draw it before writing code. Change this starting shape if you can defend the change.

   ```text
   hint.request                 root: one per click
   ├─ hint.context.build        prompt version, input summary
   ├─ model.call   attempt=1    model, tokens, stop reason
   ├─ hint.parse   attempt=1    parse kind
   ├─ hint.check   attempt=1    check outcome
   ├─ model.call   attempt=2    only after a retryable failure
   ├─ hint.parse   attempt=2
   ├─ hint.check   attempt=2
   └─ hint.fallback             only when no checked hint came back
   ```

   *Illustrative sketch, not code from the repository.*

   ```ts
   export type AttrValue = string | number | boolean;
   export interface SpanRecord {
     traceId: string; spanId: string; parentId?: string; name: string;
     startMs: number; endMs?: number; attrs: Record<string, AttrValue>;
   }

   export function createTracer(clock: () => number, newId: () => string) {
     const finished: SpanRecord[] = [];
     function start(name: string, traceId: string, parentId?: string) {
       const rec: SpanRecord = { traceId, spanId: newId(), parentId, name, startMs: clock(), attrs: {} };
       return {
         id: rec.spanId,
         set(key: string, value: AttrValue) { rec.attrs[key] = value; },
         end() { rec.endMs = clock(); finished.push(rec); },
       };
     }
     return { start, exported: () => finished.slice() };
   }
   ```

   A **privacy class** says what kind of data a value is: `config` (set by your team), `content-id` (an id from Hoist's authored content), `measure` (a number, boolean or fixed enum value), `linkable` (an id or keyed hash that can join records, so it needs a retention limit) or `forbidden`.

   | Attribute | Span | Reason | Privacy class |
   |---|---|---|---|
   | `hint.request_id` | all, as the trace id | Joins the click, every attempt and a learner's report | linkable |
   | `item.kind`, `item.id` | `hint.request` | Splits every metric by exercise or task | content-id |
   | `prompt.version` | `hint.context.build`, `model.call` | Turns "worse since Tuesday" into "v4 shipped Tuesday" | config |
   | `ctx.file_count`, `ctx.file_chars`, `ctx.hints_shown`, `ctx.has_failure` | `hint.context.build` | Explains most token and latency outliers | measure |
   | `ctx.files_hmac` | `hint.context.build` | Confirms a reconstructed input; a keyed hash cannot be read back | linkable |
   | `model.requested`, `model.served` | `model.call` | Catches a moved alias or a fallback model | config |
   | `attempt.number` | `model.call`, `hint.parse`, `hint.check` | Retries multiply cost and waiting | measure |
   | `tokens.input`, `tokens.output`, `tokens.cache_read`, `tokens.cache_write` | `model.call` | Cost, cache health, output-length drift | measure |
   | `stop.reason` | `model.call` | Complete, cut off or refused | measure |
   | `vendor.request_id` | `model.call` | The only id the vendor's support team can look up | linkable |
   | `parse.kind`, `check.outcome` | `hint.parse`, `hint.check` | Failure rate per kind, from Exercise 37's union | measure |
   | `outcome`, `fallback.reason` | `hint.request`, `hint.fallback` | What the learner got, and why | measure |
   | `price_table.version` | `model.call` | Recompute cost when prices change | config |
   | files, instruction, `lastFailure`, hint, prompt, reply, user id, email, IP address | none | Learner content or identity | forbidden |

   Latency is the span's own duration. Normalise vendor fields in one adapter. On the Claude API, for example, the response's `usage` object reports `input_tokens`, `output_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, and `stop_reason` takes values such as `end_turn`, `max_tokens` and `refusal`. There, `input_tokens` counts only the uncached part; the whole prompt is the sum of the three input fields. Check current documentation before relying on these names ([Building with the Claude API and the Agent SDK](../10-ai-engineering/17-building-with-the-claude-api-and-agent-sdk.md)).

2. **Derive metrics from the spans**, not from separate counters, so a trace and a dashboard can never disagree.

   - **Latency p50 and p95** of `hint.request` (what the learner waits) and of `model.call`, split by `model.served` and `prompt.version`.
   - **Cost per completed hint**, over every attempt, failed ones included, with prices from a versioned table you look up on the day:

     ```text
     cost = Σ over attempts ( tokens.input       × price_in
                            + tokens.cache_write × price_cache_write
                            + tokens.cache_read  × price_cache_read
                            + tokens.output      × price_out )
     ```

     The completed hint is the unit because a retry storm makes each call look normal while each hint costs more.
   - **Validation failure rate per kind**: parse and check spans with that kind, divided by `model.call` spans.
   - **Fallback rate**: requests with `outcome = fallback`, divided by all requests. Report `none` (every authored hint already shown) separately; it is not a failure.
   - **Cache hit ratio**, weighted by tokens: `Σ cache_read ÷ Σ (input + cache_write + cache_read)`.

   **Estimate the trace volume.** Assume 5,000 hint requests a day (the planning figure in [Observability and tracing for model-backed features](../10-ai-engineering/09-observability-for-model-features.md)) and 1.2 attempts per request. Spans per request: 2 (root and context) + 3 × 1.2 (call, parse, check) + about 0.05 (fallback) ≈ 5.7. At about 300 bytes per span, a trace is about 1.7 KB, a day 5,000 × 1.7 KB ≈ 8.5 MB, and 14 days about 120 MB. Sampling would cost the rare paths: a kind seen on 0.2% of requests appears 5,000 × 0.002 = 10 times a day, once a day at 10% sampling. For Hoist I would keep every trace for 14 days and derived metrics for 28, giving up a little storage. At 100 times the volume, switch to tail sampling that keeps every fallback and slow trace ([Observability at scale](../08-system-design/22-observability-at-scale.md)).

3. **Carry one correlation id from the click.** `HintPanel` calls `provider.suggestHint(context())`, so the provider creates the id with `crypto.randomUUID()`, sends it to your server stand-in in a header, and the server uses it as the trace id for every span. Store the vendor's request id on each `model.call` span beside it, never instead of it. Add a "report this hint" line to the panel (it has none today) and show a short form of the id in it, so a report leads straight to the trace. Write a test that runs a request whose second attempt succeeds and asserts that all eight spans share one trace id and form one tree.

4. **Write three alerts on symptoms a learner would feel**, using the [burn-rate alerts](../08-system-design/10-capacity-cost-and-slos.md#burn-rate-alerts) from the capacity chapter: a 28-day window, a page at burn rate 13.4 over one hour confirmed by the last five minutes, a ticket at 0.93 over three days. The objectives are illustrative choices.

   | Alert | What the learner feels | SLI and objective | Page threshold (1 hour) | Why this design |
   |---|---|---|---|---|
   | Slow hints | They clicked and waited | Requests answered, by any source, within 5 s; 98% | 13.4 × 2% = 26.8% slow | Total wait, not model latency, because retries are part of the wait |
   | Generic hints | An authored hint, not one about their code | Requests ending with a model hint, `none` excluded; 95% | 13.4 × 5% = 67% fallback | The learner still gets help, so page only on a collapse; a 6-hour rule at 5.6 × 5% = 28% opens a ticket |
   | Nothing happened | The button did nothing | Clicks ending with any text or a "nothing to add" message; 99.9% | 13.4 × 0.1% = 1.34%, and at least 3 distinct requests | Measured in the browser, because a thrown provider error never reaches your server |

   Give every page the [minimum-count guard](../08-system-design/22-observability-at-scale.md#low-traffic): a quiet hour may hold 50 clicks, and one button that does nothing is 2% of them, above the 1.34% line. Follow [alert hygiene](../05-delivery/08-operating-what-you-ship.md#alert-hygiene) and write each page's first runbook step beside it. Cost is not here because no learner feels it; keep the model observability chapter's cost guards (tokens per completed request, cached share, a daily cap) alongside.

5. **Inject five faults and time the detection.** Make signals come from mechanisms. For the cache, the fake hashes each prompt's stable prefix: a prefix seen in the last five minutes reports its tokens as `cache_read`, otherwise as `cache_write`. Simulate a day, turn each fault on at a known virtual time, and record when each signal crossed its line.

   | Fault | How the fake causes it | Signal that should catch it | Expected detection |
   |---|---|---|---|
   | Slow provider | Every call takes 6 s or more (median was 1.5 s) | Slow-hints page | About 16 minutes |
   | Retry storm | A bug ignores `maxAttempts` and retries each failure five times | Attempts and tokens per completed request; slow hints late, if at all | Cost guard, within an hour |
   | Cache broken by a timestamp | The prompt builder puts the current time in the prefix | Cache hit ratio falls to zero; no symptom alert fires | Cached-share guard, within an hour |
   | Prompt doubles output | `prompt.version` 5 makes replies 150 → 300 tokens | Output tokens by version; more cut-off stops; p95 rises | At once, on a chart split by version |
   | Schema change fails every reply | The fake adds a field, so `strictObject` rejects every reply | `wrong_shape` at 100%; generic-hints page | About 40 minutes |

   Predict before you run. Slow provider, with 1% slow before and 100% after: after `t` minutes the hour's slow share is `(t + (60 − t) × 0.01) ÷ 60`, which reaches 0.268 when `0.99t = 16.08 − 0.6`, so `t ≈ 15.6`. Schema change, with a 4% baseline fallback rate: `(t + (60 − t) × 0.04) ÷ 60 ≥ 0.67` gives `0.96t ≥ 37.8`, so `t ≈ 39.4`. If 40 minutes of generic hints is too long, add a rule on `wrong_shape` alone; 100% of one kind is never noise. For each fault, record which signal moved first and which showed nothing. The retry storm and cache break show why cost guards sit beside symptom alerts.

6. **Write the redaction test.** Put a canary such as `CANARY_q7f3` in a learner file, `lastFailure`, a shown hint and the instruction. Script the fake to echo it in a reply, and to send one invalid JSON reply containing it. Run the drill, `JSON.stringify` every exported span and log line, and assert the canary appears nowhere. A second test fails on any attribute key missing from your table. Make both fail first by adding `files` as an attribute.

   The invalid JSON reply catches a real leak. Current JavaScript engines can quote part of the failing text in a `JSON.parse` error message, and Exercise 37's `not_json` result keeps `String(e)` as its `detail`. A tracer that records exception messages would carry learner code into the trace. Record the kind, never the detail.

   Then write a **content capture policy** in your README, under 200 words: off by default; a redacted sample kept only when a learner attaches a hint to a report with consent, or opts in to a sample at a stated rate; what redaction removes; samples stored apart from traces, with fewer readers and every read logged; and a lifetime such as 30 days, enforced by a deletion job that account deletion also reaches. [Keeping transcripts](../10-ai-engineering/09-observability-for-model-features.md#keeping-transcripts) and [Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md) give the reasoning.

## Acceptance criteria

- [ ] The span tree is drawn, and every attribute in code appears in the table with a span, reason and privacy class.
- [ ] All five metrics come from exported spans; cost per completed hint includes failed attempts and a price table version.
- [ ] A test shows a two-attempt request as one tree under one trace id, with the vendor request id on each model call.
- [ ] Three alerts have an SLI, objective, burn-rate thresholds, a minimum-count guard and a first runbook step.
- [ ] The fake runs a day of 5,000 requests on a virtual clock in under 10 seconds.
- [ ] All five faults are injected, with predicted and measured detection times side by side.
- [ ] The redaction test passes with canaries in every field and in replies, and fails when a forbidden attribute is added.
- [ ] The README holds the capture policy, with consent, redaction, storage, access and enforced retention.

## Stretch goals

- Stream the fake's reply, add time to first token, and decide whether the slow-hints SLI should use it.
- Add a sixth fault that none of your signals catches, then the signal that would.
- Feed rejected-reply traces, as kinds and ids only, into the eval set from [Exercise 38](38-eval-suite-for-error-explanations.md), and list what an eval needs that a trace cannot give.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Span design | One span per request, or attributes added ad hoc | Tree with attempts, parse, check and fallback | Every attribute justified in the table; vendor fields normalised in one adapter; latency from span duration |
| Privacy | Content or identities in spans or logs | Forbidden fields left out by hand | Allowlist enforced by test; canaries in every field and reply; exception messages handled; capture policy with enforced retention |
| Metric usefulness | Raw counts only | All five metrics computed | Derived from spans; cost per completed hint; token-weighted cache ratio; charts split by prompt version and model |
| Alert quality | Alerts on causes, or none | Three symptom alerts with thresholds | Burn-rate arithmetic shown; minimum-count guards; actionable runbook steps; cost guards kept apart from pages |
| Fault drills | No faults injected | Five faults run | Predicted and measured times compared; each miss explained; a faster rule added where the gap mattered |

## Reflection questions

1. Which fault did no symptom alert catch? Was that a gap or the right design, and who would have noticed first?
2. How long should a hint request id live, and what could someone learn by joining it with another store?
3. Where predicted and measured detection times differed, what did your model of the fault leave out?
4. A product manager asks to keep every prompt "just for a month". Answer using your capture policy and volume estimate.

Back to the [practice set](README.md). Next in Level 5: [Exercise 41: Build and evaluate a RAG answerer over this handbook](41-rag-answerer-over-the-handbook.md). Back to the [Hoist engineering handbook](../README.md).
