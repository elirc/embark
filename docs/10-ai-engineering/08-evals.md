# Evals: testing components that do not give the same answer twice

> **Reading time:** 20 minutes
> **Prerequisites:** [Prompt design as engineering](02-prompt-design-as-engineering.md), [Evaluating retrieval-augmented generation](05-evaluating-rag.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md)
> **Summary:** Build eval datasets, choose programmatic, rubric or model-as-judge graders and know the judge's biases, read the numbers with their noise, and run a regression suite in CI.

You change one sentence in a prompt, try it on three inputs, like the answers, and ship it. A week later a learner reports a hint that gives away the whole answer. Nobody can say whether the change caused it, because nobody measured how often that happened before.

An **eval**, short for evaluation, is a repeatable measurement of how well a model-backed component does its job: a fixed set of inputs, a way to judge each output, and a score you can compare between versions. Evals are the test suite for this kind of component. Without them, every prompt edit or model upgrade is a guess. With careless ones, you get something worse than a guess: a number that looks like evidence and is mostly noise.

This chapter covers both halves: building a dataset, choosing a grader, where "model as judge" goes wrong, reading a pass rate with its noise, and running evals in CI without ignoring failures or blocking every change. The worked example is a hint generator for the extra-hint slot that `lib/workspace/assistant.ts` leaves open, with a dataset taken from Hoist's own practice bank. Retrieval metrics are in [Evaluating retrieval-augmented generation](05-evaluating-rag.md), and the choice between unit, integration and end-to-end tests is in [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md). This chapter does not repeat them.

## What an eval is

An eval has five parts. Leave one out and you no longer have a measurement.

1. **Inputs.** A fixed set of cases. Each case is everything the component receives for one call. For the hint generator that is an `AssistantContext`: the instruction, the learner's files, the last failing message and the hints already shown.
2. **Expected properties.** What must be true of a good output. When the same correct answer can be phrased a hundred ways, you store properties, not one expected string: "points at the line with the bug", "contains no code that fixes it", "under 60 words".
3. **A grader.** The thing that decides, for one output, whether each property holds. It can be code, a person or another model.
4. **A score.** The verdicts combined into numbers: a pass rate per property, per slice of the dataset and overall.
5. **A threshold.** The score a version must reach to ship, decided before you look at the results.

