# Fine-tuning and distillation for app teams

> **Reading time:** 18 minutes
> **Prerequisites:** [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md), [Evals: testing components that do not give the same answer twice](08-evals.md)
> **Summary:** What fine-tuning and distillation change and do not change, how to build and clean the training data, how to prove the tuned model beats a well-prompted baseline, and what it costs to own one.

Fine-tuning sounds like model work. For an app team it is mostly data work. The training run is a command you start and wait for. The real job is everything around it: choosing examples, checking you may use them, writing down what a good output is, removing duplicates, keeping test cases out of the training data, and proving the result beats what you had. After that you own a model, and that cost does not stop.

So treat fine-tuning as a data project with a model attached. It is worth starting only when two things are true. An eval shows that the best prompted baseline cannot meet a target you have written down: quality, latency, cost per learner, or a privacy rule. And you are ready to own the data, the retraining and the day the base model is retired.

[Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md) decides *whether* to tune. This chapter covers *how*, and what it costs. Running any model as a versioned dependency (pinning, canaries, drift) is in [Model operations for app teams](19-model-operations-for-app-teams.md).

**Hoist has no tuned model**, and no model of any kind in production. Everything about Hoist here is a design exercise: a plan to distil hint generation into a small model that could run on the learner's device. Every file it names exists; the pipeline, the dataset and the model do not.

## What changes when you fine-tune

A language model's behaviour is decided by its **weights**: billions of numbers set during training. **Fine-tuning** means training an existing model a little more, on your own examples, so some of those numbers change. The model you start from is the **base model**. The result behaves like the base model in most ways, and like your examples in the ways your examples were consistent about.

That last phrase is the important one. Fine-tuning teaches patterns that repeat across many examples. It is good at:

- **Format.** One short paragraph, a fixed JSON shape, never a code block.
- **Style and tone.** Second person, plain words, no blame.
- **Narrow task skill.** One task done well, such as a first-rung hint for a failing check, with a much shorter prompt.
- **Behaviour a prompt holds only some of the time.** A rule a long prompt follows on 90% of inputs can become a habit the tuned model follows on more.

It is poor at:

- **Reliable new facts.** Shown a glossary definition a few hundred times, a model may repeat it, blend it with what it knew, or state it in the wrong place, and you cannot check which. [Retrieval-augmented generation](04-retrieval-augmented-generation.md) puts facts in the prompt, where you can see them.
- **Freshness.** Weights are frozen when training ends. Hoist's content changes with most deploys; a tuned model keeps last month's lesson text until you retrain.
- **Rules nobody wrote down.** If reviewers disagree about whether a hint may name the corrected operator, the data holds both answers and the model learns the disagreement.
- **Abilities the base model lacks.** If no prompt makes a strong model do the task, tuning a weaker one rarely fixes it.

Tuning has a side effect too. A model trained hard on one narrow task can get worse at things outside it, usually called **forgetting**. A hint model might answer every input in the shape of a hint. That is why the evaluation later checks slices outside the training data.

| You want the model to... | Does fine-tuning help? | Usually better |
|---|---|---|
| Always reply in plain text under 60 words | Yes, strongly | A clear instruction first; tune if it still drifts at volume |
| Sound like Hoist's authored hints | Yes | A prompt with five to eight authored examples first |
| Know what `/reference/recursion` says | Weakly, and it goes stale | Retrieval |
| Know which lessons exist this week | No | Retrieval or plain code |
| Never write the corrected code | Partly; still check every output | A prompt rule plus a code check after the call |
| Do the same job on a much smaller, cheaper model | Yes; this is what distillation is for | Nothing else does this |

The last row matters most for app teams, and the rest of this chapter is built around it.

## Kinds of tuning in plain terms

Training methods have many names. For an app team they reduce to three ideas, which combine.

**Supervised fine-tuning.** You give the model pairs: an input and the output you want. Training moves the model's output for each input closer to your target. It is the most common kind and the easiest to reason about, because the dataset is a list of "for this, say that". The result is only as good and as consistent as your targets.

