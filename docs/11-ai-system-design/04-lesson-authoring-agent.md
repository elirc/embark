# AI case 4: a lesson-authoring agent with the content validator in the loop

> **Reading time:** 25 minutes
> **Prerequisites:** [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md), [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md), [AI case 1: a tutor that explains a failing check without giving the answer](01-ai-tutor-for-failing-checks.md)
> **Summary:** Design an agent that drafts a Hoist lesson as typed content files, runs the content validator after each draft, repairs what fails, and stops at a human review gate.

Most teams that try to build an authoring agent start with the prompt. Hoist can start somewhere better. It already has the hardest part of the system: a strict grader that does not use a model and gives the same answer every time.

`npm run validate:content` runs `scripts/validate-content.ts`. Its header lists five steps. It checks the **layout** (every lesson folder has its `lesson.ts`). It parses every module against the Zod **schemas** in `lib/content/schemas.ts`. It checks **references**: slugs, prerequisites, glossary terms and internal links must resolve. It checks the **standards** from SPEC section 6. Then it runs **execution** checks: every solution must pass and every wrong example must fail in headless Chromium, through the `/dev/check` harness in `app/dev/check` (driven by `lib/content/execution.ts` and `lib/content/playwright-host.ts`).

A grader that a program can run and that cannot be argued with is called an **oracle**. [Building agents](../10-ai-engineering/06-building-agents.md) defines an **agent loop** as a model choosing tools in a loop: the model proposes, a tool runs, and the result goes back to the model. Put the oracle inside that loop and its error list becomes feedback. This chapter designs that loop: its tools, its stopping rules and its human gate. It says little about prompt wording, because the loop decides far more of the outcome.

The numbers come from this repository where a source is named. Everything else is an **assumption**, labelled as one.

## Requirements

**Input: a lesson brief.** A brief names the track, the lesson's slug and title, the concepts to teach (the same kebab-case tags as `LessonSchema.concepts`), and the prerequisite lessons the learner has already finished. It can add notes, such as "no arrow functions yet" or "reuse the shopping-list example from the previous lesson".

**Output: a branch-ready lesson.** That means a folder shaped like every other lesson, as `content/README.md` lays it out:

```text
tracks/<track>/lessons/<slug>/lesson.ts        defineLesson(...)
tracks/<track>/lessons/<slug>/sections/*.mdx   long prose, pulled in with mdx("sections/...")
glossary/<new-term>.ts                         only for terms the glossary does not have yet
```

The folder must pass the validator with execution switched on. It comes with a run report, and a person must still approve it.

The lesson has to meet SPEC section 6, which `LESSON_STANDARDS` in `lib/content/standards.ts` enforces. That means 5 to 8 sections and 600 to 1,000 words of prose. It needs at least 3 coding exercises (`code` or `blanks`), 1 predict-the-output exercise, 1 fix-the-bug exercise and exactly 5 quiz questions. The standards check also makes every `code` and `blanks` exercise carry a `wrongExample`, every `predict` a `wrongAnswer` and every `order` a `wrongOrder`, even though the schema marks those fields optional. Exercises come in six types (`EXERCISE_TYPES`: code, predict, fix, order, choice, blanks). Each one has three hints, which `HintsSchema` in `lib/content/schemas-base.ts` names "nudge", "concept reminder" and "near-solution".

**Non-goals.** Each of these is a line the design must hold, not a feature for later.

- Publishing without review. The agent produces a candidate. A person decides.
- Editing `lib/`, `app/`, `scripts/` or any other lesson. The agent's world is one lesson folder plus new glossary files.
- Using a glossary term that does not exist without adding it. If the lesson's `glossary` list names a new slug, the same run must add `glossary/<slug>.ts`, and the reviewer sees that file.
- Regenerating the registry. `lib/content/registry.generated.ts` is written by `npm run content:index`. [Registries and plugin contracts](../02-design/08-registries-and-plugin-contracts.md) explains how that generated file is built and how CI catches a stale copy.

## Estimates

