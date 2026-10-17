# Structured outputs and tool use

> **Reading time:** 20 minutes
> **Prerequisites:** [Prompt design as engineering](02-prompt-design-as-engineering.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md), [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md)
> **Summary:** Get typed data instead of prose with schemas, validate it at the trust boundary anyway, retry with care, and let the model propose tool calls that your code decides whether to run.

A language model produces text. Your program wants data: an object with known fields, a decision from a fixed set, a list it can loop over. Somewhere between the two, text has to become data, and that step is where many model-backed features break.

This chapter is about that step. It makes one argument in two halves. First, free text is a poor interface between a model and a program; a **schema** (a machine-readable description of the shape data must have) turns the model into something closer to a typed function. Second, **tool use**, where the model asks your program to run a named function with arguments, turns the model into a planner. It proposes actions. Your code runs them, or refuses.

Hoist has no model in it today. `SPEC.md` (section 5.8) asks only for an off-by-default extension point, the `AssistantProvider` interface in `lib/workspace/assistant.ts`, whose default returns nothing. But Hoist already does what this chapter recommends at its other trust boundaries: every message from the sandbox and every sync request is parsed against a schema before any code trusts it. So the examples here use real Hoist code as the target. A model writes an explanation in the shape of `ErrorExplanation` from `lib/checker/explain-error.ts`, and two illustrative tools wrap `createSandbox` from `lib/runner` and `runTask` from `lib/checker`.

Planning, memory and stopping rules belong to [Building agents](06-building-agents.md), and making tools safe to run unattended to [Agent reliability](07-agent-reliability.md). One vendor's concrete shapes are in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md); every sketch here is vendor-neutral.

## Why free text is a bad API

Suppose you want a model to explain a learner's error. You write a prompt: "Explain this TypeError to a beginner. Give a title, an explanation, a likely cause and a hint." The model answers with four well-written paragraphs. Now write the code that puts the hint in the hint box.

You could split on blank lines. That works until the model writes the explanation in two paragraphs. You could look for a line that starts with "Hint:". That works until the model writes "**Hint:**", or "Fix:", or "Try this:". You could ask for a numbered list. That works until the model adds a friendly sentence before item 1.

Each of these is the same problem. A program that consumes text has to guess where one field ends and the next begins, and the producer is bound by no rule. Compare a function signature: a caller of `explainError(err, files)` knows it gets back an `ErrorExplanation` with four named strings, and the compiler holds the function to that promise.

There are four specific failures to plan for:

