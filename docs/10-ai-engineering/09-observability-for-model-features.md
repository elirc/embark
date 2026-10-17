# Observability and tracing for model-backed features

> **Reading time:** 18 minutes
> **Prerequisites:** [Agent reliability](07-agent-reliability.md), [Observability for frontend engineers](../04-systems/06-observability.md)
> **Summary:** What to record for every model call and tool step, how to trace a request through prompts, retrieval and tools, which dashboards and alerts matter, and how to do it without logging what you must not keep.

A normal endpoint that breaks usually tells you. It throws, returns a 500, or times out, and your error tracking counts it. A feature built on a language model mostly breaks in a different way. It returns a well-formed, polite, confident answer that is worse than last week's answer. No exception. No status code. The request log says `200` and a duration, and the learner who got a misleading hint closes the tab.

Model-backed features also cost money per call and have a long, slow latency tail, and both can change without any deploy on your side. So they need their own signals on top of the ones in [Observability for frontend engineers](../04-systems/06-observability.md), which covers logs, metrics, traces, correlation ids and service level objectives; this chapter assumes them. The difficulty is that the most useful thing to record, the full text that went in and came out, is also the thing you are least allowed to keep. Most of this chapter is about getting the first without the second.

Hoist has no model-backed feature today. It has a slot for one: the `AssistantProvider` interface in `lib/workspace/assistant.ts`, which the hint panel calls when a provider other than the no-op is registered. The examples here assume a hosted hint provider has been plugged into that slot, as sketched in [Prompt design as engineering](02-prompt-design-as-engineering.md).

## What is different

Here are the five properties that make a model call harder to observe than an ordinary function call.

**Inputs are prose.** An ordinary endpoint takes typed fields: an id, a count, a date. A model call takes a long block of text assembled from instructions, content and user data. You cannot put that text in a metric label, and you often may not put it in a log. You need a way to describe the input without copying it.