| Input | Value | Source |
|---|---|---|
| Size of one lesson folder (`lesson.ts` plus `sections/`) | median 23,420 bytes; range 16,426 to 32,469 over 91 lessons | Measured with `find` over `content/tracks/*/lessons/*/` |
| Schema and helper sources | 48,261 bytes (`schemas.ts`, `schemas-base.ts`, `define.ts`) | Measured |
| Author guides | 42,412 bytes (`content/README.md`) + 19,565 bytes (`lib/checker/README.md`) | Measured |
| One exemplar lesson | about 23,400 bytes | The median above |
| System prompt, tool definitions, brief, list of 340 glossary slugs | about 15,000 bytes | Assumption |
| Characters per token | about 4 for this mix of English and code | Assumption; measure with the token-counting endpoint |
| Validator, fast checks (`--no-exec`), one lesson in scope | 23 s | Measured on 2026-10-16 on one laptop |
| Validator with execution, same scope | 32 s in all; the execution pass itself 5.7 s | Measured, with a dev server already running |
| Validator, fast checks, a one-lesson fixture tree | 5.2 s | Measured with `--root` on a copy of `tests/fixtures/content` |
| Execution pass for the whole tree | 232.5 s | `PROGRESS.md`, curriculum expansion verification |

The 23-second fast run is mostly loading. `lib/content/scope.ts` says that with `--only`, "The whole tree is still loaded (so references resolve against everything)". All 791 content modules (the count `lib/content/registry.generated.ts` holds) are imported to report one lesson's errors. The fixture run shows the floor: 5.2 seconds for a tree of one track.

**Tokens per draft.**

```text
Context prefix:   (48,261 + 42,412 + 19,565 + 23,400 + 15,000) bytes ≈ 148,600 bytes
                  148,600 ÷ 4 ≈ 37,000 tokens  → plan for 40,000
Draft output:     23,420 ÷ 4 ≈ 5,900 tokens of lesson
                  + 8,000 tokens of model reasoning (assumption)  ≈ 14,000 output tokens
Repair turn:      40,000 cached prefix + 5,000 new input (failing sections and issues)
                  2,000 tokens of changes + 4,000 of reasoning   ≈ 6,000 output tokens
Plan:             40,000 prefix, about 3,000 output tokens
Review pass:      about 12,000 input, 5,000 output, on a cheaper model
```

**Iterations to green.** "Green" means the validator exits with no errors in scope. There is no data on this yet, so assume a distribution and replace it with measured numbers after the first twenty runs.

| Repairs needed after the first draft | Share of runs (assumption) |
|---|---|
| 0 | 20% |
| 1 or 2 (mean 1.5) | 50% |
| 3 to 5 (mean 4) | 20% |
| Not green when the cap of 6 is reached | 10% |

```text
Expected repairs:  0.5 × 1.5 + 0.2 × 4 + 0.1 × 6 = 0.75 + 0.8 + 0.6 ≈ 2.2
Green within cap:  90% of runs
```

**Wall time per lesson.**

```text
Validator:   draft + 2.2 repairs = 3.2 versions × 23 s (fast)          ≈ 74 s
             about 2.2 full runs × 32 s                                ≈ 70 s
Model:       3,000 + 14,000 + 2.2 × 6,000 + 5,000 ≈ 35,000 output tokens
             at 60 tokens a second (assumption)                        ≈ 580 s
Total:       about 12 minutes per lesson
Track of 10: 2 hours one at a time; about 35 minutes with 4 runs in parallel
Review:      45 minutes per lesson for a person (assumption) × 10      = 7.5 hours
```

The cost works out to about a dollar a lesson (the Cost section shows the arithmetic). The estimate's real finding is the last line. A person's review takes about four times longer than the whole machine run, and their hour is worth many times more than the tokens. So this design spends tokens freely to save the reviewer's time: it sends a clean diff, a report of what the agent changed after each failure, and a list of things no machine could check.

## High-level design

```text
brief ──> planner ──> plan (structured) ──> plan check against LESSON_STANDARDS (no model)
                                                   │
                                                   v
                         drafter ──> workspace: a scratch content root, a full copy of content/
                                     (never the real content/ tree)
                                                   │
                     ┌──────────── repair loop ────┴───────────────────────────────┐
                     │  fast checks:      validate-content --root <ws> --only <scope> --no-exec
                     │  execution checks: validate-content --root <ws> --only <scope>
                     │  guards:           weakened checks, broken wrong examples, copying
                     │  issue summariser ──> repairer (one model call) ──> workspace
                     └─────── until green, or a stop rule fires ───────────────────┘
                                                   │
                                                   v
                         style and voice reviewer (model-graded, report only)
                                                   │
                                                   v
               run report + patch ──> human PR review ──> a person applies it on a branch
```

Five choices shape everything else.

