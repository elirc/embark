# Designing products around uncertainty

> **Reading time:** 19 minutes
> **Prerequisites:** [How large language models work, for engineers](01-how-llms-work-for-engineers.md), [Error handling as design](../02-design/05-error-handling-as-design.md), [Working with product and design](../06-people/07-working-with-product-and-design.md), [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md)
> **Summary:** Make a sometimes-wrong component safe and useful with honest confidence signals, deterministic fallbacks, human checkpoints and interface patterns that keep the core path working.

A model will be wrong some of the time. Not often, if you have done the work in the earlier chapters, but never zero times. Better prompts, retrieval and evals lower the rate. They do not remove it, because a model returns a sample from a distribution, not a stored answer.

So the question for a product engineer is not "how do I make the model always right?" It is "what happens to the person when the model is wrong?" This chapter argues for one design rule with three parts. Make being wrong **cheap**, so a bad answer costs the person little. Make it **visible**, so they can tell when to doubt an answer. Make it **recoverable**, so they can undo it or ignore it. And arrange the product so the core experience never depends on the model being right.

This is [Error handling as design](../02-design/05-error-handling-as-design.md) applied to a component whose failures look like success. A thrown error is loud. A wrong answer in fluent, confident prose is quiet, and the reader has no stack trace to warn them. Your design has to supply the signal the component does not.

Hoist already practises most of these ideas without any model in it. Its error explanations admit when they are guessing, it has a fallback for every error it cannot classify, and it shows the raw error before the friendly explanation has loaded. This chapter shows where Hoist does each thing today and what a model-backed hint would have to add. How to measure how often a model is wrong belongs to [Evals](08-evals.md); whether to build the feature at all belongs to [The economics and ethics of AI features](20-economics-and-ethics-of-ai-features.md).

## Decide the cost of a wrong answer

Before you design any interface, list every output the model could produce and ask what a wrong one costs. The answer depends on four things:

- **Who sees it.** One learner, or every learner.
- **How long it lasts.** A hint for one attempt, or a lesson sentence that stays for years.
- **Whether the reader can spot it.** A wrong hint that contradicts the check message is easy to doubt. A wrong "your code is correct" is not, because it agrees with what the learner hoped.
- **What it changes.** Text on a screen changes nothing on its own. A recorded pass or a deleted file does.

The table sorts some Hoist-style outputs by harm. Most do not exist in Hoist; they are what a team would be tempted to build next.

| Output | Who sees it | If it is wrong | Can the reader spot it? | Harm | Design response |
|---|---|---|---|---|---|
| An extra hint the learner asked for | One learner, one attempt | A minute of confusion | Often: the check message still says what was expected and what was found | Low | Ship behind a label, with a fallback and a leak check |
| A note on suspicious console output (such as `NaN`) | One learner | They look at correct code for a moment | Yes, if it is worded as a guess | Low | Word it as "this might be" (Hoist already does) |
| A plain-language error explanation in place of `explainError` | One learner, many times a day | They fix the wrong line and lose trust in all explanations | Rarely: beginners cannot judge an explanation of an error they do not understand | Medium | Keep the deterministic one first; add the model only for the generic case |
| A review schedule chosen by a model | One learner, over weeks | Practice too early or too late | No | Low to medium | Show the rule; let the learner change it |
| A glossary definition drafted by a model | Every learner who opens it | A false fact learned by thousands | No | High | Human review before publishing |
| A new practice challenge drafted by a model | Every learner who attempts it | An unsolvable task, or checks that pass wrong code | Sometimes, after much frustration | High | Run the validator, then human review |
| A pass or fail verdict on a task | One learner, recorded | A false pass lets them advance without the skill and puts a wrong mark on their progress and certificate | No | High | Do not use a model; keep the checker deterministic |
| An action with a side effect, such as resetting progress | One learner, permanent | Lost work | Only after the fact | High | The model may only propose; the person confirms |

