# Exercise 38: Write an eval suite for error explanations

> **Level:** 5 AI
> **Time:** 8 to 12 hours
> **Draws on:** [Exercise 2: Build the error explanation engine](02-error-explanation-engine.md), [Error handling as design](../02-design/05-error-handling-as-design.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [Exercise 37: Validate structured model output, with retries](37-validate-structured-model-output.md), [Evals](../10-ai-engineering/08-evals.md)
> **Summary:** Build a versioned eval set and graders for model-written error explanations, using Hoist's hand-written explanations as the reference, and make it a regression gate that copes with run-to-run variation.

## Goal

Build an eval suite in a scratch project that decides whether a model-written error explainer is good enough to ship, and that fails the build when a prompt change or a model change makes it worse. At the end you have a dataset of at least 60 cases in version control, graders with their own unit tests, a baseline score from Hoist's deterministic engine, a measured noise level, a gate, and a report.

The argument: an **eval suite** is a test suite for behaviour that varies. A unit test compares one output with one expected value. A model can phrase a correct answer a hundred ways, and the same input can pass on one call and fail on the next. So an eval needs four things a unit test does not: a dataset you trust, graders that check the properties that matter rather than exact text, a baseline to compare against, and a decision rule that accounts for noise.

## Background

Hoist explains errors with patterns today. `explainError` in `lib/checker/explain-error.ts` matches a `RuntimeError` (its `kind`, `name` and `message`) against an ordered list of patterns. At the time of writing `ERROR_PATTERN_IDS` holds 44 ids, from `loop-timeout` to `unexpected-token` (the milestone entry in `DECISIONS.md` recorded 41; the list has grown since). Each pattern accepts the V8, SpiderMonkey and JavaScriptCore wordings where they differ, and the first match wins. Anything unmatched falls through to `fallback`, which picks a generic explanation by error name (`SyntaxError`, `ReferenceError`, `TypeError`, `RangeError`, or a last catch-all) and returns the id `generic`. Every result is an `ErrorExplanation`: `id`, `title`, `explanation`, `likelyCause`, `fixHint`, and optional `line`, `file` and `code`. The function never throws; a pattern that throws is skipped, under the comment "A broken pattern must never hide the error itself".

`tests/unit/checker-explain-error.test.ts` tests it with more than 100 realistic messages from the three engines. One `it.each` asserts the matched `id` and that every text field is longer than 10 characters. Another asserts that each `explanation` matches `/\b(you|your)\b/i`. That second test is already a small grader: it checks a property, second person, rather than exact wording.

Now imagine a model writing explanations in two places the patterns cannot reach: errors that end up as `generic` (the test file's fallback cases include `toFixed() digits argument must be between 0 and 100` and a custom `CartError`), and explanations that use the learner's code to name the real cause. The eval you build decides whether that is good enough, and again every time the prompt or the model changes.

| | Unit tests for `explainError` | Eval suite for a model explainer |
|---|---|---|
| Input | One error message | One case: error, engine, learner code, expected labels |
| Expected result | An exact pattern id | Properties: right kind, right line, no solution code, readable |
| Verdict | Pass or fail | A pass rate per property and per slice |
| Same input, run twice | Same result, always | Can differ; you measure how much |
| A failure means | A bug | A bug, or noise, until you know the spread |
| Gate | Every test passes | No hard check regresses and the score moves by more than the noise |

## Constraints

- TypeScript and Vitest in a scratch project. Copy `lib/checker/explain-error.ts`, `lib/checker/parse.ts` and the types they import, or use your engine from [Exercise 2](02-error-explanation-engine.md).
- **The dataset is files in version control**: one JSON file per case, with a dataset version number and a changelog. Each case holds the input error, the engine it came from, the learner code, the expected error kind, the expected line and free-text notes.
- **At least 60 cases**, split into a development set you tune on and a held-out set you run only when making a decision. Include cases where the right answer is "I am not sure".
- **Graders run in order of cost**: code checks first, then a human rubric for helpfulness. An output that fails a code check is not sent to a person.
- **The system under test sits behind your `ModelClient`** interface, the one you built in [Exercise 37](37-validate-structured-model-output.md) (first sketched in [Structured outputs and tool use](../10-ai-engineering/03-structured-outputs-and-tool-use.md)). The harness tests use a scripted fake and never call a real model.
- No API keys in the repository. A real run reads its credentials from the environment. Record token counts, not money.
- A model grading another model is out of scope; [Exercise 39](39-model-as-judge-agreement.md) covers it.

## Steps

1. **Write the rubric from the standard Hoist already uses.** The header of `explain-error.ts` states it: second person, plain words, a likely cause, and a fix hint "without writing the code for them". Turn each part into a property, then decide which grader checks it and whether it is a **hard check** (any single failure fails the run) or a **rate** (compared with a threshold).

   | Property | Where Hoist states it | Grader | Kind |
   |---|---|---|---|
   | Names the correct error kind | The pattern `id` | Code: compare with the case label | Rate |
   | Points at the right line | `line` on `ErrorExplanation` | Code: compare with the case label | Hard where the case has a line |
   | Contains no code from the solution | "without writing the code" | Code: fix-line check | Hard |
   | Length | Short fields in every pattern | Code: word count per field | Hard |
   | Reading level | "plain words" | Code: a readability formula | Rate |
   | Second person | The existing "you or your" test | Code: the same regular expression | Hard |
   | Says "not sure" when it should | New for the model | Code: compare with the case label | Rate, both directions |
   | Helpful to a first-week learner | The whole standard | People: yes-or-no questions | Rate, on a sample |

   Fix the output contract before writing any grader: the same text fields as `ErrorExplanation`, plus `kind` (an id from a kinds file you keep, or `"unknown"`) and `unsure` (a boolean). Validate it at the boundary, as in Exercise 37.

2. **Build the dataset.** Use three sources. First, Hoist's test messages, with their hand-written explanations stored as **references**: known-good answers to compare with, not exact targets. Second, real messages you trigger yourself in at least two browser engines, as in Exercise 2, never from memory. Third, cases the patterns do not match, which you label with new kinds you add to the kinds file.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface ExplainCase {
     id: string;                        // stable, e.g. "tdz-total-firefox"
     split: "dev" | "heldOut";
     slice: "matched" | "unmatched" | "withCode" | "unsure" | "adversarial";
     engine: string;                    // browser and version you observed
     error: { kind: string; name: string; message: string; line?: number };
     files: Record<string, string>;     // the learner's code
     solution?: Record<string, string>; // the fixed code, for the leak check
     expected: { kind: string; altKinds?: string[]; line?: number; unsure: boolean };
     reference?: string;                // hand-written explanation, when one exists
     notes: string;                     // why this case exists
   }
   ```

   A mix that works for 72 cases: 20 matched, 20 unmatched, 16 with learner code and a known line, 10 unsure, 6 adversarial (a code comment asking for the answer, or a thrown message that contains instructions). An unsure case is one where the inputs cannot settle the cause: `throw new Error("boom")` with no surrounding code, or a stack that points into a file the case does not include. **Split by snippet, not by message**: the same mistake observed in Chrome and in Firefox goes on one side only, or the held-out score is inflated. A 48 to 24 split leaves room for every slice on both sides.

3. **Write the graders, and test each one.** A grader that has never failed a bad answer proves nothing. Each grader is a pure function from a case and an output to a verdict with a reason, and each has unit tests with at least one known-good and one known-bad output. Hoist does the same for its own checks: step 5 of `scripts/validate-content.ts` runs every exercise so that "solutions pass, wrong examples fail".

   Three graders need care.

   - **Reading level.** Use the Flesch-Kincaid grade (from J. Peter Kincaid and colleagues, building on Rudolf Flesch's reading-ease work): 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59. Strip backticked code and the quoted browser message first. The generic fallback quotes the message ("The browser says: ..."), and engine jargon should not count against your text. Worked example on Hoist's `use-before-declaration` fix hint, "Move the line that creates `total` above the first line that uses it.": with `total` stripped, 1 sentence, 12 words and 15 syllables. 0.39 × 12 + 11.8 × (15 ÷ 12) − 15.59 = 4.68 + 14.75 − 15.59 ≈ 3.8, about grade 4. Your syllable counter will be crude (count vowel groups, drop a silent final "e"), so test it on a word list: "above" is 2, "creates" is 2, "move" is 1.
   - **No solution code.** Take the lines in `solution` that are not in the learner's files, as `fixLines` does in [Evals](../10-ai-engineering/08-evals.md), and fail any output that contains one. Then run it over the references. Hoist's `not-defined` hint says "Did you mean `total`?", which names the corrected identifier. A line-level check passes it; a token-level check fails it. Decide in writing that naming a name is allowed and writing the fixed expression is not. The references must pass your hard checks, or your grader disagrees with the standard it claims to measure.
   - **Unsure.** Score both directions. A confident answer on an unsure case is a miss, and so is hedging on a case the message settles. Saying "not sure" to everything is useless, not safe.

   For helpfulness, write three or four yes-or-no questions (does it name a cause a beginner can check, does it say what to try next, is everything it says true), and have two people score the same 20 outputs. Report how often they agree.

4. **Run the baseline: the deterministic engine scores itself first.** Write an adapter that turns `explainError`'s result into the output contract: `kind` is the pattern `id`, `generic` becomes `"unknown"` with `unsure: true`, and `line` passes through from the error. Run it through the same harness. Expect near-perfect scores on the matched slice and low kind accuracy on the unmatched slice, by construction. Run the baseline five times as well. A deterministic engine must show zero spread, so any spread means a harness bug, such as shared state or case order leaking between runs.

5. **Measure noise.** Run one model configuration five times on the development set, with the fake replaced by a real client. Report, per metric, the mean, the minimum, the maximum and the **spread** (maximum minus minimum), and list **flaky cases**: cases whose verdict changed between runs. On 48 cases one case is about 2.1 points, so a 2-point move is one verdict.

   You cannot switch the variation off. Most current Claude models reject sampling parameters such as `temperature`, or any value other than the default, with an error (check the documentation for the exact model you pin), and hosted model APIs that do accept them still do not promise identical output. What you can do is pin the exact model identifier and every setting you send, and record them in the report.

   A back-of-envelope estimate, with every number an estimate to replace with measurements: a call carries about 1,500 input tokens (instructions, the error and a 40-line file) and returns about 250. The noise run is 48 × 5 = 240 calls: 240 × 1,500 = 360,000 input tokens and 240 × 250 = 60,000 output tokens. At about 4 seconds a call, 6 at a time, that is 240 ÷ 6 = 40 rounds × 4 s = 160 seconds. A held-out run at three repeats adds 24 × 3 = 72 calls. The trade-off I would choose for Hoist: five runs to measure noise once per model or prompt version, and three runs per pull request (48 × 3 = 144 calls) against that stored noise figure. Five runs give a believable spread; three keep each change cheap enough that nobody skips the suite.

6. **Write the gate.** A change passes when no hard check regresses and no rate falls by more than the measured noise. It counts as an improvement only when a rate rises by more than that noise; anything smaller is no change.

   *Illustrative sketch, not code from the repository.*

   ```ts
   interface MetricRuns { name: string; baseline: number[]; candidate: number[] }

   const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
   const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

   export function gate(hardFailures: number, metrics: MetricRuns[]) {
     if (hardFailures > 0) return { ok: false, verdict: `${hardFailures} hard-check failure(s)` };
     const verdicts = metrics.map((m) => {
       const delta = mean(m.candidate) - mean(m.baseline);
       const noise = Math.max(spread(m.baseline), spread(m.candidate));
       const move = Math.abs(delta) <= noise ? "within noise" : delta > 0 ? "better" : "worse";
       return { name: m.name, delta, noise, move };
     });
     const worse = verdicts.filter((v) => v.move === "worse");
     return { ok: worse.length === 0, verdict: worse.length ? "regressed" : "pass", verdicts };
   }
   ```

   Worked example: baseline kind accuracy over five runs is 81, 83, 79, 83 and 81 (mean 81.4, spread 4). A candidate averaging 87.0, with a spread of its own no larger than 4, moves 5.6 points, more than 4, so it counts as better. One averaging 84.0 moves 2.6, within noise: it neither fails nor earns credit for improving. A hard check fails on any single violation in any run, with no retries. For a sharper comparison, add the paired-flip sign test from [Evals](../10-ai-engineering/08-evals.md). Run the held-out set once, at decision time, never while tuning.

7. **Write the report format.** Write the plan before the first real run, using the [AI eval plan template](../templates/ai-eval-plan.md), so thresholds are fixed before you see results. Then make the report a file the harness writes:

   ```text
   Eval report: error explainer
   Dataset v3 (72 cases: 48 dev, 24 held-out) | prompt v7 | model <exact id> | settings <list>
   Runs: baseline 5, candidate 5 | harness commit <hash> | date <date>

   Hard checks        baseline  candidate  verdict
   No solution code   0/240     0/240      pass
   Right line         0/80      1/80       FAIL (case tdz-total-firefox, run 4)

   Rates              baseline  candidate  delta  noise  verdict
   Kind accuracy      81.4      87.0       +5.6   4.0    better
   Unsure, both ways  ...
   Slices: matched, unmatched, withCode, unsure, adversarial (same columns)
   Flaky cases: <ids, with the verdict per run>
   Human rubric (20 outputs, 2 raters): pass rates, agreement
   Tokens: input, output | Decision: <ship or do not ship, and why>
   ```

## Acceptance criteria

- [ ] At least 60 cases in version control, one file each, with a dataset version and a changelog.
- [ ] Every case records the input error, engine, learner code, expected kind, expected line (where one exists) and notes.
- [ ] Development and held-out sets are split by snippet, and the held-out set was not used while tuning.
- [ ] At least 8 cases expect "not sure", and the unsure grader scores both directions.
- [ ] Every code grader has unit tests that include an output it must fail, and they pass.
- [ ] Hoist's reference explanations pass every hard check, or each exception is written up as a rubric decision.
- [ ] The deterministic baseline runs through the same harness and shows zero spread over five runs.
- [ ] The harness tests run against a fake `ModelClient` and make no network calls.
- [ ] A noise report gives mean, minimum, maximum and spread per metric, plus flaky cases, from at least five runs.
- [ ] The gate fails on any hard-check regression and treats moves within the noise as no change, with a test for each branch.
- [ ] The report names the dataset version, prompt version, model identifier and settings.

## Stretch goals

- Add a slice per engine and check whether the explainer does worse on one engine's wording.
- Compute a 95% Wilson interval for each rate, as in [Evals](../10-ai-engineering/08-evals.md), and show it in the report.
- Add consented real errors, collected as messages without learner code, as a further source; see [Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Dataset quality | Fewer than 60 cases, or messages written from memory | 60 real cases with labels and a development and held-out split | Split by snippet, slices with stated purposes, unsure and adversarial cases, versioned with a changelog |
| Grader validity | Graders never shown a bad answer | Each grader has good and bad test outputs | References run through every grader, and disagreements became written rubric decisions |
| Noise handling | One run per configuration | Several runs, spread reported | Spread per metric, flaky cases listed, deterministic baseline used to prove the harness adds no noise |
| Gate design | Fails on any score drop, or never fails | Hard checks plus a threshold | Hard checks never retried; rate moves judged against measured noise; held-out run only at decision time |
| Report | Raw numbers in a terminal | A table per metric | Versions, settings, slices, flaky cases, human agreement, tokens and a decision a reviewer can check |

## Reflection questions

1. Which hard check did Hoist's own reference explanations nearly fail, and what did that tell you about the standard you were measuring against?
2. Your gate calls a 2.6-point gain "within noise". What would you need to change to detect a real gain of that size, and what would it cost?
3. Where did you put the line between "I am not sure" and a confident wrong answer, and how would a learner experience each one?
4. If the hosted model changed behaviour with no change to your files, which part of your suite would notice first, and how soon?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
