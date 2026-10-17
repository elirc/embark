# AI case 6: an evaluation platform for model-backed features

> **Reading time:** 25 minutes
> **Prerequisites:** [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [AI case 2: a code-feedback assistant that reviews a project step against a rubric](02-code-feedback-on-project-steps.md)
> **Summary:** Design the shared system that stores datasets, runs graders, tracks scores over time and blocks a release in CI when a model-backed feature gets worse.

Every earlier case in this section ends with the same instruction: evaluate it. The tutor in [AI case 1](01-ai-tutor-for-failing-checks.md) needs a leak rate below a bound. The feedback assistant in [AI case 2](02-code-feedback-on-project-steps.md) needs to agree with human reviewers. Semantic search in [AI case 3](03-semantic-search-over-practice-variants.md) needs a relevance score. The authoring agent in [AI case 4](04-lesson-authoring-agent.md) needs a pass rate against the validator. The handbook assistant in [AI case 5](05-handbook-support-assistant.md) needs every citation to be real.

With one feature, a script is enough. With five, each team writes its own script, picks its own sample size and reports its own number. The scores cannot be compared, nobody knows which prompt produced last month's figure, and a gate that turns red on one run and green on the next is soon ignored. This case designs the shared system those five features plug into. It treats the platform as a product, and the five features as its **tenants**: the teams and features that use the platform and must not interfere with each other.

This case does not repeat the five evaluation sets; each tenant's chapter defines its cases and what "good" means. This chapter is about the machinery that stores, runs and grades them and decides whether a pull request may merge. The general method of evaluating a model-backed component is in [Evals: testing components that do not give the same answer twice](../10-ai-engineering/08-evals.md); read it first if the words "grader" or "eval set" are new to you.

## What Hoist already does that a model gate must copy

Hoist already has two gates that block a merge when something gets worse. Both are deterministic, which means the same input always gives the same verdict.

**The content validator.** `scripts/validate-content.ts` (`npm run validate:content`) checks everything under `content/`. Its fifth step runs every reference solution and every `wrongExample` in headless Chromium through the `/dev/check` harness. A solution that fails is an error, and so is a wrong example that passes. Each exercise therefore has a positive case and a negative case, and the script exits 1 when any error is found. It runs in the `ci` job of `.github/workflows/ci.yml` as part of `npm run ci`.

**The performance budgets.** `scripts/perf-budgets.ts` (`npm run perf:budgets`) holds a `BUDGETS` object of named limits: `landingFirstLoadGzipBytes`, `lessonFirstLoadGzipBytes`, `searchIndexBytes` (950 KiB today) and `sandboxRuntimeBytes`. It runs in the `build` job after a production build and exits 1 when anything is over.

Three habits from those gates carry straight across.

1. **A limit has a name and a recorded reason.** When the search index outgrew its budget, `DECISIONS.md` ("Curriculum expansion") records the raise from 800 to 950 KiB, the document count that caused it and why 19% was chosen. A budget that changes only with a written reason is one people trust.
2. **Noisy measurements stay out of the per-PR gate.** The comment above the `perf:budgets` step in `ci.yml` says timing budgets and Lighthouse stay out of CI. `DECISIONS.md` (milestone 12) explains why: their timings depend on the machine, so they run as a manual or scheduled check, with the editor timing taken as a median of three samples. Only the byte sizes, which do not vary, gate a pull request. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) makes the same point under "Budgets that are noisy".
3. **The gate runs the real thing.** The validator runs in the same sandbox learners use, because a faster but different environment would pass content that breaks for learners ([Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)).

The one thing that does not carry across is determinism. A model can give a different output each time it sees the same input. On the newest models you cannot even ask it not to: the claude-api skill (model table cached 6 October 2026) lists `temperature`, `top_p` and `top_k` as rejected with an error on Claude Opus 5.5, and non-default values as rejected on Claude Sonnet 5.5. So a model gate cannot be "pass or fail on one run". It needs repeated samples, a statistical margin, and a separate measurement of how often it is wrong.

