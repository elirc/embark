# Building with the Claude API and the Agent SDK

> **Reading time:** 24 minutes
> **Prerequisites:** [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), [Building agents](06-building-agents.md), [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md), [Safety and security of model-backed features](13-safety-and-security-of-model-features.md)
> **Summary:** The concepts of this section made concrete on one vendor's platform: the Messages API, tool use and the tool runner, structured outputs, streaming, prompt caching, batches, token counting, errors, and when to use the Agent SDK or managed agents instead.

The earlier chapters in this section are written for any vendor. To build, you need real parameter names, error classes and limits. This chapter supplies them for one vendor, Anthropic, whose models are called Claude, and makes one argument: learn one vendor's API well and you see how each generic idea maps onto a real parameter, and you will recognise the same ideas under other names elsewhere. The biggest design choice is not a parameter. It is which **surface** to build on: the plain API, the API with a helper that runs the tool loop, a hosted agent service, or a packaged agent harness.

**A note on freshness.** Every model id, parameter name, beta flag, limit and price ratio in this chapter was checked against Anthropic's API reference material on 16 October 2026; its model table was dated 6 October 2026. These facts change, sometimes monthly, so treat them as examples of the API's shape, not values to copy. Look up a model's current context window, output limit and capabilities with the **Models API** (`GET /v1/models` and `GET /v1/models/{id}`), and prices on the Pricing page of the platform documentation. This chapter quotes no dollar prices.

The running example is the slot Hoist left open. `lib/workspace/assistant.ts` defines `AssistantProvider`, with one method, `suggestHint(ctx: AssistantContext)`, and a no-op default; SPEC 5.8 asks for exactly that. Hoist does not depend on Anthropic's SDK (`package.json` has no `@anthropic-ai/sdk`), so every code block below is an illustrative sketch. Concepts are not re-taught: schemas and validation are in [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), loops and stopping rules in [Building agents](06-building-agents.md), cost arithmetic in [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md), and prompt injection in [Safety and security of model-backed features](13-safety-and-security-of-model-features.md).

## The surfaces

Everything goes through one HTTP endpoint, `POST /v1/messages`, called the **Messages API**. You send a model id, a system prompt, messages and optional tool definitions, and get back content blocks and a stop reason. Tools, structured outputs, caching and citations are features of that endpoint, not separate services. Supporting endpoints sit beside it: Message Batches, token counting, Files and Models.

On top of it there are four ways to build something that uses tools. Two independent questions separate them:

- **Who supplies the harness?** The **harness** is the loop that calls the model, runs the tools it asks for, feeds results back and manages the growing context.
- **Who supplies the deployment?** The **deployment** is the infrastructure the agent and its tools run on: the process, the file system, the network access.

| Approach | What you write | Harness | Deployment | Tools available | Where it could fit Hoist |
|---|---|---|---|---|---|
| Messages API, single call | One request | None needed | Your server | None, or tools you handle yourself | The hint route in this chapter |
| Messages API, manual tool loop | The loop, the tools | You | You | Only tools you define | A hint that may look up a glossary term |
| Messages API with the SDK's **tool runner** (beta) | Tool functions with schemas | The SDK, inside your process | You | Only tools you define | The same, with less loop code |
| **Managed Agents** (beta) | An agent configuration and your tool results | Anthropic | Anthropic, in a per-session container | Hosted bash, files and code execution, plus MCP servers and your own tools | A scheduled audit of content that should not run on Hoist's server |
| **Claude Agent SDK** (a separate product) | A prompt and options | The SDK: the same harness as Claude Code | You | Built-in file read, write and edit, shell, search and web tools, plus MCP and subagents | The lesson authoring agent, run in CI |

Two things in that table are easy to confuse. First, the **tool runner** and the **Agent SDK** are different packages. The tool runner lives in the ordinary API SDK (`@anthropic-ai/sdk`, as `client.beta.messages.toolRunner`) and loops over tools you define; it has no built-in tools. The Agent SDK (`@anthropic-ai/claude-agent-sdk`, or `claude-agent-sdk` for Python) is Claude Code packaged as a library: you call `query(prompt, options)` and it reads and edits files, runs shell commands and manages its own context. Its documentation is separate from the API documentation.

