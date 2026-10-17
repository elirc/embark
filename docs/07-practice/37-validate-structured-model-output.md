# Exercise 37: Validate structured model output, with retries

> **Level:** 5 AI
> **Time:** 5 to 8 hours
> **Draws on:** [TypeScript at scale](../01-foundations/05-typescript-at-scale.md), [Error handling as design](../02-design/05-error-handling-as-design.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md), [Structured outputs and tool use](../10-ai-engineering/03-structured-outputs-and-tool-use.md), [Safety and security of model-backed features](../10-ai-engineering/13-safety-and-security-of-model-features.md)
> **Summary:** Make a model return a typed hint object, validate it with Zod at the trust boundary, repair or retry within a budget, check meaning as well as shape, and fall back cleanly, all tested against a scripted fake model.

## Goal

Replace the plain string that Hoist's assistant extension point returns with a typed hint object. Build the function that asks a model for one: it parses the reply at the boundary, checks the hint's meaning against the learner's files and the solution, asks again with the error when that is worth it, and otherwise returns the next authored hint. Prove with a scripted fake model and a property test that it always returns a checked hint or the fallback, and never throws.

This is the first exercise of Level 5. At this level the system contains a component whose output varies from run to run, and you are graded on how you constrain and measure that output, not on how clever your prompt is.

## Background

**Model output is untrusted input.** Untrusted input is data your code did not produce and cannot vouch for. A request body is the classic case. A model's reply is in the same class: text from a component you do not control, shaped partly by the learner's own code, and it can be malformed, cut short, or well formed and wrong.

Hoist already validates every trust boundary with Zod:

| Boundary | Hoist's check today | On failure |
|---|---|---|
| `POST /api/progress/sync` body | `readBody` in `lib/auth/api.ts`: size limit, `JSON.parse`, then `SyncRequestSchema.safeParse` from `lib/progress/sync-schema.ts` | A 400; nothing is applied |
| Messages from the sandbox | `parseSandboxMessage` in `lib/runner/types.ts`: a `safeParse` that returns `null` | The message is dropped |
| Authored content | Schemas in `lib/content/schemas.ts` check shape; cross-file rules live in `lib/content/references.ts`, `lib/content/standards.ts` and `scripts/validate-content.ts` | The build fails |
| A model's hint (this exercise) | Your schema, then your semantic checks | Repair, retry or fall back |

The third row holds the main idea. The header comment of `lib/content/schemas.ts` says schemas validate *shape*, and rules that need more context, such as "solutions pass their checks", live elsewhere. A model reply needs both layers. A schema can say `line` is a positive integer. It cannot say line 14 exists in the learner's file.

**What exists today.** `lib/workspace/assistant.ts` defines `AssistantProvider` with one method, `suggestHint(ctx): Promise<string | null>`, and a `NoopAssistantProvider` that returns `null`. `AssistantContext` carries the item kind and id, the instruction, the learner's `files`, the last failing check message and `hintsShown`. In `components/workspace/HintPanel.tsx`, the `AssistantHint` button awaits `suggestHint` inside `try`/`finally` with no `catch`. A provider that throws leaves the learner with a button that did nothing and an unhandled promise rejection. That is why "never throws" is an acceptance criterion here.

**The hint ladder.** SPEC.md section 5.8 gives each task three hints: a nudge, a concept reminder with a link to the lesson, and a near-solution with blanks. `HintsSchema` in `lib/content/schemas-base.ts` is a tuple of three non-empty strings. Your structured hint names its rung, so code can refuse a hint that jumps ahead of the learner.

**What a constrained format buys.** Many model APIs can constrain a reply to a JSON Schema. The Claude API calls this structured outputs: JSON outputs take a schema as `output_config.format`, and strict tool use (`strict: true` on a tool definition) guarantees a tool call's `input` matches its schema ([Building with the Claude API and the Agent SDK](../10-ai-engineering/17-building-with-the-claude-api-and-agent-sdk.md)). This makes shape errors rare. It does not make your checks unnecessary:

- The supported schema subset has no `minLength`, `maxLength`, `minimum` or `maximum`; the SDK strips them and checks them on the client.
- A reply cut off at the token limit (`stop_reason: "max_tokens"`) may be incomplete, and a refusal (`stop_reason: "refusal"`) may not match the schema at all.
- No schema expresses meaning. "Does not paste the solution" is not a JSON type.

You also want the code to work with a provider or local model that offers no constraint. So the fake model in this exercise sends every kind of bad reply.

## Constraints