| | Content validator | Performance budgets | A model gate |
|---|---|---|---|
| Same input, same verdict | Yes | Sizes yes; timings no | No |
| Unit of judgement | One item | One number | A rate over many cases and samples |
| Threshold | Zero errors | A named byte limit | A margin below the baseline, chosen from measured noise |
| Where it runs | Every PR | Sizes every PR; timings on demand | Small deterministic-first suite per PR; large suite nightly |
| Cost of one run | CPU minutes | CPU minutes | CPU minutes plus money per token |
| What can change with no code change | Nothing | Nothing | The vendor's model |

## Requirements

**Functional.**

- **Register a dataset.** A tenant uploads a set of cases with an owner, a source and a licence. The platform gives it an immutable version.
- **Define graders.** A tenant chooses graders from a shared library or registers its own: code graders, model graders and a human review queue.
- **Run an experiment.** Given a tenant, a prompt version, a model id, its parameters and a dataset version, run every case a set number of times, grade every output and store everything.
- **Compare runs.** Show two runs side by side on the same cases: score, change, confidence interval, and the cases that changed verdict.
- **Gate a pull request.** When a pull request changes a tenant's prompt, model, parameters or adapter code, run that tenant's PR suite and fail the check if the score falls by more than the agreed margin.
- **Sample production traffic with consent.** Copy a small share of real requests from learners who opted in, strip them, and offer them to dataset owners as candidate cases.

**Non-functional.**

- The PR suite reports within 10 minutes at the 95th percentile.
- A gate that has not seen a real regression turns red less than 1 time in 100 (its **flake rate**).
- A run from a year ago can be re-read in full, and re-run as far as the vendor still serves the same model.
- Each tenant has a token budget per run and per month; one tenant cannot spend another's.
- Production samples follow the privacy page, and are deleted when the learner deletes their account.

**Non-goals.** Training models ([Fine-tuning and distillation for app teams](../10-ai-engineering/12-fine-tuning-and-distillation-basics.md)). A general analytics product: the platform answers "did this feature get worse", not "how do learners behave". Live monitoring of production quality belongs to [Observability and tracing for model-backed features](../10-ai-engineering/09-observability-for-model-features.md); the platform only borrows samples from it.

## Estimates

Every number here is an **assumption** unless it cites a file. Change them when the tenants report real sizes.

| Input | Value | Source |
|---|---|---|
| Tenants | 5 | Cases 1 to 5 |
| PR suite per tenant | 100 cases × 3 samples | Assumption |
| Nightly datasets | 2 per tenant, 500 cases each, 5 samples per case | Assumption |
| Target call | 3,000 input tokens, 600 output tokens | Assumption |
| Judge call | 2,500 input tokens, 300 output tokens | Assumption |
| Outputs that need a model judge | 60% nightly; 1 sample per case on a PR | Assumption |
| Pull requests that touch one tenant | 40 a week | Assumption |
| Concurrency limit for model calls | 20 in flight | Assumption, set by the vendor's rate limit |
| Latency | 8 s per target call, 4 s per judge call | Assumption |

**Per PR run, one tenant.**

```text
Target calls:   100 cases × 3 samples                    = 300 calls
  input:        300 × 3,000                              = 900,000 tokens
  output:       300 × 600                                = 180,000 tokens
Judge calls:    100 cases × 1 sample                     = 100 calls
  input:        100 × 2,500                              = 250,000 tokens
  output:       100 × 300                                = 30,000 tokens
Wall time:      targets 300 × 8 s ÷ 20 in flight         = 120 s
                judges  100 × 4 s ÷ 20                   = 20 s
                code graders: 300 checker runs × 1 s ÷ 4 browser pages = 75 s
                total                                    ≈ 215 s ≈ 3.6 minutes
```

Four browser pages is the validator's default (`HOIST_VALIDATE_CONCURRENCY` in `scripts/validate-content.ts`). The total sits inside the 10-minute target with room for a queue.

**Per night, all tenants.**

```text
Target calls:   5 tenants × 2 datasets × 500 cases × 5 samples = 25,000 calls
  input:        25,000 × 3,000                           = 75,000,000 tokens
  output:       25,000 × 600                             = 15,000,000 tokens
Judge calls:    25,000 × 60%                             = 15,000 calls
  input:        15,000 × 2,500                           = 37,500,000 tokens
  output:       15,000 × 300                             = 4,500,000 tokens
Wall time if synchronous: 25,000 × 8 s ÷ 20 = 10,000 s ≈ 2.8 hours
                          + 15,000 × 4 s ÷ 20 = 3,000 s ≈ 50 minutes
```