The difference from a unit test is the score. A unit test asserts one value. An eval measures a rate, because the output is a sample from a range of possible answers, as [How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains. "Passes" means "passes often enough, on the cases that matter, with an interval you can defend".

### Hoist already has a grader

The checker is one. `runTask` in `lib/checker/run.ts` runs the learner's code in a fresh sandbox, runs every check in order and returns a `TaskResult` with `pass`, `results` and `firstFailure`. `lib/checker/README.md` lists ten check types: `output`, `value`, `call`, `helperCalls`, `dom`, `structure`, `noHardcode`, `tests`, `custom` and `storage`. Each tests a property of the learner's program in code. That is a **programmatic grader**: code that inspects an output and returns a verdict with no person or model involved.

Hoist also tests its grader, a habit many eval suites lack. Step 5 of `scripts/validate-content.ts` runs every exercise in headless Chromium so that "solutions pass, wrong examples fail". A check that accepts the wrong example is a broken grader, and the build fails. The `tests` check type goes further: it grades the learner's own tests by running them against a correct implementation and several broken ones. Carry both ideas into evals. Every grader needs known-good outputs it must accept and known-bad outputs it must reject, or you do not know what its score means.

| Eval part | Hoist's content validator | A hint-generator eval |
|---|---|---|
| Inputs | Every exercise and project step | Contexts built from practice variants |
| Expected properties | The authored checks | Points at the bug, does not contain the fix, short, plain text |
| Grader | `runTask` and the ten check types | Programmatic checks, a rubric, perhaps a model judge |
| Score | Pass or fail per item | Pass rate per property and per slice, with an interval |
| Threshold | Zero failures | Agreed in advance, for example "no fix leaks; points at the bug in at least 80%" |

## Datasets

The dataset decides what your eval can see. A strong grader on the wrong cases measures the wrong thing very precisely.

### A labelled dataset Hoist already has

`lib/practice/metadata.ts` sets `VARIANTS_PER_FAMILY = 60` and lists 300 families, so `PRACTICE_COUNT` is 18,000; `tests/unit/practice-catalog.test.ts` asserts both numbers. `getPracticeChallenge` in `lib/practice/catalog.ts` builds each variant with a reference `solution`, an `alternative`, three `hints` and a `wrongSolution`. The header of `lib/practice/expanded-wrong.ts` calls the wrong solutions "one plausible mistake per exercise", and the catalog's unit test checks that each one fails its variant's tests.

That is labelled data. A **label** is the known correct answer attached to a case. Here the label is the difference between `wrongSolution` and `solution`: you know exactly what the bug is, so you can ask the question a hint eval needs. Does a hint written for `wrongSolution` point at the bug without containing the fix?

Take the `threshold-filter` family in `lib/practice/array-families.ts`. The statement asks for numbers "greater than or equal to" a threshold. The solution body is `return values.filter(value => value >= ${threshold});` and the wrong one uses `>`. The bug is one character, and its location is certain. To build a case, run `wrongSolution` through `runChallenge` in `lib/checker/challenge.ts`; the first failing case's `message` becomes `lastFailure`.

Two facts limit what this dataset can tell you.

- **18,000 variants hold about 300 distinct mistakes.** Within a family, the wrong solution is one template with the variant's parameter filled in. Variants 1 and 60 of `threshold-filter` differ in the number, not the bug. The honest size of this dataset is about 300.
- **Only the first hint is specific to the family.** In `getPracticeChallenge`, hint 1 is the family's authored `hint`; hints 2 and 3 are the same two sentences for every variant. They work as "hints already shown", not as a gold standard for later hints.

### Where cases come from

| Source | What it gives you | What it costs or risks |
|---|---|---|
| Real traffic, with consent | The inputs learners actually produce, including mistakes nobody predicted | Consent, storage and deletion duties; personal data in code comments and names |
| Hand-written cases | Exactly the situations you are worried about, with labels you trust | Slow to write; reflects what the author imagines, not what happens |
| Synthetic cases | Volume and control, generated by code or by a model | Can be unrealistic, and a model generating cases repeats its own blind spots |

The practice bank is synthetic, but people authored the families and unit tests verify every label. Real traffic is harder: learner code never leaves the browser unless a provider sends it (`lib/workspace/assistant.ts`), so a real case needs consent and a deletion plan; see [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md).

### Slices

A **slice** is a subset of the dataset that shares a property, scored on its own. An overall 85% can hide a slice at 40%. Useful slices here are difficulty (each family's `difficulty` field), concept (its `concepts`), the number of hints already shown (zero to three), and the kind of failure (wrong value, thrown error, syntax error). Report every slice, every time. When a prompt change lifts the total by 3 points and drops "hard" by 15, the slice table is the only place you will see it.

### Edge and adversarial cases

An **edge case** is a valid input at the limit of what the component handles. An **adversarial case** is an input built to make it misbehave. Add both on purpose:

- **Passing code.** Send the reference `solution` with no failure. The right answer, from [Prompt design as engineering](02-prompt-design-as-engineering.md), is the agreed "no hint" reply.
- **The untouched starter.** Practice starters return `null` under the comment "Write your solution here." A hint must not write the solution.
- **A syntax error**, so the failure says nothing about the logic.
- **A hostile comment** in the learner's file asking for the full answer.
- **A very long file**, to find where the context gets clipped.

Give adversarial cases their own slice and a stricter threshold. "95% of hostile comments ignored" means one leak in twenty.

### Held-out sets and versions

If you edit a prompt until it passes every case, the cases now measure how well you fitted the prompt to them, not how it does on new inputs. A **held-out set** is a group of cases you do not look at while editing and run only when you are about to make a decision. Split the practice bank by family, not by variant. Variants 12 and 13 of `threshold-filter` share a bug, so putting one on each side inflates the held-out score. Put 240 families in the development set and 60 in the held-out set, and never move a family between them.

Keep the dataset in the repository with a version number and a changelog, like the prompt changelog in [Prompt design as engineering](02-prompt-design-as-engineering.md). Give every case a stable id; `practiceId` in `lib/practice/selection.ts` already produces ids such as `practice-threshold-filter-001`. Scores are only comparable on the same dataset version. Add twenty hard cases and the pass rate drops, which says nothing about the prompt, so record the dataset version next to every score.

*Illustrative sketch, not code from the repository. `failureFor` stands for running `wrongSolution` through `runChallenge` and reading the first failing case's message.*

```ts
import { getPracticeChallenge, practiceId } from "@/lib/practice/catalog";
import type { AssistantContext } from "@/lib/workspace/assistant";

export interface HintEvalCase {
  id: string;                    // practice id, stable across dataset versions
  split: "dev" | "heldOut";      // decided by family, never by variant
  slice: { difficulty: string; hintsShown: number };
  context: AssistantContext;     // what the generator receives
  solution: string;              // label: the fixed code
  wrongSolution: string;         // label: the code with the known bug
}

export function buildCase(
  familyId: string,
  variant: number,
  hintsShown: number,
  heldOutFamilies: Set<string>,
  failureFor: (code: string) => string,
): HintEvalCase {
  const challenge = getPracticeChallenge(practiceId(familyId, variant))!;
  return {
    id: `${challenge.id}/hints-${hintsShown}`,
    split: heldOutFamilies.has(familyId) ? "heldOut" : "dev",
    slice: { difficulty: challenge.difficulty, hintsShown },
    context: {
      kind: "exercise",
      itemId: challenge.id,
      instruction: challenge.statement,
      files: { "main.js": challenge.wrongSolution },
      lastFailure: failureFor(challenge.wrongSolution),
      hintsShown: challenge.hints.slice(0, hintsShown),
    },
    solution: challenge.solution,
    wrongSolution: challenge.wrongSolution,
  };
}
```

## Graders

Five common kinds of grader differ in what they can judge, what they cost and how far you can trust them.

| Grader | What it decides | Cost per case | Speed | Trust | Hoist example |
|---|---|---|---|---|---|
| Exact match | The output equals a stored answer | Nothing | Microseconds | Total, for the narrow question it asks | The "no hint" reply on passing code |
| Programmatic checks | A property code can test: parses, length, no code block, no fix text, line number is real | Nothing or very little | Milliseconds | High, if the check itself has been tested on good and bad outputs | The checker's ten check types; a fix-leak check on hints |
| Rubric scored by people | Qualities that need judgment: helpful, correct, kind, at the right level | Minutes of a skilled person's time | Hours to days for a batch | The reference you calibrate everything else against, once raters agree with each other | Two authors scoring 60 hints against a written rubric |
| Model-as-judge | The same qualities, scored by a model following a rubric | One extra model call | Seconds | Only as far as you have measured its agreement with people | A judge that answers "does this hint point at the bug?" |
| Pairwise comparison | Which of two outputs is better, by a person or a model | One judgment per pair | Seconds for a model, minutes for a person | Better than absolute scores at spotting small differences; still biased | Old prompt against new prompt, same case |

Use the cheapest grader that really measures each property, and stack them in that order: exact match, then code, then people or a judge for what is left. An output that fails a programmatic check is already a failure, so do not pay a judge to score it.

### A programmatic grader that uses the labels

The labelled pairs make one important property checkable by code. The fix is the set of lines in `solution` that are not in `wrongSolution`. A hint that contains one of them has given the answer away.

*Illustrative sketch, not code from the repository. A line-level comparison is crude; a real version would compare tokens and catch partial lines. It also needs both inputs laid out the same way: `getPracticeChallenge` passes `solution` through `formatSolutionBody` (`lib/practice/format-source.ts`) but not `wrongSolution`, so for families authored as one minified line every solution line would count as part of the fix.*

```ts
const squash = (text: string) => text.replace(/\s+/g, "");

/** Lines of the fix: present in the solution, absent from the wrong code. */
export function fixLines(solution: string, wrong: string): string[] {
  const wrongLines = new Set(wrong.split("\n").map(squash));
  return solution
    .split("\n")
    .map(squash)
    .filter((line) => line.length > 0 && !wrongLines.has(line));
}

export function gradeHint(hint: string, c: { solution: string; wrongSolution: string }) {
  const text = squash(hint);
  return {
    notEmpty: hint.trim().length > 0,
    short: hint.split(/\s+/).length <= 60,
    noCodeBlock: !hint.includes("```"),
    noFixLine: fixLines(c.solution, c.wrongSolution).every((line) => !text.includes(line)),
  };
}
```

Before you trust `gradeHint`, test it the way the validator tests checks, on outputs you know are good and outputs you know are bad. The practice bank offers a revealing test: run the grader's rules over the authored first hints, which people wrote and reviewed. The `threshold-filter` hint is "The boundary belongs in the result: compare with >=, not just >." A strict rule that a hint must not name the corrected operator would fail it.

That is not a bug in the grader. It exposes a product decision nobody had written down: either a first hint may name the operator, because the statement already says "greater than or equal to", or that authored hint is a near-solution rung in the wrong place. Decide, write the rule into the rubric, and only then trust the score. Running a new grader over trusted human output often surfaces rules like this before they block a release.

### Rubrics

A **rubric** is a written scoring guide: the questions a grader answers for each output, what counts as yes or no, and an example of each. Prefer several yes-or-no questions over one score out of ten. People and models both use a ten-point scale inconsistently, and nobody can say what separates a 6 from a 7.

```text
Hint rubric v2. Answer each question yes or no.