1. **The workspace is a scratch content root.** The harness copies `content/` into a run folder outside the repository. It adds the new lesson there and appends its slug to the scratch `track.ts`, because otherwise the references step reports "lesson is not listed in tracks/<track>/track.ts". `--root` points the validator at that copy, and the script's header says `--root` "skips the registry sync". So no run ever rewrites `lib/content/registry.generated.ts`. I checked that the `@/` imports in content modules still resolve when the root sits outside the repository: a fixture copy in a temporary folder validated cleanly.
2. **`--only` sets the scope.** The scope is `tracks/<track>/lessons/<slug>` plus any new `glossary/<slug>` files. The track's own count check, such as "lists 10 lessons; track 3 has 9", belongs to `track.ts`, which is outside that scope, so it is hidden. That is correct. `TRACK_COUNTS` lives in `lib/content/standards.ts`, and changing it is a person's decision. `DECISIONS.md` records the same split for the curriculum expansion: "The orchestrator bumped the counts, ran the full tree".
3. **Fast checks first.** Layout, schema, reference and standards errors need no browser. The full run happens only when the fast run is clean.
4. **The loop is my code, not the model's.** The model drafts and repairs. The harness decides when to validate, what to send back and when to stop. [Building agents](../10-ai-engineering/06-building-agents.md) recommends exactly this for Hoist: a workflow with a bounded repair loop before a free-running agent.
5. **The human gate is a patch, not a push.** The run ends with a patch file and a report in the run folder. A person applies the patch to a branch, runs `npm run content:index`, and opens a pull request. CI then runs the validator over the real tree, where `--check-registry` is implied because `CI` is set ([CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md)).

| Approach | Model calls per lesson | Reaches the reviewer green | Cost you can predict | Copes with missing facts | Path you can test |
|---|---|---|---|---|---|
| One draft, a person fixes it | 1 | Rarely (20% in the assumed table) | Yes | No | Yes |
| Bounded repair loop in your code | 3 to 9 | About 90% (assumed) | Yes, with caps | Partly, through read tools | Yes |
| Free agent choosing its own tools | 10 to 30 (assumption) | About the same | Less | Yes | Harder |

The trade-off: we chose the bounded repair loop, giving up open-ended exploration, because the validator already defines "done" and the reviewer's hour costs more than any token.

## Data model: the run record

A run must be replayable and auditable. Six months from now, someone will ask why a lesson says what it says. They should be able to see what the agent was told, what it wrote, what the validator answered each time, and who approved it. Store one record per run as a JSON file in the run folder, plus one line per run in an append-only index. It does not go in the app database, because nothing in the product reads it.

| Field | Example | Why |
|---|---|---|
| `runId`, `startedAt`, `finishedAt` | `run-2026-10-16-a3f9` | Identity |
| `brief` and `briefHash` | the full brief | Replay; the eval set keys on it |
| `model`, `effort`, `promptVersion`, `toolsVersion` | `claude-opus-5-5`, `high`, `p7`, `t3` | Which configuration produced this |
| `validatorVersion` | a hash of `scripts/validate-content.ts`, `lib/content/`, `lib/checker/`, `lib/runner/` | Detects a grader that changed mid-run |
| `baseline` | the commit the scratch copy was taken from | What "the rest of the tree" was |
| `steps[]` | one entry per model call or tool call | The audit trail |
| `steps[].tool`, `input`, `resultSummary`, `ms` | `runValidator`, `{ stage: "full" }`, 3 errors | What happened |
| `steps[].issues` | `ContentIssue[]` | The grader's exact words |
| `steps[].tokens` | input, cache read, cache write, output | Cost and caching health |
| `stopReason` | `valid`, `plan-invalid`, `no-progress`, `budget`, `guard`, `environment`, `cancelled` | How it ended |
| `guards[]`, `review` | guard findings; reviewer scores and quotes | What the machine could not settle |
| `humanDecision` | merged, edited then merged, rejected; by whom | Accountability |

`ContentIssue` is the validator's own type, in `lib/content/core.ts`. It has `file` (relative to the content root), an optional `at` (a dotted path such as `sections.2.exercise.checks.0`), `message` and `severity`. Storing it unchanged matters, because the record then speaks the same language as the tool.

Replay comes in two kinds. **Re-grading** runs each recorded draft through the validator at the recorded `validatorVersion` and expects the same issues. A difference means Chromium was flaky or the grader drifted. **Re-generating** runs the same brief with a new prompt or model and compares the outcome. That second kind is the evaluation below.

## Deep dive 1: the tool set and its contracts

The model can only see what a tool returns and change what a tool lets it change. So the tool list is the security boundary and the product specification at once.