Two patterns stand out. First, harm rises sharply when the output is permanent or shared: a wrong hint fades when the learner moves on, while a wrong glossary entry is read by everyone. Second, the errors the reader cannot see are the dangerous ones. A false pass is the clearest case: the learner has no reason to doubt it. Errors are not symmetric either. "Your code is wrong" when it is right costs a few minutes; "your code is right" when it is wrong costs the skill the task was meant to teach. Put the model where its mistakes are the cheap kind.

### A worked estimate: how many wrong answers a day

Put numbers on it, so the conversation with product is about sizes. Every figure below is an assumption, to be replaced with measurements.

Suppose 2,000 learners use Hoist on a given day (assumed). Suppose a quarter of them ask for an AI hint, three times each (assumed). That is:

```text
2,000 learners × 0.25 × 3 hints = 1,500 AI hints a day
```

Suppose an eval suite shows 4% of hints are wrong or unhelpful (assumed; [Evals](08-evals.md) shows how to measure this and how wide the uncertainty is):

```text
1,500 × 0.04 = 60 wrong hints a day, about 1,800 a month
```

At two minutes lost per wrong hint (assumed), that is 120 learner-minutes a day, spread across 60 learners, and every one of those learners still has the authored hints and the check message.

Now put the same model on pass or fail. Suppose each of the 2,000 learners runs checks 25 times a day (assumed):

```text
2,000 × 25 = 50,000 verdicts a day
50,000 × 0.01 = 500 wrong verdicts a day at a 1% error rate
```

If half of those are false passes, 250 times a day a learner moves on with a mark they did not earn, and none of them knows it. A 1% error rate sounds better than 4%. It is far worse here, because of where the errors land.

**The trade-off for Hoist:** put the model on optional, labelled, short-lived hints, where a 4% error rate is tolerable, and keep it away from verdicts, where even 1% is not. That gives up the chance of a model grading open-ended work, such as "is this function well named?". Hoist does not need that for its core loop.

## Confidence you can trust

A natural idea is to ask the model how sure it is and hide answers below a threshold. Be careful. When a model writes "I am 90% confident", that number is more generated text, from the same sampling process as the answer. A model can be confidently wrong, and it can hedge on answers that are correct. **Calibration** means that when a source says 90%, it is right about 90% of the time. You cannot assume it for your task without measuring it, and once you measure it, you have an eval you can use instead.

Prefer signals that come from outside the model's own text. These are **proxies**: things you can check that tend to go together with a correct answer.

| Proxy | What it tells you | Cost | Hoist example |
|---|---|---|---|
| Validation passes | The output has the shape and limits you require | Almost free | A hint under 60 words, with no code block, that does not contain a line of the step's solution |
| Retrieval scores | The answer had relevant source material to draw on | Free if you already retrieve | A handbook answer whose best retrieved passage scored low should say it is not sure (see [Retrieval-augmented generation](04-retrieval-augmented-generation.md)) |
| Agreement between samples | Several independent samples say the same thing | One extra call per sample | Ask for the likely cause three times; if the three disagree, show only the authored hints |
| A checker run | The claim can be tested against real behaviour | One sandbox run | If a hint says "your loop runs three times", the recorded calls from the last check either confirm it or do not |
| Consistency with deterministic output | The answer does not contradict facts your code already knows | Almost free | A hint must not contradict the first failing check message (`lastFailure` in the assistant context) |

The last two are the strongest, because they compare the model's claim with something known to be true. Hoist's checker already produces precise facts about the learner's code: each failing check gives its own message saying what was expected, plus what was actually found, such as `3 calls: move(50), turn(90), move(50)` (see `lib/checker/checks/helper-calls.ts`). Any model hint can be tested against them before anyone sees it. Agreement between samples has a real price: three samples turn 1,500 hints a day into 4,500 calls, so keep it for cases where the other proxies are weak ([Cost and latency engineering](10-cost-and-latency-engineering.md) covers that arithmetic).

### Say what you know, in words

Show a signal in words a person can use, not as a percentage. "Confidence: 0.73" means nothing to a beginner. "This might be a mistake" means something.