Nearly four hours of calls is too slow to rerun on a bad night, and it holds the rate limit the live features need. That pushes the nightly suite onto the vendor's batch interface (see "Cost").

**Storage for a year.**

```text
One graded sample:  output 600 tokens × about 4 characters = 2.4 KB
                    + grades and metadata                   ≈ 1.1 KB
                    ≈ 3.5 KB
Nightly:            25,000 × 3.5 KB = 87.5 MB a night → × 365 ≈ 32 GB a year
PR runs:            40 a week × 300 samples × 52 weeks = 624,000 × 3.5 KB ≈ 2.2 GB
Total:              about 34 GB a year before compression
```

Storage is cheap. Tokens and wall time shape the rest of the design.

## High-level design

```text
 tenants (cases 1 to 5)           platform                                  readers
 ──────────────────────           ─────────────────────────────────         ───────────────
 dataset files + owner  ──────▶   dataset store (versioned, immutable)
                                          │
 CI: "PR touches tutor" ──┐               ▼
 nightly schedule ────────┴────▶  run orchestrator ── queue ── workers
                                  (expands run → case × sample jobs,
                                   checks output cache, enforces budget)
                                          │
                                          ▼
                                  target feature adapters
                                  (one per tenant: case → feature call → output)
                                          │
                                          ▼
                                  graders
                                   ├─ code graders (checker, validator, schema, leak, citation)
                                   ├─ model graders (rubric + judge model)
                                   └─ human review queue (ambiguous slice)
                                          │
                                          ▼
                                  results store (runs, outputs, grades)
                                          │
                                          ├────────────────────────▶ dashboard (compare runs)
                                          └────────────────────────▶ CI gate (pass / fail + report)
```

1. A run request names a tenant, a dataset version, and a **configuration**: prompt version, model id, parameters and the commit of the adapter code.
2. The orchestrator expands the run into jobs, one per case and sample. It is a queue with workers, the pattern in [Asynchronous work](../08-system-design/05-asynchronous-work.md): each job is idempotent, keyed by run id, case id and sample number, so a retried job does not add a second sample.
3. Before calling a model, a worker computes the **input hash**, a hash of everything that decides the output: the rendered prompt, the model id, the parameters, the case input and the sample number. The sample number is in the hash so that three samples of one case are three calls, not one call stored three times. If a stored output has that hash and the run allows reuse, the worker reuses it and spends nothing.
4. A **target feature adapter** is a small module each tenant owns. It turns a case into exactly the call the feature makes in production; the tutor's adapter builds an `AssistantContext` (`lib/workspace/assistant.ts`) and calls the tutor's provider. A gate that calls a simplified copy will pass prompts that break the real feature.
5. Graders score each output. Cheap, exact graders run first, and a model grader runs only on outputs the exact graders did not already fail.
6. Results land in the results store. The dashboard and the CI gate read the same tables, so the number in a pull request is the number on the dashboard.

The orchestrator is a job system ([Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md)), and its quotas, fair scheduling and per-tenant data access are the problems in [Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md).

## Data model

| Entity | Fields | Rule |
|---|---|---|
| `dataset` | id, version, tenant, owner, provenance (hand-written, generated from content, production sample), consent basis, licence, split (dev, gate, held-out), created_at | A version never changes. Edits create a new version |
| `case` | dataset version, case id, input (JSON), expected or reference (optional), tags, content hash | The hash detects a case copied into a prompt (see deep dive 3) |
| `run` | id, tenant, dataset version, prompt version, model id, parameters (JSON, every value written out, defaults included), adapter commit, grader set and versions, seed (where meaningful), samples per case, started_at, trigger (PR number, nightly, manual) | Never edited after it starts. A rerun is a new run |
| `output` | run, case, sample number, input hash, text or JSON, tokens in and out, latency, the model id the response reported, stop reason | Written once |
| `grade` | output, grader id, grader version, score, pass, rationale, graded_at | Many per output. A new grader version adds rows; it never overwrites old ones |
| `gate_decision` | run, baseline run, metric, observed change, interval, threshold, verdict, override (who, why) | Kept for flake-rate and override statistics |

