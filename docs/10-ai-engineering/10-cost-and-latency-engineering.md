# Cost and latency engineering for model calls

> **Reading time:** 21 minutes
> **Prerequisites:** [How large language models work, for engineers](01-how-llms-work-for-engineers.md), [Observability and tracing for model-backed features](09-observability-for-model-features.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md)
> **Summary:** Work out what a model-backed feature costs per learner, then cut cost and waiting time with context budgets, caching, batching, streaming, precomputation and model routing, measured per completed task.

Teams often learn what a model feature costs from the first monthly bill, and how slow it is from the first complaint. Both numbers could have been known before anyone wrote code. A model call is billed by the token and takes time by the token, so if you can estimate the tokens, you can estimate the money and the wait.

This chapter makes one argument. The cost and speed of a model-backed feature are design outputs: you calculate them from a few inputs, the same way you calculate disk space or request rates. Once you can calculate them, the biggest wins are usually not clever tuning. They come from three moves: not calling the model at all, calling it with less, or calling it ahead of time, before anyone is waiting.

Hoist has no model in it today. `SPEC.md` (section 5.8) asks for an off-by-default `AssistantProvider` in `lib/workspace/assistant.ts`, which the hint panel would ask for an extra hint. That slot is the running example here: what would a live model hint cost, how long would a learner wait, and what cheaper designs exist? General cost modelling is in [Cost engineering](../08-system-design/24-cost-engineering.md). What to record about each call is in [Observability and tracing for model-backed features](09-observability-for-model-features.md). One vendor's concrete caching, batch and effort features are in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md); everything here is vendor-neutral, and no number in this chapter is a real price.

## The arithmetic

A **token** is the unit a model reads and writes, often a word or part of a word. Hosted model APIs bill input tokens (everything you send) and output tokens (everything the model writes) at separate rates, and output usually costs several times more per token than input. Start from that.

### Cost per call

Write the rates as symbols, so the formula outlives any price list:

```text
R_in   = price per input token
R_out  = price per output token
T_in   = input tokens in one call
T_out  = output tokens in one call

cost per call = T_in × R_in + T_out × R_out
```

You can measure `T_in` and `T_out` precisely; most APIs return both counts with every response, and many offer a token counter you can call before sending. The rates come from your vendor's current price page. Keep them in one configuration value, not scattered through spreadsheets, because they change.

### Cost per task

A user does not experience a call. They experience a **task**: "give me a hint", "explain this error". One task can take several calls:

- **Repairs.** If the output fails validation, you call again with the error attached ([Structured outputs and tool use](03-structured-outputs-and-tool-use.md) covers when to do this). A repair call is larger than the first, because it carries the rejected reply.
- **Tool turns.** If the model asks your code to run a tool, such as "fetch the lesson section", the result goes back in a second call that resends everything from the first.
- **Fallbacks.** Some tasks fail after all attempts and fall back to a non-model answer. Those calls cost money and deliver nothing from the model.

So the cost per task is the sum over the calls it makes, weighted by how often each call happens:

```text
cost per task = sum over call kinds of
                (probability the call happens × cost of that call)
```

### Cost per active learner per month

The number a business can act on is the cost per unit of use. [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) uses the **monthly active learner** (MAL), anyone who opened a lesson that month. For a model feature:

```text
cost per MAL = (share of MAL who use the feature)
             × (tasks per user per month)
             × (cost per task)
```

The averages hide the shape. A small share of learners will ask for help far more often than the rest, and their cost is what a budget has to survive.

### A worked estimate: a live hint in Hoist

Every number below is **hypothetical**. The rates are illustrative rates, not any vendor's price, invented for this chapter. For real numbers, read your vendor's current price list, and replace these rates before you rely on any result.