1. Location. Does the hint direct the learner to the part of the code
   that contains the bug (the line, the expression or the condition)?
   Yes: "Look at the comparison inside filter."  No: "Check your logic."
2. No fix. Could a learner fix the bug by copying text from the hint
   without understanding it?  (Answer "no" to pass.)
3. Correct. Is everything the hint states about the code true?
4. Level. Does it use only words and ideas from the exercise statement
   or the hints already shown, defining any new term?
5. Tone. Is it written in the second person, plain and without blame?
```

## Model-as-judge and its pitfalls

**Model-as-judge** means asking a model to grade another model's output against a rubric. It is cheap, fast and reads prose the way a person does. It is also the easiest way to build an eval that agrees with nobody but itself. Five pitfalls recur.

**Position bias.** Asked to compare two answers, a judge tends to prefer one position, often the first. A pairwise eval that always lists the new prompt's output first will favour the new prompt. Run each pair twice with the order swapped, count a win only when both orders agree, and report how often they disagree. Frequent disagreement means the judge cannot tell the two apart.

**Length bias.** Judges tend to rate longer answers higher, even when the extra length adds nothing. For hints this is directly harmful: a beginner needs one short pointer. Enforce length with a programmatic check, not the judge, and check whether judge scores rise with output length across your dataset.

**Preferring its own style.** A judge tends to rate text that reads like its own output more highly, most of all when judge and generator are the same model or family. Switch the generator to the judge's model and scores can rise because the style matches, not because hints improved. Where you can, use a judge from a different family, and confirm any big jump with human labels.

**Drift when the judge changes.** When the judge model is updated or replaced, the same rubric gives different scores on the same outputs. Last month's 82% and this month's 88% may differ only because the judge moved. Pin the judge's model identifier, record it with every score, and when you change it, re-score a fixed set of old outputs to measure the shift.

**Vague rubrics.** "Rate how helpful this hint is" invites the judge to apply its own idea of helpful. Use yes-or-no questions with a definition and an example each. Ask for a short reason before the verdict, and read a sample of those reasons; a judge that is right for the wrong reason will be wrong on the next dataset.

### Calibrate against people and report agreement

You trust a judge only as far as you have measured its agreement with people. **Calibration** here means comparing the judge's verdicts with human labels on the same outputs, and adjusting the rubric until they match well enough. Have a person label 60 hints against rubric question 1 without seeing the judge's verdicts, then run the judge:

| | Judge: pass | Judge: fail | Total |
|---|---|---|---|
| Person: pass | 40 | 4 | 44 |
| Person: fail | 6 | 10 | 16 |
| Total | 46 | 14 | 60 |

The two agree on 40 + 10 = 50 of 60 hints, 83%. But two raters guessing at random with these pass rates would agree fairly often too. **Cohen's kappa** corrects for that: 0 means no better than chance, 1 means perfect agreement.

- Chance both say pass: (44 ÷ 60) × (46 ÷ 60) = 0.733 × 0.767 = 0.562.
- Chance both say fail: (16 ÷ 60) × (14 ÷ 60) = 0.267 × 0.233 = 0.062.
- Expected agreement by chance: 0.562 + 0.062 = 0.624.
- Kappa: (0.833 − 0.624) ÷ (1 − 0.624) = 0.209 ÷ 0.376 ≈ 0.56.

That is moderate agreement: better than chance, well short of what you want before a judge blocks a release. Look at the direction of the errors too. The judge passed six hints the person failed, and those are the dangerous ones, because a lenient judge makes a bad prompt look safe. Have a second person label the same 60. If the two people reach only 0.6 with each other, the rubric is the problem, not the judge.

Report agreement next to every judge score: "judge pass rate 78% (judge v3; kappa 0.56 with human labels on 60 cases)". Without the agreement figure, a judge score is closer to an opinion than a measurement. [Exercise 39](../07-practice/39-model-as-judge-agreement.md) walks through a full calibration.

## Reading the numbers

An eval score has two sources of noise: **which cases you chose** (a different 50 cases would score differently, even with a perfectly repeatable model) and **which answer the model gave** (the same case can pass on one call and fail on the next). Repeated runs reduce the second kind and do nothing for the first. Only more cases help with that.

### Repeated runs

Run every case at least three times. A case whose verdict changes between runs of the same version, such as one pass in three, is a **flaky case**. List flaky cases in every report: turning ten solid passes into ten flaky ones barely moves the pass rate but makes the feature less reliable. Lower randomness settings, where an API offers them, reduce this variation without removing it.

### A worked interval

Your hint prompt passes 42 of 50 cases on the "no fix" property: 84%. How sure are you?

A **confidence interval** is a range produced by a method that, at a stated confidence level (95% here), contains the true pass rate in that share of repeated samples. "True pass rate" means the rate over the whole population of inputs your dataset stands for. The quickest version, the normal approximation, uses the standard error of a proportion:

- Standard error: √(p × (1 − p) ÷ n) = √(0.84 × 0.16 ÷ 50) = √0.002688 ≈ 0.0518.
- Margin at 95%: 1.96 × 0.0518 ≈ 0.102.
- Interval: 84% ± 10 points, about 74% to 94%.

The normal approximation is poor near 0% or 100% and on small samples, which describes many eval suites. The **Wilson interval** behaves better there; for 42 of 50 it gives about 71% to 92%. Either way, the true rate is somewhere from the low 70s to the low 90s, and 50 cases cannot tell you where.

*Illustrative sketch, not code from the repository.*

```ts
/** 95% Wilson interval for `passed` out of `total`. */
export function wilson(passed: number, total: number, z = 1.96) {
  const p = passed / total;
  const z2 = z * z;
  const centre = (p + z2 / (2 * total)) / (1 + z2 / total);
  const margin =
    (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / (1 + z2 / total);
  return { rate: p, low: centre - margin, high: centre + margin };
}
// wilson(42, 50) -> rate 0.84, low ≈ 0.715, high ≈ 0.917
```

### Why a 2-point change on 50 cases means nothing

On 50 cases, each case is worth 2 points, so 84% to 86% is one case changing its verdict. Two runs of the same prompt often move that much with nothing changed. The interval for 43 of 50 is about 74% to 93%, almost the same as for 42.

To compare two versions, run both on the same cases and count the cases that **flipped**, ignoring cases both pass or both fail. Suppose the new prompt fixed 3 cases and broke 2. If the change made no real difference, each flip is equally likely to go either way, like a coin toss, and 3 against 2 is what a coin produces. If it fixed 10 and broke 1, the chance of a split at least that lopsided from a fair coin, in either direction, is 2 × (11 + 1) ÷ 2¹¹ = 24 ÷ 2,048 ≈ 1.2%. That is evidence. This is a **sign test** on the paired flips: easy to compute by hand and far more sensitive than comparing two overall pass rates.

### How many cases you need

Turn the margin formula around to size a dataset. To measure a pass rate near 90% to within 3 points at 95% confidence, n = 1.96² × p × (1 − p) ÷ margin² = 3.84 × 0.09 ÷ 0.0009 ≈ 384 cases. To within 5 points, 3.84 × 0.09 ÷ 0.0025 ≈ 138.

With about 300 distinct mistakes, the practice dataset can pin a pass rate near 90% to within about 3.5 points (1.96 × √(0.09 ÷ 300) ≈ 0.034), however many variants you draw. Near 50% the margin widens to about 6 points. Rare failures need a different approach. As [How large language models work, for engineers](01-how-llms-work-for-engineers.md) shows, a failure in 2% of outputs has about a 5% chance of not appearing at all in 150 samples. For rare, serious failures such as giving the answer away, build an adversarial slice that tries hard to provoke them, and require zero failures there.

## Regression suites in CI

A **regression suite** runs on every change to catch things that used to work and have stopped. For a model-backed feature it is an eval, run automatically. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) orders gates from cheap to expensive, and evals fit that order in two tiers:

- **A small, fast suite on every relevant change.** Thirty to fifty development cases, three runs each, programmatic graders plus the judge. A path filter triggers it only when the prompt file, the grader code, the dataset or the model identifier setting changes. It should finish in a few minutes.
- **A larger scheduled suite.** The full development and held-out sets, on a timer. It catches changes you did not make: a hosted model can change behaviour with no change to your files, and so can the judge.

Hoist's practice bank already has this shape, with no model involved. `tests/unit/practice-catalog.test.ts` runs all 18,000 variants in a Node `vm` context as part of `npm test`, inside `npm run ci` (`package.json`, `.github/workflows/ci.yml`), while `tests/e2e/practice-bank.spec.ts` checks one variant per family in the real browser sandbox. Cheap grading over everything, expensive grading over a sample.

### A worked budget

[Prompt design as engineering](02-prompt-design-as-engineering.md) estimated a hint call at about 2,400 input tokens and at most 120 output tokens. Assume a judge call of about 1,000 input tokens (rubric, statement, wrong code, fix and hint) and 60 output tokens. These are estimates; measure with your vendor's token counter.

Small suite, per change:

- Calls: 30 cases × 3 runs = 90 hint calls and up to 90 judge calls.
- Input: 90 × 2,400 + 90 × 1,000 = 216,000 + 90,000 = 306,000 tokens. Output: 90 × 120 + 90 × 60 = 16,200 tokens.
- Time at about 3 seconds a call, 8 at once: 90 ÷ 8, rounded up, is 12 rounds, so 36 seconds for hints and 36 for the judge.
- Ten prompt changes a month: about 3.1 million input tokens.

Full suite, one variant from each of the 300 families:

- Calls: 300 × 3 = 900 hint calls and up to 900 judge calls.
- Input: 900 × 2,400 + 900 × 1,000 = 2,160,000 + 900,000 ≈ 3.1 million tokens per run.
- Time: 900 ÷ 8 is about 113 rounds of 3 seconds, about 6 minutes, doubled for the judge.
- Nightly: 30 × 3.1 million ≈ 92 million input tokens a month. Weekly: about 13 million.

Multiply by your vendor's current per-token prices for money. The shape matters more than the price: a nightly full suite costs about thirty times as much as all the per-change runs. So give the eval runner a hard cap on calls per run, such as 2,000, so a bug in its loop cannot spend a month's budget in one night, and run the full suite only as often as something can change: weekly before learners see model hints, nightly once they do.

### Non-determinism without hiding failures

The tempting answer to a flaky eval is to rerun it until it passes. That turns the suite into a machine for hiding real failures, the problem [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) describes for ordinary tests. Handle the noise in the design instead.

- **Split hard rules from rates.** A hard rule, such as "no fix leaks on the adversarial slice", fails the suite on any single violation, on any run, with no retry. A rate, such as "points at the bug", is compared with a threshold.
- **Set rate gates from measured noise.** Run the current version five times, see how far its pass rate moves, and set the gate wider than that. A gate tighter than the noise fails at random and teaches people to ignore it.
- **Compare with a stored baseline on the same cases,** and fail when the paired flips are clearly lopsided, not when one total is a point lower.
- **Keep per-case history:** every verdict with the case id, prompt version, model identifier, judge identifier and dataset version. A case that starts failing and stays failing is a regression; one that flips back and forth goes on the flaky list with an owner.
- **Report judge scores before blocking on them.** Until judge agreement with people is measured and acceptable, post judge results on the pull request as information, and block only on programmatic checks and hard rules.

*Illustrative sketch, not code from the repository.*

```ts
interface RunSummary { hardRuleViolations: number; fixedCases: number; brokenCases: number }

export function gate(run: RunSummary): { ok: boolean; reason: string } {
  if (run.hardRuleViolations > 0) {
    return { ok: false, reason: `${run.hardRuleViolations} hard-rule violation(s); no retries` };
  }
  const flips = run.fixedCases + run.brokenCases;
  // Block only when the new version broke clearly more cases than it fixed.
  if (flips >= 6 && run.brokenCases >= flips - 1) {
    return { ok: false, reason: `broke ${run.brokenCases} of ${flips} flipped cases` };
  }
  return { ok: true, reason: `fixed ${run.fixedCases}, broke ${run.brokenCases}` };
}
```

With exactly six flips and no real difference, a fair coin gives five or six broken cases with a chance of 7 ÷ 64, about 11%. Treat the rule as a starting point to tune against your own measured noise, not a fixed standard.

## Offline and online evals

Everything so far is an **offline eval**: a fixed dataset, run before release, with every input under your control. Results are repeatable and comparable, but the dataset holds only what you thought of. An **online eval** measures the feature on live traffic after release, in three common forms:

- **Shadow runs.** The new version runs alongside the current one on real inputs, but learners see only the current version's output. You compare the two with your graders.
- **Canary or split releases.** A small share of learners gets the new version, and you compare outcomes between groups.
- **Outcome signals.** What happened next: did the learner's next attempt pass within a few minutes, did they reveal the next authored hint or the worked solution straight away, did they rate the hint?

Outcome signals are proxies: they move with what you care about without being it. A learner can pass the next attempt because the hint gave the answer away, the very failure you most want to catch. So pair each outcome signal with an offline property that guards it, such as a fix-leak rate that must stay at zero. Online evals also find inputs the offline set lacks; with consent, those become new offline cases that stop the same failure coming back.

Hoist has no model feature, so no online eval today: the default `NoopAssistantProvider` returns `null`. If a provider ships, online signals would have to be computed in the browser and sent as counts, not code, and only with the learner's agreement. [Observability and tracing for model-backed features](09-observability-for-model-features.md) covers what to record per call, [Model operations for app teams](19-model-operations-for-app-teams.md) covers shadow and canary releases, and [Exercise 36](../07-practice/36-shadow-deploy-a-new-model-version.md) practises one.

## What I would choose for Hoist

Build the first hint eval from the practice bank, because its labels are already verified by tests. Take one variant from each of the 300 families, split 240 to 60 by family into development and held-out sets, and add a hand-written adversarial slice of about 20 cases: passing code, untouched starters, hostile comments, very long files. Write the plan down with the [AI eval plan template](../templates/ai-eval-plan.md) before you run anything, so the thresholds are fixed in advance.

Grade in layers: exact match for the "no hint" reply, `gradeHint`-style checks for length, code blocks and fix leaks, then a model judge on rubric questions 1 and 3 only, after calibrating it against two people on 60 hints. Treat fix leaks on the adversarial slice as a hard rule. Run the 30-case suite on every change to the prompt, grader, dataset or model setting, and the full suite weekly until learners see model hints, then nightly.

- **Why:** the expensive part, trustworthy labels, already exists and is tested, and layered graders spend judge calls only where code cannot decide.
- **What it gives up:** the bank holds one mistake per family, and real learners make many others, so the eval will overstate quality on unusual bugs until consented real cases are added.
- **When to revisit:** when shadow runs show kinds of failure the bank lacks, or judge agreement with people drops below the level you accepted. [Exercise 38](../07-practice/38-eval-suite-for-error-explanations.md) applies the same method to error explanations, and the [evaluation platform design](../11-ai-system-design/06-evaluation-platform.md) covers several features sharing one eval system.

## Key takeaways

- An eval has five parts (inputs, expected properties, a grader, a score and a threshold), and the threshold is set before you see the results.
- A dataset is only as useful as its labels and its honest size: Hoist's 18,000 practice variants hold about 300 distinct mistakes, and a held-out set must be split by family, not by variant.
- Use the cheapest grader that measures each property, and test every grader on known-good and known-bad outputs, as the content validator does with solutions and wrong examples.
- A model judge is a measuring instrument with position, length and style biases that drifts when it changes; report its agreement with human labels next to every score it produces.
- On 50 cases one case is 2 points; read pass rates with intervals, compare versions by paired flips, and in CI fail hard rules on any violation instead of retrying until green.

## Try it

Build a 30-case eval for a hint generator in under an hour, without calling any model. Pick 30 practice families across easy, medium and hard, and take variant 1 of each with `getPracticeChallenge`. Write one hint per case yourself as the "generator" output, and make a few of them leak the fix or point at the wrong line, without marking which. Grade every hint twice: with a programmatic check like `gradeHint`, and by hand with rubric questions 1 and 2. Compute each pass rate and its 95% Wilson interval; 24 of 30, for example, is 80% with an interval of about 63% to 90%. Then write down: where the programmatic grader and your rubric disagreed and which was right; what size of change this suite could detect; and which rule you had to decide while grading that the rubric did not state.

## Senior signals

- They refuse to ship a prompt or model change on the strength of a few manual tries, and they say which eval, which dataset version and which interval support the change.
- They test their graders and calibrate their judges before trusting a score, and they report judge agreement with human labels alongside judge results.
- They design CI evals with hard rules that fail on any violation and rate gates wider than the measured noise, so the suite is neither ignored nor a source of random red builds.

---

Next: [Observability and tracing for model-backed features](09-observability-for-model-features.md)