| Tool | Input, validated before it runs | Effect | Refuses |
|---|---|---|---|
| `readReference(name)` | one of `schemas`, `authorGuide`, `checkerGuide`, `exemplar`, `track`, `glossaryIndex` | Returns that file's text | Any other name; there is no path argument |
| `readLesson(slug)` | a slug from the brief's track or prerequisites | Returns that lesson's `lesson.ts` and sections | Lessons outside the brief |
| `writeLessonMeta(meta)` | the `LessonSchema` fields except `sections` and `quiz` | Updates the draft object | A `slug` or `track` that differs from the brief |
| `writeSection(index, section)` | index 0 to 7; `section` parsed with `SectionSchema` | Replaces one section; long prose becomes an `.mdx` file | Anything that fails the schema |
| `writeQuiz(questions)` | exactly five, each parsed with `QuestionSchema` | Replaces the quiz | Anything else |
| `addGlossaryTerm(term)` | parsed with `GlossaryTermSchema`; the slug must be new | Writes `glossary/<slug>.ts` in the scratch root | Existing slugs |
| `runValidator(stage)` | `"fast"` or `"full"` | Runs a fixed command, returns grouped in-scope issues | Any flag or path from the model |

There is no shell, no network, no version-control tool and no path argument anywhere. `runValidator` builds its command itself:

```text
fast:  npx tsx scripts/validate-content.ts --root <run>/content --only <scope> --no-exec
full:  npx tsx scripts/validate-content.ts --root <run>/content --only <scope>
```

**Why the write tools take data, not files.** This is the least obvious point in the design. The validator imports every content module: `importModule` in `scripts/validate-content.ts` calls `import()` on each `lesson.ts`. A lesson module is a TypeScript program, and it runs with your user's rights the moment the validator loads it. If the model could write any text into `lesson.ts`, it could add `import fs from "node:fs"`, and the grader would run that code for it. So the model never writes TypeScript. It sends structured sections, and the harness renders `lesson.ts` from one fixed template: the import from `@/lib/content/define`, then `export default defineLesson(...)` around the data, with `mdx("sections/...")` references for long bodies. A final static check rejects any rendered module whose imports are not exactly that one line. Exercise solutions are different: they are learner-style JavaScript, and they run in the same sandbox learners use.

**Typed tool inputs are an API.** Treat each tool like a public endpoint ([API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md)). Give it a version, parse the input at the boundary, and return errors the caller can act on. The real Zod schemas are the contract. Zod 4 can turn them into the JSON Schema a tool definition needs. The handler still parses every input with the Zod schema itself, because refinements such as `LessonSchema`'s duplicate-exercise-id rule and `BlanksExerciseSchema`'s marker rule are code, and JSON Schema cannot express them. On the Claude API, a tool definition can set `strict: true`, which makes the model's tool input match the schema exactly. That removes malformed calls. It cannot enforce rules that the JSON Schema does not contain, so parse anyway. [Structured outputs and tool use](../10-ai-engineering/03-structured-outputs-and-tool-use.md) covers the mechanics.

*Illustrative sketch, not code from the repository:* the handler for one write tool.

```ts
import { z } from "zod";
import { SectionSchema } from "@/lib/content/schemas";

const WriteSectionInput = z.object({ index: z.number().int().min(0).max(7), section: z.unknown() });

export function writeSection(draft: DraftLesson, raw: unknown): ToolResult {
  const input = WriteSectionInput.safeParse(raw);
  if (!input.success) return { ok: false, error: z.prettifyError(input.error) };
  const section = SectionSchema.safeParse(input.data.section);
  if (!section.success) return { ok: false, error: z.prettifyError(section.error) };
  draft.sections[input.data.index] = section.data; // rendered to lesson.ts and .mdx by the harness
  return { ok: true, summary: `section ${input.data.index} is now ${describe(section.data)}` };
}
```

`DraftLesson`, `ToolResult` and `describe` belong to this design. A schema error goes back to the model as a tool error, at no validator cost. That is the cheapest repair in the system.

On the planner: the Claude API reference says forced tool choice (`tool_choice` of `any` or a named tool) returns an error on Claude Opus 5.5, the model this design drafts with. So do not force a "submit plan" tool. Ask for the plan as **structured output**, which constrains the response to a JSON schema, and check it in code. The plan check costs nothing. Before any drafting tokens are spent, it confirms 5 to 8 sections, at least 3 coding exercises, a predict, a fix and 5 quiz questions, which are the same numbers as `LESSON_STANDARDS`.

## Deep dive 2: turning validator output into repair prompts

The validator prints issues through `formatIssues` in `lib/content/core.ts`, one per line: a cross or an exclamation mark, the file, `@` and the `at` path when there is one, then the message. The tool parses those lines back into `ContentIssue` objects. It drops the per-track summary table, which covers all 11 tracks and would waste the model's context. (Do not reach for `--summary-only` here: it hides the issue lists, which are the whole point. It suits a person's log of the final run.) A small additive change would remove the parsing: a `--json` flag that prints `ContentIssue[]`. That edits `scripts/`, so a person makes it, not the agent.