Second, both supply a harness only. You host them, so their tools run on your machine with your permissions. Managed Agents is the only option where the vendor runs both the loop and the sandbox. **MCP** (the Model Context Protocol, an open protocol for serving tools from a separate server) works with several surfaces, so it does not decide the choice.

The rule from [Building agents](06-building-agents.md) comes first: most features should be a single call or a fixed workflow. A hint is one call. Choose the surface with the least code and infrastructure you own.

## Choosing a model

Do not memorise model names. Look them up, pin one, and plan the move to the next.

**Look it up.** At the time of writing, the documented models included `claude-opus-5-5` (the default Opus), `claude-sonnet-5-5` and `claude-haiku-5-5`; those ids will be out of date within months. The Models API returns each model's `id`, `display_name`, `max_input_tokens` (the context window), `max_tokens` (the output limit) and a `capabilities` tree. A start-up check can call `client.models.retrieve(id)` and fail loudly if a capability the feature needs has gone.

**Pin it.** Use the exact id from the documentation, in one constant, and log it with every call ([Observability and tracing for model-backed features](09-observability-for-model-features.md)). Never build ids by adding dates you remember.

**Plan for migration.** Models change in ways that break code, not just in quality. Three current examples:

- On `claude-opus-5-5`, thinking cannot be switched off; `thinking: { type: "disabled" }` returns a 400. The control is `output_config.effort` (`low` to `max`), which defaults to `medium` on this model, one level lower than on the previous Opus.
- On the same model, forcing a tool call with `tool_choice: { type: "any" }` or `{ type: "tool", name }` returns a 400. Older models accept it.
- Tokenizers change between generations; the reference material notes one change that produced roughly 1 to 1.35 times as many tokens for the same text.

None of these shows up in a few sample answers. Each is a request that worked yesterday and fails today, or a cost that moves with no code change. So a migration is a planned change with evals, a canary and a rollback flag, as [Model operations for app teams](19-model-operations-for-app-teams.md) describes.

Which model to pin for a hint is a measurement. Start with the vendor's default at the lowest effort that passes your eval suite, then try a smaller model against the same suite. A smaller model that fails more often costs more per completed task once repairs and fallbacks are counted ([Cost and latency engineering for model calls](10-cost-and-latency-engineering.md)).

## A first request in TypeScript

*Illustrative sketch. Hoist does not depend on `@anthropic-ai/sdk`.*

```ts
import Anthropic from "@anthropic-ai/sdk";

// With no arguments the client reads ANTHROPIC_API_KEY from the environment.
// Never put a key in source code or send one to the browser.
const client = new Anthropic();

const response = await client.messages.create({
  model: "claude-opus-5-5",
  max_tokens: 16000,
  system: "You write one short hint for a beginner. Never write the solution.",
  messages: [{ role: "user", content: "The check says: expected 3, got undefined." }],
});

if (response.stop_reason === "refusal") {
  console.log("Declined:", response.stop_details?.category);
} else {
  for (const block of response.content) {
    if (block.type === "text") console.log(block.text);
  }
}
console.log(response.usage.input_tokens, response.usage.output_tokens);
```

Four details are worth noticing.

1. **The key comes from the environment.** The client reads `ANTHROPIC_API_KEY` first. On a server, the deployment sets it; it is never committed. [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md) covers storage and rotation.
2. **`content` is a list of typed blocks**, not a string: text, tool calls and thinking blocks. You narrow each by its `type` before reading `.text`, and TypeScript enforces that.
3. **`max_tokens` is a ceiling, not a target.** The reference material suggests about 16,000 for non-streaming requests: high enough that a reply rarely hits the ceiling and stops mid-sentence, low enough to stay under the SDK's HTTP timeouts. On a model where thinking is always on, the thinking tokens count toward the ceiling too, so do not set it to the length of the visible answer. For a short hint, say so in the prompt and check the length afterwards.
4. **`usage` is the ground truth for cost.** It reports `input_tokens`, `output_tokens` and, with caching, two more fields covered below. Log it with every call.

### The Hoist route, end to end

A real provider cannot call the API from the browser, for two separate reasons.

- **Key secrecy.** Anything shipped to the browser can be read by its user. A key in the client bundle is a key published to every learner.
- **The content security policy.** `next.config.ts` sets `connect-src 'self'` in production (development adds `ws:` and `wss:` for hot reloading), as SECURITY.md records, so the browser refuses any `fetch` to another origin. Allowing one vendor's domain would also widen what injected script could reach.