Hoist does this today without any model. `explainOutputHints` in `lib/checker/explain-error.ts` flags console values that usually mean a mistake: `NaN`, `undefined`, `Infinity` and the text `[object Object]`. The file's header comment says "those hints are guesses and say so", because a learner may print `undefined` on purpose. Every hint string begins "This might be a mistake:", and `components/workspace/ConsolePanel.tsx` lists them under the accessible label "Possible mistakes", in muted text, not in red. The wording carries the confidence.

The same honesty shows in `lib/studio/review.ts`, whose doc comment calls `reviewSchedule` "a transparent practice schedule, not a claim to measure memory or mastery". It uses fixed intervals of 1, 3, 7, 14 and 30 days and does not pretend to know what the learner remembers. Claim exactly what the system can back up, and no more.

### A gate built from proxies

Here is how the proxies might combine into one gate for a model-written hint. The gate runs in Hoist's own code, not inside the provider, because it needs the step's solution, which the workspace already has for the solution reveal and the diff.

*Illustrative sketch, not code from the repository.*

```ts
import type { AssistantContext } from "@/lib/workspace/assistant";

type Verdict =
  | { show: true; text: string }
  | { show: false; reason: "empty" | "too-long" | "has-code" | "leaks-solution" | "contradicts-check" };

const MAX_WORDS = 60;

export function gateHint(
  text: string | null,
  ctx: AssistantContext,
  solutionFiles: Record<string, string>,
): Verdict {
  if (text === null || text.trim() === "") return { show: false, reason: "empty" };
  if (text.trim().split(/\s+/).length > MAX_WORDS) return { show: false, reason: "too-long" };
  if (/```/.test(text)) return { show: false, reason: "has-code" };

  // Any solution line long enough to be distinctive must not appear in the hint.
  const squash = (s: string) => s.replace(/\s+/g, "");
  const hint = squash(text);
  for (const file of Object.values(solutionFiles)) {
    for (const line of file.split("\n")) {
      const l = squash(line);
      if (l.length >= 12 && hint.includes(l)) return { show: false, reason: "leaks-solution" };
    }
  }

  // A crude contradiction test: the hint must not call the code correct while a check is failing.
  if (ctx.lastFailure && /\b(correct|looks right|works)\b/i.test(text)) {
    return { show: false, reason: "contradicts-check" };
  }
  return { show: true, text };
}
```

No rule proves the hint is good. Together they remove the worst failures: a hint that gives away the answer, a long block of text, and a hint that tells a learner with a failing check that all is well. Record the `reason` values: a rising rate of `leaks-solution` after a prompt change tells you something before any learner does. [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) shows how to get the hint in a typed shape.

## Fallbacks

A **fallback** is what the product does when its preferred path cannot give an answer. For a model-backed feature, order the paths like this:

1. **Deterministic path first.** If code can answer exactly, use code. It is fast, free, testable and the same every time.
2. **Model second.** Use the model for the cases the deterministic path cannot cover, and gate its output.
3. **An honest "I do not know" third.** When neither has a good answer, say so, and point to what still helps.

Hoist's error explanations already follow the first and third steps. `explainError` in `lib/checker/explain-error.ts` tries 44 patterns in order, each accepting the V8, SpiderMonkey and JavaScriptCore wordings where those engines differ. If none matches, a function named `fallback` returns a general explanation keyed by the error's name. `SyntaxError`, `ReferenceError`, `TypeError` and `RangeError` each get their own, and anything else gets a general explanation (titled "Your code stopped with an error" for a plain `Error`) that quotes the original message. `explainError` is documented as "Never throws": each pattern runs inside a `try`/`catch` with the comment "A broken pattern must never hide the error itself."

That fallback is the honest third step. It does not pretend to know the cause; it says what kind of problem this is, quotes the browser, and says where to look. Wrong help is worse than general help. A model fits between the two: each explanation carries an `id`, and the general one has the id `generic`, so a model could be asked only in that case. Everywhere else, the tested, reviewed explanation stands.

*Illustrative sketch, not code from the repository.*

```ts
type Explanation = { id: string; title: string; explanation: string; source: "authored" | "model" };

