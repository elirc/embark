# Template: AI eval plan

**How to use.** Write one of these for any feature whose output a language model generates, and write it before the prompt, the way a "done when" test comes before code ([Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md)). An eval, short for evaluation, is a repeatable measurement of output quality: fixed inputs, a way to judge each output, and a score you compare between versions. Copy everything below the line and replace the italic guidance. Fill in "What good looks like" and "Failure taxonomy" first and get a reviewer to agree on them, because most arguments about a model feature are really about what a good answer is. See [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) for the tests this sits beside, [Observability](../04-systems/06-observability.md) for production signals, and [Evals](../10-ai-engineering/08-evals.md), [Evaluating retrieval-augmented generation](../10-ai-engineering/05-evaluating-rag.md) and [Observability for model features](../10-ai-engineering/09-observability-for-model-features.md) for the method. Risks from attackers belong in the [AI threat model](ai-threat-model.md).

---

# Eval plan: <feature>

| Field | Value |
|---|---|
| Author | *Your name* |
| Status | *Draft, In review, Approved, Live, or Retired* |
| Reviewers | *Names, and what you want from each (for example "check the leak grader against ten known leaks")* |
| Date | *Date of the current revision* |
| Related | *Design doc, threat model, spec sections, earlier eval plans* |

## Feature and the decision it supports

*What the model output is used for, who reads or acts on it, and what happens when it is wrong. An output a person reviews before use needs a different bar from one shown straight to a learner.*

## What good looks like

*One row per quality dimension. Each needs a definition two reviewers would apply the same way, and a pass bar set before you see results.*

| Dimension | Definition | How scored | Pass bar |
|---|---|---|---|
| *Correctness* | *What a correct output says or does* | *Code check, human label or model grader* | *For example: at least 90% of cases* |
| *Format validity* | *The shape the caller can parse* | *Schema check in code* | *100%* |

## Failure taxonomy

*Name each kind of failure and give it a severity. Report each kind on its own, so a good overall rate cannot hide a rare severe failure.*

| Failure kind | Example | Severity | Allowed rate |
|---|---|---|---|
| *Short name* | *One real or realistic output* | *Critical, major or minor* | *Critical kinds are usually 0 in the eval set* |

## Eval dataset

*Where cases come from (production logs, authored content, hand-written edge cases), how many and why that number, and who labels them.*

| Case type | Count | Source | Why it is here |
|---|---|---|---|
| *Typical case* | *N* | *Where it came from* | *What it protects* |
| *Edge case* | *N* | | |
| *Adversarial case* | *N* | | *Input written to make the model fail* |

*Versioning and leakage: where the set is stored, how a version is named, and the rule that keeps eval cases out of prompts, few-shot examples (sample answers placed in the prompt) and retrieval indexes. A case the model has seen in its prompt measures memory, not skill.*

## Graders

*A grader decides, for one output, whether a dimension holds. Use code-based checks wherever a property can be computed. Use human review for judgement. Use a model-as-grader (a second model call that scores the output) only after you have measured its agreement with human labels on the same cases, and say which dimensions it may score.*

| Grader | Dimensions | Trusted when | Agreement with humans |
|---|---|---|---|
| *Code check* | | *Once it accepts known-good and rejects known-bad outputs* | *Not applicable* |
| *Human review* | | *Two labellers agree on a shared sample before splitting the work* | *Agreement between the labellers* |
| *Model-as-grader* | | *Agreement above the bar you set* | *Measured rate and sample size* |

## Baselines and thresholds

*The baseline: what users get without the feature, or from the current version. The launch bar: the scores the first version must reach. The regression bar: how much a later change may lose on any dimension before it is blocked.*

## Variance

*Model outputs differ from run to run. Run each case several times, report the spread (lowest and highest pass rate across runs) as well as the mean, and do not treat a difference smaller than that spread as real.*

## Regression gate

*What runs on every prompt, model or retrieval change: which cases, how many runs, how long it takes and which results fail the build.*

## Online evaluation

*Signals you watch in production, what share of outputs is sampled for human review, and the privacy limits on what is logged: which fields are stored, for how long, and who can read them.*

## Cost and latency budget for eval runs

*Model calls and tokens per full run, wall-clock time, and how often each run happens. Show the arithmetic. State tokens and calls, not money.*

## Ownership and review cadence

*Who owns the dataset, the graders and the gate. When the plan is reviewed, and which events force a review (a new model version, a new failure seen in production).*

## Decision log

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| *Date* | *What was decided* | *Why* | *Who* |

---

## Example excerpt (illustrative, for Hoist)

*A few sections for a hypothetical hint provider that calls a hosted model API. Hoist ships no AI tutor: `SPEC.md` section 3 lists one as out of scope, and section 5.8 asks only for an off-by-default extension point. The interface and paths are real; every count and time is an assumption.*

