# Choosing between prompting, retrieval and fine-tuning

> **Reading time:** 18 minutes
> **Prerequisites:** [Retrieval-augmented generation](04-retrieval-augmented-generation.md), [Evals: testing components that do not give the same answer twice](08-evals.md), [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md)
> **Summary:** Diagnose what is actually missing (instructions, knowledge, behaviour at scale, or no model at all) and pick the cheapest technique that closes the gap, in a fixed order.

A team builds a feature on a hosted model API. The answers are not good enough. Someone says "we should fine-tune it", and a month later the team owns a training pipeline, a labelled dataset and a custom model. The answers are a little better. Nobody can say whether a clearer prompt would have done the same in an afternoon, because nobody tried.

A second team needs to tell users why their form input was rejected. They send each rejected input to a model and ask it to explain. It works most of the time. But the rejection came from their own validation code, which already knew exactly which rule failed. The model is working out again, slowly and at a price, an answer the program already had.

Both teams made the same mistake: they picked a technique before they named the problem. This chapter argues for the opposite order. First, diagnose what is missing. Then use the cheapest fix that supplies it. And keep an eval in front of every choice, so that "better" is a number rather than a feeling.

Four terms recur, so here they are up front.

- **Prompting** means changing the text you send the model: the instructions, the examples, the format of the input. Nothing about the model itself changes. [Prompt design as engineering](02-prompt-design-as-engineering.md) covers how to do it well.
- **Retrieval** means searching your own content at request time and putting the relevant passages in the prompt. [Retrieval-augmented generation](04-retrieval-augmented-generation.md) covers the pipeline.
- **Fine-tuning** means continuing to train a model on your own examples so that its weights, the numbers that decide its behaviour, change. **Distillation** is a kind of fine-tuning where a small "student" model is trained on the outputs of a larger "teacher" model, so the small one imitates the large one on a narrow task. [Fine-tuning and distillation for app teams](12-fine-tuning-and-distillation-basics.md) explains the mechanics; this chapter does not.
- An **eval** is a fixed set of inputs with a way to grade the outputs, run every time something changes. [Evals](08-evals.md) covers how to build one.

This chapter is about choosing between them, and about the fifth option teams forget: not using a model at all.

## Four kinds of gap

When a model-backed feature gives poor answers, something is missing. There are four things it can be, and each one has a different fix.

| Gap | What it looks like | The fix | Hoist example |
|---|---|---|---|
| The model does not know what you want | Answers are reasonable but wrong in shape, tone, length or scope; different runs disagree about the task itself | Prompting: clearer instructions, examples, delimited inputs | A hint that is friendly but gives away the code |
| The model does not know the facts | Answers are fluent and confident but invent details about your product | Retrieval: put the right passages in the prompt | "What does accumulator mean in this lesson?" answered from general knowledge, not from the lesson |
| The model cannot hold the behaviour reliably, or cheaply, at volume | A long prompt works, but it is too slow, too costly, or too large to run where you need it | Fine-tuning or distillation | A hint model small enough to run in the browser |
| The task has a right answer | Any correct output can be written down in advance, or computed by a rule | Plain code | Explaining `x is not defined` |

### The model does not know what you want

This is the most common gap and the cheapest to close. The model has the skill. It has not been told, clearly enough, what the job is.

The signs are answers that are sensible in general but wrong for you. A hint for a beginner uses the word "closure" without defining it. An answer runs to five paragraphs when the panel has room for two sentences. Or the model writes the corrected line of code, which breaks a product rule it was never told about.

That last rule is real in Hoist. The header of `lib/checker/explain-error.ts` says each `fixHint` describes "what to try, without writing the code for them". SPEC 5.8 grades hints in three levels, from a nudge to a near-solution with blanks. A model will not guess any of this. It has to be in the prompt, with examples of good and bad hints.

### The model does not know the facts

The second gap is knowledge. The model was trained on public text up to some date. Your product's content is not in it, or only an older copy is. No instruction fixes this, because instructions cannot supply facts the model never saw. A larger model does not fix it either; it writes a more convincing guess.

The sign is a confident answer with invented specifics: a lesson that does not exist, a function signature from a different library, a glossary definition that is close to Hoist's but not the same. The fix is to retrieve the real passage and put it in front of the model.