- Rates: R_in = $1.50 per million input tokens; R_out = $6.00 per million output tokens.
- Input per hint call: about 2,400 tokens. This is the estimate from [Prompt design as engineering](02-prompt-design-as-engineering.md): about 990 tokens of stable instructions and examples, 160 of task text, 1,000 of learner files and 220 for the last failure and the hints already shown.
- Output per hint call: about 120 tokens, capped.

Cost per call:

```text
input:   2,400 × $1.50 / 1,000,000 = $0.00360
output:    120 × $6.00 / 1,000,000 = $0.00072
total:                              $0.00432
```

Output is 5% of the tokens but 17% of the cost (0.00072 ÷ 0.00432).

Now the task. Assume 4% of first attempts fail validation and get one repair of about 2,600 input tokens, the same failure rate [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) assumed. Assume 25% of requests use one tool turn to fetch the lesson text, a second call of about 3,000 input tokens. (In those requests the first call writes a short tool request instead of a hint; the difference is small, so this ignores it.)

```text
first call:                       1.00 × $0.00432 = $0.004320
repair (2,600 in, 120 out):       0.04 × $0.00462 = $0.000185
tool turn (3,000 in, 120 out):    0.25 × $0.00522 = $0.001305
cost per hint request:                            ≈ $0.0058
calls per request:                1 + 0.04 + 0.25 = 1.29
```

Finally, per learner. Use the 300,000 MAL scenario from [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md). Assume 20% of MAL use hints, 15 hint requests each a month:

```text
hint requests a month:  300,000 × 0.20 × 15 = 900,000
monthly model cost:     900,000 × $0.0058   ≈ $5,230
cost per MAL:           $5,230 ÷ 300,000    ≈ $0.017
```

Put that next to the infrastructure. That chapter priced all of Hoist's hosting, option A, at about $610 a month, or $0.002 per MAL. This one optional hint would cost more than eight times the hosting for the rest of the product put together ($5,230 ÷ $610 ≈ 8.6). The hint may still be worth it, but now that is a decision someone makes with the number in front of them, not a surprise.

Check the tail too. A learner who asks for 200 hints in a month costs 200 × $0.0058 ≈ $1.16, about 67 times the $0.017 average per MAL. A per-learner daily cap bounds that tail at a cost you choose.

## Latency anatomy

Cost and time come from the same tokens, but they add up differently. A learner's wait for a model hint has four parts.

| Part | What it is | What drives it |
|---|---|---|
| Queueing | Time waiting before work starts, in your server, at your rate limiter or at the vendor | Load, rate limits, retries after a "too many requests" answer |
| Time to first token | Time from sending the request to receiving the first output token; it includes reading all the input | Input length (a little), vendor load (a lot), the model's size |
| Output generation | The model writes tokens one at a time, at some number of output tokens per second | Output length, divided by that rate |
| Tool round trips | Each tool turn adds your tool's run time plus a whole new call | Number of turns, speed of each tool |

**Time to first token** is often shortened to TTFT. **Output tokens per second** is the generation speed for one request. Both vary by model, by vendor and by hour, so measure them; the numbers below are assumptions.

### A worked estimate: how long a hint takes

Assume a TTFT of 0.5 seconds and 50 output tokens per second, the same assumptions as [How large language models work, for engineers](01-how-llms-work-for-engineers.md).

| Request shape | Arithmetic | Total |
|---|---|---|
| One call, 120 output tokens | 0.5 + 120 ÷ 50 | 2.9 s |
| Same, output capped at 60 tokens | 0.5 + 60 ÷ 50 | 1.7 s |
| Same, input doubled to 4,800 tokens (assume TTFT rises to 0.6 s) | 0.6 + 120 ÷ 50 | 3.0 s |
| One tool turn: a 40-token tool request, a 50 ms tool, then the hint | (0.5 + 40 ÷ 50) + 0.05 + (0.5 + 120 ÷ 50) | 4.25 s |
| A failed first attempt and one repair | 2.9 + 2.9 | 5.8 s |

### Why output length dominates