Three rules make an old run reproducible as far as the vendor allows.

**Write every parameter out.** Defaults move between models. The claude-api skill says Claude Opus 5.5's default `effort` is `medium`, one level below Claude Opus 5's `high`. A run that recorded "default effort" would mean two different things on those two models. Store the value sent, not the absence of one.

**Record what the vendor reports, not only what you asked for.** Store the model id from the response next to the one in the request, and the date. If scores move with no change in your configuration, the stored responses are your evidence.

**Seed only what can be seeded.** A model call has no seed you can rely on. Hoist's sandbox does: `RunRequest` in `lib/runner/types.ts` has `seed` for `Math.random` and `fakeClock`, and the checker's request builders set both (`lib/checker/README.md`). When a code grader runs model-written code through the checker, record that seed so the grade is repeatable even though the output was not.

*Illustrative sketch, not code from the repository:* the configuration part of a run record.

```json
{
  "tenant": "tutor",
  "datasetVersion": "tutor-gate@7",
  "promptVersion": "tutor-system@14",
  "modelId": "claude-haiku-5-5",
  "parameters": { "max_tokens": 1024, "output_config": { "effort": "low" } },
  "adapterCommit": "ced23a6",
  "graders": ["leak-diff@3", "schema@2", "explains-failure-judge@5"],
  "sandboxSeed": 1234,
  "samplesPerCase": 3
}
```

## Deep dive 1: graders

A **grader** is a function from an output (and the case) to a score. The order you reach for them matters more than the choice of judge model.

**Exact and code graders first.** They are cheap, fast and deterministic, so they can gate strictly, like the validator. For Hoist many of the important questions are code questions:

| Tenant | Code grader | What it proves |
|---|---|---|
| Tutor (case 1) | Compare the reply with the solution diff: lines of `solution` not in the learner's files (here the case's `wrongExample`) | No leaked answer |
| Feedback assistant (case 2) | Run the step's checks with `runTask` (`lib/checker/run.ts`) on the learner files | The reply does not praise code that fails |
| Search (case 3) | Rank metrics against judged relevance labels | Ordering, with no model in the grader |
| Authoring agent (case 4) | `npm run validate:content -- --only <draft path>` | The drafted lesson parses, its solutions pass and its wrong examples fail |
| Handbook assistant (case 5) | Every cited heading exists in `docs/` and the cited text is under it | Citations are real |
| All | Parse the structured output with its schema | The shape is right |

Running the checker or the validator as a grader turns "is this code correct?" from an opinion into a run in the sandbox learners use.

**Model graders for what code cannot judge.** "Does this explanation address the check that failed?" needs judgement. A **model grader**, often called model-as-judge, is a second model call that reads the case, the output and a **rubric**, a short list of criteria with a definition of each score. Keep the rubric narrow: one question per grader, scored pass or fail or on a three-point scale, with an example of each score, and the rationale written before the score. [Structured outputs and tool use](../10-ai-engineering/03-structured-outputs-and-tool-use.md) shows how to make the reply parse every time.

A judge is itself a model-backed feature, so it needs its own evaluation. Give each judge a **calibration set**: 100 to 200 outputs that two people have scored independently with the same rubric. Measure how often the people agree with each other, then how often the judge agrees with them. If people agree 90% of the time and the judge agrees with them 88% of the time, it is about as good as a second person. When one verdict is much more common than the other, raw agreement flatters everyone; correct it for chance with Cohen's kappa, as [AI case 2](02-code-feedback-on-project-steps.md) does. If the judge agrees 70% of the time, its scores are not fit to gate on. [Exercise 39](../07-practice/39-model-as-judge-agreement.md) builds this measurement.

**Humans for the ambiguous slice.** Send an output to the human review queue when the judge's samples disagree with each other, when the judge's score and a code grader conflict, or when a case is tagged as one people care about most, such as a leak. Reviewers never see the judge's score, so it cannot sway them. Their labels go back into the calibration set.

**Grading the graders.** Apply the validator's pattern to graders: every grader ships with at least one output it must pass and one it must fail, and a grader change that flips either is a failed build. A grader also has a version, and a new version re-grades stored outputs without calling the target model again. So "would last month's runs pass under the new rubric?" costs only judge tokens.