So the browser provider posts `AssistantContext` to Hoist's own server, which calls the API. The route would live at `app/api/assistant/route.ts`. **That file does not exist**, and neither does `lib/assistant/prompts/hint.ts`, whose `buildHintPrompt` comes from [Prompt design as engineering](02-prompt-design-as-engineering.md). The imports from `lib/auth/api.ts`, `lib/auth/rate-limit.ts` and `lib/content/schemas-base.ts` are real.

*Illustrative sketch. Proposed code; none of it is in the repository.*

```ts
// app/api/assistant/route.ts (proposed)
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { apiError, guardMutation, ok, readBody, requireSession } from "@/lib/auth/api";
import { createRateLimiter } from "@/lib/auth/rate-limit";
import { FilesSchema } from "@/lib/content/schemas-base";
import { buildHintPrompt, type BuiltPrompt } from "@/lib/assistant/prompts/hint";

const ContextSchema = z.strictObject({
  kind: z.enum(["task", "exercise"]),
  itemId: z.string().min(1).max(200),
  instruction: z.string().max(8_000),
  files: FilesSchema,
  lastFailure: z.string().max(2_000).optional(),
  hintsShown: z.array(z.string().max(1_000)).max(10),
});

// What the API is asked to return: simple enough for its schema subset.
const HintReply = z.object({ status: z.enum(["hint", "no_hint"]), text: z.string() });
// What Hoist accepts: our own rules, checked after the API's.
const LearnerHint = z.string().trim().min(1).max(400)
  .refine((s) => !s.includes("```"), "must not contain a code block");

const HINT_MODEL = "claude-opus-5-5"; // pinned; changed only by a reviewed migration
const client = new Anthropic({ timeout: 20_000, maxRetries: 1 });
const limiter = createRateLimiter();
const HINT_LIMIT = { capacity: 20, refillMs: 180_000 }; // 20, then one every 3 minutes

export async function POST(request: Request) {
  const blocked = guardMutation(request); // same-origin check
  if (blocked) return blocked;
  const auth = requireSession(request); // signed-in learners only
  if ("response" in auth) return auth.response;
  if (!limiter.take(`hint:${auth.session.user.id}`, HINT_LIMIT).ok) {
    return apiError(429, "rate_limited", "Too many hint requests. Try again in a few minutes.");
  }
  const body = await readBody(request, ContextSchema, 64 * 1024);
  if ("response" in body) return body.response;
  return ok({ hint: await askForHint(buildHintPrompt(body.data)) });
}