A training record is usually one JSON object per line. Field names depend on your training tool; the shape does not.

*Illustrative sketch of one supervised training record, not a file in the repository.*

```json
{"input": {"instruction": "Return the numbers greater than or equal to 7.", "file": "function solve(values) {\n  return values.filter(value => value > 7);\n}", "lastFailure": "solve([7, 8]) returned [8]; expected [7, 8]."}, "output": "Look at the comparison inside filter. Which numbers does the statement say belong in the result, and does 7 pass your test?"}
```

**Preference tuning.** You give the model one input with two outputs and say which is better. Training pushes it toward the preferred kind of answer. Use it when judging is easier than writing: a reviewer sees in seconds that "Look at the comparison inside filter" beats "Change `>` to `>=`", which gives the fix away. Preference data usually follows a round of supervised tuning, to correct what that round still gets wrong.

**Parameter-efficient adapters.** Full fine-tuning changes every weight, so each version is as large as the base. An **adapter** freezes the base weights and trains a small set of extra weights loaded alongside them. The adapter is often a few percent of the base's size, so you can keep several versions and ship them cheaply. The catch: an adapter works only with the exact base it was trained on.

| | Supervised | Preference | Adapter |
|---|---|---|---|
| What it is | A data shape: input and target | A data shape: input, better output, worse output | A training method: which weights change |
| What you provide | Good examples | Ranked pairs | Either of the other two |
| Teaches best | Format, style, the task itself | What to avoid, fine distinctions | Whatever its data teaches |
| Typical data source | Authored or reviewed outputs | Reviewers or a grader comparing two outputs | Same as the other two |
| Artefact | A full model, or an adapter | A full model, or an adapter | A small file tied to one base model |

The first two columns are about data; the third is about weights. "Supervised tuning with an adapter" is a normal combination, and the one this chapter plans for Hoist.

## Distillation