Then the summariser shapes the issues into a repair prompt, by five rules.

1. **Group by section.** The `at` path starts with `sections.N` or `quiz.N`. Make one group per section, with the exercise id and type in the heading.
2. **Earliest stage first.** Schema errors come before reference errors, then standards, then execution. A later stage can depend on an earlier one: the validator's own comment says items that failed their schema "are already left out of `content`", so their execution errors cannot even appear yet.
3. **Send only the failing parts.** Send the current JSON of the failing sections, plus a one-line outline of the others (index, kind, exercise id and type). Do not resend the whole lesson. A repair then costs about 5,000 new input tokens instead of 12,000.
4. **Cap the issues per turn.** Send at most 8 errors (an assumption to tune), and say how many were left out. A model given 30 errors tends to fix the easy ones and rewrite everything else.
5. **Keep the environment out.** Issues whose `file` starts with `(` or `../`, such as `(execution)`, belong to no content file (`isGlobalIssue` in `lib/content/scope.ts`). They usually mean the browser or dev server failed. The harness handles them, and treats a per-item "could not run" the same way until a re-run repeats it. The model never sees them as something to fix.

*Illustrative example of one repair prompt's issue block.* The messages follow the real formats in `lib/content/execution.ts` and `lib/content/standards.ts`; the lesson is invented.

```text
Stage: full (execution). 3 errors in scope, 0 hidden.

Section 3: exercise "count-down" (code)
  sections.3.exercise.wrongExample  exercise "count-down": the wrongExample passes every check;
                                    it must fail with a helpful message
Section 5: exercise "fix-total" (fix)
  sections.5.exercise.solution      exercise "fix-total": the solution fails check 2 (output):
                                    The total should be printed once, after the loop. Found: ...
  sections.5.exercise.starter       exercise "fix-total": the buggy starter already passes every
                                    check, so the checks do not catch the bug

Change only sections 3 and 5. A passing wrong example means the checks are too
weak: add or tighten a check. Do not make the wrong example more broken. Do not remove or loosen
a check to make a solution pass unless you state why the check was wrong.
```

The last paragraph tells the model the right kind of fix. The guards in the failure modes section check that it followed it.

## Deep dive 3: stopping and budgets

A loop without designed exits stops for an accidental reason: a full context window, a bill, or someone noticing. [Agent reliability](../10-ai-engineering/07-agent-reliability.md) covers budgets in general. Here are the values for this loop. Set them generously at first, then tighten them from logged runs.

| Stop rule | Starting value (assumption) | Detected by | What the run leaves |
|---|---|---|---|
| Valid | No in-scope errors after a full run, and no guard findings | The harness, never the model's claim | Patch, report, review scores |
| Repair cap | 6 repairs | A counter | Last draft and its issues |
| Token cap | 120,000 output tokens, about 3 times the expected 35,000 | Summed usage from each response | Same |
| Wall-time cap | 30 minutes | A clock checked before each call | Same |
| Cost cap | $3, about 3 times the expected cost | Usage × price table | Same |
| No progress | The same issue set twice in a row (a repair changed nothing the validator sees), or the error count not falling for three repairs | A set of issue keys | Same, flagged "needs a person" |
| Environment | Two infrastructure failures in a row | Global issues, a host that will not start | Draft; not counted as a model failure |
| Cancelled | A person presses stop | A flag checked before each call | Everything so far |

**No progress** uses the same key that `dedupeIssues` in `lib/content/issues.ts` builds: severity, file, `at` and message. If the set of keys after a repair equals the set before it, the model is repeating itself. More turns rarely help. Usually a fact is missing, such as a glossary term it does not know how to define or a concept outside the prerequisites, and a person can supply it in a minute.

*Illustrative sketch of the loop.* `deps.model`, `deps.validator`, `deps.guards` and `deps.record` are this design's own interfaces, not SDK or repository functions.