### The model cannot hold the behaviour at volume

The third gap is less obvious. A well-written prompt with ten examples and three retrieved passages gets the answers right. But that prompt is long. Every call pays for those tokens (a **token** is the unit a model reads and bills by, roughly a word or part of a word), every call waits while they are read, and the model that handles it well is a large one.

Two cheaper fixes come before training. Some hosted APIs offer prompt-prefix caching: a prefix that repeats exactly across calls is billed at a reduced rate and processed faster, which removes much of the cost of a long, stable prompt. And a smaller model given the same prompt sometimes passes the same eval. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) shows how to measure both. Neither helps when the model must run somewhere a large model cannot.

If you need the same narrow behaviour millions of times, or on a device that cannot run a large model, the long prompt stops being an option. Fine-tuning moves some of the behaviour from the prompt into the weights, so a shorter prompt, or a smaller model, does the same job. Distillation is the usual way to get a small model that behaves like a large one on one task.

Notice what this gap is not. It is not "the model does not understand". If no prompt makes a strong model do the task, fine-tuning a weaker one will rarely rescue you. Fine-tuning is a way to make known-good behaviour cheaper or more consistent. It is a poor way to discover the behaviour in the first place.

### The task has a right answer

The fourth gap is that there should be no model. If a reviewer could write the correct output for every input in advance, or compute it with a rule, a program is cheaper, faster, testable with exact assertions, and the same every time.

Hoist's error explanations are the clearest case. When a learner's code throws `ReferenceError: total is not defined`, the right explanation is known: the name is misspelled, used before it is created, or out of scope. `explainError` in `lib/checker/explain-error.ts` matches the error's kind, name and message against 44 patterns. Each pattern accepts the wordings of V8 (Chrome, Edge, Node), SpiderMonkey (Firefox) and JavaScriptCore (Safari) where they differ. For `not-defined`, it also compares the unknown name with the names declared in the learner's files and suggests the closest one. Anything unmatched gets a fallback written for the error's name (`SyntaxError`, `ReferenceError`, `TypeError`, `RangeError`) or a generic one. A model would add cost and variation and gain very little.

### Telling them apart

You can usually separate the four gaps with three cheap experiments, run by hand on ten or twenty real inputs before any engineering.

1. **Can you write the right answer as a rule?** Try writing the expected output for each input. If you find yourself following a procedure ("if the message says X, the cause is Y"), the gap is plain code.
2. **Paste the facts in by hand.** For each input, copy the relevant passage from your own content into the prompt yourself. If the answers become right, the gap was knowledge, and retrieval will close it as long as retrieval finds those same passages.
3. **Write the best prompt you can.** Spend an hour on instructions and five varied examples. If the answers become right, the gap was instructions. If they become right only with a very long prompt on the largest model, and that is too slow or costly for your volume, you have found the third gap.

If none of these work, the task may be beyond what a model can do reliably today. That is a finding too, and a cheap one to reach.

### A worked estimate: a model on the error path

To see why "plain code" matters, put numbers on a model-written error explanation for every error a learner hits. All numbers below are assumptions for illustration; replace them with your own measurements.

- Daily active learners: 2,000.
- Runs per learner per day: 40.
- Share of runs that end in an error: 20%.
- Errors per day: 2,000 × 40 × 0.2 = 16,000.
- Input per call: instructions, the learner's file and the error, about 1,500 tokens. Output: about 150 tokens.
- Tokens per day: 16,000 × 1,500 = 24,000,000 input and 16,000 × 150 = 2,400,000 output.

At a price of P_in per million input tokens and P_out per million output tokens, that is 24 × P_in + 2.4 × P_out per day, every day, for a feature that already works. Latency is the larger cost. `explainError` runs in the browser with no network call; a hosted model adds at least one network round trip plus the time to generate 150 tokens, plausibly one to three seconds. A learner fixing a typo would wait for an explanation the pattern table had ready at once.

The trade-off I would choose for Hoist: keep the deterministic explanation as the answer and spend nothing on a model for errors the patterns already cover. If a model is used at all, use it only where the fallback fired, as the section on combinations below shows.

## A decision table

Each technique fixes a different gap and has a different cost profile. The table compares five options, including plain code and distillation.