- A scratch project: TypeScript in strict mode, Zod 4 (the major version in Hoist's `package.json`), Vitest, and fast-check for step 6.
- The model sits behind your own `ModelClient` interface. No vendor SDK type appears outside one adapter file.
- Tests use a scripted fake that returns, in order, the replies a test gives it: valid output, malformed JSON, wrong types, extra fields, truncated output, an empty answer, a refusal, and a well-formed answer that pastes the solution. A script step can also throw, or take simulated time.
- No network in tests: a Vitest setup file replaces `globalThis.fetch` with a function that throws. Time is injected.
- Real-model runs are optional, live in a separate script, read the key from an environment variable, and stop at a spend cap you write at the top of your README. Add `.env` to `.gitignore` before you create it.
- `getHint` never throws and never returns an unchecked value.

## Steps

1. **Write the schema and the parse function.** The parse function returns a **discriminated union**: object types that share a literal field, here `kind`, so the compiler narrows on it ([TypeScript at scale](../01-foundations/05-typescript-at-scale.md)).

   *Illustrative sketch, not code from the repository. Hoist's `suggestHint` returns a string today.*

   ```ts
   import { z } from "zod";

   export const HINT_LEVELS = ["nudge", "concept", "near-solution"] as const;

   export const StructuredHintSchema = z.strictObject({
     text: z.string().trim().min(1).max(500),
     lines: z.array(z.strictObject({ file: z.string().min(1), line: z.number().int().min(1) })).max(3),
     level: z.enum(HINT_LEVELS),
     revealsCode: z.boolean(),
   });
   export type StructuredHint = z.output<typeof StructuredHintSchema>;

   export interface ModelReply { stop: "done" | "length" | "refused"; text: string }
   export interface ModelClient {
     complete(req: { messages: { role: "user" | "assistant"; content: string }[] }): Promise<ModelReply>;
   }

   export type ParseResult =
     | { kind: "ok"; hint: StructuredHint }
     | { kind: "empty" | "truncated" | "refused" }
     | { kind: "not_json" | "wrong_shape"; detail: string };

   export function parseHintReply(reply: ModelReply): ParseResult {
     if (reply.stop === "refused") return { kind: "refused" };
     if (reply.stop === "length") return { kind: "truncated" };
     if (reply.text.trim() === "") return { kind: "empty" };
     let json: unknown;
     try {
       json = JSON.parse(reply.text);
     } catch (e) {
       return { kind: "not_json", detail: String(e) };
     }
     const parsed = StructuredHintSchema.safeParse(json);
     return parsed.success
       ? { kind: "ok", hint: parsed.data }
       : { kind: "wrong_shape", detail: z.prettifyError(parsed.error) };
   }
   ```

   Each entry in `lines` names its file, because `AssistantContext.files` can hold several. `strictObject` makes an extra field an error: if the model starts sending a `solution` key, you want to know. Order matters too. A truncated reply is usually invalid JSON as well, but you want it counted as `truncated`, because the remedy differs. Write one test per fixture before the function.

2. **Add semantic checks.** These need context, so they take the hint, `ctx` and the solution, and add the failure kinds `bad_line`, `leak`, `ladder` and `voice`. `AssistantContext` carries only what the learner sees, so your stand-in passes the solution (an exercise's `solution`, or a project step's `filesAfter`) to the checker separately. It never goes to the model.

   - **Lines exist.** Every `file` is a key of `ctx.files`, and every `line` is at most that file's line count.
   - **No long piece of the solution.** Collapse every run of whitespace to one space in both texts. The hint fails if it contains any 40-character window of the solution that is not also in the learner's current files. Forty characters is about one statement: `return items.filter((item) => item.done);` is 41. Naming `filter` or `>=` stays allowed, because a concept hint often must. Test the boundary: 39 shared characters pass, 40 fail, and 60 characters the learner already wrote pass. Then run the check over Hoist's authored hints for a few items. The share it rejects is your false-positive rate, and it tells you whether 40 is right.
   - **The flag agrees with the facts.** `revealsCode` is the model's claim. A leak with `revealsCode: false` is still a leak, and a `nudge` with `revealsCode: true` breaks the ladder.
   - **The rung fits.** The level's index in `HINT_LEVELS` is at most `ctx.hintsShown.length`. With no hints shown, only a nudge is allowed.
   - **Second person.** The text contains "you" or "your" and does not open with "The learner" or "The student". This is a heuristic; record how often it rejects a hint you would accept.

   Estimate the leak check's cost before you build it. Put the hint's 40-character windows in a set (at most 461 for 500 characters), then look up each window of the solution, skipping any found in the learner's files. For a 3,000-character solution and 3,000 characters of learner code, that is 461 + 2,961 + 2,961 = 6,383 strings, about 255,000 characters hashed: far less than one network round trip. Then measure it.

3. **Write the retry policy.** A **repair retry** resends the conversation with the rejected reply and a short message saying exactly what was wrong, built from `detail` or the broken rule. Put a table like this in your README and defend or change each row.

   | Failure kind | Retry? | Why |
   |---|---|---|
   | `not_json`, `wrong_shape` | Yes, with the parse detail | Models usually fix a stated, specific mistake |
   | `bad_line`, `ladder`, `voice` | Yes, with the broken rule | The message is specific and the fix is local |
   | `truncated` | Yes, asking for a shorter hint | The same request is likely to be cut off again |
   | `leak` | Yes, once, asking for the idea, not the code | A second leak is a pattern, so fall back |
   | `empty` | No | Treat it as "nothing to add" |
   | `refused` | No | Asking again rarely changes a refusal, and costs a full attempt |
   | Thrown error or timeout | No repair | A transport problem; [Resilience patterns](../08-system-design/09-resilience-patterns.md) covers backoff, but a waiting learner leaves no room for it |

   Bound the loop twice: at most `maxAttempts` calls, and a total time budget from the click. Give each call only the time that remains, and start no call when less than a minimum remains. In production a per-call timeout abandons a slow call, though you may still pay for the tokens it generated. In tests the fake advances an injected clock by its scripted delay, and your timeout helper reads that clock.

   A worked estimate for the numbers. These are assumptions to replace with measurements. One attempt (about 2,000 input tokens, a 150-token reply) takes 1.5 seconds at the median and 3.5 seconds at the 95th percentile. A learner who clicked "Ask the assistant" waits about 8 seconds before the answer stops being useful.

   - Two attempts at the 95th percentile: 2 × 3.5 = 7 seconds, inside 8.
   - Three attempts: 3 × 3.5 = 10.5 seconds, outside it. A third attempt would mostly end as a timeout that may still cost tokens.
   - With a 1.5-second minimum to start a call, a 6.6-second first attempt leaves 1.4 seconds, so the function falls back at once.

   For Hoist I would choose `maxAttempts = 2` and an 8-second budget. The fallback is a tested, authored hint every learner already gets, so a quick fallback beats a slow rescue.

4. **Fall back to the next static hint.** When the loop ends without a checked hint, return the next authored hint: `{ source: "authored", hint }`, against `{ source: "model", hint, attempts }` on success. Its `level` comes from its position in the tuple, and its `lines` is empty. When all three are already shown, return `{ source: "none" }` and let the panel say the assistant has nothing to add. `AssistantContext` holds `hintsShown` but not the hints still to come, so pass the item's three hints to the provider when you create it. No error text ever reaches the learner from this path.

5. **Count every outcome.** Inject a `Metrics` interface with one method, `increment(name, labels)`. Count attempts, failures by kind, repairs, fallbacks by the kind that caused them, and successes by attempt number. Labels hold kinds and numbers only, never learner code or hint text. One test runs the whole fixture table and asserts the exact counters. A rising `leak` or `wrong_shape` count after a prompt change or model upgrade is often the first sign of a break; [Exercise 40](40-trace-a-model-backed-feature.md) adds traces.

6. **Write the property test.** A **property test** generates many inputs and checks a rule that holds for all of them ([TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md)). Here each input is a whole script for the fake model.

   *Illustrative sketch, not code from the repository. `setup`, `checkMeaning`, `fallbackFor`, `CTX`, `SOLUTION` and `FIXTURES` are yours to write.*

   ```ts
   import fc from "fast-check";

   const step = fc.oneof(
     fc.record({ stop: fc.constantFrom("done", "length", "refused"), text: fc.string() }),
     fc.record({ stop: fc.constant("done"), text: fc.json() }),
     fc.constantFrom(...FIXTURES),
     fc.constant({ throws: new Error("network down") }),
     fc.record({ delayMs: fc.integer({ min: 0, max: 10_000 }), reply: fc.constantFrom(...FIXTURES) }),
   );

   it("returns a checked hint or the fallback, and never throws", async () => {
     await fc.assert(
       fc.asyncProperty(fc.array(step, { maxLength: 5 }), async (script) => {
         const { getHint, clock, model } = setup(script);
         const result = await getHint(CTX); // a rejection fails the property
         if (result.source === "model") {
           expect(StructuredHintSchema.safeParse(result.hint).success).toBe(true);
           expect(checkMeaning(result.hint, CTX, SOLUTION)).toEqual({ kind: "ok" });
         } else {
           expect(result).toEqual(fallbackFor(CTX));
         }
         expect(model.calls).toBeLessThanOrEqual(2);
         expect(clock.elapsed()).toBeLessThanOrEqual(8_000);
       }),
       { numRuns: 1_000 },
     );
   });
   ```

   `fc.json()` produces valid JSON text, which gets past `JSON.parse` and exercises your schema. When the property fails, fast-check shrinks the script to a short failing one. Keep it as a named example test.

7. **Optional: run a real model.** Write one adapter implementing `ModelClient` and a script that runs a set of contexts through it. Work out the worst case first. Output is bounded by `max_tokens`, not by the typical 150-token reply, and on models that think, thinking tokens count as output too. With the sketch's `max_tokens` of 1,024: 30 contexts × 2 attempts × (about 2,000 input + at most 1,024 output tokens) is about 120,000 input and at most 61,440 output tokens. Multiply by your provider's current per-million prices, looked up on the day, and set the cap above the total. With the Claude API, pass a shape-only copy of your schema (no length limits) as the format, map the stop reasons before reading content, and still run your own parser on the text.

   *Illustrative sketch, not code from the repository. Check every name against the current SDK documentation.*

   ```ts
   import Anthropic from "@anthropic-ai/sdk";
   import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

   const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

   export const claudeModel: ModelClient = {
     async complete({ messages }) {
       const response = await client.messages.parse({
         model: process.env.HINT_MODEL!, // your choice, never hard-coded
         max_tokens: 1024,
         messages,
         output_config: { format: zodOutputFormat(HintReplySchema) }, // your shape-only copy
       });
       const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
       if (response.stop_reason === "refusal") return { stop: "refused", text };
       if (response.stop_reason === "max_tokens") return { stop: "length", text };
       return { stop: "done", text };
     },
   };
   ```

   Compare what the real model got wrong with your fixture list, and add a fixture for any kind you had not thought of.

## Acceptance criteria

- [ ] Malformed JSON, wrong types, extra fields, truncation, an empty answer and a refusal each have their own kind and their own test.
- [ ] The leak threshold is a named constant; tests show 39 shared characters pass, 40 fail, and the learner's own code does not count.
- [ ] Hints naming a missing file, a line past the end, a rung too high or a false `revealsCode` are rejected.
- [ ] The retry table is in your README, and a test shows each "No" row makes exactly one model call.
- [ ] Tests show the loop stops at `maxAttempts` and at the time budget, using injected time.
- [ ] Every failed path returns the next authored hint or `{ source: "none" }`, with no error text for the learner.
- [ ] A test asserts the exact metric counts for the full fixture table.
- [ ] The property test passes 1,000 scripts, and `vitest run` makes no network call.
- [ ] No key is in the repository or its history.

## Stretch goals

- Add an explicit "nothing to add" variant to the schema, and decide whether your metrics count it as a success or a fallback.
- Replace character windows with syntax-tree fragments, as in [Case study: an AI tutor inside Hoist](../10-ai-engineering/21-case-study-an-ai-tutor-in-hoist.md), and list the leaks each method misses.
- Turn the replies your real-model run rejected into the first cases of an eval set ([Exercise 38](38-eval-suite-for-error-explanations.md)).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Boundary validation | Model text used directly, or cast to a type | Schema with `safeParse`; failures returned as values | One parse function for every reply; truncation, refusal, empty answers and extra fields each have a kind; no vendor type crosses the adapter |
| Semantic checks | None | Lines and leaks checked | Threshold named, justified and tested at its boundary; false-positive rate measured on authored hints; the model's own flag never trusted |
| Retry discipline | Retries until valid, or never | Bounded by attempts | Bounded by attempts and time; per-kind table defended; repair messages carry the exact error; every kind counted |
| Fallback | Errors reach the learner, or nothing renders | Next authored hint returned | Source marked; "all hints shown" handled; fallback rate reported from the counters |
| Test design | Real network or real timers | A fake model covers the fixtures | Scripted fake plus a property test over arbitrary scripts; shrunk failures kept as examples; suite runs in seconds with `fetch` blocked |

## Reflection questions

1. Which failure did the schema not catch? Name the reply, the check that caught it, and what the learner would have seen without that check.
2. Your leak threshold trades false rejections against missed leaks. Which mistake is worse for a learner, and do your measurements support your threshold?
3. Which failure kind was most common in your real-model run, or which do you expect to be? Did your fixtures predict it?
4. If a provider guaranteed schema-valid output, which checks and tests would you delete? Defend each one you would keep.

Back to the [practice set](README.md). Next in Level 5: [Exercise 38: Write an eval suite for error explanations](38-eval-suite-for-error-explanations.md). Back to the [Hoist engineering handbook](../README.md).