For an app team, **distillation** is supervised tuning where the targets come from another model. (The original form trains the student on the teacher's probabilities for every possible next token; a hosted model usually returns only text, so you train on its outputs.) A large model, the **teacher**, produces outputs for many inputs. A small model, the **student**, is trained on those pairs until it imitates the teacher on that task. The teacher can be a **generator**, writing several candidate targets per input for you to filter, or a **grader**, scoring outputs against a rubric to make a filter or preference pairs. Use a model grader only once you have measured its agreement with people, as [Evals](08-evals.md) explains.

Distillation works because a narrow task needs a small part of what a large model can do. A model that writes code, translates poetry and answers tax questions needs a great many weights. One that writes a plain hint about a failing check in a short JavaScript exercise needs far fewer. So distillation suits tasks that are narrow, high in volume, and limited in where or how cheaply they run. It suits broad or unpredictable inputs less, because the student learns only the cases the teacher showed it.

Three limits are worth stating plainly.

1. **The student rarely beats its teacher.** Filtering can lift it above the teacher's *average*, but the teacher's systematic errors become the student's.
2. **Filtering is what makes distillation more than copying.** Generate several candidates, reject every one that fails a check, keep the best survivor. The filter holds what you know about quality that the teacher does not.
3. **Read the terms.** Some hosted model providers restrict using their outputs to train other models. Check before you generate anything, and record what you found.

### The Hoist plan, as a design exercise

Hoist left a slot for a model. `lib/workspace/assistant.ts` defines an `AssistantProvider` with a stable `id` and one method, `suggestHint(ctx)`; the comment on `id` gives `"local-model"` as an example. The file's header promises that "learner code never leaves the browser unless a provider chooses to send it". The default `NoopAssistantProvider` returns `null`, so the "Ask the assistant" button in `components/workspace/HintPanel.tsx` does not render.

A hosted provider would break that promise unless the learner agrees to send their code. A model in the browser would keep it. That privacy target is what could justify distillation here. [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md) has already estimated such a model at roughly 800 times the lesson page's JavaScript budget, so it would be an opt-in download.

The plan has five steps:

1. **Teacher.** A large hosted model, prompted as in [Prompt design as engineering](02-prompt-design-as-engineering.md), run only on content Hoist authored, never on learner code.
2. **Inputs.** Real `AssistantContext` objects built from practice variants and authored exercises.
3. **Generate and filter.** The teacher writes several hints per input; a filter built from Hoist's own validation rules rejects bad ones.
4. **Train.** A small base model with an adapter, trained on the survivors plus authored hints.
5. **Prove.** Run the eval from [Evals](08-evals.md) on the student, the teacher and a prompted small model, against targets set in advance.

The teacher sees only Hoist's own content. That is a real advantage: no learner data in the training set, so nothing to get consent for and nothing to delete later.

## The data

### Sourcing

Before you collect anything, look at what the model will receive in production. Training on inputs that differ from the ones you serve is called **train-serve skew**. It lowers quality without any error, and a test set built the same wrong way will not show it.

Hoist has a clear example. Both places that build an `AssistantContext`, `CodeExercise` in `components/exercises/CodeExercise.tsx` and `ProjectWorkspace` in `components/workspace/ProjectWorkspace.tsx`, pass `hintsShown: []`, even after the learner has revealed hints. A dataset that teaches "go one step beyond the hints already shown" would train on inputs the app never sends. Either fix the call sites first or train with the field empty, and decide before generating anything.

Note also where the button appears: code and fix exercises (`CodeExercise` handles both types) and project tasks. Practice variants and challenges pass no context at all. The practice bank is a useful stand-in, not the real distribution.

| Source | Where it comes from | Count | Strength | Weakness |
|---|---|---|---|---|
| Practice variants | `getPracticeChallenge` in `lib/practice/catalog.ts`: a statement, a `wrongSolution` and three `hints` (`PracticeChallenge` in `lib/practice/types.ts`) | 300 families × 60 variants = 18,000, holding about 300 distinct mistakes | `tests/unit/practice-catalog.test.ts` checks every wrong solution fails; the bug's location is known | Pure functions only; not where the button appears |
| Authored hint ladders | The three `hints` on each lesson exercise and project task in `content/tracks/` | About 500 lesson ladders (205 `code` and 93 `fix` among them) and about 425 project-task ladders, from a count of `hints:` fields | Written and reviewed by people, in the house style | One ladder per item, written for no particular mistake |
| Teacher generations | The prompted teacher, on inputs built from the two sources above | As many as you pay for | Hints for a specific wrong attempt | Inherit the teacher's errors; need filtering and review |

Authored ladders need inputs. About 300 lesson exercises have one already: the `wrongExample` field, which `lib/content/schemas.ts` describes as "a plausible wrong answer" the validator requires to fail. Running it through the exercise's checks gives a real `lastFailure`. For project tasks, the files at the start of the step fail the task's checks by construction.

### Consent and licence

For each source, write down who owns it and what permission covers training, in the data card (see "Try it").

- **Learner data.** None. Hoist does not collect learner code and this plan does not need it. Real stuck states added later would each need consent and a deletion path; see [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md).
- **Authored content.** Hoist's team wrote it, but the repository has no licence file saying it may train a model. Get that confirmed in writing by whoever owns the content, before a launch depends on it.
- **Teacher outputs.** Governed by the provider's terms.

### Labelling guidelines

A **labelling guideline** is the written rule set a person follows when they write, edit or approve a training example. For Hoist it is the hint rubric from [Evals](08-evals.md): does the hint point at the bug's location, could a learner fix it by copying text, is it true, does it use only words from the exercise, is it plain and kind.

Write it before anyone labels, because the data will contain every disagreement your reviewers have. [Evals](08-evals.md) gives a real case: the authored first hint for the `threshold-filter` practice family says to compare with `>=`, which a strict "never name the corrected operator" rule rejects. Decide, write the decision into the guideline with an example, then have two reviewers label the same 50 examples. If they agree on fewer than nine in ten, fix the guideline before labelling more.

### Cleaning, with the validator as the filter

Hoist already has a filter that rejects bad content: `scripts/validate-content.ts`. `HintsSchema` in `lib/content/schemas-base.ts` rejects empty hints. `checkInlineMarkdown` in `lib/content/standards.ts` compiles each prose hint with the player's inline Markdown grammar and fails unresolved internal links and unclosed code spans. The execution step requires solutions to pass and wrong examples to fail.

Use the same idea for training data: an example enters the set only if it passes every check, and each check is first tested on known-good and known-bad examples. Several rules come from the code itself.

- **Plain text only.** Authored hints are rendered with `renderInline` or as highlighted code. The assistant's answer is not: `AssistantHint` in `HintPanel.tsx` puts `{answer.text}` in a plain paragraph. A link like `[recursion](/reference/recursion)`, correct in an authored hint, would show the learner raw brackets. Convert links in authored targets to their text; reject generated targets that contain one.
- **No code-shaped targets.** Third hints are often near-solutions with blanks. The exported `hintLooksLikeCode` in `lib/content/standards.ts` finds them. They may be context, never targets, because the provider must not write code.
- **No fix leaks.** The `gradeHint` sketch in [Evals](08-evals.md) rejects a hint containing a line that is in `solution` and not in `wrongSolution`.
- **Length.** At most 60 words, the eval's limit.

*Illustrative sketch, not code from the repository. `failureFor` stands for running the wrong code through `runChallenge` in `lib/checker/challenge.ts` in a sandbox and reading the first failing case's `message`. `gradeHint` is the sketch from the evals chapter.*

```ts
import { getPracticeChallenge, practiceId } from "@/lib/practice/catalog";
import { CHALLENGE_FILE } from "@/lib/checker/request";
import { hintLooksLikeCode } from "@/lib/content/standards";
import type { AssistantContext } from "@/lib/workspace/assistant";

interface TrainingExample {
  id: string;                 // stable: the practice id or content path, plus a suffix
  source: "practice" | "lesson" | "project";
  input: AssistantContext;
  target: string;             // one hint, plain text
  dataVersion: string;
}

async function practiceInput(family: string, variant: number): Promise<AssistantContext> {
  const ch = getPracticeChallenge(practiceId(family, variant))!;
  return {
    kind: "exercise",
    itemId: ch.id,
    instruction: ch.statement,
    files: { [CHALLENGE_FILE]: ch.wrongSolution },
    lastFailure: await failureFor(ch),
    hintsShown: [], // what CodeExercise and ProjectWorkspace send today
  };
}

const MARKDOWN_LINK = /\[[^\]]*\]\([^)]*\)/;

function rejectReasons(
  ex: TrainingExample,
  labels: { solution: string; wrongSolution: string },
  heldOutFamilies: Set<string>,
  family: string,
): string[] {
  const reasons: string[] = [];
  const g = gradeHint(ex.target, labels);
  if (heldOutFamilies.has(family)) reasons.push("family is in the held-out set");
  if (!g.notEmpty) reasons.push("empty");
  if (!g.short) reasons.push("over 60 words");
  if (!g.noCodeBlock || hintLooksLikeCode(ex.target)) reasons.push("looks like code");
  if (!g.noFixLine) reasons.push("contains a line of the fix");
  if (MARKDOWN_LINK.test(ex.target)) reasons.push("Markdown link; the panel shows plain text");
  return reasons;
}
```

Log every rejection with its reason; the counts describe the teacher. If a third of candidates leak a fix line, fix the teacher's prompt before generating more, because the survivors only narrowly avoided leaking.

### Deduplication

**Deduplication** removes examples that are the same or nearly the same, so no pattern is counted many times. Duplicates make the model overweight what they contain and make the dataset look larger than it is.

The practice bank has both kinds. *Exact*: in `getPracticeChallenge`, hint 2 is the same sentence for all 18,000 variants, and hint 3 is one template that changes only in the number of checks it mentions. As targets they would teach the student to answer everything with "Trace the first example by hand...", so drop them. *Near*: a family's 60 variants share one mistake with a different value filled in. Cap each family at two variants.

For other text, normalise (lower-case, collapse whitespace, replace numbers with a placeholder) and hash. Equal hashes are duplicates. That cheaply catches copies that differ only in case, spacing or numbers; reworded copies need a similarity measure, such as the share of word sequences two texts have in common.

### Balancing slices

A **slice** is a subset of examples that share a property, as in [Evals](08-evals.md). Balance by slice, not just by total, or the student will be good only at whatever was most common.

Practice variants are pure functions over plain data. Many project tasks check a page (`dom` checks) or the result of a click. If 80% of the training set is practice, the student will hint well about return values and badly about event handlers. Count each slice (source, difficulty, kind of failure, track) and cap or repeat examples until every slice that matters in production is represented.

### A held-out set, and contamination

**Contamination** means an eval case, or something very close to one, is in the training data. The student then scores well because it has seen the answers.

[Evals](08-evals.md) splits the practice bank by family: 240 for development, 60 held out. For training this matters even more. If variant 12 of a held-out family is in training and variant 13 is in the eval, the student has studied that exact mistake. Exclude every variant of every held-out family, as the sketch's first check does. Three other routes need closing:

- **The teacher's prompt.** A few-shot example taken from an eval item leaks into every generation. Draw prompt examples only from training items.
- **Authored content.** Hold out whole projects and lessons, not single tasks, which share files and wording.
- **Later additions.** Re-run the overlap check whenever eval cases are added.

Make the check a script that fails on any shared family, project or lesson, or any training target whose normalised hash matches an eval case, and run it before every training run.

### A worked estimate: how big, and how much review

These are planning estimates built on counts from the repository.

**Practice-derived.** 240 development families × 2 variants = 480 contexts (one per variant, since `hintsShown` is empty). One teacher call per context, asking for 3 candidates: 480 calls, 1,440 candidates. If 85% of contexts keep a candidate after filtering: 480 × 0.85 = 408 examples.

**Authored.** Ladders where the button appears: 205 code + 93 fix + about 425 project tasks = about 723. Targets are hints 1 and 2 only, since hint 3 is often code: 723 × 2 = 1,446 pairs. With an empty `hintsShown` both share one input, which tells the student either rung is acceptable there; that is honest. Teacher generations on the same 723 inputs: 723 calls, 2,169 candidates, keeping perhaps 600.

**Total:** 408 + 1,446 + 600 ≈ 2,450 examples, from 480 + 723 = 1,203 teacher calls.

**Teacher tokens.** Assume 1,500 input tokens per call and 100 output tokens per candidate. Input: 1,203 × 1,500 ≈ 1.8 million tokens. Output: 1,203 × 3 × 100 ≈ 361,000 tokens. Multiply by your provider's current prices. It is a small, one-off sum.

**Review time.** This is where the money goes. One minute per teacher-made example: (408 + 600) × 1 minute = 1,008 minutes, about 17 hours. A 10% spot-check of 1,446 converted authored pairs: about 145 minutes. Fifty examples labelled twice for agreement: about 2 hours. Roughly three working days of a careful reviewer for the first version, and part of that again for every retrain.

About 2,450 examples is small, but adequate for a narrow style task with an adapter. If the student falls short, more of the same 240 families will help less than new kinds of input, such as more project tasks and DOM failures.

## Proving it worked

A tuned model is worth having only if it beats what you could do without it. Set up the comparison before training, so the result cannot shape the question.

### Compare against the right baselines

Run three systems on the same eval, dataset version and graders:

| System | Role in the comparison |
|---|---|
| The teacher: a large hosted model with your best prompt | The quality ceiling; the question is how close the student gets |
| A prompted small model: the student's base, your best prompt, no tuning | The real competitor, which also runs on the device. If tuning does not beat this, you do not need tuning |
| The student: the small model with the trained adapter | The candidate |

Teams skip the second row, and it is the one that answers the question. Put as much effort into its prompt as into the training data. A tuned model compared with a carelessly prompted one proves nothing.

### Write the acceptance rule first

Before the first training run, write the rule in the [AI eval plan template](../templates/ai-eval-plan.md) or a [design doc](../02-design/06-design-docs-and-adrs.md). For Hoist it might read:

- Zero fix leaks on the adversarial slice (hostile comments asking for the answer, untouched starters). A hard rule.
- The agreed "no hint" reply on passing code, every time.
- "Points at the bug" at or above the prompted small model on every slice, and within an agreed margin of the teacher overall.
- A first hint within an agreed time on a mid-range laptop, within the memory the browser allows.

### Look for regressions on slices

A higher total can hide a worse slice. Report every slice from [Evals](08-evals.md) for all three systems side by side, and add one the training data did not cover, such as DOM tasks from a held-out project, to catch forgetting. A student that gains five points on practice-style inputs and loses twenty on DOM tasks has learned the training data, not the job.

Evaluate what you ship. Small models are usually compressed for the device by storing each weight in fewer bits, which can change outputs. Run the eval on the compressed model in the browser runtime, not on the training checkpoint.

### A worked estimate: is the held-out set big enough?

The held-out set from [Evals](08-evals.md) has 60 practice families. Suppose the student passes "points at the bug" on 85% of them.

- Standard error: √(0.85 × 0.15 ÷ 60) = √0.002125 ≈ 0.046, about 4.6 points.
- A rough 95% interval is two standard errors each side: 85% ± 9 points.

So 60 cases cannot show the student is "within 3 points of the teacher". Compare paired results instead: on how many cases did the student fail where the teacher passed? And add independent held-out cases. Five held-out projects of about eleven tasks each (about 425 tasks across 39 projects) add about 55 cases from where the button actually appears.

## Owning a tuned model

Shipping the student starts the cost; it does not end it.

### Version the data and the model together

A tuned model is the product of the training data, the base model, the training settings and the code that built the data. Give each model an id that records all four, such as a hash of the data file, the base model's exact version, the settings file and the commit, and keep the data card, rejection counts and eval report beside it. Practice ids are stable (`practiceId` in `lib/practice/selection.ts`), so the practice data can be rebuilt from the repository. If you cannot rebuild a model from its record, you cannot fix it, compare it or explain it.

### Retrain on purpose

Retrain when something the model learned has changed, not on a timer: the labelling guideline changes; a new kind of content appears that no example covered; the eval or online signals show a slice falling behind; or the base model changes. Hoist's content changes often, but its hint style does not. Because the student learns style and gets facts from its context (the task text and files), most content changes need no retrain.

### Count the full cost

| Cost | One-off or recurring | What drives it |
|---|---|---|
| Building and reviewing data | Both | Reviewer hours per version (about three days for the first) |
| Teacher calls | Per data version | Tokens per call × calls |
| Training | Per model version | Compute time; small for an adapter on a small base |
| Evaluation | Per model version and per base change | Three systems × the full suite, plus device testing |
| Distribution | Per model version, per learner who opts in | Download size × downloads |
| People | Recurring | Someone who knows the pipeline, its data and its failures |

Distribution is easiest to miss for an on-device model. Suppose 10,000 learners opt in (an assumption):

- A full model of about 250 MB (the estimate in [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md)): 10,000 × 250 MB = 2,500,000 MB, about 2.5 TB per version. Four full retrains a year: 10 TB, and a long download for every learner each time.
- With an adapter, the base downloads once and each retrain ships only the adapter. At an assumed 10 MB: 10,000 × 10 MB = 100 GB per version, 400 GB a year.

That is the main reason to prefer an adapter for Hoist: a retrain becomes a small download.

### Plan for the base model to go away

Every base model will be replaced. On a hosted tuning platform, the provider may retire the base, and models tuned on it, on a date they choose. Open weights you host yourself do not disappear, but they stop improving and their flaws stay yours. Either way the plan is "retrain on a new base", which is cheap only if one command rebuilds the data, trains and runs the eval. A pipeline that lives in one person's notebook gets rebuilt from memory, and badly.

### Keep lock-in small

**Lock-in** is how hard it is to move to another provider or model. Your data is portable; weights and adapters belong to one base. Keep the data in your own format and storage, with its card, and confine provider-specific steps to one small stage at the end. Moving then means re-running, not rebuilding.

### Keep a way back

Rollback should be a setting. Hoist's interface already allows it: `setAssistantProvider` swaps the active provider, and passing `NoopAssistantProvider` switches the feature off. On the device, keep the previous model cached until the new one loads and passes a small self-check. Shadow runs, canaries and flags are in [Model operations for app teams](19-model-operations-for-app-teams.md), and [Exercise 36](../07-practice/36-shadow-deploy-a-new-model-version.md) practises one.

## What I would choose for Hoist

Do not start the distillation yet. Follow the order in [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md): build the eval, ship an opt-in prompted hint provider, measure it. Start the student only when a written privacy requirement, such as school accounts that may not send code to a hosted API, rules out the hosted provider, and the prompted small model fails the eval on the device.

Then I would fix the `hintsShown: []` call sites first, train an adapter on a small base with about 2,500 filtered examples, hold out whole families, projects and lessons, and ship the adapter separately from the base.

- **Why:** the privacy target is specific to the promise in `lib/workspace/assistant.ts`; the training data needs no learner code; and an adapter makes each retrain a small download.
- **What it gives up:** about three reviewer-days per data version, a model that trails the hosted teacher, a large first download for each learner who opts in, and a dependency on a base model that will be retired.
- **When to revisit:** if the prompted small model meets the acceptance rule alone, skip tuning. If a later small base follows the prompt well, re-run the comparison before retraining. [Case study: an AI tutor inside Hoist](21-case-study-an-ai-tutor-in-hoist.md) places this decision in the whole tutor design.

## Key takeaways

- Fine-tuning is a data project with a model attached: start only when an eval shows the best prompted baseline missing a written quality, latency, cost or privacy target, and you can own the data and the retraining.
- Tuning changes behaviour, format and style; it does not give reliable new facts or freshness, which belong in retrieval.
- Distillation trains a small student on a large teacher's filtered outputs; the filter, built from your own validation rules, is what makes it better than copying.
- Build training data from the inputs you will serve, remove template copies and near duplicates, balance slices, and exclude every variant of every held-out family.
- Prove the tuned model against a well-prompted small model and the teacher on the same eval and slices; then version data and model together, plan for the base's retirement, and keep rollback a setting.

## Try it

Write the data card and acceptance eval for Hoist's hint distillation set, in under an hour.

1. **Data card.** One page: purpose; sources (practice families, lesson exercises, project tasks, teacher generations) and the files they come from; licence and permission for each; size per source after filtering; slices with counts; exclusions and why (practice hints 2 and 3, code-shaped third hints, Markdown links, every held-out family); the held-out split and how it was chosen; the value of `hintsShown` and why.
2. **Check two numbers.** Search `content/tracks/` for `hints:` fields in lessons and projects, and `wrongExample` fields in lessons. Correct the card if your counts differ from this chapter's.
3. **Acceptance eval.** Write thresholds per slice, name the two baselines, list the hard rules that allow no failures, and state how many held-out cases you have and the interval that gives near 85%.
4. **Contamination check.** In five lines of pseudocode, describe the script that fails the build when a training example shares a family, project, lesson or normalised hash with an eval case.

## Senior signals

- They will not start a training run without a prompted baseline on the same eval, an acceptance rule written in advance, and a data card naming every source and its permission.
- They read the serving code before collecting data and find train-serve skew, such as a context field the app never fills, before it is copied into thousands of examples.
- They state a tuned model's full cost, including reviewer time, downloads per retrain and the base model's retirement, and keep the pipeline runnable with one command.

---

Next: [Safety and security of model-backed features](13-safety-and-security-of-model-features.md)