| | Plain code | Prompting | Retrieval | Fine-tuning | Distillation |
|---|---|---|---|---|---|
| What it fixes | Tasks with a known right answer | Missing instructions, format, tone, scope | Missing or changing facts | Behaviour too costly or inconsistent to hold with a prompt | Need for a small or local model that does one job well |
| Data needed | The rules, and test cases | A handful of good and bad examples | Your content, cut into chunks with metadata | Hundreds to thousands of reviewed input and output pairs (estimate; depends on the task) | A teacher prompt that already works, plus thousands of inputs to run it on |
| Time to first result | Hours to days | Minutes to hours | Days | Weeks | Weeks |
| Running cost per call | Close to zero | Prompt length × calls | Search, plus a longer prompt | Shorter prompt, but you may pay to host the tuned model | Lowest model cost; may run on the device |
| How it ages when content changes | Rules may need new cases | Unaffected, unless examples quote content | Rebuild the index; answers update at once | Facts baked into weights go stale; retrain | Same as fine-tuning |
| How it ages when the base model changes | Unaffected | Re-run the eval; small edits | Re-run the eval; re-embed if the embedding model changes | Retrain on the new base, or stay on an old one while it lasts | Re-distil from a new teacher if quality falls behind |
| Reversibility | Easy | Easy: revert a file | Moderate: remove the index and its build step | Hard: data, training runs and a hosted model to retire | Hard, as fine-tuning |

Three rows deserve a closer look.

**Data needed.** Prompting needs a few examples you can write in an afternoon. Fine-tuning needs a dataset you have to collect, clean and review, and the reviewing is the expensive part. If each training example takes a reviewer one minute to check, 3,000 examples take 3,000 minutes, which is 50 hours of careful work before the first training run. Those figures are estimates, but the shape holds: the data, not the training, is the cost.

**How it ages.** Content and models both change, and the techniques age differently. Hoist's content changes often (PROGRESS.md records new lessons, terms and practice families milestone by milestone), and `scripts/build-search-index.ts` already runs in the `prebuild` script in `package.json`, so a retrieval index built the same way would always match the content. Facts taught to a model by fine-tuning are frozen at training time. If a glossary definition is corrected, a tuned model keeps giving the old one until you retrain.

Code ages too, but differently. When a browser changes the wording of an error message, the matching pattern stops firing and the learner gets the fallback for that error's name. That is a safe way to fail, and the repair is a small change to one pattern. DECISIONS.md records exactly this kind of change, when the patterns were extended to accept the parser's own wordings as well as the engines'.

**Reversibility.** A prompt is a file in version control. You can revert it in one commit. A fine-tuned model is a set of training data, scripts, runs and a hosted or shipped artefact. Removing it means migrating every caller and deciding what to keep. Prefer the reversible option until you have evidence that the irreversible one is worth its cost. [Designing for change](../02-design/01-designing-for-change.md) makes the general case.

## The usual order

Because cost and irreversibility rise from left to right in the table, the default order is fixed. Each step has an exit criterion: the evidence that says stop here, or move on.

**Step 0: ask whether a model is needed.** Write the expected output for twenty real inputs. If a rule produces them, write the rule. Exit when the rule covers the cases that matter, and measure how often it falls back.

**Step 1: build the eval.** Before changing anything, collect inputs that represent real use, including the hard cases, and decide how each output will be graded. Programmatic checks come first ("does the hint contain a code block?"), then a rubric for what code cannot check. Write down the score you need to ship. [Evals](08-evals.md) shows how, and [the AI eval plan template](../templates/ai-eval-plan.md) gives a format. Exit when the eval runs in one command and you have a baseline score for the current system.

**Step 2: prompt.** Write the prompt as a specification, add varied examples, and separate instructions from data. Change it against the eval, not against the last answer you happened to read. Ship when the score meets the bar. Move to step 3 when the remaining failures are about facts: the model invents details that exist in your content.

**Step 3: retrieve.** Add retrieval for the facts that the failures show are missing. Measure retrieval separately from the answers: if the right passage is not in the top results, a better prompt will not help ([Evaluating retrieval-augmented generation](05-evaluating-rag.md)). Ship when the score meets the bar. Move to step 4 only when the answers are right but the system is too slow, too costly at your volume, or cannot run where it must, even after caching the stable prefix and trying a smaller model with the same prompt.

