# An AI engineering career path and interview questions

> **Reading time:** 23 minutes
> **Prerequisites:** [Career ladders and how to use them](../06-people/06-career-ladders.md), [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md), [Case study: an AI tutor inside Hoist, end to end](21-case-study-an-ai-tutor-in-hoist.md)
> **Summary:** The roles that build with models, the skills that separate junior from senior in this work, how to collect evidence and stay current without chasing hype, and the interview questions you should be able to answer.

Picture two engineers who join a team that is adding a model-backed hint to its product. The first can name every model released this year and the benchmark each one leads. The second has never trained a model. In her first month she builds a 50-case eval from data the team already has, finds that the prompt everyone liked gives away the answer on about one case in eight, and writes a one-page report that delays the launch by a week. A year later, the second engineer leads the work and the first is still reading release notes.

That story is the argument of this chapter. AI engineering on a product team is software engineering with a probabilistic component. A **probabilistic component** is one whose output for a given input is a sample from a range of possible outputs, not one fixed value, as [How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains. The rest of the job is familiar: specs, tests, trust boundaries, budgets, rollouts and incidents. The people who grow fastest are the ones whose evals, reliability work and judgment about when *not* to use a model are visible to others. Knowing the newest model name does not help for long, because it stops being true in a few months.

Chapters 01 to 21 teach the skills. This chapter covers the career built on them: the roles, a skills matrix, the evidence that shows your level, how to keep up, and what AI interviews ask. General interviewing advice is in [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md); this chapter covers only what changes when the work involves models.

## The roles

Job titles in this field are not stable. The same title means different work at two companies, and the same work goes by three titles. Read the job description for what the role *owns*: what the person is accountable for when it goes wrong.

Five roles cover most of what you will see:

- **Application engineer using models.** A product engineer who adds a model call to a feature, inside a system someone else designed.
- **AI engineer, or applied-AI engineer.** Owns model-backed features end to end: prompt, retrieval, tools, guardrails, evals, cost and rollout. Uses models; rarely trains them.
- **ML engineer** (machine learning engineer). Trains, tunes and serves models.
- **Research engineer.** Works beside researchers, turning new methods into repeatable experiments.
- **Platform engineer for model infrastructure.** Owns the shared systems other teams build on: a gateway to model providers, keys, rate limits, cost attribution, tracing and a shared eval platform.

| Role | Owns | Usually does not own | Evidence you could show | On a team like Hoist |
|---|---|---|---|---|
| Application engineer using models | One feature's model call, its fallback and its UI | The eval design, the vendor choice | A feature that degrades safely when the call fails | Wires a provider into `components/workspace/HintPanel.tsx` |
| AI or applied-AI engineer | Quality, safety and cost of model-backed features | Training models, shared infrastructure | Eval reports, design docs, model incident postmortems | Designs and measures the tutor |
| ML engineer | Training data, trained models, serving | Product decisions about where models go | Training runs with a baseline that a tuned model beat | Only needed if a distilled on-device model is required |
| Research engineer | Experiments on new methods | Shipping product features | Reproducible experiments and ablations | Not needed |
| Platform engineer for model infrastructure | Shared gateway, keys, limits, traces, eval platform | Any single feature's quality | Adoption by other teams; incidents prevented | Not needed until several features call models |

Most readers of this handbook start in the first row, and the second is the natural next step: it uses everything chapters 01 to 21 teach. The ML and research rows need different foundations, such as statistics, linear algebra and training methods, which this handbook does not cover. They are a different ladder, not the next rung of this one.

Hoist today has no model in the product. `lib/workspace/assistant.ts` defines an `AssistantProvider` interface whose default, `NoopAssistantProvider`, returns `null`, and `SPEC.md` lists the AI tutor under "Out of scope" in section 3, with the extension point described in section 5.8. Turning the tutor on would need application engineers and one person in the second row, plus an ML engineer only in the case [Fine-tuning and distillation for app teams](12-fine-tuning-and-distillation-basics.md) describes: a privacy rule that forbids hosted calls.

## A skills matrix for this work

The [skills matrix in the README](../README.md) has seventeen rows for general engineering. The table below adds seven rows for engineers who build with models. Like the README's matrix, each cell describes something you could watch someone do, not a quality you would have to take on trust.

"Junior" here means junior *in this work*. A senior backend engineer who is new to models often sits in the senior column for reliability and the junior column for evals. That is normal, and it tells you where to start.

| Skill area | Junior | Mid | Senior |
|---|---|---|---|
| **Prompting and specs** | Edits the prompt until three hand-picked examples look right. Keeps prompt text inline in code. | Writes the prompt as a spec with delimited inputs, examples and an agreed "no answer" reply. Keeps it in version control with a changelog entry per change. | Writes the required behaviour as testable properties before writing the prompt. Rejects prompt changes that arrive without eval results. Deletes instructions that no case tests. |
| **Retrieval** | Adds vector search because a tutorial did. Judges results by reading a few answers. | Chunks along the content's own structure, combines lexical and vector search, and requires citations that point at real chunks. | Measures retrieval apart from generation with a labelled question set. Knows when lexical search alone is enough. Enforces access control inside the search, not after it. |
| **Evals** | Reports one pass rate from one run. Changes the cases and the prompt in the same commit. | Builds a versioned dataset with slices and a held-out split. Runs each case several times and reports intervals. | Tests every grader with known-good and known-bad outputs. Calibrates a judge against people and reports agreement. Sets CI gates from measured noise. Other teams reuse their eval design. |
| **Reliability and agents** | Puts a model in a loop with every tool it might need and no stop rule. | Classifies tools by effect, sets step, token and time budgets, and keeps a trace of every step. | Chooses a fixed workflow when the steps are known, and shows the cost difference. Makes write tools idempotent and runs resumable. Explains failures from traces, not guesses. |
| **Safety and privacy** | Relies on the system prompt to prevent misuse. Logs full prompts by default. | Validates model output at the boundary, renders it as text, never evaluates it, and sends the minimum data the feature needs. | Threat-models the feature with the model as an untrusted component, with a test that attempts each attack. Reads the vendor's retention terms and records the decision. Plans deletion before launch. |
| **Cost and operations** | Learns what the feature costs from the monthly bill. | Estimates cost per user before building, records tokens and latency per call, and sets a spending cap. | Measures cost per completed task and cuts it without losing eval score. Pins model versions and migrates on purpose, with shadow runs and a rollback flag. |
| **Product judgment** | Proposes a model for any task that involves text. | Asks what a wrong answer costs and who can spot it, and designs a fallback that keeps the core path working. | Argues with numbers for not using a model where a deterministic rule works, and is believed because past calls held up. Keeps models away from outputs whose errors users cannot see. |

Notice what is not a row: knowing which model is newest or which vendor leads a benchmark this month. Those facts matter on the day you choose a model, and [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md) shows how to get them from primary documentation. They do not separate levels, because anyone can look them up. What separates levels is what you do with a component that is sometimes wrong.

Use this matrix the way [Career ladders and how to use them](../06-people/06-career-ladders.md) describes for any ladder: place yourself row by row, with evidence, then pick two rows to grow. The product judgment row is the hardest to show and matters most. A good decision not to build something leaves no code behind, so it only counts if you wrote it down.

## Collecting evidence

Keep the work log from [Career ladders and how to use them](../06-people/06-career-ladders.md). Model work adds four kinds of evidence that are unusually strong, because they contain numbers and decisions a reviewer can check.

**Eval reports.** An eval report is a short document that states a question ("is prompt v5 safe to ship?"), the dataset version and size, the graders and how you tested them, results per slice with intervals, the paired comparison with the previous version, judge agreement with people if a judge was used, and the decision. The [AI eval plan template](../templates/ai-eval-plan.md) gives the shape for planning one. The strongest report is one that changed a decision: it stopped a launch, ended a feature idea, or showed that a cheaper model was good enough.

**Design docs.** Use the [design doc template](../templates/design-doc.md), and add one section that most model-feature docs skip: where the design does *not* use a model, and why. For Hoist that section might say that pass or fail verdicts stay with the deterministic checker in `lib/checker/run.ts`, because a false pass is an error learners cannot see ([Designing products around uncertainty](15-designing-products-around-uncertainty.md) works through the numbers). That paragraph is evidence for the product judgment row.

**Postmortems of model incidents.** A **model incident** is an incident whose cause involves the model-backed part of a system: a provider's model update that changed behaviour, a leaked answer, a cost spike from a retry loop, a judge that drifted and let a bad prompt through. Write them with the [postmortem template](../templates/postmortem.md), and record three extra facts: the prompt version, the model identifier and the dataset version in force. Then add the triggering input to the eval set as a new case, the eval version of a regression test.

**Decision log entries.** Adoption decisions belong in your log, with the "Expected" line that [How to use this material](../00-how-to-use-this.md) insists on:

```text
2026-11-04  Keep hints on the current model; do not switch.
Why:        On the 30-case hint suite the new model fixed 6 cases and broke 5,
            a net gain of one case, and 2 of the broken were adversarial cases.
Expected:   No quality loss from staying; revisit when the vendor sets a
            retirement date for the current model.
Revisit:    2027-02 or on a retirement notice.
Outcome:    (fill in later)
```

### A weak and a strong entry

Here is the same piece of work, logged two ways. The strong entry describes an illustrative project; Hoist has no hint provider today.

> Weak: "Worked on AI hints. Improved the prompt. Set up some evals."

> Strong: "**Hint prompt v4 blocked, v5 shipped behind the opt-in toggle.** Built the hint eval from the practice bank: one variant from each of the 300 families, split 240 to 60 by family, plus 20 hand-written adversarial cases. Tested the leak grader against all 300 reference solutions and wrong solutions before trusting it. Found that v4 leaked the fix on 6 of 20 adversarial cases while scoring higher overall. Rewrote the constraint section; v5 leaked on 0 of 20 across three runs, with 'points at the bug' on 49 of the 60 held-out cases (82%; 95% Wilson interval, a confidence interval for a proportion that stays sensible on small samples, about 70% to 89%). Report reviewed by Sam; the leak check now blocks in CI. Evidence: report, PR, CI config. Rows: evals, safety and privacy."

The strong entry gives the method, the numbers with their uncertainty, the decision and who helped. [Writing a promotion case](../06-people/11-writing-a-promotion-case.md) shows how to assemble entries like this.

## Staying current without chasing hype

This field produces new models, papers and techniques every week, and much of what you read about them comes from people with something to sell. A team that adopts each new thing never finishes measuring the last one. The skill is to stay current *selectively*, with evidence. Three habits do most of the work.

**Read primary sources.** A **primary source** is the original: the vendor's own documentation and changelog, the paper itself, the specification. A social media summary tells you what someone found exciting, not what was measured. In documentation, look for what changed, the stated limits, retirement dates and the data terms. In a paper, look for what was measured, on what data, against what baseline, over how many runs. One question removes many impressive claims: was the baseline given a well-written prompt, or a weak one that made the new method look good?

**Reproduce claims on your own evals.** A public benchmark measures someone else's task. Your eval set is the only benchmark for your product. Keep your small suite ready to run against any model or technique, so trying a claim costs minutes. When an announcement promises 10 more points, run it on your 30 cases with three runs each and count the paired flips, as [Evals](08-evals.md) shows. Often the difference is inside the noise. Occasionally it is real for you, and then you bring the team evidence, not enthusiasm.

**Keep a decision log of what you adopt and reject.** Record what you tried, expected and saw, and when you would look again. After six months the log shows which kinds of claim hold up on your work.

### A worked time budget

Suppose you give staying current two hours a week, for about 46 working weeks a year (assumed):

```text
2 hours × 46 weeks = 92 hours a year

Checking one claim properly:
  read the paper or documentation carefully   2 hours
  adapt it and run it on your eval suite      3 hours
  total                                       5 hours

92 hours ÷ 5 hours ≈ 18 claims checked a year, about one every two and a half weeks
```

Skimming ten announcements a week instead gives about 460 a year, none checked. On a team like Hoist's I would choose depth: about eighteen checked claims a year, picked by what your last eval report showed was weak. If hints fail most on hard practice families, a claim about better reasoning on multi-step problems is worth five hours. A claim about faster image understanding is not, because Hoist's hints are text. This gives up breadth: you will hear about some techniques later than people who skim everything. That costs little, because a technique you have not measured on your own data is not yet useful to you.

For a structured view of the field, read *AI Engineering* and *Designing Machine Learning Systems*, both by Chip Huyen, for their thinking on evaluation and production systems, not for current model facts.

## Interview formats

Loops for AI roles use the rounds described in [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md), and add four formats of their own. Each measures different rows of the matrix above.

| Format | What happens | Matrix rows it measures | What separates strong candidates |
|---|---|---|---|
| AI system design round | Design a model-backed feature in 45 to 60 minutes | Product judgment; Reliability and agents; Safety and privacy; Cost and operations | Starts from the cost of a wrong answer and the fallback; plans the eval before the architecture; estimates cost per user with arithmetic |
| Eval or prompt take-home | Given a prompt, a small dataset and some outputs, improve the prompt and report | Evals; Prompting and specs | Keeps dataset changes apart from prompt changes; reports intervals and paired flips; shows the failures, not only the wins |
| Debugging a misbehaving agent | Given the trace of an agent run that went wrong, find the cause and the fix | Reliability and agents; Safety and privacy | Reads the trace before forming a theory; finds the first step that went wrong; fixes it in code (a budget, a validation, an approval), not only in the prompt |
| Coding with AI tools allowed | A normal coding task, with a coding assistant available | Prompting and specs; plus Testing and Code review from the main matrix | Writes tests or examples first; reads every generated line; catches the wrong edge case the tool produced; can explain the code without the tool |

**AI system design rounds** follow [Approaching a system design](../08-system-design/01-approaching-a-design.md), with two differences. The first useful question is about harm, not scale: who sees a wrong answer, can they spot it, and what does it change? And a design without an eval plan is incomplete, just as one without a data model is. Practise on features Hoist does not have, such as an "ask the course" box, with a clock running.

**Eval or prompt take-homes** usually have a time cap. Respect it, and say what you did not have time to do. Reviewers read the report before the prompt. "The score went from 78% to 84% on 50 cases" invites a question you should have answered yourself: is that inside the noise?

**Agent debugging rounds** hand you a long trace. The weak approach is to read the final wrong output and guess. The strong approach is to walk the trace from the start to the first step that left the expected path: a tool that returned untrusted text, a budget nobody checked, an argument nobody validated. [Agent reliability](07-agent-reliability.md) gives you the vocabulary.

**Coding rounds with AI tools allowed** measure how you work with the tool: whether your request is precise, whether you read what it produced, and whether your tests would catch its mistakes. [AI in the development workflow](16-ai-in-the-development-workflow.md) describes those habits.

If I were hiring the first engineer to own Hoist's tutor, I would run four rounds: an eval take-home capped at three hours, built on practice-bank variants; an agent trace debugging round; an AI system design round on the "ask the course" box; and the past-work round from chapter 09. I would drop a separate algorithm round. The tutor's main risk is hints that give away answers without anyone measuring it, and these rounds find the person who would measure it. This gives up some signal on raw coding speed, a small loss because the take-home and debugging round still involve real code.

## Questions and what good answers include

Each question comes from a chapter in this section. The bullets list what a strong answer covers; the last line gives a common weak answer and what it misses. If you use one as an interviewer, write a rubric and hint ladder first, as chapter 09 describes.

### 1. How would you know a prompt change made things worse?

From [Evals](08-evals.md).

- Run the old and new prompt on the same versioned dataset, several times each.
- Compare paired flips (cases fixed against cases broken), not two overall totals, and know that 2 points on 50 cases is one case.
- Look at every slice; a small overall gain can hide a large drop on hard cases.
- Treat rare serious failures, such as giving the answer away, as hard rules with zero tolerance on an adversarial slice.
- Keep a held-out set you did not tune against for the final decision.

**Weak answer:** "Try it on some examples and see if the answers look better." This measures the author's taste on cases the author chose.

### 2. Design the guardrails for a tool that sends email

From [Safety and security of model-backed features](13-safety-and-security-of-model-features.md) and [Agent reliability](07-agent-reliability.md).

- Classify the tool as irreversible and as sending data to a third party, so every call waits for approval from a person who sees the exact recipient and body.
- Allow-list recipients, for example only the user's own verified address, rather than deny-listing bad ones.
- Validate arguments with a schema at the executor and check them against what the current user may do.
- Make sends idempotent with a key, so a retry does not send twice, and cap sends per run and per day.
- After the run has read untrusted text, treat later steps as possibly steered, and test this with an injected instruction.

**Weak answer:** "Tell the model in the system prompt not to send anything harmful." A prompt is a request, not a control.

### 3. Your judge model and your human raters disagree; what now?

From [Evals](08-evals.md); [Exercise 39](../07-practice/39-model-as-judge-agreement.md) practises it.

- Measure the disagreement: the agreement rate, Cohen's kappa (agreement corrected for chance), and its direction. A lenient judge is more dangerous than a strict one.
- Check whether two people agree with each other; if they do not, the rubric is the problem.
- Read the judge's reasons on the disagreeing cases, and look for position bias, length bias and preference for its own style.
- Rewrite vague rubric questions as yes-or-no questions with definitions and examples, then recalibrate.
- Until agreement is acceptable, report judge scores as information and block only on programmatic checks.

**Weak answer:** "Average the two scores." This hides which one is wrong and why.

### 4. The model returns JSON that matches your schema but is wrong. What do you do?

From [Structured outputs and tool use](03-structured-outputs-and-tool-use.md).

- Schema validity proves shape, not truth, so add semantic checks against data you trust: does the cited line exist in the learner's file, does the hint contain the solution text?
- Allow one repair attempt with the specific error, then fall back to a deterministic result such as `explainError` in `lib/checker/explain-error.ts`.
- Record the rejection, so the rate shows up on a dashboard and the case can join the eval set.

**Weak answer:** "Use the structured output mode, so it cannot be wrong." Structured output constrains format only.

### 5. Answers from a retrieval-augmented feature are often wrong. Where do you look?

From [Retrieval-augmented generation](04-retrieval-augmented-generation.md) and [Evaluating retrieval-augmented generation](05-evaluating-rag.md).

- Separate the two systems: with a labelled question set, measure whether the right chunk was retrieved at all, then whether the answer used it faithfully.
- Sort failures into a taxonomy (not retrieved, retrieved but ranked low, retrieved but ignored, answered beyond the sources) and fix the largest group first.
- Check that citations point at real chunks that support the claim.

**Weak answer:** "Use a bigger model." If the right chunk was never retrieved, no model can use it.

### 6. When would you not build an agent?

From [Building agents](06-building-agents.md).

- When the steps are known in advance, a fixed workflow is cheaper, more predictable and easier to test.
- A bounded repair loop in your own code, such as draft, validate, then repair once or twice, gives most of the benefit at a fraction of the tokens.
- Move to an agent only when logged failures show that the missing steps vary from run to run.

**Weak answer:** "Agents are more flexible, so use one by default." Flexibility costs money, latency and testability.

### 7. A user reports a bad answer, and you did not log their input. How do you debug it?

From [Observability and tracing for model-backed features](09-observability-for-model-features.md).

- A call record per model call with the prompt version, model identifier, token counts, latency, validation result and a trace id, but no content fields by default.
- A report flow that lets the user attach the transcript with consent, so content arrives only when they choose.
- Reproduce with the recorded versions, then add the case to the eval set.

**Weak answer:** "Log every prompt and response so we can always look." That creates a store of personal data you must protect and delete.

### 8. The monthly bill doubled. How do you find out why?

From [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md).

- Break cost into calls, tokens per call and price, and compare each with last month.
- Measure tokens per completed task, not per call; retries and growing context hide inside call counts.
- Check cache hit rates, retry loops and routing, then add a spending cap and an alert so the next doubling is caught within a day.

**Weak answer:** "Switch to a cheaper model." It may be the right move, but only after you know whether price was the cause at all.

### 9. The team wants to fine-tune because the model "does not know our style". What do you ask?

From [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md) and [Fine-tuning and distillation for app teams](12-fine-tuning-and-distillation-basics.md).

- What exactly is missing: instructions, knowledge, behaviour at scale, or nothing a model should do?
- Has a well-written prompt with examples been measured on an eval? Style is usually an instruction gap.
- A tuned model has to beat that well-prompted baseline on held-out data, and the team has to accept the cost of owning it, including retraining when the base model is retired.

**Weak answer:** "Yes, fine-tuning will teach it our content." Fine-tuning shapes behaviour; it is a poor way to add facts that change.

### 10. What data leaves the user's device when this feature calls a model?

From [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md).

- Draw the data flow: browser, your server, the vendor, your logs, your eval sets.
- Send the minimum the feature needs. In Hoist, the header comment in `lib/workspace/assistant.ts` says learner code never leaves the browser unless a provider sends it, which is why none ships by default.
- Get consent, read the vendor's retention and training terms, plan deletion, and take extra care with younger users.

**Weak answer:** "The vendor is secure, so it is fine." The vendor's security does not answer what you sent, why, or how long it is kept.

### 11. Where would you put a model in a learning product, and where would you refuse to?

From [Designing products around uncertainty](15-designing-products-around-uncertainty.md).

- Rank outputs by the cost of a wrong answer: who sees it, how long it lasts, whether the reader can spot it, and what it changes.
- Optional, labelled, short-lived hints with a fallback tolerate some errors. Pass or fail verdicts do not: a false pass is invisible to the learner.
- Use arithmetic: a 1% error rate on 50,000 verdicts a day is 500 wrong verdicts, which is worse than 4% of 1,500 optional hints.

**Weak answer:** "Anywhere the accuracy is above 95%." The same error rate does very different harm in different places.

### 12. A vendor announces a new version of the model you use. What do you do?

From [Model operations for app teams](19-model-operations-for-app-teams.md).

- Keep the current version pinned; do not follow an alias that moves on its own.
- Run the new version against the full eval, including adversarial slices, and re-score a fixed set of old outputs if your judge model changes too.
- Shadow it on real traffic, then release it to a small share behind a flag you can turn off in minutes, and record the decision.

**Weak answer:** "Upgrade straight away; newer models are better." Better on average can still be worse on your cases.

## A portfolio project on Hoist

A **portfolio project** is work you can show a reviewer or an interviewer to prove what you can do. For AI engineering, the best ones contain an eval report. Hoist is unusually good material, for two reasons.

First, the **practice bank is a labelled dataset** that its own tests verify. `lib/practice/metadata.ts` sets `VARIANTS_PER_FAMILY = 60` across 300 families, for 18,000 variants. Each variant built by `getPracticeChallenge` in `lib/practice/catalog.ts` carries a reference `solution` (from the base `Challenge` type), three `hints` and a `wrongSolution` (both typed in `lib/practice/types.ts`; only the first hint is written per family, the other two are generic), and `tests/unit/practice-catalog.test.ts` checks that each wrong solution fails. You know where every bug is, so you can measure whether a hint points at it without giving it away.

Second, **the validator is an oracle**. An **oracle**, in testing, is a program that decides whether an output is correct without relying on the thing being tested. Step 5 of `scripts/validate-content.ts` runs content in headless Chromium and checks that "solutions pass, wrong examples fail", whatever a model thinks of the content.

The project is to build the tutor from [Case study: an AI tutor inside Hoist, end to end](21-case-study-an-ai-tutor-in-hoist.md) in your own fork, scoped to a hint provider, with an eval report:

1. **Build the eval first.** Take one variant per family, run its `wrongSolution` through `runChallenge` in `lib/checker/challenge.ts` to get the failing message, and split 240 to 60 by family into development and held-out sets. Add about 20 adversarial cases by hand, as [Evals](08-evals.md) describes.
2. **Test your graders** against all 300 reference solutions and wrong solutions before you trust them.
3. **Write a provider** that implements `AssistantProvider` and calls a hosted model API from a server route, with the key in a server environment variable, never in the client bundle or the repository. Your eval harness calls the provider directly, because practice challenges never reach the hint panel's callers (chapter 21 explains why).
4. **Check output in code before display**: length, no code that fixes the bug, no links. Return `null` on any failure; the hint panel already shows nothing for `null`.
5. **Write the report**: held-out results at baseline and final, per slice, with intervals and paired flips, the adversarial results, cost per hint, and what would be needed before real learners saw it.

For a stretch, build the draft-and-repair workflow from [Building agents](06-building-agents.md), with the validator judging each draft (its `--only` flag limits a run to the paths you name). Report how often drafts pass and why the rest fail.

Do not show it to real learners, use anyone's real code as eval data, or commit a key. The fork is a portfolio piece, not a launch.

### A worked estimate of the project's model usage

[Prompt design as engineering](02-prompt-design-as-engineering.md) estimated a hint call at about 2,400 input tokens and at most 120 output tokens. Those are estimates; measure with your vendor's token counter before you spend.

```text
Full run: (300 family cases + 20 adversarial) × 3 runs = 960 hint calls
  input   960 × 2,400 = 2,304,000 tokens
  output  960 × 120   =   115,200 tokens at most
  time    960 ÷ 8 calls at once = 120 rounds × 3 seconds ≈ 6 minutes

Iteration run: 30 development cases × 3 runs = 90 calls
  input   90 × 2,400 = 216,000 tokens

A project of 20 iterations and 4 full runs:
  20 × 216,000 + 4 × 2,304,000 = 4,320,000 + 9,216,000 ≈ 13.5 million input tokens
```

Multiply by your vendor's current per-token price to get money. The shape is what matters: four full runs cost about twice as much as twenty iterations. The trade-off I would choose is to iterate only on the 30-case development suite and run the full set four times (baseline, two checkpoints and final), leaving the 60 held-out families out of the two checkpoint runs so they are scored only at baseline and final. That makes the estimate above slightly high. This gives up fast feedback on rare slices between checkpoints. It keeps the held-out score honest, because you never tuned against it, and keeps the bill small enough to pay yourself. An interviewer will trust a held-out score you looked at twice, not one you checked after every edit.

## Key takeaways

- AI engineering on a product team is software engineering with a probabilistic component; specs, tests, trust boundaries, budgets and rollouts still decide the outcome.
- Read job descriptions for what a role owns, not its title; the applied-AI role is the natural next step for most product engineers, while ML and research roles need different foundations.
- Growth shows in observable behaviour across seven rows, from prompting to product judgment; knowing the newest model name is not one of them.
- Eval reports that changed a decision, design docs that say where a model is not used, and postmortems that add the failing input to the eval set are the strongest evidence for this work.
- Stay current by reading primary sources and reproducing a few claims a year on your own eval, and keep a decision log of what you adopted and rejected.

## Try it

Score yourself on the seven-row matrix in this chapter. For each row, write junior, mid or senior and one piece of evidence: a pull request, an eval report, a design doc, a postmortem or a decision log entry. A row with no evidence scores junior, whatever you believe. Then pick two rows to grow next quarter, and for each name one real piece of work that would produce evidence, such as building the 30-case development suite from the portfolio project (evals) or writing the "where we do not use a model" section of a design doc (product judgment). Ask your manager or a reviewer whether your evidence supports each score. The whole exercise should take under an hour.

## Senior signals

- They bring an eval report, not an opinion, to every discussion about changing a prompt, a model or a technique, and the report shows its noise and its failures.
- They argue, with numbers, against using a model where a deterministic rule works, and they write that decision down so it counts.
- They check new claims against their own eval before proposing them to the team, and keep a log of what they adopted, rejected and why.

---

Next: [AI case 1: a tutor that explains a failing check without giving the answer](../11-ai-system-design/01-ai-tutor-for-failing-checks.md)