async function askForHint(prompt: BuiltPrompt): Promise<string | null> {
  try {
    const response = await client.messages.parse({
      model: HINT_MODEL,
      max_tokens: 16000,
      system: [{ type: "text", text: prompt.instructions, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: prompt.input }],
      output_config: { effort: "low", format: zodOutputFormat(HintReply) },
    });
    // Log prompt.id, prompt.version, HINT_MODEL, response.stop_reason and response.usage here.
    if (response.stop_reason !== "end_turn") return null; // refusal, max_tokens, anything odd
    const reply = response.parsed_output;
    if (!reply || reply.status === "no_hint") return null;
    const checked = LearnerHint.safeParse(reply.text);
    return checked.success ? checked.data : null;
  } catch {
    return null; // log the error class and status, then degrade to "no extra hint"; see "Errors and retries"
  }
}
```

The browser provider's `suggestHint` posts the context to `/api/assistant` and returns the `hint` field, or `null` on any non-200 answer. `AssistantHint` in `components/workspace/HintPanel.tsx` already shows no text for `null`, so every failure ends with no extra hint, which is what learners get today. Three decisions deserve a reviewer's attention.

- **Signed-in only, with a per-learner limit.** A public route that spends money on every request invites abuse. A session gives the limiter a stable key; the cost is that guests get no model hint. The limiter is in memory, with the one-process caveat its header comment states.
- **The input is validated before the model sees it.** Body and field limits stop one huge paste from becoming a huge bill. They do not stop prompt injection in the learner's files; the defence there is the output check and a route with no tools that change anything ([Safety and security of model-backed features](13-safety-and-security-of-model-features.md)).
- **Learner code leaves the browser.** The header comment of `assistant.ts` says code never leaves the browser "unless a provider chooses to send it, which is why none ships by default". This provider chooses to, which needs consent and a clear statement of what is sent and kept ([Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md)).

## Structured outputs and strict tools

The generic idea from [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), schema-enforced output, appears here as two features.

**JSON outputs.** You pass a JSON Schema as `output_config.format` (the older top-level `output_format` is deprecated), and the reply is constrained to match it. In TypeScript, `client.messages.parse()` with `zodOutputFormat(schema)` from `@anthropic-ai/sdk/helpers/zod` builds the schema from Zod and returns `response.parsed_output`, which is `null` if parsing failed.

**Strict tools.** You set `strict: true` on a tool definition, next to `name`, `description` and `input_schema`. The schema must list `required` fields and set `additionalProperties: false`, and the call's `input` is then guaranteed to match.

Both have limits, and each is a reason to keep your own Zod check:

| What the API supports | What it does not | What you do about it |
|---|---|---|
| Object, array, string, integer, number, boolean, null; `enum`, `const`, `anyOf`, `allOf`, `$ref` | Recursive schemas | Flatten the shape |
| Common string formats such as `date`, `email`, `uri`, `uuid` | `minLength`, `maxLength`, `minimum`, `maximum`, `multipleOf`, complex array rules | The TypeScript and Python SDKs strip these from the request and check them on the client; check them again with your own schema |
| `additionalProperties: false` on every object | Any other `additionalProperties` value | Use `strictObject` in Zod for the same rule |
| A reply that matches the schema when it completes | A reply cut short at `max_tokens`, or a refusal | Check `stop_reason` before trusting `parsed_output` |

Two more limits matter. Structured outputs cannot be combined with citations (a 400). And a new schema pays a one-time compile cost on its first request and is then cached for 24 hours, so the first call after a schema change is slower.

The route uses two schemas on purpose. `HintReply` fits the API's subset and makes the reply parse. `LearnerHint` holds Hoist's own rules and decides whether Hoist shows it. Schema-valid is still not correct, as chapter 03 explains, so its semantic checks come after both.

On models that reject forced tool choice, forcing a single `submit_answer` tool to get JSON back no longer works. Use `output_config.format`, or `tool_choice: { type: "auto" }` with `strict: true`, a prompt that names the tool, and a check that a call came back.

## The tool loop and stop reasons

Every response carries a `stop_reason`; branch on it before reading anything else.

| `stop_reason` | Meaning | What your code does |
|---|---|---|
| `end_turn` | The model finished | Read the content |
| `tool_use` | The model wants one or more tools run | Run them, send all results back, call again |
| `max_tokens` | Output hit your `max_tokens` | Treat the content as incomplete; do not run a tool call in it |
| `stop_sequence` | Output hit one of your stop strings | Read the content up to that point |
| `pause_turn` | A server-side tool loop paused after its iteration limit | Send the conversation back unchanged to resume |
| `refusal` | Safety classifiers declined the request | Read `stop_details` for the category; do not run tools; fall back |

A **refusal** comes back as a normal HTTP 200, so code that only catches exceptions never sees it. `stop_details` is filled in only for this stop reason, with a `category` and an `explanation`, and is `null` otherwise. For a hint, treat it like any other failure: return `null`. Where false refusals are costly, the platform offers a server-side fallback parameter (a beta at the time of writing, behind a `server-side-fallback-…` flag) that reruns a declined request on another model within the same call. Read its billing rules first; the Batches API rejects it.

Here is a manual loop for a hint that may look up one of Hoist's glossary terms. `getTerm(slug)` is real (`lib/content/loader.ts`) and returns a `GlossaryTerm` with a `title`, a `definition` and a list of common `mistakes`.

*Illustrative sketch. `system`, `prompt` and `textOf` are assumed from the surrounding code.*

```ts
const tools: Anthropic.Tool[] = [{
  name: "lookup_glossary_term",
  description:
    "Look up a Hoist glossary term by slug. Call this when the failure involves a concept " +
    "such as scope or closures and the task text does not explain it.",
  strict: true,
  input_schema: {
    type: "object",
    properties: { slug: { type: "string" } },
    required: ["slug"],
    additionalProperties: false,
  },
}];
const SlugInput = z.object({ slug: z.string().max(80) });