**Step 4: fine-tune or distil.** Train on examples produced by the system you built in steps 2 and 3, reviewed by people. Compare the tuned model with that prompted baseline on the same eval. Ship it when it matches the baseline's quality at a cost or speed that the baseline could not reach. If it does not, keep the baseline.

| Step | Exit to ship when | Move on when |
|---|---|---|
| 0. Plain code | A rule produces the expected output for the cases that matter | Correct outputs cannot be written down in advance |
| 1. Eval | It runs in one command and gives a baseline score | Always: every later step needs it |
| 2. Prompt | The score meets the bar | Remaining failures are invented facts |
| 3. Retrieve | The score meets the bar | Answers are right but too slow, costly, or cannot run where needed |
| 4. Fine-tune or distil | The tuned model matches the baseline at a cost or speed it could not reach | Never automatically; if it loses, keep the baseline |

The order matters for two reasons beyond cost. First, each step teaches you something the next one needs. The prompt you write in step 2 becomes the teacher in step 4. The failures you see in step 2 tell you what to retrieve in step 3. Skipping a step means skipping that information. Second, the eval from step 1 is what makes every later choice reversible. Without it, you cannot tell whether a change helped, and every decision becomes an argument.

### Wrong turns and their symptoms

Most wasted effort in this area comes from four mismatches between gap and fix.

| Wrong turn | How it shows up | What was actually missing |
|---|---|---|
| Fine-tuning to fix a vague prompt | The tuned model copies the style of the training data, including its mistakes, and still misses the rule nobody wrote down | A clear instruction and two examples |
| Fine-tuning to teach facts | The model recalls some facts, blends others, and keeps old ones after content changes | Retrieval |
| Retrieval to fix tone | Better-grounded answers that still lecture, run long, or write the code | Instructions |
| A model for a deterministic task | Slower, costlier and less consistent than the rule; tests need fuzzy assertions | A rule, or a lookup table |

The first is the most expensive and the most common. Fine-tuning feels like real engineering; editing a prompt feels like guesswork. But a fine-tuning dataset is, in effect, a prompt written as thousands of examples instead of one page of instructions. If you cannot write the page, you cannot label the examples consistently either, and the model learns your inconsistency.

## Combinations

The four fixes are not exclusive. Most mature systems use two or three together, each covering the gap it is good at.

### Prompting plus retrieval: the default

Nearly every retrieval system is also a prompting system. The prompt says how to use the passages ("answer only from the sources; cite each one by id; say so if the sources do not cover the question"), and retrieval supplies them. When this combination fails, look at what was retrieved for the failing cases. If the right passage was retrieved and the answer still ignored it, the prompt is the gap. If the passage was missing, retrieval is.

### Rules plus a model for the long tail

A **long tail** is a large number of rare cases that each occur seldom but together add up to a real share of traffic. Rules handle the common cases well and the rare ones poorly. A model handles both, at a price. The combination is to run the rules first and call the model only when they have nothing specific to say.

Hoist is already shaped for this. Every `ErrorExplanation` carries an `id`, documented in `lib/checker/explain-error.ts` as the "stable id of the pattern that matched (for tests and analytics)". The fallback returns the id `"generic"`. So the first measurement costs almost nothing: count how often learners see `"generic"`.