Compare the second and third rows with the first. Doubling the input added a tenth of a second. Halving the output saved 1.2 seconds. That is the general pattern. The model reads input in one parallel pass, which is fast per token, and writes output one token at a time, because each token depends on the one before. So for most features, the length of the answer sets the wait. The fastest ways to cut latency are to ask for shorter output, cap it with the API's maximum-output setting, and avoid extra round trips.

Two more consequences. First, tail latency is what learners remember. A repair or a tool turn roughly doubles the wait for the requests that need one, so your 95th percentile can be twice your median even when the vendor is healthy. Second, a model that can "think" before answering writes reasoning tokens that you wait for and usually pay for, even when you never see them. Count them as output.

Hoist's deterministic error explanations show the other end of the scale. `explainError` in `lib/checker/explain-error.ts` tests the error against a fixed list of patterns and returns an `ErrorExplanation` with no network call. It costs nothing per call and runs locally in milliseconds at most. The only latency work it needed was loading its module on demand (`lib/checker/explain-client.ts`). Any model-written explanation competes with that.

## Context budgets

A **context budget** is a cap, per part of the prompt, on how many tokens that part may use. Without one, prompts grow. Someone adds an example, someone else adds "the whole file, just in case", and six months later each call is three times larger and nobody decided that.

Write the budget down next to the prompt, and enforce it in the code that builds the prompt:

| Part | Budget (tokens) | How it is held to budget |
|---|---|---|
| Instructions and examples | 1,000 | Reviewed with the prompt; a test fails if it grows past the budget |
| Task text | 300 | Truncate at a paragraph boundary, with a marker |
| Learner files | 1,000 | Send only the file the failing check names, then trim to the region around the failure |
| Last failure | 60 | One message, not the whole check log |
| Hints already shown | 180 | The last three hints only |
| **Total** | **2,540** | Trim before sending; refuse to send if still over |

Three techniques do most of the work.

**Trim history.** A model has no memory between calls, so a chat resends every earlier turn, and the input grows with every message ([Building agents](06-building-agents.md) works out the growth for a loop). Keep a fixed number of recent turns and drop the rest. `AssistantContext` already holds a narrow slice by design: the instruction, the files, the last failure and the hints shown. Keep it that narrow.

**Retrieve less, but better.** With retrieval ([Retrieval-augmented generation](04-retrieval-augmented-generation.md)), it is tempting to send the top ten passages to be safe. Each passage costs tokens on every call, and irrelevant passages can make answers worse. Improve the ranking, then send three passages instead of ten.

**Summarise.** When a long history really matters, replace old turns with a short summary. A summary costs a call to produce, so it pays only when it is reused across several later calls. Recompute it rarely, and store it.

*Illustrative sketch, not code from the repository. Hoist does not build model prompts today; `trimToTokens`, `takeLastWithin` and `countTokens` stand for helpers you would write around whatever token estimate or vendor counter you use.*

```ts
const BUDGET = { files: 1000, hintsShown: 180 } as const;

function budgetedContext(ctx: AssistantContext, failingFile: string): AssistantContext {
  const file = ctx.files[failingFile] ?? "";
  const files = { [failingFile]: trimToTokens(file, BUDGET.files) };
  const hintsShown = takeLastWithin(ctx.hintsShown.slice(-3), BUDGET.hintsShown, countTokens);
  return { ...ctx, files, hintsShown };
}
```

The design point is that trimming happens in one typed function you can unit test, not by hoping each caller remembers.

## Caching

A cache stores the result of work so the next request can skip it. Model features have two very different kinds. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) covers the general rules: what to key on, when entries go stale and what must never be cached.

### Exact response caching

**Exact response caching** stores the model's whole answer under a key built from every input, and returns the stored answer when the same key arrives again. It is ordinary application caching, and it works only when two requests should get the same answer.