- **Format drift.** The same prompt produces different layouts from one call to the next, because generation involves random sampling ([How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains why). A parser tuned on ten sample answers meets an eleventh shape in production.
- **Extra text.** The model adds a greeting or a summary, and the parser fails on it or, worse, includes it in a field.
- **Missing fields.** The model decides the likely cause is obvious and leaves it out.
- **Ambiguous values.** "Line 12" in prose could be the error's line or a line the model suggests you look at. A field named `line`, described as "1-based line in `file` where the error was thrown", has one meaning.

The fix is not a cleverer parser. It is to agree a contract with the model, as you would with any other service, and to enforce it on your side.

## Three ways to get structure

There are three ways to get structured data out of a model. They differ in where the schema lives and what the provider promises.

**1. Ask in the prompt, then parse.** You describe the shape in the instructions ("Reply with only a JSON object with these keys..."), perhaps with an example, and you call `JSON.parse` on the answer. This works with any model. The model usually complies, and "usually" is the whole problem: a code fence around the JSON, a trailing comment or a missing key is enough to break the parse.

**2. Schema-enforced output.** Many hosted model APIs accept a JSON Schema with the request and promise that the reply conforms to it. The provider restricts which tokens the model may produce at each step so that only text matching the schema can come out. This is often called **constrained decoding**. The reply parses, and it has the required keys with the right types. It does not promise the values are sensible. Providers also tend to support only part of JSON Schema, so a rule such as "this string must not contain a code block" may not be expressible there at all.

**3. Tool definitions with input schemas.** You describe one or more tools, each with a name, a description and a JSON Schema for its input. When the model wants one, the reply contains a **tool call**: the tool's name and an arguments object, separate from any prose. Some providers can enforce the input schema strictly, as in option 2. A tool call is the natural shape when the model is choosing an action, and also a common way to get plain structured data: define one tool, such as `submit_explanation`, whose input is the shape you want.

| | Ask and parse | Schema-enforced output | Tool call with input schema |
|---|---|---|---|
| Where the schema lives | In the prompt text | In the request, as a schema | In the request, one schema per tool |
| Reply always parses as JSON | No | Yes, if the reply is complete | Yes, if the call is complete |
| Required fields and types | No | Yes, within the schema features the provider supports | Yes in strict modes, otherwise usually |
| Your own rules (no code blocks, line exists, length limits) | No | Often not expressible | Often not expressible |
| Values are correct | No | No | No |
| Survives a reply cut off at the length limit | No | No | No |
| Lets the model choose between several actions | Only by convention | Only through a union in the schema, if supported | Yes |
| Works with any model | Yes | Only where offered | Only where offered |

Read the bottom half of the table carefully. No option promises that a value is true, and none protects you from a reply that stops early. Hosted APIs report why generation ended, usually in a field called a **stop reason**: the model finished, it hit the output length limit you set, it asked for a tool, or it declined the request. A reply that ended at the length limit can be half an object. A reply where the model declined may have no object at all. Check the stop reason before you parse anything.

## The target: a model-written ErrorExplanation

Hoist already has a schema for error help, though it is a TypeScript interface rather than a Zod schema. `ErrorExplanation` in `lib/checker/explain-error.ts` has a stable `id` for the pattern that matched, four learner-facing strings (`title`, `explanation`, `likelyCause`, `fixHint`), and optional `line`, `file` and `code` for where the error happened. `explainError(err, files)` fills it from a catalogue of hand-written patterns, each of which accepts the V8, SpiderMonkey and JavaScriptCore wordings of an error message where they differ. A unit test in `tests/unit/checker-explain-error.test.ts` requires at least 25 patterns, as SPEC 5.8 asks, and checks that every pattern id is exercised.

The header comment of `explain-error.ts` also states the house rules for the text: second person, plain words, and a `fixHint` that says what to try "without writing the code for them". That last rule matters for a model. A model asked to help will often just write the fix. A schema with four string fields does not stop it.

So imagine a model-backed explainer for what the patterns miss, such as an error from a learner's own `throw`, where today the `generic` fallback can only repeat the message and suggest checking the condition that leads to the `throw`. Its output contract is `ErrorExplanation`. `components/workspace/ErrorCard.tsx`, which renders whatever `explainError` returns, would not need to know whether a pattern or a model wrote it. That is what "closer to a typed function" means in practice.

## Validate anyway

Even with schema-enforced output, treat what the model returns as **untrusted input**: data from outside your control that must be checked before any code relies on it. This is the same rule Hoist follows at every other boundary.

- **Messages from the sandbox.** Learner code runs in a sandboxed frame, so anything it sends could be malformed or hostile. `lib/runner/frame-transport.ts` passes every incoming message through `parseSandboxMessage` (`lib/runner/types.ts`), which calls `SandboxToHostMessageSchema.safeParse` and returns `null` for anything invalid. Invalid messages are dropped.
- **Messages into the sandbox.** In the other direction, `validateHostMessage` in `lib/runner/sandbox/validate.ts` checks the shape by hand, because Zod would add weight to the sandbox bundle and probes `new Function`, which the frame's content security policy forbids. Its comment says plainly that this side is a robustness check, not the security boundary.
- **Sync requests.** `POST /api/progress/sync` reads its body with `readBody` from `lib/auth/api.ts`, which enforces a size limit, parses the JSON and runs `SyncRequestSchema.safeParse` from `lib/progress/sync-schema.ts`. A failing body gets a 400. The schemas go further than types: ids have a maximum length, days must pass `isDay`, and a batch holds at most `MAX_EVENTS_PER_BATCH` (500) events.

A model's reply belongs with the first of these: text from a component you do not control, shaped by inputs you only partly control. Those inputs include the learner's code, and a learner can write a comment that reads like an instruction to the model, an attack called prompt injection ([Safety and security of model-backed features](13-safety-and-security-of-model-features.md)). So parse the reply at the boundary, exactly as the host parses sandbox messages, and let nothing past that point see an unparsed value.

Here is the explanation schema in Zod 4, the major version in Hoist's `package.json`.

*Illustrative sketch, not code from the repository. Hoist has no model-written explanations today.*

```ts
import { z } from "zod";

const LearnerText = (max: number) =>
  z.string().trim().min(1).max(max)
    .refine((s) => !s.includes("```"), "must not contain a code block");

export const ModelExplanationSchema = z.strictObject({
  title: LearnerText(60),
  explanation: LearnerText(400),
  likelyCause: LearnerText(300),
  fixHint: LearnerText(300),
  line: z.number().int().min(1).optional(),
  file: z.string().min(1).optional(),
});
export type ModelExplanation = z.output<typeof ModelExplanationSchema>;
```

Three choices in it are deliberate.

1. **`strictObject`.** An extra key is an error. If the model starts sending a `solution` field, you want to know.
2. **No `id` and no `code` from the model.** The `id` is a stable pattern id for tests and analytics, so your code sets it, for example to `"model"`. The `code` field is the source line, which your code can read from the files. Never ask a model for something you can compute.
3. **Length limits and the code-block rule live in the schema.** A hosted API's schema features may not express them; Zod does, and running them is your job.

### Schema-valid is not the same as correct

A reply can pass every rule above and still be wrong. It can blame line 12 when the error was on line 4. It can name a variable that does not exist. It can hand over the answer in plain words, with no code block at all. So after the shape check comes a second, **semantic** check: rules that need the request's context, not just the reply.

| Layer | Question | Example rule for an explanation | Checked by |
|---|---|---|---|
| Syntax | Is it JSON at all? | The reply parses | `JSON.parse`, or the provider when output is enforced |
| Shape | Are the fields and types right? | Four non-empty strings, optional positive `line` | Zod schema |
| Semantics | Is it consistent with the facts we hold? | `line` and `file` match the `RuntimeError` we sent; every identifier in backticks exists in the learner's files | Your code, with the request in hand |
| Policy | Is it allowed to say this? | No code block; does not quote the task's solution | Your code, with content in hand |

The semantic layer is cheap when you hold the facts. The runtime error already carries `file` and `line` (`RuntimeErrorSchema` in `lib/runner/types.ts`), and `declaredNames(files)` in `explain-error.ts` lists the names the learner declared. Checking that the model's `line` matches and that the names it mentions exist catches a large class of confident nonsense. Checks that need judgment, such as "is this explanation helpful", belong in an offline test suite ([Evals](08-evals.md)), not at the boundary.

## Retries

When validation fails, you have three choices: give up, try again blind, or try again with the error. The third usually works best, because models are good at correcting a specific, stated mistake. A **repair retry** sends the original request again, plus the rejected reply, plus a short message saying exactly what was wrong: "fixHint must not contain a code block" or "line must be 4, the line where the error was thrown".

Zod already produces those messages. Each failed check is an issue with a path and a message, so "fixHint: must not contain a code block" comes straight out of the `refine` call in the schema above.

Retries need rules, or they become the most expensive bug in the feature.

- **Bound them.** One or two retries, never a loop until valid. A model that failed twice on the same input often fails a third time the same way, and every attempt costs time and money.
- **Retry only what retrying can fix.** A validation failure is worth one more try, and so is a reply cut off at the length limit, with a higher limit. A refusal usually is not. A network error or a rate-limit response is a transport problem for the backoff rules in [Resilience patterns](../08-system-design/09-resilience-patterns.md), not for a repair message.
- **Have a fallback.** Decide in advance what the user sees when retries run out. For Hoist it already exists: `explainError` never throws and always returns something.
- **Record every failure.** A rising repair rate is often the first sign that a prompt change or a model upgrade broke something ([Observability for model-backed features](09-observability-for-model-features.md)).

*Illustrative sketch, not code from the repository. `ModelClient` is an interface invented for this chapter, not a vendor SDK.*

```ts
type StopReason = "done" | "length" | "declined" | "tool";

interface ModelReply {
  stop: StopReason;
  text: string;
}

interface ModelClient {
  complete(messages: { role: "user" | "assistant"; text: string }[]): Promise<ModelReply>;
}

type Outcome<T> =
  | { ok: true; value: T; attempts: number }
  | { ok: false; reason: string; attempts: number };

export async function completeValidated<T>(
  client: ModelClient,
  prompt: string,
  validate: (raw: string) => { ok: true; value: T } | { ok: false; error: string },
  maxAttempts = 2,
): Promise<Outcome<T>> {
  const messages: { role: "user" | "assistant"; text: string }[] = [{ role: "user", text: prompt }];
  let lastError = "no attempt made";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const reply = await client.complete(messages);
    if (reply.stop === "declined") return { ok: false, reason: "declined", attempts: attempt };
    const checked =
      reply.stop === "length"
        ? { ok: false as const, error: "the reply was cut off before it finished" } // a real client would also raise the output limit
        : validate(reply.text);
    if (checked.ok) return { ok: true, value: checked.value, attempts: attempt };
    lastError = checked.error;
    messages.push(
      { role: "assistant", text: reply.text },
      { role: "user", text: `That reply was rejected: ${checked.error}. Send a corrected reply only.` },
    );
  }
  return { ok: false, reason: lastError, attempts: maxAttempts };
}
```

The caller turns `{ ok: false }` into the deterministic explanation. Notice what the function does not do: it does not catch transport errors, which propagate to code with its own backoff policy, and it cannot loop past `maxAttempts`.

### A worked estimate: what retries cost

Suppose a model-backed explainer is switched on for errors the patterns do not cover. These numbers are estimates chosen to show the arithmetic, not measurements.

- Requests: 2,000 learners a day each hit 5 such errors, so 10,000 explanation requests a day.
- Size of one attempt: about 1,500 input tokens (task text, files, the error) and 250 output tokens.
- Failure rate: 4% of first attempts fail validation. Assume, pessimistically, that 25% of repair attempts also fail.

With at most one repair (`maxAttempts = 2`):

- Attempts: 10,000 + (10,000 × 0.04) = 10,400 a day, 4% more than with no retries.
- A repair attempt is larger, because it carries the rejected reply and the error: about 1,500 + 250 + 50 = 1,800 input tokens.
- Extra input tokens: 400 × 1,800 = 720,000 a day, against 10,000 × 1,500 = 15,000,000 for first attempts, so about 5% more.
- Fallbacks: 400 × 0.25 = 100 learners a day see the deterministic explanation instead, 1% of requests.

A second repair would cost another 100 attempts a day and rescue at most 75 learners. The bigger cost is waiting: at about 2 seconds an attempt, two repairs mean about 6 seconds for help with an error, while the deterministic card appears at once.

For Hoist I would choose one repair, then fall back. The fallback is not a failure screen; it is the explanation every learner gets today. About 1% of covered errors get the generic text, in return for a bounded worst case and a cost increase you can state in advance. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) goes further.

## Tool use: the model proposes, your code disposes

Structured output gives you one shape back. Tool use lets the model choose what to do next from a menu you define. The basic exchange has five steps:

1. **Request.** Your code sends the conversation and a list of tool definitions: name, description, input schema.
2. **Tool call.** The model replies with a stop reason meaning "I want a tool" and one or more calls, each with an id, a tool name and an arguments object.
3. **Execute.** Your code looks each call up, validates its arguments, decides whether it is allowed, and runs it.
4. **Result.** Your code appends a tool result for each call, matched by call id, and sends the conversation back.
5. **Continue.** The model reads the results and either calls more tools or finishes with a normal reply.

The model never runs anything. It produces a structured request, and your code is the only thing that can act. Every action passes through a function you wrote, where you can check it, refuse it, log it or ask a person first.

### Stop reasons drive the loop

Your loop branches on the stop reason, not on whether the text looks finished.

| Stop reason (generic name) | What it means | What your code does |
|---|---|---|
| Finished | The model has given its final answer | Validate the answer and return it |
| Tool requested | The reply contains one or more tool calls | Run them, append results, call again |
| Length limit | The reply hit the output limit you set | Do not run a half-written call; retry with a higher limit or stop |
| Declined | The model refused the request | Stop and use the fallback; do not loop |

Vendors name these differently; the behaviour is the same. Always check for the last two before you parse a tool call, because a call cut off by the length limit can have truncated arguments.

### Tool errors are results, not exceptions

When a tool fails, do not throw. If the learner's code has a syntax error, or the model asked for an option that does not exist, that is information the model needs. Return it as the tool's result, marked as an error, in words the model can act on: "Unknown value `everything` for `detail`. Use `firstFailure` or `all`."

Hoist's checker already works this way. `evaluateCheck` in `lib/checker/run.ts` wraps every checker in `try`/`catch`; a checker that throws "becomes a failed result, never an exception", and the other checks still run. Throw only for failures in your own machinery, such as a lost database connection, where continuing makes no sense.

### Parallel calls

A model may ask for several tools in one reply. Run independent calls concurrently if that is safe, and send all the results back together, each matched to its call id. Never drop one; a call with no result confuses the next turn. Two calls are not independent if one changes something the other reads, or if they share a resource that does one job at a time. Read-only is not enough. Both Hoist tools below are read-only, but a `Sandbox` runs one `run` at a time and a new `run` cancels the previous one with `RunCancelledError` (`lib/runner/index.ts`). So calls that share a sandbox must run one after the other, or each must get its own sandbox.

*Illustrative sketch, not code from the repository. `ToolClient`, `client.step` and the message shapes are invented for this chapter; real SDK shapes are in [chapter 17](17-building-with-the-claude-api-and-agent-sdk.md).*

```ts
interface ToolCall { id: string; name: string; args: unknown }
interface ToolResult { callId: string; content: string; isError: boolean }
interface ToolTurn { stop: StopReason; text: string; calls: ToolCall[] }