const messages: Anthropic.MessageParam[] = [{ role: "user", content: prompt.input }];
for (let turn = 0; turn < 3; turn++) {
  const response = await client.messages.create({
    model: HINT_MODEL, max_tokens: 16000, system, tools, messages,
  });
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null;
  if (response.stop_reason !== "tool_use") return textOf(response);

  messages.push({ role: "assistant", content: response.content }); // keep every block
  const results: Anthropic.ToolResultBlockParam[] = [];
  for (const block of response.content) {
    if (block.type !== "tool_use") continue;
    const input = SlugInput.safeParse(block.input);
    const term = input.success ? getTerm(input.data.slug) : undefined;
    results.push(
      term
        ? { type: "tool_result", tool_use_id: block.id,
            content: JSON.stringify({ title: term.title, mistakes: term.mistakes }) }
        : { type: "tool_result", tool_use_id: block.id, is_error: true,
            content: "No glossary term with that slug. Answer without it." },
    );
  }
  messages.push({ role: "user", content: results }); // all results in one message
}
return null; // turn budget spent
```

A reviewer should look for these rules in any loop:

- **Append the whole `response.content`**, not just the text. Tool call blocks and thinking blocks go back unchanged.
- **Answer every `tool_use` id**, with all of one turn's results in a single user message. Splitting them teaches the model to stop making parallel calls, which it makes by default.
- **Return failures as results**, with `is_error: true` and a message the model can act on. Dropping the result breaks the conversation; throwing ends the feature.
- **Validate tool inputs anyway.** `strict: true` makes the shape match; it does not make the slug exist.
- **Cap the turns.** Three is plenty for a hint; [Building agents](06-building-agents.md) lists the other stop conditions.

The **tool runner** removes most of that code. You define each tool with `betaZodTool({ name, description, inputSchema, run })` from `@anthropic-ai/sdk/helpers/beta/zod`, pass them to `client.beta.messages.toolRunner({ model, max_tokens, tools, messages })`, and await the final message. It checks each input against the Zod schema before calling `run`, and lets you inspect each turn, gate a tool behind approval, change a result or cap the iterations. It does not resume a `pause_turn` from server-side tools, and it does not apply the stop-reason rules for you, so still check `stop_reason` on each turn. It is a beta helper; pin the SDK version.

## Streaming

**Streaming** means receiving the reply as a series of events while it is generated. `client.messages.stream({...})` returns a stream you can iterate for raw events or listen to with `stream.on("text", (delta) => ...)`; `await stream.finalMessage()` then gives the complete message with its `stop_reason` and `usage`. Do not wrap the handlers in your own promise; `finalMessage()` already handles completion, errors and aborts. The events come in a fixed order: `message_start`; for each block `content_block_start`, many `content_block_delta`s and `content_block_stop`; then `message_delta`, which carries the stop reason and usage, and `message_stop`.

Streaming does two jobs. It lowers the time to the first visible word ([Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) has the arithmetic). And it avoids HTTP timeouts on long outputs: the SDKs require it for very large `max_tokens` values, and the reference material suggests about 64,000 for streamed requests.

By default the API buffers and validates each tool-input parameter before sending it. `eager_input_streaming: true` on a tool streams the input as it is generated, useful when a tool takes a whole file. The API then stops validating that input, and the SDK's tolerant parser can return a silently cut-off object, so validate every parsed input and never run a tool from a turn that ended in `max_tokens` or `refusal`.

A Hoist hint is about 400 characters. Streaming it would save little and add a streamed route response, a partial-text state in the hint panel and a way to retract text that later fails the output check. I would not stream the hint. I would stream a chat-style tutor, and design the retraction path first.

## Prompt caching

**Prompt caching** lets the API reuse its processed form of a recently seen prompt prefix at a fraction of the input price. The idea is in [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md); here are the real rules.

**The prefix rule.** The cache key is the exact bytes of the request up to each breakpoint, in the order `tools`, `system`, `messages`, and any change invalidates everything after it. You mark a breakpoint with `cache_control: { type: "ephemeral" }` on a content block, as the route does on its system block, or at the top level of the request to let the API place it. A request can have at most four. The default lifetime is five minutes, refreshed by every hit; `ttl: "1h"` buys an hour at a higher write price.

**What silently breaks it.** None of these raises an error. The bill just goes up.

| Cause | Why it breaks the cache |
|---|---|
| A timestamp, request id or random value in the system prompt | The prefix differs on every request |
| JSON serialised with unstable key order | Same data, different bytes |
| The learner's name or id interpolated into the system prompt | One prefix per learner, no sharing |
| A tool list that varies per request, or is not sorted | Tools render first, so everything after them misses |
| Switching models mid-conversation | Caches belong to one model |
| A prefix shorter than the model's minimum | No cache entry is written at all |

The last row is the subtle one. The reference material lists a 512-token minimum for the current generation (with a note to confirm it in the caching documentation) and 1,024, 2,048 or 4,096 for earlier models, so a prompt can silently stop caching after a migration.

**How to verify.** The response `usage` tells you what happened:

- `cache_creation_input_tokens`: tokens written to the cache on this request.
- `cache_read_input_tokens`: tokens served from the cache.
- `input_tokens`: only the uncached remainder, not the whole prompt. The total prompt is the sum of all three.

If `cache_read_input_tokens` stays at zero across requests with the same prefix, something is changing it; diff two consecutive request bodies to find what. Then make the check permanent: an integration test that sends the same prefix twice and asserts a cache read on the second catches a regression that would otherwise go unnoticed for months.

### A worked estimate: caching the hint prompt

[Prompt design as engineering](02-prompt-design-as-engineering.md) estimated a hint call at about 2,400 input tokens, of which about 990 are stable instructions and examples. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) assumed 900,000 hint requests a month. Work in units of one input token at the base price, so no dollar figure is needed. The reference material gives the ratios: a cache read costs about 0.1 times the base input price on most models and 0.05 times on `claude-opus-5-5`; a five-minute cache write costs 1.25 times.

- Requests per minute: 900,000 ÷ (30 × 24 × 60) = 900,000 ÷ 43,200 ≈ 21. An average gap of about 3 seconds is far below the five-minute lifetime, so almost every request reads a warm cache; quiet hours rewrite it a few times.
- Uncached input per call: 2,400 units.
- Cached input per call at 0.05: 990 × 0.05 + (2,400 − 990) = 49.5 + 1,410 = 1,459.5 units, about 39% less.
- At 0.1: 99 + 1,410 = 1,509 units, about 37% less.
- Writes: say 300 a day when gaps exceed five minutes (an assumption). 300 × 990 × 1.25 ≈ 371,000 units a day, against about 30,000 calls × 941 units saved ≈ 28 million units a day. The writes are about 1% of the saving.

Two conclusions follow. Caching is worth its one line of code here, and the 1-hour lifetime is not, because traffic keeps the five-minute entry warm. And the 990-token prefix clears a 512-token minimum but not a 1,024-token one: on a model with the higher minimum, the same code would cache nothing and report no error. The answer is the integration test above, run against whichever model is pinned.

A second breakpoint after the task text would pay off only for exercises asked about several times within five minutes. Measure `cache_read_input_tokens` by exercise before adding one.

## Batches and token counting

**Message Batches** (`client.messages.batches.create({ requests })`) run many requests asynchronously at 50% of the standard price. Each request has your own `custom_id` and the usual `params`. You poll `client.messages.batches.retrieve(id)` until `processing_status` is `"ended"`, then iterate `client.messages.batches.results(id)`. Documented limits at the time of writing: 100,000 requests or 256 MB per batch; most finish within an hour, at most 24 hours; results kept for 29 days.

Results arrive in any order, so key everything by `custom_id`, never by position. Each result has its own type (`succeeded`, `errored`, `canceled` or `expired`), so an ended batch may still hold failures to retry.

Batches suit work nobody is waiting for. In Hoist, that means authoring-time jobs: a candidate model-written explanation for each hand-written pattern in `lib/checker/explain-error.ts`, for a person to review, or fresh eval answers after a prompt change ([Evals](08-evals.md)). A `custom_id` such as `explain_<pattern-id>_v3` ties each result to its input and prompt version. The hint, which a learner waits for, is not a batch job.

**Token counting** (`client.messages.countTokens({ model, system, messages })`, returning `input_tokens`) tells you a request's input size without running it. Counts are specific to the model, so pass the id you will call, and do not estimate with another vendor's tokenizer; the reference material says those undercount by roughly 15 to 20% on ordinary text and more on code. Use it in a unit test that fails if the hint prompt for the largest realistic context exceeds its budget, and before a migration, to see how a new tokenizer moves your costs.

## Errors and retries

Other failures arrive as HTTP errors, which the SDK turns into typed exceptions. Catch them from most specific to least, never by matching message text.

| HTTP status | Error type | TypeScript class | Retry? |
|---|---|---|---|
| 400 | `invalid_request_error` | `Anthropic.BadRequestError` | No: fix the request |
| 401 | `authentication_error` | `Anthropic.AuthenticationError` | No: alert the on-call engineer; the key is wrong |
| 403 | `permission_error` | `Anthropic.PermissionDeniedError` | No |
| 404 | `not_found_error` | `Anthropic.NotFoundError` | No: often a mistyped or retired model id |
| 429 | `rate_limit_error` | `Anthropic.RateLimitError` | Yes, after the `retry-after` delay |
| 500 and above, including 529 `overloaded_error` | `api_error`, `overloaded_error` | `Anthropic.InternalServerError` | Yes, with backoff |
| No response | none | `Anthropic.APIConnectionError` | Yes |

All of these extend `Anthropic.APIError`; the HTTP ones carry a `status` and a `type`. In TypeScript, `APIConnectionError` is itself a subclass of `APIError`, so check it before the general case.

**The SDK already retries:** twice by default (`maxRetries: 2`), with exponential backoff, on 408, 409, 429, 5xx and connection errors. The default timeout is ten minutes per attempt (TypeScript takes milliseconds), and timeouts are retried, so the worst case is the timeout times one plus the retry count. For the hint route:

- Defaults: 10 minutes × (2 + 1) = 30 minutes before the route gives up. For non-streaming requests with a large `max_tokens`, the TypeScript SDK raises the default timeout further, up to 60 minutes.
- The route's settings, `timeout: 20_000` and `maxRetries: 1`: 20 seconds × (1 + 1) = 40 seconds.

Thirty minutes is not a hint; it is a stuck request holding a server connection. Forty seconds is still long, so the hint panel must stay usable while it waits. If your code adds its own retry loop, attempts multiply: three of yours times three of the SDK's is nine calls. Choose one layer to retry and set the other to zero. [Resilience patterns](../08-system-design/09-resilience-patterns.md) covers budgets and jitter.

For the hint, log the class, status and request id, and return `null`; a learner never sees an API error. An `AuthenticationError` or `NotFoundError` will fail every request until someone acts, so it should raise an alert, not just a log line ([Observability and tracing for model-backed features](09-observability-for-model-features.md)).

## Citations on documents

**Citations** let the model point at the exact source text behind each claim. You send source material as `document` content blocks and set `citations: { enabled: true }` on each one (all documents or none). The reply then comes back split into several text blocks, and the cited ones carry a `citations` array. Each citation includes the `cited_text`, a `document_index` and `document_title`, and a location whose shape depends on the source: character ranges (`char_location`) for plain text, 1-based page ranges (`page_location`) for PDFs, and block ranges for custom content.

This is the vendor's form of the advice in [Retrieval-augmented generation](04-retrieval-augmented-generation.md): an answer is only as checkable as its links to sources. Because the location comes from the API, not the model's prose, your code can check that `cited_text` really appears at that range in the document you sent, and link to the right chapter and heading. A [handbook support assistant](../11-ai-system-design/05-handbook-support-assistant.md) answering from these chapters is the natural Hoist use. PDFs, page citations and scans are in [Multimodal inputs and document understanding](18-multimodal-and-document-understanding.md). Remember that citations and `output_config.format` cannot share a request; if you need both, make two calls.

## When to use the Agent SDK

Ask the two questions from the surfaces table again for a specific job.

Use the **Messages API** directly, with or without the tool runner, when the job is a single call or a fixed workflow with your own tools, inside your product's request path. The hint, an error explanation and a glossary-aware hint belong here, with full control of inputs, outputs, logging and cost.

Use the **Claude Agent SDK** for open-ended work over files and commands, the kind a coding agent does, when you are willing to host it; it brings its tools, context management, hooks, permissions and subagents. In Hoist, the candidate is the exercise-drafting agent from [Building agents](06-building-agents.md): read a lesson, write an exercise file, run `scripts/validate-content.ts`, read the errors, repair. You would configure that harness rather than write it. Run it in CI, in a disposable checkout with no production credentials, because its shell tool has its process's permissions. [Agent reliability](07-agent-reliability.md) covers the sandboxing, and [Lesson authoring agent](../11-ai-system-design/04-lesson-authoring-agent.md) carries the design through.

Use **Managed Agents** when you want the vendor to run the loop and the sandbox: long-running sessions with their own container, versioned agent configurations, or agents on a schedule with no scheduler of your own. It is a beta, your files must be uploaded or a repository mounted, and not every cloud platform that serves the models offers it. For Hoist, a nightly content audit kept off the app server is the plausible case.

Use neither agent product for a feature a learner waits on: an agent's cost and duration vary from run to run, and the hint needs no files or shell.

## What I would choose for Hoist

For the first model-backed feature, I would build the hint route above: one Messages API call through `@anthropic-ai/sdk`, on the server, behind `AssistantProvider`, with structured output, a cached system prompt, a pinned model, a 20-second timeout with one retry, and every failure returning `null`.

- **Why:** a hint is one call with known inputs, so a harness adds code and cost for nothing. The server route keeps the key secret and the policy at `connect-src 'self'`, and every failure ends where Hoist is today: no extra hint.
- **What it gives up:** guests get no model hint, nothing streams, the hint cannot look up glossary terms, and the in-memory limiter allows the full rate on each server process.
- **When to revisit:** add the glossary tool, through the tool runner, when eval cases fail for want of a definition. Move the limiter to the database when Hoist runs more than one process. Adopt the Agent SDK for authoring only after measuring the simpler draft-and-repair workflow. [Case study: an AI tutor inside Hoist](21-case-study-an-ai-tutor-in-hoist.md) traces the whole feature.

## Key takeaways

- Everything is one endpoint, `POST /v1/messages`; tools, structured outputs, caching and citations are features of it, and the main design choice is the surface: single call, your own loop, the tool runner, Managed Agents or the Agent SDK.
- Look model facts up in the Models API and the documentation, pin one exact id in a reviewed constant, and treat every migration as a planned change, because models change request rules and token counts, not just quality.
- Branch on `stop_reason` before reading content; a refusal is an HTTP 200, a `max_tokens` stop is incomplete, and a failed tool goes back as a result with `is_error: true`.
- Prompt caching is a byte-exact prefix match in the order tools, system, messages; verify it with `cache_read_input_tokens` in a standing test, because nothing errors when it breaks.
- Model calls belong on your server, where the key stays secret and your content security policy stays tight, with your own validation on both sides of the call and retry arithmetic done before you ship.

## Try it

Build the hint route in a scratch Next.js app, in under an hour.

1. Create `app/api/assistant/route.ts` that accepts an `AssistantContext`-shaped body, validates it with a Zod schema like the one in this chapter, and returns `{ hint: string | null }`.
2. Put the model call behind a small interface you own, such as `interface HintModel { ask(prompt: BuiltPrompt): Promise<string | null> }`, and pass it into the handler. Write one implementation with `@anthropic-ai/sdk` and one fake that returns canned replies.
3. Write tests with the fake for at least four cases: a good hint; a reply containing a code block (expect `null`); a reply over 400 characters (expect `null`); and the fake throwing (expect `null` and a 200 status).
4. Add one real call behind an environment flag: a test that runs only when `RUN_LIVE_MODEL_TESTS=1` and `ANTHROPIC_API_KEY` are set. Send the same prefix twice and assert that the second response has `cache_read_input_tokens` above zero. If not, find out why from this chapter's table.

Then write two sentences on what your route does when the model is slow, and how long a learner could wait in the worst case.

## Senior signals

- They name the surface before writing code, saying who runs the loop and where the tools execute, and they choose the one with the least they have to own.
- They can show, from logged `usage` fields and a standing test, that caching works today, and they know which change would silently break it.
- They do the worst-case arithmetic for timeouts and retries across every layer, and they make sure every model failure ends in a state the product already supports.

---

Next: [Multimodal inputs and document understanding](18-multimodal-and-document-understanding.md)