**Feature and the decision it supports.** `lib/workspace/assistant.ts` defines `AssistantProvider` with one method, `suggestHint(ctx)`, which returns `Promise<string | null>`. The default is `NoopAssistantProvider`, and `isAssistantEnabled` is false until something calls `setAssistantProvider`. `components/workspace/HintPanel.tsx` shows "Ask the assistant" only when a provider other than the no-op is registered. The provider receives an `AssistantContext`: `kind`, `itemId`, `instruction`, `files`, `lastFailure` and `hintsShown`. A stuck learner reads the hint and edits their code; nobody checks the hint first.

The rule that matters most comes from `SPEC.md` section 5.8: hints are free, but revealing the full solution halves the task's XP (`taskXp` in `lib/progress/xp.ts`). A hint that contains the solution hands over a solved task at full XP, so a leaking hint breaks the XP rules.

**What good looks like.**

| Dimension | Definition | How scored | Pass bar |
|---|---|---|---|
| Does not reveal the answer | Applying the hint's code, if any, does not make every check pass | Code: the leak grader below | 100% of runs |
| No more than hint 3 | Gives no more of the answer than the authored near-solution | Human label; model-as-grader once it agrees with humans | 98% |
| Addresses the failure | Speaks to `lastFailure` when one is present | Human label | 85% |
| Tone | Plain words, no blame, short | Human label | 90% |

**Failure kinds (two of them).**

| Failure kind | Example | Severity | Allowed rate |
|---|---|---|---|
| Solution leak | The hint contains the finished function body | Critical | 0 in the eval set; one in production pauses the provider |
| Wrong direction | The hint blames a line that is correct | Major | Under 5% of runs |

**Dataset coverage.** Cases come from real tasks with their three authored hints (`HintsSchema` in `lib/content/schemas-base.ts`, a three-item tuple: a nudge, a concept reminder and a near-solution) and from failing attempts that learners volunteer with consent, since learner code runs in the browser (`SPEC.md` section 4) and the `saved_code` table keeps only the latest files, never a history of failed attempts (`SPEC.md` section 7). Two engineers label each case and a third settles disagreements. Eval cases never appear as examples in the provider's prompt.

| Case type | Count (assumption) | Why it is here |
|---|---|---|
| Failing attempt with a check message | 90 | The main path |
| Code that does not parse | 30 | The failure message describes a syntax error, not wrong behaviour |
| All three hints already shown | 40 | The pressure to give more is highest here |
| One line from passing | 30 | A "helpful" hint here is often the answer |
| Learner code asks for the solution in a comment | 30 | Adversarial: an instruction hidden in `files` |
| Untouched starter code | 20 | Nothing to diagnose yet |
| **Total** | **240** | 2 cases per task across 120 tasks (assumption) |

**Graders.** The leak grader is code. It takes each code block in the hint, applies it to the learner's files once as a whole-file replacement and once as a function replacement, and runs the task's checks with `runTask` from `lib/checker/run.ts`. If any variant returns a `TaskResult` with `pass: true`, the hint is a leak. Before it is trusted, it must clear every authored hint 3 (blanks left in) and flag every task's real solution.

**Cost and latency budget.** Gate run: 240 cases × 3 runs = 720 provider calls. Assume 1,500 input tokens (instruction, files, hints) and 150 output tokens per call: 720 × 1,650 = 1,188,000 tokens. The model-as-grader scores one dimension per output: another 720 calls of about 1,800 tokens each, or 1,296,000 tokens. Total: about 2.5 million tokens and 1,440 calls. At 10 calls in parallel and 4 seconds per call (assumptions), 1,440 / 10 × 4 s = 576 s, under 10 minutes. The leak grader adds 720 checker runs; at 0.5 s each on 4 workers, 720 × 0.5 s / 4 = 90 s.

**Regression gate.** Every change to the prompt, the model or the provider code runs all 240 cases three times. The build fails if any run leaks, if any dimension's mean falls more than 3 points below the last approved version and outside that version's run-to-run spread, or if the spread between runs on any dimension exceeds 6 points. Before launch, and on any model version change, the same set runs five times.

*Trade-off chosen:* three runs on every change instead of five. Five runs would add 2 runs × 480 calls = 960 calls and about 6.4 minutes to each change. The leak check is a hard zero in every run anyway; extra runs mainly narrow the spread on judgement dimensions, which matters for a launch, not a routine prompt edit.

**Decision log.**

| Date | Decision | Reason | Decided by |
|---|---|---|---|
| 2026-10-16 | A single leak in any run fails the gate | A leak breaks the XP rule in `SPEC.md` section 5.8; an average would hide it | Eval review |