async function runWithTools(client: ToolClient, session: HintSession, maxSteps = 4): Promise<string> {
  const messages: Message[] = [session.openingMessage()];
  for (let step = 0; step < maxSteps; step++) {
    const turn: ToolTurn = await client.step(messages, toolDefinitions());
    messages.push({ role: "assistant", turn });
    if (turn.stop === "done") return turn.text;
    if (turn.stop !== "tool") throw new StopError(turn.stop); // length limit or declined
    const results: ToolResult[] = [];
    for (const call of turn.calls) results.push(await executeCall(call, session)); // one shared sandbox: one run at a time
    messages.push({ role: "tool", results }); // every call answered, in one message
  }
  throw new StopError("step limit reached");
}
```

`maxSteps` is the same idea as `maxAttempts`: a hard cap, chosen in advance. What a sensible cap is, and what to do when an agent reaches it, is a question for [Building agents](06-building-agents.md).

## Designing tools

A tool is an API whose caller is a model. Everything in [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) applies, plus a few rules that matter more because the caller reads descriptions literally and cannot ask you what you meant.

- **Narrow.** One tool does one thing. A `run_code` tool that takes arbitrary files lets the model run code it wrote. A `run_learner_files` tool that takes no files can only run what the learner wrote.
- **Typed.** Enums where the set of values is closed, limits on strings and numbers. Fewer free-form values mean fewer ways to be wrong.
- **Clearly named and described.** A verb-phrase name, and a description of what the tool does, what it returns and when not to use it. It is part of the prompt, so review it like one.
- **Read before write.** Tools to look come before tools to change; better still, a design that needs no write tools.
- **Side effects explicit.** A tool that changes anything says so, and its executor applies a separate policy: an allow-list, a confirmation, a rate limit. Calls may repeat after a timeout, so a write tool must be safe to run twice ([Agent reliability](07-agent-reliability.md) covers idempotent tools).
- **Small results.** A result is resent on every later step. Return what the model needs, not everything you have.

### Two Hoist tools

Here are two tools for a hypothetical hint assistant, built on real functions. Both are read-only. Neither lets the model choose what code runs or which checks apply.

| | `run_learner_files` | `run_checks` |
|---|---|---|
| Wraps | `createSandbox(mode)` from `lib/runner/index.ts`, then `sandbox.run(request)` | `runTask(sandbox, request, checks)` from `lib/checker/run.ts` |
| Model supplies | Nothing (an empty object) | `detail`: `"firstFailure"` or `"all"` |
| Your code supplies | The learner's current files, in a request built by `projectRequest` or `buildRequest` from `lib/checker/request.ts` | The same request, and the current task's `checks` from content |
| Returns | `ok`, the errors, and the first 50 console lines of the `RunResult` | `pass`, and the first failing check's message (or every failing message, for `"all"`) |
| Side effects | None outside the sandbox | None outside the sandbox |
| Limits already enforced | `DEFAULT_TIMEOUT_MS` (5 seconds) per run, the loop guard, `MAX_CONSOLE_ENTRIES` (1,000) | Every check runs; a throwing checker becomes a failed result |

Three details come from the real code, and they shape the design.

First, **where the tools run.** `createSandbox` mounts a sandboxed iframe, so it needs a browser; the content validator runs the checker in headless Chromium through the `/dev/check` harness (`app/dev/check/harness.tsx`) for the same reason. The tool executor must therefore live in the learner's browser, not on a server. That fits the header of `lib/workspace/assistant.ts`: learner code never leaves the browser unless a provider chooses to send it.

Second, **what the model cannot do.** It cannot pass files, so it cannot run its own code in the learner's sandbox. It cannot pass checks, so it cannot invent an easier test and report a pass. It cannot change the timeout. Each choice removes a way to misuse the tool, which is worth more than any description asking the model not to.

Third, **what the results contain.** By the rules in `lib/checker/README.md`, the "Found" clause the checker writes never prints the expected value, and an authored message must never contain the answer. So a check message is safe to show a model whose output a learner will read. The tool returns only `message`, never the `expected` field that a `CheckResult` can also carry. The run result needs more care: `console` can hold up to 1,000 entries, hence the 50-line cap.

*Illustrative sketch, not code from the repository. `HintSession` stands for whatever object holds the current project, task, files and sandbox.*

```ts
const RunChecksInput = z.strictObject({ detail: z.enum(["firstFailure", "all"]) });