export async function explainWithFallback(
  authored: Explanation,
  askModel: (signal: AbortSignal) => Promise<string | null>,
  isAcceptable: (text: string) => boolean,
): Promise<Explanation> {
  if (authored.id !== "generic") return authored;           // 1. a deterministic answer exists
  try {
    const text = await askModel(AbortSignal.timeout(4_000)); // 2. the model, with a time limit
    if (text !== null && isAcceptable(text)) {
      return { ...authored, explanation: text, source: "model" };
    }
  } catch {
    // Timeout, network failure or provider error: fall through. Record it at debug level.
  }
  return authored;                                           // 3. the honest general answer
}
```

The caller never sees an exception or an empty result; every path ends with something the learner can read. The `source` field travels with the text so the interface can label it.

### "I do not know" is a value

Hoist's `AssistantProvider` interface in `lib/workspace/assistant.ts` already has room for an honest answer. `suggestHint` returns `Promise<string | null>`, and `null` means the provider "has nothing to add". A provider that cannot help should return `null` rather than invent something.

The interface then has to show that value, and here the current code stops short. In `components/workspace/HintPanel.tsx`, `AssistantHint` renders the answer only when `answer?.text` is truthy, so `null` renders nothing. If `suggestHint` throws, the `finally` block clears the busy flag, but nothing catches the error, so it becomes an unhandled rejection and the learner again sees nothing. They pressed a button and nothing visible or audible happened. Should they wait? Press again?

No learner can meet this today, because the default provider is the no-op and the component renders nothing for it. It is a gap to close before a real provider ships. A "cannot help" state should say something like: "The assistant has nothing to add for this step. The hints above and the check message are the best guide." That says the request finished, the silence is deliberate, and where to go next.

## Suggest, do not act

The safest place for a model is one step before a decision, never at it. The model drafts; the person commits. Four patterns make this work:

- **Drafts.** The model writes a proposal in a separate place, not into the person's work.
- **Previews.** The person sees exactly what would change before it changes, for example as a diff.
- **Undo.** If they accept and regret it, one action puts things back.
- **The user commits.** Nothing with a lasting effect happens until a person chooses it.

Hoist already has the parts. `lib/editor/CodeEditor.tsx` keeps a separate undo history for every file, and its `setDoc` handle, used for reset, loading the solution and formatting, is undoable. `lib/editor/DiffView.tsx` shows the learner's file and the step's solution side by side, both read-only. The hint panel asks for confirmation before revealing a solution, with a dialog that says "You can still finish it afterwards, but it will earn half the XP. Hints stay free." The project workspace has its own "Reveal the solution?" dialog.

So a future assistant that suggested a code change would show it as a read-only diff and apply it only when the learner chooses, through the undoable `setDoc` path. For a beginner, prefer a hint in words to any code at all, because the point of the exercise is that the learner writes the code.

### The question an AI hint must answer: what does it cost?

SPEC section 5.8 sets two rules: hints cost nothing, and revealing the full solution halves that task's XP and is recorded (the `solutionRevealed` column in `lib/db/schema.ts`). Those rules are fair because the three authored hints are designed not to give the answer away. The third is "a near-solution with blanks", written by a person who chose exactly what to leave out.

A model-written hint has no such guarantee. If it can leak the solution, a free AI hint becomes a way around the half-XP rule. Per `lib/workspace/assistant.ts`, a provider "receives only what the learner already sees": the task text, their files, the last check message and the hints revealed so far. It never receives the stored solution, so it cannot copy it. But a capable model can write a working solution from the task text alone. Keeping the solution out of the context is necessary, not enough.

There are three honest options:

| Option | Fair to the XP rule? | Useful to a stuck learner? | Risk |
|---|---|---|---|
| AI hints are free, like authored hints | Only if they cannot leak | Yes | A leak gives full XP for an answer the learner did not write |
| AI hints cost the same as the solution | Yes | Rarely: learners will not pay half the XP for a hint that may be wrong | The feature goes unused |
| AI hints are free, offered only after the authored hints, and each one passes a leak gate first | Yes, as far as the gate holds | Yes, for the learners who most need it | The gate misses a solution described in words |

I would choose the third for Hoist. It keeps the promise that hints are free, adds the model only after the reviewed help has run out, and puts a tested check between the model and the learner. Its weakness: a string comparison cannot catch a solution described in words ("call move four times"), so an eval for leaks must run on every prompt or model change. Whatever you choose, state the rule in the product before the feature ships.

## Human in the loop

**Human in the loop** means a person checks or approves the model's work at a set point before it takes effect. It is the right design whenever the table at the start of this chapter says "High" and the output can wait.

### Review queues for authored content

Content in Hoist is permanent and shared, so model-drafted content should pass two gates: an automatic one, then a person. The automatic gate already exists. `scripts/validate-content.ts` (`npm run validate:content`) checks schemas, references, links and the counts the spec requires, then executes the content in headless Chromium: solutions must pass their checks and wrong examples must fail. A draft that fails never reaches a person, which saves the reviewer for questions only a person can answer. Is this explanation true? Is this task fair at this point in the track? Does the hint give too much away?

#### A worked estimate: the review queue

Suppose the team asks a model to draft 150 practice variants (assumed). Suppose the validator rejects 30% of them (assumed), leaving:

```text
150 × 0.70 = 105 drafts for review
105 drafts × 6 minutes each (assumed) = 630 minutes, about 10.5 hours
```

That is a day and a half of one reviewer's time. Compare it with writing 150 variants by hand at 30 minutes each (assumed): 75 hours. The model saves time, and a person still reads every draft.

**The trade-off for Hoist:** review every model-drafted piece of content before it is published, because content is permanent and shared, and sample hints instead, because each hint is seen once by one learner. Reading every hint from the earlier estimate would take 1,500 hints a day at 30 seconds each, which is 12.5 hours a day, every day. Sampling 50 a day takes about 25 minutes. That is enough to notice a new kind of mistake, though not a small change in how often mistakes happen; that needs an eval suite.

Review queues fail quietly: after the fortieth good draft, the forty-first gets a glance. Keep batches small, mix in drafts with planted errors and track whether reviewers catch them, and make rejection one click with a reason from a short list. [The lesson authoring agent design](../11-ai-system-design/04-lesson-authoring-agent.md) builds a full workflow around this.

### Approval before side effects

A **side effect** is any change outside the screen: writing a record, sending a message, deleting a file, changing progress. For these, the rule is that the model proposes and a person approves the specific action, with the specific values, at the moment it happens.

"Allow the assistant to manage my progress" is not approval; it is permission for anything. "Reset progress on *Loops, lesson 3*? Your 4 completed exercises will be marked incomplete." is approval. Hoist's solution dialog has this shape: it names the consequence before the learner confirms. [Building agents](06-building-agents.md) covers approval inside a tool loop, and [Safety and security of model-backed features](13-safety-and-security-of-model-features.md) covers why the model must never be the one that decides a side effect is allowed.

## Interface patterns

Each pattern below answers a specific way that trust in a model goes wrong. Most are ordinary interface work; the difference is that you cannot skip them.

**Label AI content.** Mark generated text where it appears, in words: "Suggested by the assistant". An icon helps sighted users, but the label must be text so a screen reader reads it too.

**Show sources.** Link to the material an answer draws on, so the reader can check it in one click. An answer with no sources is itself a signal.

**Use progressive disclosure.** **Progressive disclosure** means showing a little first and more on request. Hoist's three hints reveal one at a time, and `ErrorCard` keeps the full stack trace in a closed "Show full trace" disclosure. For a model, show a short answer and let the learner ask for more.

**Make output editable.** When the model drafts something the person will keep, such as a note, let them edit it before it is saved. People check text they own more carefully.

**Add feedback controls.** One-click "Helpful" and "Not helpful" buttons, with an optional reason ("wrong", "gave the answer away", "not clear"), give you labelled cases for the eval set. Follow [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) for whatever you record.

**Design loading and streaming states that work with screen readers.** A model call takes seconds. The person needs to know the request is running, and then to hear the result. Three rules from [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) apply:

1. **Put the live region in the page before the answer arrives.** A **live region** is an element whose changes a screen reader announces. Some screen readers ignore a region that is added to the page already filled. Today's `AssistantHint` adds its `aria-live` paragraph at the same moment as its text, which is exactly that case.
2. **Do not stream tokens into a live region.** **Streaming** means showing the answer as it is generated, a few words at a time. Sighted users like it because the wait feels shorter. A screen reader would try to announce each fragment and produce noise. Stream into the visible element, and announce once, when the answer is complete. While the answer is still arriving, `aria-busy="true"` on the visible element tells assistive technology to wait before reading it.
3. **Keep focus where it is.** When a focused button becomes disabled, some browsers move focus away from it, and a keyboard user loses their place. `AssistantHint` disables its button while the request runs. Prefer `aria-disabled="true"` with a guard in the click handler, which keeps the button focusable while still blocking a second request.

Here is a sketch of the states the hint slot needs, with one status region that is always present.

*Illustrative sketch, not code from the repository.*

```tsx
type HintState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "answer"; text: string }
  | { kind: "cannot-help" };

