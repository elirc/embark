# How large language models work, for engineers

> **Reading time:** 20 minutes
> **Prerequisites:** [How to use this material](../00-how-to-use-this.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
> **Summary:** Tokens, context windows, sampling, why the same prompt gives different answers, and what models are reliably bad at, explained as properties of a component you have to engineer around.

A **large language model**, or model for short, is a program that takes a sequence of tokens and returns a probability for every token that could come next. That is the whole contract. Everything that looks like conversation, reasoning or knowledge is built by calling that function again and again.

You do not need to know how the model was trained to build good software with it. You do need to know its contract precisely, because almost every engineering decision in this section follows from it. If you think of a model as a person, you will trust it in ways it has not earned. If you think of it as a database, you will expect the same stored answer every time, and you will not get it.

This chapter treats the model as a component with a known interface and known failure modes. The contrast throughout is Hoist's feedback system, where every message a learner sees after a failed check comes from deterministic code. By the end you should be able to say exactly what would change if a model wrote those messages instead.

Prompt structure belongs to [Prompt design as engineering](02-prompt-design-as-engineering.md), typed output to [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), testing to [Evals](08-evals.md) and cost to [Cost and latency engineering](10-cost-and-latency-engineering.md). This chapter gives you the vocabulary those chapters assume.

## A function that predicts the next token

Start with the smallest accurate description. You give the model a list of tokens. It returns a **probability distribution** over its vocabulary: a number between 0 and 1 for every token it knows, adding up to 1. Given the tokens for "The loop never", the token for " ends" might get 0.41, " stops" 0.22, " finishes" 0.09, and tens of thousands of others share the rest.

The model does not return text. Text comes from a loop that your vendor runs for you:

1. Turn the input text into tokens.
2. Ask the model for the distribution over the next token.
3. Pick one token from that distribution. This step is called **sampling**.
4. Append the chosen token to the sequence.
5. Stop if the token is a special end marker, a stop sequence you supplied appears, or the output reaches its length limit. Otherwise go back to step 2.

*Illustrative sketch: no real SDK works at this level, and `nextTokenDistribution` is not a real API.*

```ts
function generate(prompt: Token[], maxOutput: number): Token[] {
  const sequence = [...prompt];
  const output: Token[] = [];
  while (output.length < maxOutput) {
    const dist = nextTokenDistribution(sequence); // one full model step
    const token = sample(dist);                    // where variation comes from
    if (token === END) break;
    sequence.push(token);
    output.push(token);
  }
  return output;
}
```

Three engineering facts fall out of this loop.

**Output length drives latency.** The model reads all the input tokens in one parallel pass, which is fast per token. It produces output tokens one at a time, because each step needs the token chosen before it. A request that writes 1,000 tokens spends roughly ten times as long generating as one that writes 100. When a model-backed feature feels slow, look first at how much it writes.

**Every token is a choice.** Each later step sees earlier choices as input, so two runs that pick different words in the first sentence can end with a different structure and a different conclusion.

**The model has no memory between calls.** Each call starts from the tokens you send. A chat that seems to remember is resending the earlier turns every time. Anything the model should "know" about this learner or this lesson has to be in the input.

### A worked estimate: what a model-written explanation would cost in time

Hoist's explanation for the `loop-timeout` error, in `lib/checker/explain-error.ts`, is about 80 words and just under 500 characters across its title, explanation, likely cause and fix hint. Suppose a model wrote one of the same length.

- Output size: about 500 characters ÷ 4 characters per token ≈ 125 tokens. (The next section explains why that ratio is only a guess.)
- Assume the model produces 50 output tokens per second and takes 0.5 seconds before the first token appears. Both are assumptions; measure them for the model you use.
- Time to the full answer: 0.5 + 125 ÷ 50 = 0.5 + 2.5 = 3 seconds.

`explainError` today runs at most 44 pattern tests, parsing the learner's files for a few of them, and returns within a few milliseconds (an estimate; it makes no network call). Three seconds is acceptable for a hint a learner asked for. It is far too slow for something shown on every failed run, and that difference alone decides where a model could fit in Hoist's interface.

## Tokens

A **token** is the unit the model reads and writes: usually a word, part of a word, a punctuation mark or a run of spaces. A **tokenizer** is the fixed program that turns text into token ids and back. Its **vocabulary**, often tens or hundreds of thousands of entries, is learned from a large body of text before the model is trained, by finding character sequences common enough to deserve a single id. That explains most of the surprises.

- **Common English words are cheap.** A frequent word like " loop" is usually one token, including its leading space.
- **Identifiers are split.** A name like `MAX_FOUND_LENGTH` becomes several tokens, perhaps "MAX", "_F", "OUND" and "_LENGTH". Code is full of such names, so it usually needs more tokens per character than prose.
- **Whitespace is not free.** Indentation and blank lines are tokens too, and tokenizers differ in how they merge runs of spaces. The same function indented with two spaces or with four can count differently.
- **Other languages and scripts often cost more.** Text the tokenizer saw less often is split into more pieces, and scripts outside the Latin alphabet can take several tokens per character. A translated sentence can cost two or three times as many tokens. [Text, Unicode and encodings](../01-foundations/08-text-unicode-and-encodings.md) explains the byte-level reasons.
- **Tokenizers change between model versions.** The same prompt can count noticeably differently on a vendor's next model, so last year's measurement is not this year's.

"About four characters per token" is a rough first guess for English prose, never a measurement. Code, JSON, numbers and non-English text usually come out worse. When the number matters, for a budget, a limit or a forecast, count it: hosted model APIs generally offer a token-counting endpoint that returns the input count for a request, as that model's tokenizer sees it, without generating a response. Use the one for the exact model you will call. Third-party tokenizer libraries are fine for a rough look, but may not match your vendor's tokenizer.

### A worked estimate: how many tokens is a lesson?

The lesson definition `content/tracks/first-steps/lessons/reading-errors/lesson.ts` is 17,154 characters over 414 lines: TypeScript with prose inside string literals.

- At 4 characters per token: 17,154 ÷ 4 ≈ 4,300 tokens.
- If the file actually tokenizes at 3 characters per token, which is plausible for code-heavy text: 17,154 ÷ 3 ≈ 5,700 tokens.
- The gap: 5,700 − 4,300 = 1,400 tokens, about a third more than the first guess.

A third is the difference between a feature that fits its budget and one that does not. You will measure the real number in "Try it".

## The context window is one budget

The **context window** is the largest number of tokens a model can handle in one call. The important word is "one": input and output share it. If the window is W tokens and you send I input tokens, at most W − I are left for the answer, whatever output limit you ask for.

The input is more than the user's question. It usually includes the **system prompt** (the standing instructions for the feature), examples, retrieved documents or files, earlier conversation turns resent on every call, and tool definitions and results. All of that, plus the output, plus any hidden reasoning tokens (described below), must fit.

### What happens at the edge

There are two edges, and they fail differently.

| Edge | What happens | What your code must do |
|---|---|---|
| The input alone is too large | The API rejects the request with an error before any output | Count tokens before sending; trim, summarise or split the input |
| The output reaches the limit you set, or the window fills | Generation stops mid-answer; the response reports a stop reason saying it hit the limit | Check the stop reason on every response; treat a cut-off answer as a failure, not as a short answer |

The second edge is the dangerous one, because the call returns normally, with text. If your code ignores the stop reason, it will show a learner half a sentence, or try to parse half a JSON object. Check why generation stopped before you use any result.

A long conversation reaches the first edge slowly, because every turn adds to the history that is resent next time. A feature that works in a five-turn test can fail in the fortieth turn of real use. Decide early what you drop or summarise as the history grows, and test that path on purpose.

### More context is not free

It is tempting to send everything: the whole lesson, every file, every hint. There are three reasons not to.

**Cost and latency grow with input.** You pay for every input token on every call, and a long input delays the first output token. The numbers belong to [Cost and latency engineering](10-cost-and-latency-engineering.md); the habit belongs here. Count what you send.

**Long inputs are used unevenly.** Models have tended to use information near the start and end of a long input more reliably than information in the middle, as the paper "Lost in the Middle: How Language Models Use Long Contexts" by Nelson F. Liu and colleagues measured. Newer models do better, but a fact is not reliably "known" just because it appears somewhere in a large input.

**Irrelevant text is noise.** Extra material gives the model more to copy, quote or be distracted by. A short, relevant input often beats a long, complete one.

Hoist already made a choice like this. The AI tutor extension point in `lib/workspace/assistant.ts` defines an `AssistantContext` with only what the learner already sees: the item's kind and id, the instruction text, the learner's files, the first failing check message (`lastFailure`) and the hints shown so far. It leaves out the whole lesson and the solution. That keeps the input small and keeps the solution out of reach, a safety property as much as a cost one. The file's comment also says why no provider ships by default: learner code should not leave the browser unless a provider chooses to send it. [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) covers that side of the design.

## Sampling and why outputs vary

Step 3 of the loop, picking a token, is where most variation comes from. Vendors name the controls differently; the ideas are common.

- **Temperature** reshapes the distribution before sampling. Low values sharpen it towards the most likely tokens; high values flatten it so unlikely tokens are chosen more often. At zero, many systems pick the most likely token every time, which is called **greedy decoding**.
- **Top-k** samples only among the k most likely tokens. **Top-p**, or nucleus sampling, samples among the smallest set of likely tokens whose probabilities add up to p.
- **Stop sequences** and **a maximum output length** end generation early.

Two warnings before you reach for these.

First, **check the documentation for the exact model you use**. Some current hosted models fix their sampling settings and reject a request that sets temperature, top-p or top-k (or sets them to anything other than the default), returning an error rather than ignoring the value. Code that worked on one model version can fail on the next because it still sends a parameter the new model refuses. [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md) covers one vendor's rules.

Second, **a temperature of zero does not make a model deterministic**. Even with greedy decoding, the same request can produce different text, for three more reasons:

- **Batching and hardware.** Hosted models process many requests together on shared hardware. The order of floating-point operations can differ between batches, and floating-point addition is not exactly associative, so tiny numeric differences appear. When two tokens are nearly tied, a tiny difference changes which one wins, and every later token follows from it. [Numbers and floating point](../01-foundations/10-numbers-and-floating-point.md) explains why the order of additions matters.
- **Model updates.** A model name that is an alias, rather than a pinned version, can point to a new model next month. [Model operations for app teams](19-model-operations-for-app-teams.md) covers pinning and migration.
- **Tiny prompt changes.** A changed timestamp, a reordered list or an extra space changes the tokens, and so every distribution after them. Two prompts that look identical to you may not be identical to the model.

The practical rule: design as if every call can return a different answer, because it can. Lowering variation is sometimes useful, for example to keep a classifier stable. Relying on zero variation is a bug.

## Thinking or reasoning modes

Many current models offer a mode in which they generate extra tokens before the answer: working, checking and planning that the user may never see. Vendors call it thinking, reasoning or something similar. Mechanically it is the same loop writing more tokens first, and those tokens become input to the steps that produce the answer.

This often improves accuracy on multi-step problems, such as tracing what a piece of code does. It has three costs that follow directly from the loop.

- **It is slower.** Every reasoning token is an output token, generated one at a time. If a feature writes 125 tokens of answer after 600 tokens of reasoning, it generates 725 tokens. At the assumed 50 tokens per second from earlier, that is 0.5 + 725 ÷ 50 = 15 seconds, against 3 seconds without reasoning.
- **It is billed.** You pay for reasoning tokens even when the vendor does not show them to you.
- **It uses the context window.** Reasoning tokens count against the same budget as everything else in the call.

Some models let you turn reasoning off; others only offer a control over how much effort to spend. For a short task such as choosing one label from a list, extra reasoning often adds time without improving the result. For a task where the model must work something out, it is often worth it. Measure both on your own task with an eval set ([Evals](08-evals.md)) instead of guessing.

## Training cutoff and what the model does not know

A model learns from a fixed collection of text gathered up to a date called its **training cutoff**. It knows nothing newer unless you put it in the input. Two consequences matter.

**Recent changes are missing or wrong.** A library that changed its API after the cutoff will be described as it was before, with confidence. The Hoist repository warns about exactly this in `AGENTS.md`: its version of Next.js has breaking changes, so agents must read the bundled documentation rather than trust what they learned.

**Private knowledge was never there.** A model trained on public text has never seen Hoist's code. It does not know that Hoist's drawing helpers are imported from module names like `hoist/pen`, which `lib/checker/explain-error.ts` teaches learners in its `missing-module` explanation. Asked about a drawing task, a model is likely to suggest browser canvas calls or invent a plausible helper. The text will look right. It will not run.

The model also cannot reliably tell you what it does not know. It has no separate store of facts to check before answering; likely text about an unfamiliar topic still looks like an answer. The response is to put the facts it needs into the input, which is what [Retrieval-augmented generation](04-retrieval-augmented-generation.md) is about, and to check the output against something the model did not write.

## What models are bad at

These failure modes are not bugs the next version will remove. They follow from the contract: a function that produces likely next tokens. Newer models are better at several, so measure rather than assume, but do not design on the hope that they disappear.

| Weakness | Why it follows from the contract | Engineering response | Where it is covered |
|---|---|---|---|
| Exact arithmetic and counting | Numbers are split into tokens and the model predicts likely digits rather than computing them; counting characters means reasoning about pieces it does not see as characters | Do the arithmetic in code; let the model call a tool, or return inputs that your code computes with | [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) |
| Following a long list of rules at once | Each rule competes with every other part of the input for influence on each token; a rule stated once, far from where it matters, is easy to lose | Keep rules few and specific, state the critical ones clearly, and check them in code after generation | [Prompt design as engineering](02-prompt-design-as-engineering.md) |
| Citing sources without retrieval | Training kept patterns, not a lookup table of where each fact came from | Retrieve the source text, put it in the input, and verify that every citation points at text you supplied | [Retrieval-augmented generation](04-retrieval-augmented-generation.md), [Evaluating RAG](05-evaluating-rag.md) |
| Confident fabrication | Fluent, likely text is produced whether or not it is true; there is no built-in "unknown" output | Ground answers in supplied material, validate output, and design the interface so a wrong answer is cheap | [Designing products around uncertainty](15-designing-products-around-uncertainty.md) |
| Determinism | Sampling, batching and model updates all vary the output | Test with properties and pass rates, not exact strings; pin versions; keep deterministic fallbacks | [Evals](08-evals.md), [Model operations](19-model-operations-for-app-teams.md) |
| Knowing when it is wrong | Stated confidence is more generated text, not a measured probability of being right | Measure accuracy yourself on labelled examples; use external checks such as running the code or its tests | [Evals](08-evals.md), [Designing products around uncertainty](15-designing-products-around-uncertainty.md) |
| Telling data from instructions | All input is tokens in one sequence; text from a learner or a web page can read like an instruction | Treat the model as untrusted; keep secrets and powerful actions behind your own checks | [Safety and security of model features](13-safety-and-security-of-model-features.md) |

Read the third column as a pattern. In no row is the answer only "write a better prompt". It is to move the part that must be right into code you control, and keep the model for the part where a likely answer is useful.

## A component with a distribution, not a value

A normal function returns a **value**: the same input gives the same output. A model returns a **sample from a distribution**: one of many possible outputs, most similar, some not. That difference changes testing, contracts and user experience.

### Hoist's feedback is a value

`lib/checker/feedback.ts` implements SPEC section 5.7: every failure is the authored message followed by a concrete "Found:" clause describing what the learner's run produced.

```ts
// From lib/checker/feedback.ts (real code, two excerpts)
export const MAX_FOUND_LENGTH = 220;

export function withFound(message: string, found: string | undefined): string {
  if (!found) return sentence(message);
  return `${sentence(message)} Found: ${sentence(truncateText(found.trim(), MAX_FOUND_LENGTH))}`;
}
```

`sentence` adds a full stop if the text lacks one, and `truncateText` in `lib/runner/format.ts` cuts the clause to 219 characters plus an ellipsis when it is longer than 220. A single value inside the clause is capped separately at `MAX_VALUE_LENGTH`, 120 characters.

Its properties are easy to state and test:

- The same message and run produce the same string, every time, on every device.
- The text after "Found:" is never longer than 220 characters, plus the full stop `sentence` may add.
- The learner sees exactly what the author wrote, plus a description of what the run did.
- The clause describes what was found, never what was expected, so it cannot give away the answer.

`lib/checker/explain-error.ts` does the same for runtime and syntax errors, implementing SPEC section 5.8, which asks for explanations of at least 25 common errors. The file defines 44 patterns in its `patterns` array, each with a stable id such as `loop-timeout` or `not-defined`, plus a fallback that explains any other error by its name (`SyntaxError`, `ReferenceError`, `TypeError`, `RangeError`, or a generic message). Patterns accept the wordings of the three main browser engines. The first match wins, and a pattern that throws is caught and skipped, so `explainError` never throws.

Its header comment states the rule every fix hint follows: say what to try "without writing the code for them". `tests/unit/checker-explain-error.test.ts` checks that there are at least 25 pattern ids and that every one is tested. Because each explanation is fixed text, with only names from the error or the learner's code filled in, an author can read all 44, check each against the rule, and know that what they approved is what learners see.

### What would change if a model wrote those strings

Imagine replacing `explainError` with a model call that receives the error and the learner's code and returns the same four fields. Go through the properties one at a time.

- **Same input, same text?** No. A learner who runs the same broken code twice gets two different explanations, which confuses beginners.
- **A length cap?** Only if your code enforces one; the model can ignore a stated limit or be cut off mid-sentence.
- **Reviewed by an author?** No. There is no fixed set of strings to review.
- **"Never write the code for them"?** No guarantee. The model will follow the instruction most of the time. Sometimes, especially when the fix is one obvious line, it will write the line.
- **Fast and free?** No: about 3 seconds instead of a few milliseconds, plus a cost per call.
- **Correct?** Usually, and sometimes more specific than a fixed pattern. Also sometimes confidently wrong, as in the `hoist/pen` example.

"Most of the time" needs a number before it means anything. Suppose a model writes code into a fix hint in 2% of answers. That rate is an assumption for the arithmetic, not a measurement.

- If Hoist showed 10,000 model-written explanations a day, also an assumption: 10,000 × 0.02 = 200 explanations a day would break the rule.
- To catch the problem in testing, you need enough samples to see it. The chance that one sample is fine is 0.98. The chance that 150 samples are all fine is 0.98^150. Using logarithms: 150 × ln(0.98) ≈ 150 × (−0.0202) = −3.03, and e^−3.03 ≈ 0.048.
- So with 150 test samples, there is still about a 5% chance you see no violation at all and conclude the rule always holds. With 20 samples, 0.98^20 ≈ 0.67: two times in three, a test run of 20 would show nothing wrong.

A handful of manual tries proves almost nothing about a rule that fails 2% of the time. This is the core reason [Evals](08-evals.md) exists as a chapter.

### Consequences for testing

Hoist's unit tests compare exact values, such as `expect(e.code).toBe("console.log(totl);")`. That works because the code returns values. Against a model, an exact-string assertion fails at random, or passes only until the next model update. Change what you assert:

- **Properties, not strings.** Assert that the output parses, stays under the length limit and contains no code: checks your code can run on any sample.
- **Rates, not single results.** Run many samples and assert a pass rate, such as "at least 98% of 500 samples contain no code", and write down why that rate is acceptable.
- **Separate the deterministic parts.** Building the input, parsing the output, enforcing limits and falling back are ordinary code. Test them with ordinary unit tests and a fake model that returns answers you choose, including bad ones. [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) applies unchanged.
- **Keep real-model tests out of the blocking path.** They fail when the model varies, not only when your code breaks; [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) shows what that does to a team's trust in its suite.

### Consequences for contracts

A model's contract is weaker than a function's, so the code around it has to make up the difference.

- **Validate at the boundary.** Check whatever the model returns before the rest of the system sees it, as you would a request body from the network. `app/api/progress/sync/route.ts` validates every body against the Zod schema in `lib/progress/sync-schema.ts` for the same reason. [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) shows how.
- **Define the failure output.** Decide what the component returns when the model is slow, refuses, is cut off or fails validation. In Hoist, the obvious answer for a model-written hint is the existing deterministic explanation.
- **Keep the model advisory where it matters.** The model may suggest; your code decides. A model should never decide whether a learner's check passed. Hoist's checker runs the learner's code and tests its behaviour, and that should stay true.

### Consequences for the user experience

A learner sees one sample and assumes it is the answer. Good interfaces account for that:

- **Label what is generated,** so a learner can tell a model's hint from an author's check message.
- **Keep the core path deterministic.** Running, checking and authored hints must work with the model off, slow or wrong. Hoist's default `NoopAssistantProvider` returns `null`, and the hint panel renders nothing extra.
- **Make wrong answers cheap.** A wrong suggestion the learner can ignore costs little; a wrong "your code is correct" costs a lot. Put the model where its mistakes are the first kind.

[Designing products around uncertainty](15-designing-products-around-uncertainty.md) turns these into interface patterns.

## What I would choose for Hoist

Keep `withFound` and `explainError` deterministic and in charge. They are fast, free and reviewable, and they keep the "never give the answer" rule by construction.

If Hoist adds a model, add it only through the existing `AssistantProvider` interface: an extra hint the learner asks for, shown after the deterministic explanation, labelled as generated, and checked in code before display (length, no code, no solution text). If the call is slow or fails, or the check rejects the output, the learner sees nothing extra and loses nothing.

- **Why:** the core loop of run, check and read feedback keeps its guarantees, and the model is used only where a three-second wait and an occasional weak answer are acceptable.
- **What it gives up:** a model could explain unusual errors more specifically than 44 patterns and a fallback can; learners get that only when they ask.
- **When to revisit:** when an eval suite such as the one in [Exercise 38](../07-practice/38-eval-suite-for-error-explanations.md) shows, on a few hundred real errors, that model-written explanations break the rules at a rate the team has agreed to accept, and the cost per learner fits the budget worked out in [Cost and latency engineering](10-cost-and-latency-engineering.md). [Case study: an AI tutor inside Hoist](21-case-study-an-ai-tutor-in-hoist.md) works through the full design.

## Key takeaways

- A model is a function from a sequence of tokens to a probability distribution over the next token; text comes from sampling that distribution in a loop, one output token at a time, so output length drives latency.
- Tokens are not characters or words: code, whitespace, numbers and non-English text tokenize differently, so treat "four characters per token" as a rough guess and count with the vendor's token-counting endpoint when the number matters.
- Input, output and hidden reasoning share one context window; check the stop reason on every response, and do not assume that more context is cheaper, faster or better.
- The same prompt can give different answers even at zero temperature, because of batching, floating-point order, model updates and tiny prompt changes; some models now reject sampling parameters entirely, so read the documentation for the model you use.
- Treat a model as a component that returns a sample, not a value: test properties and pass rates, validate its output at a trust boundary, keep a deterministic fallback, and keep anything that must be exactly right in code.

## Try it

Spend about 45 minutes measuring the two properties this chapter is built on: token counts and variation.

1. **Count tokens.** With your vendor's token-counting endpoint, or its published tokenizer, for the model you would use, count `content/tracks/first-steps/lessons/reading-errors/lesson.ts` and the four strings of the `loop-timeout` explanation in `lib/checker/explain-error.ts`. Divide characters by tokens for each and note how far each ratio is from 4. Then count a copy of the lesson with four-space indentation instead of two.
2. **Send one prompt ten times.** Ask for a plain-language explanation of `ReferenceError: totl is not defined` for a beginner, in at most 60 words, without writing any code. Send exactly the same request ten times with default settings and save every answer.
3. **Classify the differences.** For each answer, record its word count; whether it stayed under 60 words; whether it contains code the learner could paste, such as a corrected statement; whether it names the corrected variable, which Hoist's own `not-defined` hint also does ("Did you mean `total`?") when it finds a close match; whether it names a misspelling as the likely cause; and whether any two answers are identical. Put the results in a small table.
4. **Compare with Hoist.** Work out which pattern in `explainError` matches the same error and what it says. Write three sentences on what you would need to measure before you trusted the model's version more than the fixed one.

If you find code in even one of the ten answers, look back at the arithmetic for a 2% rate and ask what your ten samples could and could not tell you.

## Senior signals

- They describe a model-backed feature by its contract (what goes in, what distribution comes out, how it fails), and check the stop reason, token count and validation result on every call rather than reading the text and trusting it.
- They estimate latency and token counts with arithmetic before building, label every number as measured or assumed, and replace the assumptions with measurements from the vendor's counting endpoint and from real calls.
- They keep the parts that must be exactly right, such as pass or fail, limits and rules like "never write the answer", in deterministic code, and use the model only where a sometimes-different, sometimes-wrong answer is acceptable and has a fallback.

---

Next: [Prompt design as engineering](02-prompt-design-as-engineering.md)