## Deep dive 2: statistics for gates

**One run is noise.** Here **noise** means variation in the score that is not caused by the change you made. Suppose a tenant's gate set gives n = 200 graded outputs and 85% of them pass. The **standard error** of a pass rate p over n independent trials measures how far the observed rate typically falls from the true one:

```text
standard error = √(p × (1 − p) ÷ n)
               = √(0.85 × 0.15 ÷ 200)
               = √(0.1275 ÷ 200)
               = √0.0006375
               ≈ 0.0252, or 2.5 points
95% interval   = 85% ± 1.96 × 2.5 points ≈ 85% ± 4.9 points → about 80% to 90%
```

A 95% **confidence interval** comes from a method whose intervals contain the true rate in 95 of 100 repeated measurements. If the next run scores 82%, that is inside the interval. A gate that fails on "lower than last time" fails close to half of all unchanged pull requests.

**Sample size.** Turn the formula round to ask how many outputs you need for a given half-width w:

```text
n = 1.96² × p × (1 − p) ÷ w²
For p = 0.85 and w = 3 points:  3.8416 × 0.1275 ÷ 0.0009 ≈ 544 outputs
For w = 5 points:               3.8416 × 0.1275 ÷ 0.0025 ≈ 196 outputs
```

Halving the width costs four times the outputs. That is why the PR suite gates only on large drops and the nightly suite catches small ones.

Outputs are not fully independent when they share a case: three samples of the same hard case tend to fail together. Repeating samples reduces the model's own variation within a case; adding cases reduces both that and the variation between cases. For a fixed budget, prefer more cases. Use extra samples where the case set cannot grow, as in a curated PR suite.

**Compare on the same cases, in pairs.** Two runs on the same case set are better compared case by case than as two totals, because the hard cases are hard in both. Count only the **discordant** cases, those whose verdict changed:

```text
Baseline and candidate on the same 200 cases (majority verdict over 3 samples)
  passed before, fail now (b) = 12
  failed before, pass now (c) = 6
  net change = (6 − 12) ÷ 200 = −3 points

If the change did nothing, each of the 18 discordant cases is equally likely to go either way.
  expected b = 18 × 0.5 = 9
  spread     = √(18 × 0.5 × 0.5) = √4.5 ≈ 2.12
  b is (12 − 9) ÷ 2.12 ≈ 1.4 spreads above what chance gives
```

That is under the usual 1.96, so this result says "look at the 12 cases", not "block". This paired count is the idea behind McNemar's test. The 12 cases are also what a reviewer reads first.

**Choose a threshold that does not flake.** Do not guess the margin. Measure it with an **A/A run**: run the baseline configuration against itself, many times, with nothing changed. Every difference you see is noise. Suppose 30 A/A comparisons on the tutor's PR suite give differences with a standard deviation of 1.5 points. A one-sided threshold of 2.33 standard deviations turns red by chance about 1 time in 100:

```text
threshold = 2.33 × 1.5 points ≈ 3.5 points
At 40 gated pull requests a week: 40 × 0.01 = 0.4 false reds a week, about one every 2.5 weeks
```

A gate that turns red by chance every week will be overridden every week. [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) treats a flaky test as a defect with an owner, and so should the platform: a gate's flake rate is a bug in the gate. [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) goes deeper.

Two kinds of gate result, then:

- **Hard gates** on deterministic code graders, such as schema validity, citation existence and the leak diff. These work like the validator: any failure on a must-pass case is red, with no margin.
- **Statistical gates** on graded rates, such as "explains the failure". Red only when the candidate's drop exceeds the measured threshold, with the discordant cases attached.

*Illustrative sketch, not code from the repository:* the decision for one statistical metric.

```ts
interface PairedCounts { worse: number; better: number; total: number }

export function gateVerdict(c: PairedCounts, thresholdPoints: number) {
  const change = ((c.better - c.worse) / c.total) * 100; // points; negative is worse
  return change < -thresholdPoints
    ? { verdict: "fail" as const, change }
    : { verdict: "pass" as const, change };
}
```

## Deep dive 3: dataset hygiene