async function runChecksTool(
  { detail }: z.output<typeof RunChecksInput>,
  session: HintSession,
): Promise<string> {
  const request = projectRequest(session.project, session.files);
  const result = await runTask(session.sandbox, request, session.task.checks);
  if (result.pass) return "All checks pass.";
  const failures = result.results.filter((r) => !r.pass);
  const shown = detail === "all" ? failures : failures.slice(0, 1);
  return shown.map((r) => `Check ${r.checkIndex + 1}: ${r.message}`).join("\n");
}
```

The arithmetic behind the 50-line cap: at a rough 10 tokens per line, a full 1,000-line console is about 10,000 tokens. Returned on step one of a four-step exchange, it is sent back as input on steps two, three and four: 10,000 × 3 = 30,000 extra input tokens. At 50 lines it is about 500 × 3 = 1,500. The cap loses detail in the rare noisy run; I would accept that until evals show the model needs more.

## A tool registry

Once there is more than one tool, you need a table that maps the name the model sends to the code that runs, together with the schema and description you advertise. That is a **registry**, and [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md) already describes Hoist's clearest one. `checkers` in `lib/checker/run.ts` has the type `CheckerRegistry`, a mapped type over every check type, so a missing, duplicate or mismatched checker fails at compile time. `evaluateCheck` dispatches with one lookup, `checkers[check.type]`.

A tool registry follows the same pattern with one difference: the checker registry's keys come from content already parsed against `CheckSchema`, while a tool name arrives straight from a model's reply. It is untrusted and must be looked up safely.

*Illustrative sketch, not code from the repository.*

```ts
interface ToolSpec<S extends z.ZodType> {
  description: string;
  input: S;
  sideEffects: "none" | "writes";
  run(args: z.output<S>, session: HintSession): Promise<string>;
}