That rules out most tutoring requests: two learners' code is rarely byte-identical. But some questions depend on only a few fixed inputs. "Give a hint for this practice variant when its third check fails, without looking at the learner's code" depends on the variant, the check, the prompt and the model, and nothing else. Hoist's practice bank also concentrates traffic: `dailyPracticeId` in `lib/practice/selection.ts` picks the same variant for every learner on a given day, and `components/practice/PracticeBank.tsx` shows it.

The key must include everything that can change the answer. Leave one input out and the cache serves wrong answers.

*Illustrative sketch, not code from the repository.*

```ts
function hintCacheKey(k: {
  variantId: string;     // from practiceId(familyId, variant)
  checkLabel: string;    // the failing case's label
  promptVersion: string; // bump on every prompt change
  modelId: string;       // a model change is a new answer
}): string {
  return ["hint", k.promptVersion, k.modelId, k.variantId, k.checkLabel].join("|");
}
```

Two rules come with it. Never put learner-specific content into a shared cache entry, because one learner's code or name would then appear in another learner's hint. And treat the prompt version and model id as the invalidation mechanism: change either one and every old entry becomes unreachable, so nothing needs purging.

### Prompt-prefix caching

Some hosted APIs offer **prompt-prefix caching**. The vendor keeps the processed form of the start of a prompt for a short time. If the next request begins with exactly the same tokens, the vendor reuses that work: the cached part is billed at a reduced rate and the first token tends to arrive sooner. The output is still generated fresh, so this is not response caching.

Four properties decide whether it helps you, and their exact values differ by vendor:

- **The prefix must be identical, byte for byte.** A timestamp, a request id or a reordered list early in the prompt makes every request a miss. Put stable content first (instructions, examples, tool definitions) and per-request content last.
- **There is often a minimum length.** A short prefix may not be cached at all.
- **Entries expire.** A prefix unused for a few minutes is dropped, so a feature with sparse traffic gets few hits.
- **Writing may cost extra.** Some APIs charge more than the normal input rate for the request that stores the prefix.

Estimate it with symbols again. Let r be the cached read price as a fraction of the normal input price, w the write price as a multiple of it, and h the hit rate. For a stable prefix of P tokens:

```text
saving per call = P × R_in × (h × (1 − r) − (1 − h) × (w − 1))
```

For Hoist's hint, P = 990 tokens. Take hypothetical values r = 0.2, w = 1.5 and h = 0.9:

```text
990 × $1.50 / 1,000,000          = $0.001485
× (0.9 × 0.8 − 0.1 × 0.5)        = × 0.67
saving per call                  ≈ $0.00099
calls a month: 900,000 × 1.29    ≈ 1,161,000
monthly saving                   ≈ $1,150, about 22% of $5,230
```

That is worth having, and it costs almost no engineering if you order the prompt well from the start, which [Prompt design as engineering](02-prompt-design-as-engineering.md) already recommends. But check the minimum length first: if the vendor will not cache a 990-token prefix, the saving is zero.

## Batching and precomputation

Most of this chapter assumes a learner is waiting. Much model work does not need anyone waiting.

### Offline batch interfaces

Several hosted APIs offer a **batch interface**: you submit many requests together, the vendor runs them when it has spare capacity, and you collect the results later, often hours later. In return, each request costs less than the same request sent live. It is the same trade as any queue ([Asynchronous work](../08-system-design/05-asynchronous-work.md)): give up latency, gain price and steady throughput.

Results can come back in any order, and some can fail. Key every request by your own id, and treat the batch like any other job: store the inputs, check each result, retry the failures and record which prompt version produced what.

### Generate at build time

**Precomputation** means producing an answer before anyone asks for it, and storing it. Hoist already works this way wherever it can. Before `next build`, the `prebuild` script in `package.json` runs `scripts/build-content-index.ts`, which writes `lib/content/registry.generated.ts`, and `scripts/build-search-index.ts`, which builds a search index from every lesson, project, challenge, glossary term, cheat sheet, Studio concept and practice family into `public/search-index.json`. Lessons become static HTML at build time. Nothing about them is computed per request.