**Versioning.** Datasets change for good reasons: a case was wrong, a new failure was found in production. Every change makes a new version, and a gate compares two runs only on the same version. When a dataset changes, the platform reruns the baseline configuration on the new version before it gates anything against it. Otherwise a score moves because the questions changed, and someone blames the prompt.

**Contamination.** A test case that appears in the prompt, in the few-shot examples, or in the material the feature retrieves is no longer a test. The authoring agent in case 4 is the clear risk: its examples come from `content/`, and so do many of the tutor's cases. Each case stores a content hash, and a check that runs with the PR suite searches the tenant's prompt files and example banks for case hashes and for long runs of matching text. A match fails the build, the same way a stale registry fails `--check-registry` in the validator.

**Privacy of production samples.** Hoist's privacy page (`app/privacy/page.tsx`) promises "No analytics, advertising or third-party trackers" and says "Delete account" removes the account and every row that belongs to it. Copying real learner requests into a dataset is a new use of their data, so it needs its own opt-in, separate from the opt-in to use the feature, and a change to that page before it starts. [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md) defines **data minimisation** as collecting and keeping only what a feature needs, and that is the rule here:

- Sample a small share, such as 1% of opted-in requests, not everything.
- Strip names, emails and free text the case does not need before the sample is stored. Keep the item id, the files and the check message.
- Keep candidates for 90 days unless a dataset owner promotes them. A promoted case records the consent it came from.
- Link every sample to its learner, so an account deletion removes it, including from dataset versions. This is the one exception to immutable versions: the case text goes, its id and hash stay. A run that used a deleted case keeps its scores but loses the case text.

[Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md) and [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) cover consent and deletion in depth.

**A held-out set nobody tunes on.** Each time someone tunes a prompt against the gate set's failing cases, that set gets easier and less like real use. Split every dataset three ways: a **dev** split that anyone may read and tune against, a **gate** split that CI uses, and a **held-out** split that runs only monthly and before a model change, whose individual cases only the dataset owner can open. If the gate score rises and the held-out score does not, the team has been tuning to the test.

## Deep dive 4: CI integration

**Per pull request: small, fast, deterministic first.** A path filter decides which tenants a pull request touches: their prompt files, adapter code, model configuration or graders. Only those tenants run. Each runs its PR suite in two stages: code graders on all outputs first, and if any hard gate is red, stop there and skip the judge. Then the model grader on one sample per case. This mirrors the order of `npm run ci` in `package.json`: lint, typecheck, unit tests, then the slower content validation.

**Nightly: large and model-graded.** The full gate split of every tenant runs on main every night, with more samples and every grader, through the vendor's batch interface. The gate split contains each tenant's PR suite, so the nightly run on main is also the baseline that PR runs compare against, case by case, and a baseline is never more than a day old.

**Cache outputs by input hash.** A PR run reuses every output whose prompt, model, parameters and case are unchanged, so a pull request that touches one tenant calls no model for the others, and rerunning an unchanged gate is free. A gate that costs money to rerun invites people to skip it. When the configuration did change, a statistical gate draws fresh samples the first time, because it is measuring variation. A rerun of the same commit then hits the cache and gives the same verdict, which is one more reason "rerun until green" cannot work.

**Budget per run.** Every run has a token ceiling computed from the dataset size before it starts. If a run would go over, the orchestrator stops and reports "incomplete", which counts as red. A run that silently grades half its cases and reports a pass is worse than no gate.

**Triage a red gate.** The report lists the hard-gate failures, the statistical change with its interval and threshold, and the discordant cases with outputs side by side. The order to work through it:

1. Did last night's main run drop by the same amount? If so the cause is not this pull request. Look for a dataset change or a vendor change.
2. Read the cases that got worse. Five outputs usually show whether this is a real pattern, such as answers getting longer, or scattered noise.
3. If the result is near the threshold, the platform can extend the run: more samples for both arms on the same cases. Pressing "rerun" until it turns green is not allowed; the platform does not offer it.
4. If the drop is real and accepted, the owner records an override with a reason, just as the search budget was raised with a reason in `DECISIONS.md`. Overrides are counted per tenant and shown on the dashboard.