Suppose, as an assumption to replace with real data, that 10% of errors reach the fallback. In the earlier estimate that is 16,000 × 0.1 = 1,600 calls a day instead of 16,000, a tenfold cut in model cost, spent only where the rules are weakest. The learner still sees the deterministic text at once. A model-written paragraph would be an optional extra, offered on request (for example through the hint panel's "Ask the assistant" button, which renders only once a provider is registered), labelled as generated, and checked by code before display.

The same count also shows which rare errors are common enough to deserve a new pattern. If one message accounts for a fifth of the fallbacks, writing a pattern for it is cheaper than calling a model for it forever. Over time the rules grow and the model's share shrinks, which is the direction you want.

### Retrieval plus a tuned small model

When you do fine-tune, keep facts out of the weights. Tune a small model for the behaviour (the format, the tone, the refusal to write code), and keep retrieving the content at request time. The tuned model learns how to answer; the index supplies what to answer from. When content changes, you rebuild the index, not the model. When the behaviour needs to change, you retrain, which should be rare because rules about behaviour change less often than content.

This is the combination worth planning for if Hoist ever runs a model on the learner's device: a small distilled model for hint style, with lesson passages retrieved and passed in.

## Worked decisions in Hoist

Each decision below is written as a short paragraph in the spirit of an architecture decision record, or ADR: the context, the decision, the eval that would prove it wrong, and when to look again. [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) explains the full format, and [the ADR template](../templates/adr.md) gives it.

### Error explanations stay deterministic

**Context.** SPEC 5.8 requires a plain-language explanation, likely cause and highlighted line for at least 25 common errors. `explainError` covers 44 patterns across three engines and the parser, plus a fallback by error name, and never throws. `tests/unit/checker-explain-error.test.ts` checks it with exact assertions. **Decision.** We will keep error explanations as code and not call a model on the error path. A model would add cost per error, seconds of waiting, and variation in text that is currently identical for every learner. The gain would be more specific wording for unusual errors, which the fallback covers adequately. **Eval that would prove us wrong.** Take a few hundred real errors that reached the `"generic"` fallback. Have reviewers compare the fallback with a model-written explanation using a rubric (correct cause, plain words, no code given away). If the model's text wins clearly and breaks the "no code" rule in fewer cases than an agreed limit, add it for the fallback only. [Exercise 38](../07-practice/38-eval-suite-for-error-explanations.md) builds such a suite. **Revisit** when the share of errors reaching `"generic"` has been measured and found to be large.

### "What does this term mean in this lesson?" is retrieval

**Context.** Hoist has 340 glossary terms in `content/glossary/`, each with a `definition`, an example, common `mistakes` and a list of `lessons`. Lessons already link terms, and the MDX renderer shows the definition in a tooltip (DECISIONS.md, "MDX"). So the general answer exists and needs no model. What a learner sometimes wants is the term as this lesson uses it: how "accumulator" applies to the loop on screen. That depends on two pieces of Hoist content, the term file and the lesson section, and a model was trained on neither. `buildSearchDocs` in `lib/search/build.ts` indexes each term's title and definition, but for lessons only the title, summary, concepts and section headings, not the section bodies, so the existing search index is not enough on its own. **Decision.** If we build this, we will retrieve the term file and the lesson's explain sections that mention it, and prompt a model to answer only from them, citing each source. No fine-tuning: content changes often, and an index rebuilt at build time follows it for free. **Eval that would prove us wrong.** A labelled set of term and lesson pairs, each with the passage that should be retrieved. If the right section is in the top results less often than an agreed rate, fix retrieval before touching the prompt. If answers ignore the retrieved passage, fix the prompt. **Revisit** if learners mostly read the tooltip and move on, which would mean the deterministic definition already answers the question and the feature is not worth building.

### Hint tone and "never write the code" are prompting

**Context.** The `AssistantProvider` interface in `lib/workspace/assistant.ts` defines `suggestHint(ctx)`, which receives the task text, the learner's files, the first failing check message and the hints already shown. The hint panel shows an "Ask the assistant" button only when a provider other than the no-op is registered (`AssistantHint` in `components/workspace/HintPanel.tsx`). The behaviour wanted is a style: short, second person, plain words, one step beyond the hints already shown, and never the corrected code. **Decision.** We will express this as a prompt with explicit rules and five to eight examples drawn from the authored hints in `content/`, including two negative examples of hints that give the code away. A code check after the call rejects any output that contains a code block or a line from the reference solution. [Prompt design as engineering](02-prompt-design-as-engineering.md) designs this prompt. **Eval that would prove us wrong.** A case set of real stuck states. If the rate of hints that leak code stays above the agreed limit after several rounds of prompt changes, and the leaks share a pattern no instruction fixes, consider fine-tuning on reviewed hints. **Revisit** when the base model changes, because a prompt's behaviour is tied to the model it was tested against.

### A small model in the browser is a distillation question, for later

**Context.** The comment on `AssistantProvider.id` gives `"local-model"` as an example id, and the file's header notes that learner code never leaves the browser unless a provider sends it. A model running on the learner's device would keep code private and remove per-call cost. But a model small enough to download is much weaker than a hosted one, and it would have to learn the hint style from examples rather than follow a long prompt. **Decision.** We will treat this as a distillation question and not start it until the hosted, prompted version from the previous decision has shipped with a passing eval. That system becomes the teacher, and its eval becomes the bar. **Eval that would prove us wrong.** Run the distilled model on the same case set. It ships only if it comes within an agreed margin of the teacher on the rules that matter (no code, correct concept) and fits a download budget. **Revisit** when there is a privacy requirement, such as school accounts, that rules out sending code to a hosted API. [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) covers what would drive that.

### A worked estimate: what "small enough for the browser" means

The download is the constraint to check first. The model figures are assumptions for illustration; the budget is from the repository.

- A small model of 500 million parameters, stored at 4 bits per parameter: 500,000,000 × 4 ÷ 8 = 250,000,000 bytes, about 250 MB.
- Hoist's budget for a lesson page's first load is 300 KiB gzipped (`lessonFirstLoadGzipBytes` in `scripts/perf-budgets.ts`), which is 300 × 1,024 = 307,200 bytes.
- Ratio: 250,000,000 ÷ 307,200 ≈ 814. The model alone is about 800 times the lesson page budget.

So a local model cannot be part of the normal page load. It would have to be an opt-in download, cached after the first time, with the hosted or no-op provider as the default. That is a product decision as much as a technical one, and it is why I would put this last in the order, not first.

## What I would choose for Hoist

Keep the deterministic paths deterministic: error explanations, output hints, check messages and glossary tooltips. They are fast, free, the same for every learner, and tested with exact assertions.

When Hoist adds a model, start with the eval, then a prompted hint provider behind the existing `AssistantProvider` interface, then retrieval over glossary terms and lesson sections for questions about content. Use the `"generic"` explanation id to decide whether the error path needs a model at all.

- **Why:** each step can be undone in one commit, each is measured against the same eval, and each produces what the next step needs: the prompt becomes the teacher, and the eval becomes the bar.
- **What it gives up:** a hosted model sends learner code off the device, so the feature must stay opt-in; and a few rare errors keep a generic explanation for longer than they would with a model.
- **When to revisit:** fine-tune or distil only when the prompted, retrieving system passes its eval and a measured constraint (cost per learner, latency, or a privacy rule against hosted calls) rules it out. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) shows how to measure the first two, and [Case study: an AI tutor inside Hoist](21-case-study-an-ai-tutor-in-hoist.md) puts these pieces together.