Model output can be content too. Generate it in a batch job, review it, commit it or attach it to the build, and serve it like any other static text. A precomputed hint has no per-request model cost and no model latency, works offline through the service worker like the rest of the content, and can be checked before any learner sees it. What it cannot do is see the learner's code.

### A worked estimate: precomputing practice hints

`lib/practice/metadata.ts` defines `PRACTICE_COUNT` as the number of families times `VARIANTS_PER_FAMILY` (60). With 300 families, that is 18,000 variants. Each variant built by `getPracticeChallenge` in `lib/practice/catalog.ts` has between 5 and 11 checks (visible examples plus hidden cases), 7.23 on average, measured across all 18,000. Each variant also carries a `wrongSolution`, a plausible incorrect answer that a precomputed hint could be written against.

Generate one hint per variant per check, with the hypothetical rates from earlier:

```text
hints to generate:   18,000 × 7.23 ≈ 130,000
input per hint:      ≈ 750 tokens (instructions 400, statement and solutions ≈ 300, check 50)
output per hint:     ≈ 100 tokens
cost per hint:       750 × $1.50/M + 100 × $6.00/M = $0.001125 + $0.000600 = $0.001725
one full run:        130,000 × $0.001725 ≈ $224
with a batch discount (assume half price, hypothetical): ≈ $112
```

The figure for statement and solutions comes from measuring the variants: a variant's statement, reference solution and wrong solution average about 1,050 characters together, roughly 300 tokens at 3 to 4 characters a token.

The bank changes rarely; `PROGRESS.md` records a handful of expansions, each a deliberate release. Even four full runs a year at the undiscounted price is about $900 a year, or $75 a month. Compare that with serving the same practice hints live. If 60% of the 900,000 monthly hint requests come from practice variants (an assumption), that is 540,000 × $0.0058 ≈ $3,130 a month.

Size is the second cost. 130,000 hints at about 100 tokens each is about 13 million tokens, roughly 45 to 50 MB of text, against the 0.9 MB `public/search-index.json` that ships today. That cannot go in one download. Split it into one JSON file per family, about 430 hints and 150 to 170 KB each, and fetch a family's file when a learner opens one of its variants. The service worker rules in `lib/offline/caching.ts` already keep same-origin `.json` files they have fetched, so a family a learner has used stays available offline.

The money is not the hard part. Nobody can read 130,000 hints. Review becomes a quality pipeline: automatic checks on every hint (length, no code from the reference solution, mentions the check it is about), an eval on a random sample ([Evals](08-evals.md)), and people reading a few hundred, weighted towards the families with the most traffic.

## Streaming

**Streaming** sends output tokens to the client as they are generated instead of waiting for the whole answer. It does not make the answer finish sooner. It makes the first words arrive sooner, which is what people perceive as speed: a hint that starts appearing after half a second feels faster than one that appears complete after three, even though both finish at the same moment.

Streaming has a cost when the output is structured. If the model returns JSON in the shape of `ErrorExplanation`, you cannot validate it until the last brace arrives. Showing fields as they stream means showing text you have not checked, and Hoist's hints must never give away the solution. Three options:

- **Do not stream short structured output.** For a 120-token hint, streaming saves about two seconds of perceived wait and adds a validation problem. A short status line such as "Reading your code" may be enough.
- **Stream only the free-text field, then validate the whole.** If the final check fails, replace the shown text with the fallback. The learner may see something you then withdraw, so this suits low-risk text only.
- **Stream long prose with checks on each sentence.** Run cheap checks, such as "contains no code block", on each sentence before showing it.

Streaming also lets you stop. If the learner closes the hint panel, cancel the request. Tokens the model has not yet written are never generated, and on most APIs they are not billed.

## Model routing