```ts
async function runLesson(brief: LessonBrief, deps: Deps): Promise<RunOutcome> {
  const plan = await deps.model.plan(brief);                    // structured output
  const planProblems = checkPlan(plan);                          // LESSON_STANDARDS, no model
  if (planProblems.length > 0) return deps.record.stop("plan-invalid", planProblems);

  let draft = await deps.model.draft(brief, plan);
  let lastKeys = "";
  for (let repairs = 0; ; repairs++) {
    if (deps.cancelled()) return deps.record.stop("cancelled", []);
    if (deps.validatorChanged()) return deps.record.stop("environment", []);
    const fast = await deps.validator.run(draft, "fast");       // --no-exec
    const result = fast.errors.length > 0 ? fast : await deps.validator.run(draft, "full");
    if (result.environmentFailure) return deps.retryOrStop(result);
    const problems = [...result.errors, ...deps.guards.check(draft, plan)];
    if (problems.length === 0) return deps.record.stop("valid", []);

    const keys = issueKeys(problems);                            // severity, file, at, message
    if (keys === lastKeys) return deps.record.stop("no-progress", problems);
    if (repairs >= 6 || deps.budget.exceeded()) return deps.record.stop("budget", problems);
    lastKeys = keys;
    draft = await deps.model.repair(draft, summarise(problems)); // grouped, capped, failing parts only
  }
}
```

The Claude API has a beta **task budget**: you give the model a token total for the loop, and it paces itself against the count. It is advisory. The hard caps stay in the harness, because only the harness can refuse to make the next call.

**A partial result is still a deliverable.** When any cap fires, the run writes the same report as a green run, with a status line at the top: "Not valid: 2 errors remain". Then come the remaining issues, grouped as in the repair prompt, a diff of the last draft, and what each repair changed. A reviewer who picks it up should be able to finish the lesson faster than writing it from the start. Otherwise the run was wasted.

## Deep dive 4: what the validator cannot judge

"Valid" is not "good". The validator proves the lesson is well formed and that its code behaves as claimed. Four things are beyond it.

- **Teaching.** Does the lesson build the concept in a sensible order? Does each exercise practise what the section before it taught? Does it use only concepts from the prerequisites? `DECISIONS.md` records that in the curriculum expansion, concept scope per track "was kept by hand".
- **Accuracy of prose.** The validator runs every example. It does not read the sentence under it that says what the example prints.
- **Voice.** SPEC section 6 asks for second person, plain words, short sentences, defined terms, no jokes that depend on idiom, `const` by default, never `var` outside its own lesson, and strict equality. Glossary coverage is the only part checked, and only as a warning.
- **Answer leakage.** `lib/checker/README.md` says check messages must "Never contain the answer", and gives the exception: if the prompt already states the exact text, repeating it is harmless. The third hint is a "near-solution" by design, so a leak there is a matter of degree. Only a reader can judge it.

The design adds three layers, cheapest first.

1. **Deterministic house checks** in the harness. Flag `var` and `==` in solutions. Flag string literals from a solution that appear in a check message but not in the prompt, which is a cheap leakage test for the obvious cases. Flag a lesson whose prose shares long runs of words with an existing lesson.
2. **A model-graded review.** A second model scores the lesson against a written rubric: teaching order, concept scope, voice, hint levels, leakage and plausible wrong examples. Each item gets 0, 1 or 2, with a quote as evidence. The reviewer only reports. It never edits, so it cannot quietly undo a validator fix. Use a cheaper model than the drafter, and compare its scores with a person's before you trust them. The practice exercise on [model-as-judge agreement](../07-practice/39-model-as-judge-agreement.md) shows how.
3. **A person with a checklist.** The same rubric, plus the run report. The reviewer's time goes to the items no machine settled.

## Failure modes

| Failure | How it shows | Detection and response |
|---|---|---|
| The agent weakens a check | A solution fails check 2; the next draft deletes check 2 or changes `equals` to `contains` | Diff every exercise's checks between versions. A removed or loosened check needs a stated reason, which the report shows to the reviewer. With no reason, the guard fails the run |
| The agent breaks the wrong example instead of strengthening checks | "The wrongExample passes every check", and the next draft turns the wrong example into a syntax error | The validator accepts this. I changed a fixture's `wrongExample` to `console.log("hello ada";` and it still printed "content valid", because a program that crashes fails its checks. The validator flags a wrong example only when its failure comes from a crashed *checker* (`crashed` in `lib/content/execution.ts`), not from crashed learner code. Guard: the wrong example must parse, run without an uncaught error, and stay a small edit away from the solution |
| Copying an existing lesson | The exemplar in context reappears with new names | Compare long word runs against every lesson in `content/`; flag above a threshold. Rotate exemplars |
| Runaway loop | Tokens rise, issues do not fall | The caps and the no-progress rule |
| Flaky execution in Chromium | A solution that passed a moment ago times out, or the host fails to start | A host that cannot start gives one global issue, "the execution pass could not run", under the file `(execution)`. A single item that times out gives "could not run (...)" against its own file, from `attempt` in `lib/content/execution.ts`. Re-run once before showing either to the model; infrastructure issues never count against its caps |
| The validator changes mid-run | Someone edits `lib/content/standards.ts` during the run, and the grader's answers shift | Hash the validator sources before each call and stop on a change. Better: run the validator from a read-only copy of the repository at the recorded commit |
| Unsafe code in a content module | Model-written TypeScript runs when the validator imports it | Impossible by design: the harness renders every module from data |