**Outputs vary.** The same input can give different outputs ([How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains why). So "it worked when I tried it" proves little, and one bad output does not tell you how often bad outputs happen. You need rates, not anecdotes.

**Each call has a price.** You pay per token, in and out. A bug that doubles the size of the prompt doubles the bill and does not raise an error. Cost is an operational signal here, not a finance report.

**Latency has a long tail.** Response time depends on how much the model writes and on load at the vendor, so the slowest few percent of calls can take many times longer than the median. If you stream the response, there are two latencies that matter: time until the first words appear and time until the answer is complete.

**The vendor can change things.** A model behind an alias can be updated. Rate limits, safety filters and default settings can change. Your code is identical before and after, so your deploy log will not explain the change. Only your own records will.

| Property | Ordinary endpoint | Model-backed endpoint |
|---|---|---|
| How failure shows up | Exception, error status, timeout | Usually a worse answer with a success status |
| Input you can log | Typed fields, mostly safe | Long prose that may contain user data |
| Same input, same output? | Yes | Not reliably |
| Cost per request | Roughly flat, paid in servers | Varies with tokens; paid per call |
| Latency shape | Mostly tight | Long tail; two numbers when streaming |
| Changes without your deploy | Rarely | Model updates, filters, limits |

## The call record

A **call record** is one structured log entry per model call, written by your code after the call finishes or fails. It is the model-call version of the request log line from the systems chapter, with more fields. Every other signal in this chapter is computed from these records, so getting the fields right matters more than any dashboard.

| Field | Example | Why you need it |
|---|---|---|
| `callId` | `mc_4be1` | Identifies this one call; the key for replay and for linking a learner's report |
| `traceId`, `parentSpanId` | `t_91c`, `s_02` | Places the call inside the request that caused it (see Traces) |
| `feature` | `hint` | Groups records by product feature, so one feature's spike does not hide in a total |
| `contentVersion` | the deployed commit | Lets you reload the exact task text and authored hints for `itemId` later, instead of storing them |
| `promptId`, `promptVersion` | `hint`, `3` | Tells you which instructions produced the output; turns "it got worse on Tuesday" into "v4 shipped on Tuesday" |
| `modelRequested`, `modelServed` | as configured, as reported in the response | Catches a vendor-side change, an alias moving, or a fallback model taking over |
| `inputTokens`, `outputTokens` | `3,040`, `142` | Cost, latency and context-budget problems all start here |
| `cachedInputTokens` | `2,100` | Shows whether prompt caching is working; a drop to zero means something in the stable prefix changed |
| `latencyMs` | `1,910` | Total time for the call, measured by your code |
| `timeToFirstTokenMs` | `640` | When streaming, the delay the learner actually feels before anything appears |
| `stopReason` | `finished`, `length`, `tool`, `declined` | Distinguishes a complete answer from a cut-off one or a refusal |
| `toolCalls` | `[{ name: "runChecks", ok: true }]` | Which tools the model asked for and whether they succeeded; names and outcomes, not arguments |
| `validation` | `pass` or `fail:too_long` | Whether the output passed your schema and semantic checks, with a stable reason id |
| `attempt`, `retryOf` | `2`, `mc_4be0` | Shows retries, which multiply cost and latency without the user seeing why |
| `costEstimate`, `priceTableVersion` | `0.0031`, `2026-10` | Your estimate from token counts and a price table you keep in config, so old records can be recomputed |
| `outcome` | `shown`, `no_hint`, `fallback`, `error` | What the user finally got, as a stable id |
| `cohort` | `{ plan: "free", track: "first-steps" }` | Lets you compare groups without storing who the user is |
| Content fields | none by default | Raw prompt and output text are not part of the record; see "Keeping transcripts" |

The token counts, stop reason and served model come straight from the vendor's response; your own code fills in the rest. Vendors name these fields differently. On the Claude API, for example, the response's `usage` object reports `input_tokens`, `output_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, where `input_tokens` counts only the uncached part, so total input is the sum of the three; the `stop_reason` field takes values such as `end_turn`, `max_tokens`, `tool_use` and `refusal`; and each response carries a request id that the vendor's support team can look up. Map these to your own generic names once, in one module, so the rest of your system does not depend on one vendor's spelling. [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md) covers that platform in detail. Store the vendor's request id in the record as well; when you need to ask the vendor about a strange response, it is the only id they can use.

**Cost is an estimate, and it must say so.** You compute it from token counts multiplied by per-token prices that you copy into configuration. Prices change, cached tokens are billed differently from uncached ones, and some vendors charge differently for different speeds or regions. Record the price table version next to the number. Then, when the vendor's invoice disagrees with your dashboard, you can find out whether the prices or the counts were wrong. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) turns these numbers into cost per learner.

**Outcomes need stable ids.** Hoist already has the precedent. `ErrorExplanation` in `lib/checker/explain-error.ts` has an `id` field documented as the "stable id of the pattern that matched (for tests and analytics)". There are 44 patterns with ids such as `not-defined` and `const-reassign`, and the fallback explanation uses the id `generic`. You can count `generic` to see how often no written explanation fitted, without logging the error text. Give model outcomes and validation failures the same treatment: a short, fixed list of ids in one module, never free text written at each call site.

### Describing the input without copying it

The input to a hint call is exactly the `AssistantContext` from `lib/workspace/assistant.ts`, whose own comment says that learner code "never leaves the browser unless a provider chooses to send it". A model-backed provider does choose to send it, so its records must not become a second, quieter copy.

- `kind` and `itemId` are content identifiers, such as a qualified `<project>/<task>` id. They come from Hoist's own content, not from the learner. Record them as they are.
- `instruction` is authored task text. It is not personal, but it is long and you can look it up from `itemId` and the content version. Record its length, not the text.
- `files` is the learner's code. It can contain names, comments and anything else people type. Record the number of files, their total size and a keyed hash of the contents. Never the contents.
- `lastFailure` looks harmless, but it is not. `withFound` in `lib/checker/feedback.ts` builds every check message as the authored message plus a "Found: …" clause describing what the learner's run produced, up to `MAX_FOUND_LENGTH` (220) characters. That clause can echo a learner's string values. Record whether a failure was present and its length, or better, the id of the failing check.
- `hintsShown` holds authored hint text. Record the count.

*Illustrative sketch. `lib/assistant/record.ts` does not exist; `keyedHash` stands for an HMAC with a server-side secret.*

```ts
import type { AssistantContext } from "@/lib/workspace/assistant";

export interface HintInputSummary {
  kind: "task" | "exercise";
  itemId: string;
  instructionChars: number;
  fileCount: number;
  fileChars: number;
  filesHash: string; // keyed hash: lets you check a reconstruction, cannot be read back
  hasLastFailure: boolean;
  lastFailureChars: number;
  hintsShownCount: number;
}

export function summarizeInput(ctx: AssistantContext, keyedHash: (s: string) => string): HintInputSummary {
  const names = Object.keys(ctx.files).sort();
  const fileChars = names.reduce((n, name) => n + ctx.files[name]!.length, 0);
  return {
    kind: ctx.kind,
    itemId: ctx.itemId,
    instructionChars: ctx.instruction.length,
    fileCount: names.length,
    fileChars,
    filesHash: keyedHash(names.map((n) => `${n}\u0000${ctx.files[n]}`).join("\u0001")),
    hasLastFailure: ctx.lastFailure !== undefined,
    lastFailureChars: ctx.lastFailure?.length ?? 0,
    hintsShownCount: ctx.hintsShown.length,
  };
}
```

Every field is a number, a boolean, an enum value or an id from Hoist's own content. The sizes explain most cost and latency problems. The hash lets you check later whether a reconstructed input matches the original. A plain hash of a short file can be reversed by guessing likely contents, so the sketch uses a keyed hash whose secret stays on the server.

### A worked estimate: records versus transcripts

How much does it cost to keep records, and how much more to keep full text? Hoist has no usage data for a feature that does not exist, so these are assumptions to replace with real numbers.

- 5,000 hint requests a day.
- A call record serialized as JSON: about 600 bytes.
- A full transcript (prompt plus output): chapter 02 estimates the hint prompt at about 2,400 input tokens; allow for longer learner files and assume 3,000. At roughly 4 characters per token for English text and code, that is about 12,000 characters. Add a short output and some structure, and call it 13 KB.

| | Per call | Per day (× 5,000) | Kept 90 days |
|---|---|---|---|
| Call record | 600 B | 3 MB | 270 MB |
| Full transcript | 13 KB | 65 MB | about 5.9 GB |

Transcripts are about 22 times larger (13,000 ÷ 600). Storage at this size is cheap either way, so storage is not the real argument. Risk is: 5,000 copies of learners' code every day, in a log store with weaker access control than your main database, and a deletion request that now has to reach it. The records answer almost every operational question (is it slow, is it expensive, is it failing, which prompt version, which model). For the questions that need text, a small consented sample is enough. If 10 percent of learners opt in and you sample 10 percent of their calls, you keep 1 percent: 50 transcripts a day, about 0.65 MB, which you can afford to protect properly.

## Traces

A single hint request is a small pipeline: build the prompt, maybe fetch a lesson section, call the model, validate, maybe retry, maybe fall back. A **trace** connects those steps under one id.

Use one **span** (a timed step with a parent) for each of these:

- the whole user-facing request;
- building the prompt, with prompt id and version;
- each retrieval step, with the number of results and their ids ([Retrieval-augmented generation](04-retrieval-augmented-generation.md) explains what is being retrieved);
- each model call, which is where the call record lives;
- each tool execution, with the tool name, outcome and duration;
- output validation, with the result id;
- any fallback taken.

*Illustrative sketch of one trace, as a viewer might show it. The numbers are made up.*

```text
hint.request              trace t_91c   outcome=shown      2,610 ms
├─ prompt.build           hint v3                              3 ms
├─ model.call             attempt 1     stop=finished      1,910 ms  ttft 640 ms
├─ output.validate        fail:too_long                        2 ms
├─ model.call             attempt 2     stop=finished        690 ms  ttft 410 ms
└─ output.validate        pass                                 1 ms
```

This trace shows something no single log line does. The learner waited 2.6 seconds, and a quarter of that was a retry caused by an output that broke a length rule. If this pattern is common, the fix is in the prompt or the validator, not in the vendor's speed. Agents make traces even more necessary, because the number of steps is not known in advance; [Agent reliability](07-agent-reliability.md) covers recording every step of a loop.

### Correlation across the browser, the server and the vendor

The correlation id section of the systems chapter describes two ids Hoist would use: a run id for each sandbox run and a request id for each API request. Hoist already generates the first. `newRunId` in `lib/checker/request.ts` produces ids like `check-3-1a2b3c4d`, and the sandbox message schemas in `lib/runner/types.ts` carry a `runId` on every message.

A model-backed hint crosses three places, so it needs the same idea stretched one step further.

1. **The browser** creates a hint request id when the learner presses the button. `HintPanel` in `components/workspace/HintPanel.tsx` calls `provider.suggestHint(context())`, so the provider is the natural place to create it.
2. **Your server** receives the request with that id in a header, uses it as the trace id, and writes every span and call record under it. A hosted provider has to go through your server, because the vendor credential must never reach the browser.
3. **The vendor** returns its own request id. Store it on the model call span. It does not replace your id; it lets you join your record to theirs.

A learner's report can carry the hint request id, which leads to the trace, the call records, the prompt version, the model and the vendor's request id.

For a single Hoist server, call records with a trace id and a parent span id are enough to rebuild the tree with one query; a tracing standard such as OpenTelemetry pays off once there are several services. Either way, the privacy rules below apply to every span attribute, not only to log lines.

## Quality signals

Because bad answers do not throw, you need signals that stand in for "the answer was good". None of them is perfect, so watch several.

**Validation failure rate.** The share of calls whose output failed your schema or semantic checks, grouped by reason id. [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) describes those checks. This is your most reliable signal because your own code computes it on every call. A jump after a prompt change or on a particular day points straight at a cause.

**Refusal rate.** The share of calls where the model declined. For a coding hint feature this should be close to zero. A rise usually means a change in the vendor's filters or a prompt change that made innocent requests look suspicious. Group it by `itemId`: one task with a high refusal rate may have instructions that trip a filter.

**Fallback rate.** The share of requests where the user got the deterministic answer instead of the model's. Hoist would have a good fallback: the three authored hints and `explainError` never depend on a model. A rising fallback rate is quiet, because the learner still sees something sensible, which is exactly why you must count it.

**Explicit feedback.** A "helpful / not helpful" control on the hint. It is a weak signal and you should treat it as one. Few people press it, the ones who do are not typical, and people tend to rate tone and length rather than correctness. Use it to find examples worth looking at, not as a score.

**Behavioural follow-up.** What the learner did next is often more honest than what they said. Did the next check run pass within ten minutes? Did they reveal the solution soon after? Hoist already records reveals: `Reveal` in `lib/progress/types.ts` holds only `itemType`, `itemId` and `revealedAt`, validated by `RevealSchema` in `lib/progress/sync-schema.ts`. That is the kind of event to keep: ids and a time, no content. Hint use itself is not recorded today (the header comment in `lib/progress/achievements.ts` says so), so adding a hint event is a change to the privacy page.

**Sampled online evals.** An **online eval** is a grader run against real production outputs, rather than a fixed test set. Some graders need only the record or features you compute at call time and then discard the text: "does the hint contain a code block?", "does it mention an identifier that is not in the learner's files?". Store the boolean, not the hint. Graders that need to read the text run only on the consented sample. How to design graders, and how to read their noisy numbers, is the subject of [Evals](08-evals.md).

| Signal | Computed from | Strength | Main weakness |
|---|---|---|---|
| Validation failure rate | Every call, by your code | Strong | Only catches what your checks look for |
| Refusal rate | Stop reason on every call | Strong for its narrow question | Says nothing about answers that were given |
| Fallback rate | Outcome id on every request | Strong | Hides problems from users, so easy to ignore |
| Explicit feedback | The few who press the button | Weak | Biased sample; rates tone over correctness |
| Behavioural follow-up | Progress events after the hint | Medium | Many other causes affect what learners do next |
| Online eval on derived features | Every call, text discarded | Medium | Limited to checks that need no stored text |
| Online eval on transcripts | Consented sample only | Strong per item | Small sample; consent skews who is in it |

## Dashboards and alerts

The systems chapter's rule still holds: alert on symptoms that users feel, and put causes on dashboards. For a model-backed feature, the symptoms are a little different.

**What a learner feels.** They pressed "Ask the assistant" and either got a useful hint quickly, waited too long, got nothing, or got something wrong. The first three you can measure on every request:

- the share of hint requests that end with outcome `shown` (not `error`, not `fallback`);
- the 95th percentile of time to first token, or of total time if you do not stream;
- the validation failure rate and the refusal rate, by reason id.

The fourth, "something wrong", you can only estimate from the quality signals above. That is why the validation and fallback rates belong on the main dashboard, not on a page nobody opens.

**What helps you diagnose.** Token counts in and out per call, the cached share of input tokens, retries per request, latency split by model served, and every chart split by `promptVersion` and `modelServed`. When a symptom chart moves, the split by version is the first thing to check.

### Cost anomaly alerts

Cost is the one cause you should alert on directly, because the consequence is certain (a bill) and it can grow fast with no visible symptom.

A worked example with the earlier assumptions. 5,000 hint requests a day at about 3,000 input and 150 output tokens each is about 15.75 million tokens a day, or roughly 656,000 tokens an hour on average. Now imagine three bugs:

- **A retry loop** that, after a validation failure, always makes five more calls instead of stopping at the first good one. If 20 percent of first attempts fail, calls per request go from about 1.2 (0.8 × 1 + 0.2 × 2) to 2.0 (0.8 × 1 + 0.2 × 6), and token use rises by about two thirds (2.0 ÷ 1.2 ≈ 1.67).
- **A clipping bug** that sends whole files instead of clipping them at the 6,000 characters used in chapter 02's sketch. A learner with a 60,000-character data file sends 54,000 extra characters, about 13,500 extra tokens per call, which takes the call to more than five times the normal input.
- **A cache break**: someone adds the current time to the stable instructions. Token counts stay the same, but the cached share falls to zero, and the cost per call rises because cached tokens are cheaper.

None of these throws an error. A useful set of cost alerts catches all three:

1. **Tokens per completed request**, not per call, above 1.5 times its seven-day median for an hour. This catches retry loops and context growth. Per completed request is the right unit, because a retry loop makes each call look normal.
2. **Cached share of input tokens** below half its seven-day median for an hour. This catches cache breaks.
3. **A hard daily spending cap** in your own code, set well above normal use. When the estimated spend for the day crosses it, the provider stops calling the model and returns the fallback, and someone is paged. This turns a runaway bill into a degraded feature, which is a much better failure. A vendor's account-wide spending limit is a useful backstop, but it does not know which feature caused the spend.

## Keeping transcripts

Sometimes you do need the text. A grader needs to read hints, an engineer needs to see why one answer went wrong, and an eval set needs real examples. Keep transcripts on purpose, under rules you can state in one paragraph on the privacy page.

**Consent.** Hoist's privacy page (`app/privacy/page.tsx`) tells learners that guest code "is not sent to Hoist's server" and that signed-in code is sent "only to save it to your account". A model feature changes the first promise and keeping transcripts changes the second. The feature itself should be opt-in, which `lib/workspace/assistant.ts` already expects ("for example from a settings toggle"). Keeping transcripts for review is a second, separate choice. The systems chapter makes the same split between operational signals, which you need to run the service, and analytics, which you do not. Transcripts belong with analytics.

**Sampling.** Decide the rate in advance and record it, so later analysis can correct for it. Sample by request, not by learner, so one heavy user does not fill the sample. Always keep transcripts that a learner explicitly attached to a report, since they asked you to look.

**Redaction.** Remove what you do not need before writing anything. For Hoist, that means anything shaped like an email address, a long random token or a key, and any learner file the investigation does not need. Redaction is a filter, so it fails open: it removes the patterns you thought of. Treat it as a second defence after consent and sampling, never as the reason it is safe to keep everything.

**Retention.** Give transcripts a short, fixed lifetime, such as 30 days, enforced by a job that deletes them, not by a policy document. Make sure an account deletion reaches the transcript store too; a store you forget is the one that leaks. Keep call records longer, since they contain no content.

**Access.** Fewer people should be able to read transcripts than can read call records. Log each read.

What the vendor does with the text you send is a separate question with its own answers: retention terms, training terms, regions, and rules for younger users. [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) covers those.

## Debugging one bad answer

A learner presses "report this hint" and writes "it told me to use a function that doesn't exist". Here is how the records turn that into a fix.

**1. Find the request.** The report carries the hint request id. It leads to one trace and, inside it, one or two call records.

**2. Read the record before guessing.** Check the obvious things first. Was the output validated and did it pass? Which prompt version and which model served it? How big was the input, and was the stop reason "finished" or "length"? A reply cut off by the length limit, or a model you did not expect, explains many reports in under a minute.

**3. Rebuild the input.** The record gives you `itemId` and the content version, so you can reload the task text and the authored hints exactly. The learner's files are the hard part, because you did not keep them. If the learner attached their code to the report with consent, use that. If they are signed in, their saved code on the server may still match. Either way, compute the keyed hash of what you reconstructed and compare it with `filesHash` in the record. A match means you are debugging the real input. A mismatch means you are debugging a guess, and you should say so in the bug report.

**4. Replay with everything pinned.** Run the same prompt builder at the recorded `promptVersion`, against the recorded `modelServed`, with the same settings. This is why [Prompt design as engineering](02-prompt-design-as-engineering.md) insists the builder is pure: same context in, same prompt text out. If the builder read the clock or a random value, you could not rebuild the prompt exactly.

**5. Replay more than once.** One good replay proves nothing, because outputs vary. Run it ten times and count. Ten bad answers out of ten means a systematic failure: fix the prompt and ship a new version with a changelog entry. One in ten means a tail case, and the question becomes whether validation could catch it. Here, a check that every identifier in the hint exists in the learner's files or in the language would turn a silent bad answer into a validation failure and a fallback.

**6. Keep the case.** Add the reconstructed input, with consent, to the eval set so the next prompt version is tested against it. [Evals](08-evals.md) covers how. Rolling the fixed prompt out safely, with a canary and a way back, is in [Model operations for app teams](19-model-operations-for-app-teams.md).

## What I would choose for Hoist

If Hoist turns on a hosted hint provider, I would ship it with this, in the same pull request:

- **A call record per model call** with the fields in the table above, written by a single module, with `summarizeInput` as the only route from `AssistantContext` into a log. No content fields at all in the first version.
- **A trace id created in the browser** and carried to the server, with spans for prompt build, model call, validation and fallback, stored as structured records in a file separate from the main SQLite database, as the systems chapter recommends for telemetry.
- **Four alerts**: the share of hint requests ending in `shown` below its objective, 95th percentile time to first token above its objective, tokens per completed request above 1.5 times the weekly median, and the daily spending cap.
- **No transcripts at launch**, except those a learner attaches to a report. Add a consented sample only when an online grader actually needs text.

**Why:** the records answer the operational questions on day one, and an opt-in, new feature gets few reports. **What it gives up:** unreported bad answers go unseen, partly covered by validation and fallback rates. **When I would change it:** when the eval suite needs fresh real examples faster than reports provide them, I would add the 1 percent consented sample with 30-day retention.

## Key takeaways

- Model-backed features fail quietly, cost money per call, have slow tails and change without your deploy, so they need signals on top of ordinary observability.
- Write one call record per model call: prompt id and version, model requested and served, token counts including cached tokens, latency and time to first token, stop reason, tool outcomes, validation result, retries, cost estimate with its price table version, outcome id and cohort.
- Describe inputs with ids, sizes and keyed hashes, never contents; in Hoist that means `AssistantContext` becomes counts and a hash, and even `lastFailure` is withheld because its "Found:" clause can echo learner values.
- Trace each request across browser, server and vendor with one id, a span per prompt build, retrieval, model call, tool and validation, and the vendor's request id stored alongside.
- Watch validation, refusal and fallback rates as your main quality signals, alert on symptoms and on cost per completed request, and keep transcripts only with consent, by sample, redacted and with a short enforced lifetime.

## Try it

Design the call record for the hint feature in Zod and prove it cannot hold learner code. Allow about 45 minutes, using TypeScript and Vitest (Hoist's test runner, `npm test`), in a scratch project or a branch.

1. Write `HintCallRecordSchema` with Zod. Use numbers, booleans and `z.enum` wherever you can. Where you must use a string (ids, prompt id, model id), constrain it with a length limit and a pattern such as lowercase letters, digits, `-`, `/` and `.`.
2. Write the redaction rule as a function, `toHintCallRecord(ctx: AssistantContext, call: CallFacts)`, that builds the record. The only way data from `ctx` may enter the record is through counts, the `itemId`, `kind` and a keyed hash. Write one sentence in a comment saying why `lastFailure` is reduced to a boolean and a length.
3. Write a test that builds an `AssistantContext` with a canary string such as `CANARY_7f3a` in a file, in `lastFailure` and in a hint, runs it through `toHintCallRecord`, serializes the result with `JSON.stringify`, and asserts the canary does not appear.
4. Write a second test that walks the schema and fails if any string field has no maximum length or no pattern. This is what stops the next engineer from adding `prompt: z.string()` in a hurry.
5. Add one field you think is missing from this chapter's table, and write two sentences on what question it answers.

For a longer version that wires these records into a full trace, see [Exercise 40: trace a model-backed feature](../07-practice/40-trace-a-model-backed-feature.md).

## Senior signals

- Before a model-backed feature ships, they list the questions they will need to answer about it in production and add the call record, trace and alerts in the same pull request as the feature.
- They review every new field in a model call record for privacy, ask "could this contain user text?", and replace content with ids, sizes or keyed hashes, updating the privacy page when a new signal ships.
- When a bad answer is reported, they rebuild the input from the record, replay it several times with the prompt and model pinned, and say whether the failure is systematic or a tail case before proposing a fix.

---

Next: [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md)