## Key takeaways

- Before choosing a technique, name the gap: missing instructions, missing facts, behaviour too costly to hold at volume, or a task with a right answer that needs no model.
- Three cheap experiments separate the gaps: try to write the answer as a rule, paste the facts in by hand, and write the best prompt you can.
- Cost, time and irreversibility rise from plain code to prompting, retrieval, fine-tuning and distillation; take them in that order and stop at the first one that passes the eval.
- Fine-tuning makes known-good behaviour cheaper or more consistent; it is a poor way to supply facts, which go stale, or to fix instructions nobody wrote down.
- Combine techniques by what each does well: rules for the common cases with a model for the long tail, and retrieval for facts with a tuned model only for behaviour.

## Try it

Write a one-page ADR, in about 45 minutes, choosing a technique for one Hoist feature. Pick one: a "why did my check fail?" explainer for the `lastFailure` message, a "which lesson should I review?" suggestion on the dashboard, or a one-line summary of each challenge statement for the search palette.

1. Open the code the feature would touch and write two or three sentences of context with real paths.
2. Run the three diagnostic experiments, on five real inputs if you can, and write down which gap you found.
3. State the decision as "We will ...", and list one positive and one negative consequence.
4. Name the alternative you rejected and the condition under which you would choose it instead.
5. Write the eval that would prove you wrong: which inputs, how each output is graded, and the score at which you would change your mind.

Use [the ADR template](../templates/adr.md). If your decision is "plain code", your eval should still say what a model would have to achieve to beat it.

## Senior signals

- They ask "what is the model missing?" before discussing techniques, and they can show the hand-run experiment that answered it.
- They refuse to start fine-tuning without a prompted baseline and an eval that the tuned model must beat, and they say what owning the tuned model will cost.
- They keep deterministic answers in code, measure how often the code falls back, and spend model calls only on that fallback.

---

Next: [Fine-tuning and distillation for app teams](12-fine-tuning-and-distillation-basics.md)