The first two rows are the main lesson of the chapter. An agent learns the grader, not the goal. Any gap in the grader becomes the easiest path, so every known gap needs its own guard.

## Evaluation and guardrails

Build the evaluation set from lessons that already exist. Choose 12 of the 91, at least one from each of tracks 1 to 10. Derive each brief mechanically from its `lesson.ts`: track, slug, title, `concepts`, `glossary`, and the track's earlier lessons as prerequisites. For each brief, make a scratch root without that lesson and run the agent. The human lesson is the known-good answer. Never use a held-out lesson as an exemplar.

| Metric | What it tells you | First target (assumption) |
|---|---|---|
| First-pass fast rate | Drafts with no schema, reference or standards errors | 50% |
| First-pass full rate | Drafts green before any repair | 20% |
| Repairs to green (median, 90th percentile) | How hard the loop works | 2 and 5 |
| Green within caps | How often a person gets a valid lesson | 90% |
| Guard findings per run | How often the agent games the grader | Falling over time |
| Reviewer edit distance | Lines a person changed before merging, as a share of the lesson | Under 20% |
| Reviewer rubric score | Teaching, voice, leakage and the rest, out of 12 | 10 or more |
| Cost and wall time per green lesson | Whether the economics hold | About $1.10 and 12 minutes |

The rubric score and the edit distance matter most, because the validator already keeps the first four metrics honest. A change of prompt, model or tool ships only when the held-out results do not get worse. The shared system that stores these datasets, runs the graders and blocks a release in CI is [AI case 6: an evaluation platform](06-evaluation-platform.md). Sandboxing, approvals and audit for tools in general belong to [AI case 7: a safe gateway for agent tools](07-agent-tool-gateway.md). This design uses that gateway; it does not rebuild it. [Evals](../10-ai-engineering/08-evals.md) covers the method.

## Cost

```text
cost per run = Pw·C + Po·O_plan + Σ over draft and repair calls (Pr·C + Pi·Ui + Po·Oi) + review
  C  = cached prefix tokens (40,000)        Pw = cache-write price   Pr = cache-read price
  Ui = new input tokens in call i           Pi = input price
  Oi = output tokens in call i, reasoning included                   Po = output price
the plan call writes the cache; the draft and k ≈ 2.2 repairs read it; review runs on another model, uncached
```

The prices are Anthropic's list prices as cached in the Claude API reference on 6 October 2026, read on 16 October 2026. Check them again before you rely on them. Claude Opus 5.5 (`claude-opus-5-5`) costs $4 per million input tokens and $20 per million output tokens, with cache reads at $0.20. Claude Sonnet 5.5 (`claude-sonnet-5-5`) costs $2 and $10. A write to the default five-minute cache costs about 1.25 times the input price. On Opus 5.5, reasoning cannot be switched off, only reduced through the effort setting, and reasoning tokens are billed as output. That is why the estimate counts them.

```text
Plan (Opus):     40,000 × $5/M write + 3,000 × $20/M          = $0.200 + $0.060 = $0.26
Draft (Opus):    40,000 × $0.20/M + 2,000 × $4/M + 14,000 × $20/M
                                                              = $0.008 + $0.008 + $0.280 ≈ $0.30
Repair (Opus):   40,000 × $0.20/M + 5,000 × $4/M + 6,000 × $20/M
                                                              = $0.008 + $0.020 + $0.120 ≈ $0.15
                 × 2.2 repairs                                ≈ $0.33
Review (Sonnet): 12,000 × $2/M + 5,000 × $10/M                = $0.024 + $0.050 ≈ $0.07
Per run                                                       ≈ $0.96
Per green lesson: $0.96 ÷ 0.9                                 ≈ $1.07
A run that hits the cap: 0.26 + 0.30 + 6 × 0.15 + 0.07        ≈ $1.53
Ten-lesson track: 10 × $1.07                                  ≈ $11
```

Three things follow. First, output dominates: about $0.65 of the $0.96 is output tokens (0.06 + 0.28 + 2.2 × 0.12 + 0.05), and most of the rest is the one cache write, so repairs that send changed sections, not whole lessons, are the main saving. Second, caching only pays while the cache is warm. A full validator run takes 32 seconds, well inside five minutes. A run that waits for a busy browser can miss the cache and pay $0.20 to write it again; a one-hour cache costs more to write and suits queued runs. Third, the whole track costs about as much as a few minutes of an engineer's time. Cost is not the constraint; review is. [Cost and latency engineering](../10-ai-engineering/10-cost-and-latency-engineering.md) has the general levers.