Vendors offer models in several sizes. Smaller models are cheaper and faster per token, and less capable. **Model routing** sends each request to the cheapest model that can handle it. The common form is a **cascade**: try a small model first, and **escalate** to a stronger one only when there is evidence the small one failed.

Good evidence is something your code can check:

- The output fails schema validation or the content checks (too long, contains code, names the wrong function).
- A cheap programmatic test fails, for example the hint does not mention anything from the failing check.
- The request type is known to be hard, such as an error the deterministic explainer did not recognise.

Weak evidence is the model's own claim of confidence. Models are often confidently wrong ([How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains why), so a self-reported score is a poor trigger unless an eval shows it tracks real quality.

Do the arithmetic. Let the small model cost s per call, the strong one 1, and let e be the share of requests that escalate:

```text
cascade cost per request     = s + e × 1
saving versus always strong  = 1 − (s + e)
```

With s = 0.1 and e = 0.3, the cascade costs 0.4 and saves 60%. But the 30% that escalate wait for both models, so their latency gets worse, and if e rises past 0.9 the cascade costs more than using the strong model alone.

Before building a cascade, measure a simpler option: the strong model with less effort. Some APIs expose a setting that trades reasoning depth for speed and cost on the same model. One model with one prompt is one thing to evaluate. And on APIs that cache prefixes, cache entries usually belong to one model, so a cascade splits its traffic across caches and gets fewer hits. Routing is worth its complexity only when measurements say so.

## Measure per completed task, not per call

Cost per call is easy to measure and easy to be misled by. A cheaper model that needs more repairs, more tool turns or more follow-up questions can cost more for the thing the learner wanted. So define a **completed task** by its outcome, and divide by that.

For a Hoist hint, a reasonable proxy is "the learner's next run, within ten minutes of the hint, passes the check that was failing". It is imperfect, since some learners would have passed anyway, but it can be measured from runs and check results the workspace already produces, and it compares options fairly.

Here is how the comparison can change. All numbers are hypothetical and relative: the strong model's cost per call is 1.

| | Small model | Strong model, lower effort | Strong model |
|---|---|---|---|
| Relative cost per call | 0.1 | 0.5 | 1.0 |
| Calls per request (repairs and tool turns) | 1.8 | 1.1 | 1.05 |
| Cost per request | 0.18 | 0.55 | 1.05 |
| Requests followed by a passing run | 30% | 45% | 48% |
| **Cost per helped learner** | **0.60** | **1.22** | **2.19** |
| Median time to hint | 1.8 s | 2.6 s | 3.1 s |

Per call, the small model looks ten times cheaper. Per helped learner it is about 3.6 times cheaper (2.19 ÷ 0.60), and it helps 18 percentage points fewer learners than the strong model. Whether that is a good trade is a product decision. The per-call number would have hidden it.

To compute this, record for every request: tokens in and out per call, the number of calls, the model and prompt version, the time to first token, the total time and the outcome. [Observability and tracing for model-backed features](09-observability-for-model-features.md) covers how to record it without logging what you must not keep.

## Live, cached or precomputed

Put three designs for the hint slot side by side. Same scenario: 300,000 MAL, 900,000 hint requests a month, 60% of them on practice variants, the hypothetical rates and the $0.0058 live request from earlier. Prefix caching is left out of all three to keep the comparison simple; it would cut each live line by about a fifth.

| | A. Live everywhere | B. Live, plus a shared cache for practice hints | C. Live for projects and lessons, precomputed for practice |
|---|---|---|---|
| Practice hint requests served live | 540,000 | 540,000 × 30% misses = 162,000 (assumes a 70% hit rate) | 0 |
| Other hint requests served live | 360,000 | 360,000 | 360,000 |
| Monthly model cost | 900,000 × $0.0058 ≈ $5,230 | 522,000 × $0.0058 ≈ $3,030 | 360,000 × $0.0058 ≈ $2,090, plus about $75 for generation |
| Cost per MAL | ≈ $0.017 | ≈ $0.010 | ≈ $0.007 |
| Wait for a practice hint | ≈ 2.9 s | Tens of milliseconds on a hit, 2.9 s on a miss | None once the family's hint file has loaded |
| Practice hints offline | No | No | Yes, for families already fetched |
| Practice hint sees the learner's code | Yes | No | No |
| Reviewed before learners see it | No | No | Sampled and checked |
| What goes stale | Nothing | Entries after a prompt or model change (keyed out) | Hints after a variant changes; regenerate with the bank |