// Ties each entry's `run` argument type to its own `input` schema.
const defineTool = <S extends z.ZodType>(spec: ToolSpec<S>): ToolSpec<S> => spec;

const tools = {
  run_learner_files: defineTool({
    description: "Run the learner's current files in the sandbox. Returns errors and the first 50 console lines.",
    input: z.strictObject({}),
    sideEffects: "none",
    run: (_args, session) => runFilesTool(session),
  }),
  run_checks: defineTool({
    description: "Run the current task's checks against the learner's files. Never reveals expected values.",
    input: RunChecksInput,
    sideEffects: "none",
    run: (args, session) => runChecksTool(args, session),
  }),
} satisfies Record<string, ToolSpec<z.ZodType>>;

type ToolName = keyof typeof tools;
const isToolName = (name: string): name is ToolName => Object.hasOwn(tools, name);

async function executeCall(call: ToolCall, session: HintSession): Promise<ToolResult> {
  if (!isToolName(call.name)) {
    return { callId: call.id, isError: true, content: `Unknown tool "${call.name}".` };
  }
  const spec = tools[call.name];
  const parsed = spec.input.safeParse(call.args);
  if (!parsed.success) {
    return { callId: call.id, isError: true, content: z.prettifyError(parsed.error) };
  }
  try {
    // The cast is the one place the per-tool type is lost; the parse above makes it safe.
    return { callId: call.id, isError: false, content: await spec.run(parsed.data as never, session) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { callId: call.id, isError: true, content: `The tool could not finish: ${reason}` };
  }
}
```

The registry does four jobs, each of which you have already seen in this chapter or in Hoist.

1. **One source of truth.** The definitions sent to the model are generated from the same entries the executor runs, using `z.toJSONSchema` from Zod 4, so the advertised and enforced schemas cannot drift apart, just as `CheckerRegistry` is derived from `CheckSchema`.
2. **A safe lookup.** `Object.hasOwn` rejects inherited names such as `toString`. An unknown name becomes an error result, not a crash.
3. **Validation at the boundary.** Arguments are parsed with the tool's own schema before `run` sees them, as `readBody` parses a body before a route handler sees it.
4. **Failures as results.** A throwing tool becomes an error result, as a throwing checker becomes a failed check.

The `sideEffects` field does nothing yet, because both tools are read-only. It is there so that the first write tool forces a decision: the executor can refuse every `"writes"` tool unless a policy allows it, and a unit test can assert that the list of write tools is exactly the list you reviewed.

## What I would choose for Hoist

If Hoist adds a model-backed hint assistant behind `AssistantProvider`, I would start smaller than a tool loop.

- **First version:** one request per hint, with schema-enforced output where the provider offers it, validated with a Zod schema like `ModelExplanationSchema`, plus semantic checks against the `RuntimeError` and the learner's files. One repair retry, then the deterministic `explainError` result. No tools.
- **Why:** the deterministic explainer already covers the common errors and never fails, so the model only has to add value on the rest. One structured call is easier to test than a loop, and every failure has a decent fallback.
- **What it gives up:** the model cannot check its advice by running the code, so some hints will be plausible and wrong.
- **When to add tools:** when [evals](08-evals.md) show that hints written after running the checks are measurably better. Then add the two tools above: read-only, browser-side, a step cap of about four. Add a write tool, such as one that edits the learner's files, only behind a confirmation the learner clicks ([Designing products around uncertainty](15-designing-products-around-uncertainty.md)). [The AI tutor case study](21-case-study-an-ai-tutor-in-hoist.md) works through the whole design.

## Key takeaways

- Free text is a poor interface between a model and a program; agree a schema, as you would with any other service, so that a model call behaves more like a typed function.
- Prompted JSON, schema-enforced output and tool calls with input schemas each guarantee more than the last, but none guarantees correct values or a complete reply, so check the stop reason before you parse.
- Treat model output as untrusted input and parse it at the boundary with Zod, as Hoist does for sandbox messages and sync bodies; then add semantic checks, because schema-valid is not the same as correct.
- Retry by feeding the validation error back, at most once or twice, retry only failures a retry can fix, and decide the fallback in advance; for Hoist that fallback is the deterministic `explainError`.
- In tool use the model proposes and your code disposes: keep tools narrow, typed, read-first and explicit about side effects, return tool failures as error results, and dispatch through a typed registry that validates arguments before any tool runs.

## Try it

In under an hour, build the boundary for a model-written explanation without calling any model.

1. Write a Zod schema for the learner-facing part of `ErrorExplanation` from `lib/checker/explain-error.ts`: `title`, `explanation`, `likelyCause`, `fixHint`, and optional `line` and `file`. Use `z.strictObject` and add length limits you can defend.
2. Write `validateExplanation(raw: string, error: RuntimeError)`. It parses the JSON, applies the schema, rejects any field containing a code block (three backticks), and rejects a `line` that differs from `error.line`. It returns `{ ok: true, value }` or `{ ok: false, error }`, with a message a model could act on.
3. Write a retry wrapper around a fake model: a function that returns canned replies from an array, one per call. Cap attempts at two. On failure, record the message you would send back.
4. Test it with Vitest against at least five canned replies: a valid object; the same object wrapped in a code fence; one with a code block in `fixHint`; one with an extra `solution` key; and one cut off halfway through. Assert the result and the number of attempts for each, including a case where both attempts fail and the caller falls back.

Then compare your rules with the house rules in the header comment of `explain-error.ts`. Which of them could your validator check, and which would need an eval? [Exercise 37](../07-practice/37-validate-structured-model-output.md) takes this further.

## Senior signals

- They put a schema and a parse step at every point where model output enters the program, and they can name the semantic and policy checks that run after the schema passes.
- They design tools so that misuse is impossible rather than discouraged: no model-supplied code or checks, enums over free strings, read-only by default, and an explicit policy for anything that writes.
- They give every retry and every loop a hard cap and a planned fallback, and they can show the arithmetic for what the retries cost and how long the worst case makes the user wait.

---

Next: [Retrieval-augmented generation](04-retrieval-augmented-generation.md)