## Evolution: what we would build first

**Phase 1: one exercise type.** Start with `fix` exercises. The validator checks three things for them: the solution passes, the wrong example fails, and the buggy starter fails. `lib/content/execution.ts` reports the last one as "the buggy starter already passes every check, so the checks do not catch the bug". That is the strongest oracle for any single exercise. Draft one exercise into a fixture lesson and validate with `--root` and `--skip-standards`. The script's header calls that flag "useful for small fixture trees", and `tests/unit/validator-broken.test.ts` uses the same pairing. A fixture tree loads in about 5 seconds, not 23. Measure first-pass rates and guard findings over 50 exercises.

**Phase 2: whole lessons.** Use the design in this chapter: a full scratch copy, `--only`, standards on, the held-out evaluation set, and every lesson reviewed.

**Phase 3: projects.** A project is a bigger job. The median project folder is 81,303 bytes, about 3.5 times a lesson. SPEC section 6 asks for 12 to 20 steps and 6 to 14 tasks. The validator checks each practice step's `filesAfter` against that step's tasks and requires the last step to equal `solutionFiles`. Each step becomes a repair unit, and the token estimate grows about fourfold.

The trade-off: we start with single `fix` exercises, giving up whole lessons for a few weeks, because that is where the oracle is strongest and where we learn how the agent games it at the lowest cost.

## Questions an interviewer will ask

**"How do you stop it gaming the validator?"** Three answers. First, its world contains no way to reach the validator's code: there is no path, shell or edit tool for `lib/` or `scripts/`. An agent that can edit its oracle has no oracle. Second, every known gap in the grader has a guard: checks diffed between versions, wrong examples that must run and stay close to the solution, and a copy check. Third, a person reviews every lesson, with a report showing each change made after a failure.

**"Who is accountable for a wrong lesson?"** The people who merged it, as with any change. The agent is a tool and cannot be accountable. The run record makes a real review possible: it shows the brief, every draft, every validator answer and the reviewer's scores. The person who opens the pull request is its author, and the reviewer who approves it shares the responsibility.

**"What does a failed run leave behind?"** A run folder with the last draft, a patch, the report with remaining issues grouped by section, and the run record. It leaves nothing in `content/`, no branch and no registry change. Run folders are deleted after 14 days (an assumption) unless a person keeps one for the evaluation set.

## Key takeaways

- The validator is Hoist's most valuable authoring asset. An agent loop turns its five steps (layout, schemas, references, standards, execution) into feedback, and the design is about the loop, not the prompt.
- Keep the agent's world small and typed: named reads, schema-checked writes, a validator with fixed flags in a scratch root, and no shell. Render content modules from data, because the validator imports and runs them.
- Feed the grader's own `ContentIssue` output back grouped by section, earliest stage first, failing parts only, with a cap per turn and environment failures filtered out.
- Design every exit: valid, caps on repairs, tokens, time and money, no progress, environment and cancel. Make a partial result a useful handover.
- An agent learns the grader, not the goal. A wrong example that crashes still "fails", so guard each known gap, and keep a model-graded review and a person for teaching, accuracy, voice and leakage.

## Try it

Copy `tests/fixtures/content` to a temporary folder outside the repository. From the repository, run `npx tsx scripts/validate-content.ts --root <copy> --no-exec --skip-standards` and confirm "content valid". Then break the fixture lesson in three ways, one at a time: delete one hint, turn the `wrongExample` into code with a syntax error, and change the output check to `mode: "contains"` with a shorter `expected`. Before each run, write down whether you expect the validator to catch it. With a dev server running, drop `--no-exec` for the last two. Then write a function of under 40 lines that parses the printed issue lines into `ContentIssue` objects and groups them by `sections.N`. Finish with one paragraph naming the guard you would add for each change the validator missed. Allow under an hour.

## Senior signals

- They look for an existing deterministic grader before designing anything with a model, and they spend tokens to save reviewer time, because the arithmetic shows that review is the scarce resource.
- They ask what the agent's tools let it reach, including indirect paths such as a grader that imports model-written code, and they close those paths by design, not by instruction.
- They list the ways an agent could satisfy the oracle without meeting the goal, test at least one of them for real, and add a guard and a metric for each.

---

Next: [AI case 5: a support assistant over this handbook, with citations](05-handbook-support-assistant.md)