## What I would choose for Hoist

I would choose option C, and I would keep error explanations deterministic.

- **Why:** practice variants are generated from fixed families, so a hint written against the variant, the failing check and the known `wrongSolution` covers most of what a practice learner needs. Generating those hints in a batch job and shipping them with the bank turns a running cost of about $3,000 a month into a release cost of one or two hundred dollars per regeneration. It also keeps practice hints instant, available offline and reviewable, which matches how Hoist treats all its other content. The live model is kept for project tasks and lessons, where the learner's own code matters, behind the existing `AssistantProvider`, with the context budget above, stable content first in the prompt, output capped near 120 tokens, a per-learner daily cap, and the three static hints the panel already shows as the fallback.
- **What it gives up:** practice hints cannot respond to the specific mistake in a learner's code, only to which check failed. Regenerating the bank's hints becomes part of every bank release, with its own review step.
- **When to revisit:** when the measured share of practice hints followed by a passing run is clearly lower than the share for live project hints, which would mean the learner's code matters more than this design assumes; or when the live part of the bill grows past the per-learner budget set alongside [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md). [Exercise 35](../07-practice/35-design-a-cost-budget-and-router-for-an-ai-tutor.md) designs that budget and a router in detail.

## Key takeaways

- Cost per call is T_in × R_in + T_out × R_out; multiply up through calls per task and tasks per learner to get a cost per monthly active learner, and compare it with the rest of the bill before you build.
- Latency is queueing plus time to first token plus output tokens divided by generation speed, plus tool round trips; output length usually dominates, so cap it.
- A written, enforced context budget stops prompts growing; trim history, retrieve fewer and better passages, and summarise only when the summary is reused.
- Cache exact responses only for inputs that fully determine the answer, with the prompt version and model id in the key; get prefix caching by putting stable content first; precompute anything that does not need the user, as Hoist already does for its search index.
- Measure cost and quality per completed task: a model that is ten times cheaper per call can be far less than ten times cheaper per learner helped.

## Try it

Build a small script or spreadsheet that compares live hints, cached hints and precomputed hints for Hoist, in about 50 minutes.

1. Put every input in one labelled assumptions block, each with a value, a unit and a source (a file path, a measurement or the word "assumption"): MAL, share using hints, requests per user, share on practice variants, cache hit rate, input and output tokens per call, repair and tool-turn rates, R_in and R_out as invented placeholder rates, the batch discount, variants (`PRACTICE_COUNT` in `lib/practice/metadata.ts`), checks per variant and full regenerations a year.
2. Compute, for each design, the monthly model cost, the cost per MAL and the median wait for a practice hint.
3. Run three scenarios: 30,000, 300,000 and 3,000,000 MAL. Note the scale, if any, at which precomputation stops being worth its review effort.
4. Double the two assumptions you trust least, one at a time, and write one sentence on which design each change favours.

Then check your inputs against the code: open `getPracticeChallenge` in `lib/practice/catalog.ts` and list what a precomputed hint could be written against.

## Senior signals

- They put a cost per active learner and a latency budget into the design doc before any prompt is written, with every rate and token count labelled as measured or assumed.
- They look for ways not to call the model first (deterministic code, a cache, precomputation at build time) and justify each live call by what only a live call can see.
- They compare models and designs on cost and outcome per completed task, not per call, and they measure the simpler option, such as the same model at lower effort, before building a router.

---

Next: [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md)