function AssistantHintView({ state, onAsk }: { state: HintState; onAsk: () => void }) {
  const busy = state.kind === "loading";
  return (
    <div className="space-y-2">
      <Button variant="ghost" size="sm" aria-disabled={busy} onClick={() => { if (!busy) onAsk(); }}>
        {busy ? "Asking the assistant…" : "Ask the assistant"}
      </Button>
      {/* Always rendered, so screen readers are already watching it. */}
      <div role="status" className="text-sm">
        {state.kind === "answer" ? (
          <p><span className="font-medium">Suggested by the assistant: </span>{state.text}</p>
        ) : state.kind === "cannot-help" ? (
          <p>The assistant has nothing to add for this step. The hints above and the check message are the best guide.</p>
        ) : null}
      </div>
    </div>
  );
}
```

The button's label changes while the request runs. The result goes into the status region, which is polite by default and waits for a pause rather than interrupting. Errors and timeouts map to "cannot help" too: the learner needs to know only that this route has nothing for them, and which route does.

## Never block the core path

The **core path** is the set of things a person came to do. In Hoist that is: read the step, edit code, run it, see the output, check it, read the check message and the authored hints, and keep their progress. Every one of those must work with the model slow, wrong, switched off or unreachable.

Hoist's design already protects this in several ways:

- **Off by default.** `NoopAssistantProvider` returns `null`, and `AssistantHint` renders nothing for it. SPEC section 3 lists the AI tutor as out of scope and asks only for "a clearly named extension point in the hint panel, switched off".
- **A single switch.** `setAssistantProvider(NoopAssistantProvider)` turns the feature off again: during an incident, one call and no new logic to deploy.
- **The raw error first, the help later.** `lib/checker/explain-client.ts` loads the large explanation module on demand; if it has not loaded when an error arrives, the card "shows the error itself at once and the explanation a moment later". A failed load is retried on the next call.
- **Late answers are dropped.** `AssistantHint` stores each answer with the `resetKey` current when the learner asked and shows it only while that key is still current, so a late answer for an old task never appears under a new one.

The general rules follow from these:

- **Keep the model call separate.** It never sits inside the code path that runs or checks the learner's code.
- **Give every call a time limit.** Decide how long the person will wait, and fall back when it passes. A late answer is often worse than none.
- **Render the deterministic answer first.** Let the model add to it, never replace it while the person is reading.
- **Fail closed for side effects and open for help.** If approval is broken, do nothing. If the hint service is broken, show the authored hints.
- **Test the off state.** Run the end-to-end suite with the no-op provider, with one that always throws, and with one that never answers. A provider that never answers finds the spinner that never stops and the check that waits on the hint.

### What I would choose for Hoist

Keep every part of the core loop deterministic: running, checking, the check messages, the 44 error patterns and their fallback, and the authored hints. Add a model only through `AssistantProvider`, as an extra hint the learner asks for after the authored hints, labelled as generated, gated in code for length, code and solution leaks, limited to a few seconds, and shown with the states above. Draft content with a model only through the validator and a human reviewer.

- **Why:** the guarantees that make Hoist trustworthy (a pass means the code passed, hints never give the answer, nothing is lost when the network fails) stay in code that is tested and reviewed. The model is used where a wrong answer costs a learner a minute and they can see it is a suggestion.
- **What it gives up:** a model could answer open-ended "why is my approach not working?" questions that three authored hints cannot foresee. Learners get that help only when they ask, after the authored help.
- **When to revisit:** when evals show the leak gate catches solutions described in words as well as copied lines, or when the generic fallback turns out to cover a large share of real errors. [Case study: an AI tutor inside Hoist](21-case-study-an-ai-tutor-in-hoist.md) works through the full design, and [An AI tutor for failing checks](../11-ai-system-design/01-ai-tutor-for-failing-checks.md) treats it as a system design problem.

## Key takeaways

- A model will sometimes be wrong, so design for that case first: make a wrong answer cheap, visible and recoverable, and judge each output's harm by who sees it, how long it lasts, whether the reader can spot the error and what it changes.
- Do not trust a model's stated confidence; use proxies you can check, such as validation, retrieval scores, agreement between samples, a checker run and consistency with deterministic output, and say what you know in words, like Hoist's "This might be a mistake".
- Order every answer path as deterministic first, model second and an honest "I do not know" third, and make "nothing to add" a value the interface shows, not a silence.
- Let the model suggest and the person commit: drafts, previews, undo and specific approvals before side effects, with a validator and a human reviewer in front of any permanent, shared content.
- Never let the core path wait on the model: off by default, one switch to turn it off, deterministic output first, a time limit on every call, and accessible loading, answer and cannot-help states.

## Try it

Spend under an hour designing the states of an AI hint for Hoist's hint panel.

1. **Sketch the states.** On paper or in a quick mock, draw the hint panel in three states: loading (the learner has asked and is waiting), answer (a gated hint is shown), and cannot help (the provider returned `null`, threw, or timed out). For each, write the exact words on screen, including the button label and the label on the answer.
2. **Read the real component.** Open `components/workspace/HintPanel.tsx` and compare `AssistantHint` with your sketch. List each state in your sketch that the component does not show today.
3. **Write the acceptance tests.** For each state, write three to five acceptance criteria as checkable statements. Include at least these:
   - Loading: the button's label changes, a second press does not start a second request, focus stays on the button, and Run and Check still work during the wait.
   - Answer: the text is labelled as generated in text, not only by an icon, and a screen reader announces it once, in full, without moving focus.
   - Cannot help: a message is shown and announced, and it points to the authored hints.
4. **Do a keyboard and screen reader pass.** Walk through each state using only Tab, Enter and Space, then write down what a screen reader would say at each step. If you can, check it with a real screen reader. Mark any point where the person would hear nothing.
5. **Add one failure test.** Write the outline of an end-to-end test that registers a provider which never resolves, and list what must still work.

If one of your acceptance criteria cannot be checked by a test or a manual pass, rewrite it until it can.

## Senior signals

- Before building a model feature, they list its outputs and the cost of a wrong one for each, and they move the model away from any place where its errors are hard to see or permanent.
- They replace "the model says it is confident" with checks they can run, such as validation, agreement and comparison with the checker's facts, and they word what the product shows to match what those checks can really back up.
- They review the off, slow and failing states as carefully as the success path, including the keyboard and screen reader experience, and they make sure a model outage never stops a person from doing the thing they came to do.

---

Next: [AI in the development workflow](16-ai-in-the-development-workflow.md)