[Model operations for app teams](../10-ai-engineering/19-model-operations-for-app-teams.md) covers what happens after the merge: rollout, shadow traffic and rollback. [Exercise 36](../07-practice/36-shadow-deploy-a-new-model-version.md) practises the shadow step.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| The vendor updates a model | Scores move on main with no code change | Record the reported model id and date on every output; the nightly run alerts on a change of more than the threshold with an unchanged configuration; rebaseline deliberately and note it |
| The judge prefers longer answers | Scores rise as replies get longer and worse for learners | Calibration set includes pairs where the shorter answer is better; the dashboard plots score against length; rubric caps length |
| The dataset drifts from real use | The gate passes while learners hit cases it never sees | Compare tags in production samples (track, error type, mode) against the dataset each month; owners add cases where the gap is largest |
| Costs grow as teams add suites | The monthly bill doubles with no single decision | Per-tenant monthly budgets; a new suite states its cost before it is merged; nightly samples per case is a platform setting, not a tenant one |
| Everyone learns to override | Red stops meaning anything | Track override rate per tenant; above 1 in 10 runs, the tenant's threshold or dataset is reviewed, as a flaky test would be |
| Rate limits | Nightly calls starve the live features | Batch interface for nightly runs; a concurrency cap per tenant for PR runs |
| A grader bug | Every run passes, or every run fails | Each grader's must-pass and must-fail outputs run before the grader is used |

## Evaluating the platform itself

The platform is a product, so give it service level objectives, the targets defined in [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md).

| SLO | Target | How measured |
|---|---|---|
| Gate flake rate | Under 1% of gated pull requests red by chance | Nightly A/A runs: baseline against itself on each tenant's PR suite |
| Time to result | PR suite under 10 minutes at the 95th percentile | From the CI trigger to the gate decision |
| Completeness | 99% of runs grade every case | Runs marked "incomplete" over all runs |
| Cost | Each tenant within its monthly budget | Tokens per run, summed per month |

The A/A run matters most: it is the only direct measure of how often the gate is wrong, for one PR suite per tenant a night. When the flake rate passes its target, the response follows an error budget policy, as [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) describes: the platform team fixes the threshold or the dataset before adding features.

## Cost

The formula, so it outlives any price list:

```text
cost per call = input tokens × input price + output tokens × output price
run cost      = target calls × cost per target call + judge calls × cost per judge call
```

The prices below come from the claude-api skill's model table, cached on 6 October 2026 and read on 16 October 2026. Check the vendor's price page before relying on them. Per million tokens: Claude Opus 5.5 costs $4 input and $20 output; Claude Sonnet 5.5 costs $2 and $10; Claude Haiku 5.5 costs $0.10 and $0.50 for prompts up to 100,000 tokens. The skill says the Message Batches API processes requests asynchronously at 50% of standard prices, that most batches finish within an hour, and that results can take up to 24 hours. It also says the batch discount stacks with prompt caching discounts.

Two cases: every tenant on the large model, or every tenant on the small one. The judge is Claude Sonnet 5.5 in both. Token counts are from "Estimates".

| | Tenants on Claude Opus 5.5 | Tenants on Claude Haiku 5.5 |
|---|---|---|
| PR run, targets | 0.9M × $4 + 0.18M × $20 = $7.20 | 0.9M × $0.10 + 0.18M × $0.50 = $0.18 |
| PR run, judge | 0.25M × $2 + 0.03M × $10 = $0.80 | $0.80 |
| **Per PR run** | **$8.00** | **$0.98** |
| PR runs a month (40 a week × 4.3) | 172 × $8.00 ≈ $1,376 | 172 × $0.98 ≈ $169 |
| Nightly targets, standard price | 75M × $4 + 15M × $20 = $600 | 75M × $0.10 + 15M × $0.50 = $15 |
| Nightly judge, standard price | 37.5M × $2 + 4.5M × $10 = $120 | $120 |
| Nightly with batch (× 0.5) | $360 | $67.50 |
| **Nightly a month (× 30)** | **$10,800** | **$2,025** |

The nightly A/A runs (see "Evaluating the platform itself") add one PR-sized run per tenant a night: 5 × 30 = 150 runs a month, about $600 on Claude Opus 5.5 or $74 on Claude Haiku 5.5 through the batch interface. Count them in the budget; they are what makes the gate trustworthy.

The nightly suite dominates, and on a large model it costs many times what [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) puts on all of Hoist's hosting (about $610 a month in its smallest option). With a small target model, the judge becomes most of the bill.

The trade-off for Hoist: run the nightly suite through the batch interface at 3 samples per case instead of 5, and the held-out split monthly rather than nightly. Three samples cut the nightly bill by 40%, and the A/A runs will show whether the gate's flake rate stays under 1% with fewer samples; if it does not, add cases rather than samples. We give up some sensitivity to small regressions on any single night, because a drop of 2 points that is real will still show up across a week of nightly runs, while a $10,800 monthly bill would end the platform before it caught anything. [Cost and latency engineering for model calls](../10-ai-engineering/10-cost-and-latency-engineering.md) and [Cost engineering](../08-system-design/24-cost-engineering.md) cover the general levers.

## What we would build first

Not a platform. Start where the validator started: a script.

1. **A script and a JSON file per tenant.** `evals/tutor/gate.json` holds the cases; a script runs them through the tutor's adapter with 3 samples, applies the code graders, and writes a results file with the full configuration. It runs by hand, and it makes the data model's fields exist from the start.
2. **A shared runner.** When the third tenant arrives, move the loop, the input-hash cache, the budget check and the paired comparison into one runner that every tenant calls. Add the nightly batch job and the A/A runs. Gate pull requests on hard graders only.
3. **Statistical gates and the dashboard.** Once the A/A runs have a month of data, turn on statistical gates with measured thresholds, then build the dashboard for comparing runs, the human review queue and production sampling, in that order.

The trade-off: we start with files and a script, giving up a shared view across tenants for the first few months, because the hard parts are the statistics and the dataset rules, and those can be got right in a script before anyone builds a user interface around them.

## What an interviewer probes

- **"How do you stop flaky gates?"** Measure the noise with A/A runs, set the threshold from that measurement, compare paired cases, and treat the flake rate as an SLO with an owner. Never offer "rerun until green".
- **"Who owns the dataset?"** The tenant team, named on the dataset record. The platform owns the rules: versioning, consent, contamination checks, the held-out split.
- **"How do you know the judge is right?"** A calibration set scored by two people, agreement between them as the ceiling, agreement between the judge and them as the score, and a human queue for the cases where the judge disagrees with itself.
- **"What does it cost?"** The table above, with the arithmetic; the nightly suite dominates, the batch interface halves it, and samples per case is the lever.

## Key takeaways

- Copy the validator and the performance budgets: named limits, recorded reasons for changing them, the real code path, and noisy measurements kept out of the per-PR gate.
- A model gate is a statistical test. One run is noise; use repeated samples, a confidence interval and paired comparison on the same cases.
- Set the gate's threshold from measured noise in A/A runs, and treat the gate's flake rate as an SLO with an owner.
- Grade with code first. For Hoist, running the checker or the validator on model output is the strongest grader available, and model judges need their own calibration set.
- Datasets are versioned, kept out of prompts, collected with consent, deleted with the account, and split so that one part is never tuned against.

## Try it

Imagine a 200-case gate set for the tutor, built from `wrongExample` cases across `content/tracks/first-steps`, gave these verdicts: 172 passed in the baseline run, 164 passed in the candidate run, 15 cases went from pass to fail and 7 went from fail to pass. By hand, compute each run's 95% interval, the paired net change, and how many spreads the 15 sits above chance. Then decide whether a gate with a 3.5-point threshold blocks this pull request. The threshold and the paired count may disagree; write under 200 words on which you would trust here, why, and what you would read next. Allow about 30 minutes. Compare your approach with [Evaluating retrieval-augmented generation](../10-ai-engineering/05-evaluating-rag.md), which applies the same ideas to retrieval.

## Senior signals

- They ask "how big is the noise?" before reading any score change, and they can compute a pass rate's interval on a whiteboard.
- They treat a gate's false reds as a defect and its override rate as a signal that the dataset or threshold is wrong, not that people are careless.
- They design graders from cheapest and most certain to most expensive, and they insist the judge model is evaluated before its scores block anyone.

---

Next: [AI case 7: a safe gateway for agent tools](07-agent-tool-gateway.md)
