# The economics and ethics of AI features

> **Reading time:** 19 minutes
> **Prerequisites:** [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md), [Designing products around uncertainty](15-designing-products-around-uncertainty.md), [Ownership and judgment](../06-people/05-ownership-and-judgment.md)
> **Summary:** When not to build an AI feature, how to check that the unit economics work, what licensing and disclosure obligations come with one, and how to think about harm to the people it is meant to help.

Most of this section is about building a model-backed feature well. This chapter is about whether to build it at all.

A feature can pass every eval, answer in two seconds and never leak a secret, and still be a mistake. It can lose money on every person who uses it, weaken the thing people came to your product for, or mislead them about what it is. None of these failures shows up in a code review or a test run. They show up after launch, in a bill, a slow decline in the outcome you care about, or a complaint, when changing course is expensive.

So the argument of this chapter is simple. The senior question is often "should this be a model at all?" Answer it before you write code, in the design doc, with numbers and named owners, the same way you answer questions about security or performance. Economics and ethics are design inputs, not a review that happens once the feature is live.

Hoist is a good example because it has already made this decision once. Section 3 of `SPEC.md` lists "An AI tutor" as out of scope and asks only for "a clearly named extension point in the hint panel, switched off". This chapter explains why that is a sound engineering decision and what would have to be true before it changes.

How to calculate the cost of a call is in [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md); this chapter uses its numbers to decide. Data flows and consent are in [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md), and defences against attackers in [Safety and security of model-backed features](13-safety-and-security-of-model-features.md).

## Hoist's answer so far

Open `lib/workspace/assistant.ts`. It defines an `AssistantProvider` interface with one method, `suggestHint`, that receives an `AssistantContext`: the task text, the learner's files, the last failing check message and the hints already shown. The default provider is `NoopAssistantProvider`, whose `suggestHint` always returns `null`. In `components/workspace/HintPanel.tsx`, the `AssistantHint` component returns nothing at all when the provider's id is `"noop"`. So the "Ask the assistant" button exists in the code but never renders.

That is the whole AI tutor today: an interface, a no-op and a hidden button. It is worth seeing what this small piece of work buys.

- **No running cost.** No provider means no model calls and no bill.
- **No new data flow.** The file's header comment says learner code "never leaves the browser unless a provider chooses to send it, which is why none ships by default".
- **The offline promise holds.** SPEC 5.18 says lessons in progress keep working offline. A live model would need a network connection.
- **No new maintenance.** There is no eval suite to keep current and no model version to migrate.
- **The option stays open.** When the team decides to try a tutor, there is a typed slot to plug it into, and the hint panel does not need redesigning.

Economists call the last point **option value**: the worth of keeping a choice available for later. Hoist pays a small, fixed cost now (a 52-line file and a hidden button) instead of the large, recurring cost of the feature. That works because the slot is narrow and clearly named; a vague "we might add AI later" would have bought nothing.

## When not to build one

Before any cost calculation, run a short checklist. If any item is true, either redesign the feature until it is false, or do not build it.

1. **A deterministic solution exists.** A **deterministic** solution is one that gives the same output for the same input every time, such as a rule, a lookup table or a parser. If you can write the rule, write the rule. It is cheaper per call, faster, testable with ordinary unit tests, and when it is wrong it is wrong the same way every time, so a test can catch it. Hoist decides whether a check passed in `lib/checker/`, and it explains runtime errors with `explainError` in `lib/checker/explain-error.ts`, which matches the error against a fixed list of patterns and falls back to a generic explanation. A model might word some of them better, but that rarely justifies a running cost and a new way to be wrong.

2. **Errors are costly and hard to detect.** Think of two separate questions: how much does a wrong output cost, and how likely is someone to notice it? A wrong hint costs a learner a minute, and the next check message will contradict it. A wrong pass or fail verdict costs much more and is hard to notice, because the learner trusts the verdict. When both answers are bad, keep the model out. [Designing products around uncertainty](15-designing-products-around-uncertainty.md) works through this for each kind of output.

3. **You cannot evaluate it.** If you cannot write down what a good output looks like and collect examples of it, you cannot tell whether next week's prompt change made the feature worse. "We will know it when we see it" is not an evaluation plan. [Evals](08-evals.md) shows how to build one; if you cannot sketch one in an afternoon, you are not ready to build the feature.

4. **The unit economics are negative.** Each use costs more than it brings in, directly or through the behaviour it changes, and nothing in the design brings the cost down. The next section shows how to check.

5. **It erodes the outcome users want.** People come to Hoist to become able to write JavaScript, not to have finished tasks. A tool that writes the code for them gives them the feeling of progress without the skill. This one is the easiest to miss, because every usage metric will look good. It has its own section below.

Apply the list to the AI features someone might propose for Hoist.

| Candidate | Deterministic option? | Cost and visibility of a wrong output | Can you evaluate it? | Erodes learning? | Verdict |
|---|---|---|---|---|---|
| Decide whether a check passed | Yes, `lib/checker/` | High cost, hard to notice | Yes, but the rule already exists | No | Not a model |
| Explain a runtime error | Mostly, `explainError` with its fallback | Low to medium, often visible | Yes | No | Keep it deterministic; a model adds little |
| An extra hint after the three authored hints | No equivalent for the learner's own code | Low, usually visible | Yes, with a leak check | Can, if it gives the answer | Possible, behind a gate and a label |
| An open-ended chat tutor | No | Mixed, often invisible | Hard: conversations vary without limit | High risk | Not now |
| Draft practice-variant hints in a batch, reviewed before release | Partly | Low, and checked before release | Yes | Low | Good first candidate |

The pattern is typical. The model fits best where a person is stuck, the alternatives are thin, a wrong answer is cheap and visible, and a human or a gate stands between the model and the user. It fits worst where a rule already works or where the output is a verdict.

## Unit economics

**Unit economics** means the revenue and the cost of one unit of use. For Hoist, as in [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), the unit is the **monthly active learner** (MAL): anyone who opened a lesson that month. A feature has healthy unit economics when what it costs per MAL is small next to what it brings in per MAL, and stays small as usage grows.

### Hoist's revenue is zero by default

Start with the revenue side, because for Hoist it is the surprising one. `isBillingEnabled` in `lib/access/flags.ts` returns true only when the environment variable `BILLING_ENABLED` is exactly the string `"true"`. Otherwise `canAccess` in `lib/access/entitlement.ts` opens every item to everyone. SPEC 3 lists payment processing as out of scope: build the pricing page and the gate, not a checkout.

So with today's defaults, every model call would be pure cost. There is no revenue for it to come out of. That alone explains why the tutor slot ships switched off.

When billing is on, the plan comes from `config/pricing.json`: "Hoist Pro" at 199 US dollars a year, with a 14-day refund guarantee. The free tier, from the same file, is "the whole first track and one project in every later track". And SPEC 3's first principle is that nothing requires an account, so many learners are guests who will never pay.

### A worked estimate: a capped hint against a chat tutor

The model rates below are the **hypothetical** ones from [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md): $1.50 per million input tokens and $6.00 per million output tokens. They are illustrative rates, not any vendor's price, invented for the handbook; for real numbers, read your vendor's current price list. The audience is that chapter's scenario of 300,000 MAL.

**Design A, a capped hint.** One call per request, about 2,400 input tokens and 120 output tokens, with occasional repairs and tool turns. Chapter 10 works this out at about $0.0058 per hint request. With 20% of MAL asking for 15 hints a month, that is 900,000 requests, about $5,230 a month, or $0.017 per MAL.

**Design B, an open chat tutor.** A **chat** resends the whole conversation on every turn, because the model keeps no memory between calls. Assume a session of 10 turns, starting at 2,400 input tokens and growing by 400 tokens a turn (a 100-token question and a 300-token answer), with 300 output tokens per turn. Prefix caching ([chapter 10](10-cost-and-latency-engineering.md)) would make the repeated part cheaper, but not stop it growing; it is left out here, as in that chapter's comparison.

```text
input tokens per session:  sum of (2,400 + 400 × k) for k = 0 to 9
                         = 10 × 2,400 + 400 × 45
                         = 24,000 + 18,000 = 42,000
output tokens per session: 10 × 300 = 3,000

cost per session:  42,000 × $1.50 / 1,000,000 = $0.063
                 +  3,000 × $6.00 / 1,000,000 = $0.018
                 =                              $0.081

sessions a month:  300,000 MAL × 20% × 8 sessions = 480,000
monthly cost:      480,000 × $0.081 ≈ $38,880
cost per MAL:      $38,880 ÷ 300,000 ≈ $0.13
```

Now the revenue. Assume 2% of MAL pay. This is an assumption for the example, not a Hoist figure; replace it with a measured conversion rate once billing is on.

```text
paying learners:          300,000 × 2% = 6,000
revenue per payer:        $199 ÷ 12 ≈ $16.58 a month (before payment fees and refunds)
monthly revenue:          6,000 × $16.58 ≈ $99,500
revenue per MAL:          $99,500 ÷ 300,000 ≈ $0.33
```

| | A. Capped hint | B. Chat tutor |
|---|---|---|
| Cost per task | $0.0058 per hint | $0.081 per session |
| Monthly model cost | ≈ $5,230 | ≈ $38,880 |
| Cost per MAL | ≈ $0.017 | ≈ $0.13 |
| Share of revenue per MAL with billing on (2% paying) | ≈ 5% | ≈ 39% |
| Share of revenue per MAL with billing off | No revenue: all loss | No revenue: all loss |
| Extra payers needed each month to cover the model cost | $5,230 ÷ $16.58 ≈ 316 | $38,880 ÷ $16.58 ≈ 2,345 |

The last row is the **break-even** test: how much extra revenue the feature must cause to cover what it costs. For design A, conversion must rise from 2.00% to about 2.11% (6,316 ÷ 300,000). For design B, it must rise to about 2.78% (8,345 ÷ 300,000), a 39% relative increase. A feature that increases paying learners by more than a third is rare. A feature that adds a tenth of a percentage point is plausible, and you can test for it with an experiment ([Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md)).

The arithmetic did not say "AI tutors are too expensive". It said the capped, single-call design can break even on a modest effect, and the open chat only if it changes behaviour a great deal. That difference came from design choices: one call instead of a growing conversation, and a cap on output.

### Averages hide the heavy users

The average cost per MAL is the number people quote. The **variance**, how far individual users spread from that average, is what hurts. A small share of learners will use any help feature far more than the rest.

Take design B and assume the top 1% of the 60,000 feature users run 60 sessions a month each.

```text
heavy users:        60,000 × 1% = 600
cost per heavy user: 60 × $0.081 ≈ $4.86 a month
cost of the group:   600 × $4.86 ≈ $2,916 a month
```

$4.86 is 29% of a paying learner's monthly revenue. If those heavy users are on the free tier, every one is a loss. A daily cap bounds this. With design A and a cap of 10 hints a day, the worst case per learner is 10 × 30 × $0.0058 ≈ $1.74 a month, a number you chose instead of one you discovered.

### Free tiers and abuse

A free user costs you every model call and pays nothing unless they convert later. Most of Hoist's free tier is the first track, where beginners are and where hint requests are likely to concentrate. So the cost lands on the part of the audience that brings in the least revenue. That is not an argument against helping beginners; it is a fact the design has to state and price.

Guests add a second problem. A feature open to anyone without an account is open to scripts. One automated client can spend your monthly budget in a day. The defences, such as rate limits per identity and budget circuit breakers, are in [Safety and security of model-backed features](13-safety-and-security-of-model-features.md). The economic decision comes first: who is allowed to cause a model call at all?

## Opportunity cost and maintenance

The token bill is the part of the cost you can see. Two other parts are often larger.

**Opportunity cost** is the value of the best thing you did not do with the same time. Every week spent on a model feature is a week not spent on something else. For Hoist, the most obvious alternative is more authored help: better hints, more error patterns in `explainError`, clearer check messages. Those are written once, reviewed once, served for free, work offline, and are checked by the content validator like the rest of the curriculum.

**Maintenance** is the work that continues after launch. For a model feature it does not end:

- **Evals.** The eval set needs new cases whenever content changes. Hoist ships new tracks and practice families; each one is a new kind of question the model might answer badly ([Evals](08-evals.md)).
- **Prompts.** Prompts are code. Every change needs review and an eval run ([Prompt design as engineering](02-prompt-design-as-engineering.md)).
- **Model migrations.** Hosted models are retired on the vendor's schedule, not yours. Each migration means re-running evals, comparing outputs, and sometimes rewriting prompts ([Model operations for app teams](19-model-operations-for-app-teams.md)).
- **Observability and incidents.** Someone reads the traces, answers the reports of a bad hint, and is on call when the vendor is slow ([Observability and tracing for model-backed features](09-observability-for-model-features.md)).
- **Terms.** Someone rereads the vendor's terms when they change.

Put a number on it. Assume, as an estimate, that keeping one model feature healthy takes a quarter of one engineer's time, and that an engineer costs $15,000 a month including overheads. Both numbers vary widely; use your own.

```text
maintenance:  0.25 × $15,000 = $3,750 a month
design A:     $5,230 tokens + $3,750 people = $8,980 a month
extra payers needed: $8,980 ÷ $16.58 ≈ 542
```

For the capped hint, people cost about three quarters as much as tokens, and the break-even number of extra payers rises by about 70%. Teams that budget only for tokens underestimate the cost of small features most, because the maintenance does not shrink with usage.

| | Authored hint or error pattern | Live model hint |
|---|---|---|
| Cost to build | A writer's time, once | An engineer's time, once, plus the eval set |
| Cost per use | Nothing | Tokens on every request |
| Ongoing work | Fix it if the lesson changes | Evals, prompts, migrations, traces, terms |
| How it fails | The same way every time, so tests catch it | Differently each time, so only sampling catches it |
| Works offline | Yes | No |

One more cost belongs here: removing the feature. Once people rely on a feature, turning it off is a product change with its own complaints. Decide before launch what result would make you turn it off, and write it down. That is a **stop condition**, and it is much easier to agree on before anyone is attached to the feature.

## Licensing and provenance

This section is not legal advice. It lists questions an engineer should raise so that someone qualified can answer them. Hoist sets the right example: SPEC 5.19 asks for privacy and terms pages that describe what the app actually stores, and `components/legal/LegalPage.tsx` heads both with "This page needs legal review before public launch." DECISIONS.md, Milestone 11, item 14, records that the legal pages are original and say they are drafts. Treat AI terms the same way: write down what you found, and mark it as needing review.

There are three questions.

**What do the model's terms say about outputs?** Hosted model APIs come with commercial terms and a usage policy. These commonly cover who may use the outputs and for what, uses that are not allowed, and limits on end users, such as age (age limits belong to [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md)). Models whose weights you download and run yourself, often called open-weight models, come with their own licence, which may restrict commercial use or certain fields. Terms for consumer products and for the API often differ. Read the version that applies to your account, and record its date.

**Where did the retrieval and training data come from?** **Provenance** is the record of where a piece of data came from and on what terms you may use it. If you build retrieval ([Retrieval-augmented generation](04-retrieval-augmented-generation.md)), every indexed document needs a source and a licence, because answering from someone else's documentation republishes parts of it. If you fine-tune ([Fine-tuning and distillation for app teams](12-fine-tuning-and-distillation-basics.md)), the same applies to every training example, and learner code used for training raises consent questions that chapter 14 covers.

**Does the output respect your own content's rules?** Hoist has a strict rule. SPEC section 1 says to write all lesson content in original words and not to copy text, code samples, names, artwork or branding from any existing site. A model drafting a lesson could reproduce a passage it saw during training. The rule applies to the text, whoever or whatever wrote it. So a model-drafted lesson needs the same originality review as a human draft, and a reviewer who is responsible for it.

| Question | Where to look | Where to record the answer |
|---|---|---|
| May we use outputs this way? | The vendor's commercial terms and usage policy, or the model's licence | Design doc, with the document version and date |
| May we index or train on this data? | The licence of each source | A provenance table: source, owner, licence, date, allowed use |
| Could the output copy someone else's work? | Review of drafts before publishing | The review checklist for generated content |
| Has a qualified person reviewed this? | Your legal adviser | `DECISIONS.md`, with the open items marked |

## Disclosure

**Disclosure** means telling people clearly when a model produced what they are reading. Three rules cover most cases.

**Label AI output where it appears, in text.** Today's `AssistantHint` shows its answer in a paragraph with `aria-live="polite"` and no label. The authored hints above it are headed "Hint 1", "Hint 2" and so on. If a provider were registered tomorrow, a model-written answer would sit under the people-written ones with nothing to tell the learner that its reliability is different. Before any provider ships, add a text label such as "Suggested by the assistant", as [Designing products around uncertainty](15-designing-products-around-uncertainty.md) recommends. Text, not only an icon, so a screen reader reads it too.

**Market it honestly.** The pricing page reads its list of what Pro includes from `config/pricing.json`, and each line describes something that exists. If an AI feature joins that list, describe what it does: "an extra hint when you are stuck, written by an AI model, which can be wrong". Do not call a single-call hint generator "a personal tutor" or "expert help". Do not claim an accuracy you have not measured; any number in marketing should come from your eval results, with a date.

**Never imply a human wrote it.** No human name and photo for an automated assistant, no fake typing delay, no first-person stories about "when I learned JavaScript". People trust a person and a model differently, and they are entitled to know which one they are reading. If people review some outputs, say which.

## Harm to learning

**Productive struggle** is the effort of working on a problem a little beyond what you can already do. It feels slow and uncomfortable, and it is where much of the learning happens. Researchers call this kind of useful difficulty a "desirable difficulty"; *Make It Stick* by Peter C. Brown, Henry L. Roediger III and Mark A. McDaniel is a readable introduction.

A tutor that gives answers removes the struggle. The learner finishes the task sooner and learns less. Worse, every number you would naturally watch improves: more tasks completed, fewer failed attempts, higher satisfaction scores. The feature looks like a success while it weakens the outcome the learner came for.

Hoist already prices help to protect learning, and the price list is precise.

- The three authored hints are free and reveal one at a time (SPEC 5.8).
- After three failed attempts, `HintPanel` outlines the hint button and shows "Stuck? Hints are free, and they never cost XP." (SPEC 5.7).
- Revealing the full solution halves that task's XP. `taskXp` in `lib/progress/xp.ts` returns `Math.floor(base / 2)` when the solution was revealed, so a 10 XP task earns 5. The reveal is recorded as `solutionRevealed`, and the confirmation dialog says "You can still finish it afterwards, but it will earn half the XP. Hints stay free."

That is a deliberate design: small nudges cost nothing, and the answer costs something. A model hint has to fit into that price list. If an AI hint is free and can produce the answer, it lowers the price of the answer from half the XP to nothing. [Designing products around uncertainty](15-designing-products-around-uncertainty.md) compares three ways to handle this and recommends a leak gate; this chapter's point is that the choice is about learning first and about XP second.

Design moves that keep the struggle:

- Offer the model only after the authored hints have run out.
- Ask it to explain what the failing check means, not to fix the code.
- Have it ask the learner a question back ("what does `items` hold after the second loop?").
- Limit it to one or two uses per task.

Then measure the right outcome. The question is not "did the learner pass this task?" but "can they pass the next similar one without help?" Hoist has a natural test for this. Practice families have many variants, and spaced review (SPEC 5.13) brings questions back after 1, 3, 7, 14 and 30 days. Compare success on a fresh variant, or on a later review card, for learners who used the AI hint and learners who did not.

### Academic integrity

A Hoist certificate is a claim to other people. SPEC 5.15 says it is issued when every lesson and project in a track is complete, and `/certificates/[id]` is a public page. If a model wrote much of the code, the claim means less, both to the learner and to whoever reads it. If Hoist is used in a classroom, a teacher needs to know whether an AI helper was available.

This is not a reason to ban help. It is a reason to record it, in the same way `solutionRevealed` records a reveal, and to decide openly what the certificate says. Learners may also use outside AI tools that Hoist cannot see. That is outside Hoist's control. What Hoist's own feature does is not.

## Fairness and accessibility

Every feature fails some people more than others. Ask directly: who does this one fail?

| Who | How a model feature can fail them | What to check before launch |
|---|---|---|
| Non-native English speakers | Hoist's content is in English (`<html lang="en">` in `app/layout.tsx`). A model may answer in long sentences with idioms, or switch language when the learner's comments are in another language | A plain-language instruction in the prompt; eval cases with non-English comments and variable names |
| Screen reader users | An answer streamed piece by piece into a live region may be announced in fragments, or not at all; a label shown only as an icon is silent | Announce the complete answer once; a text label; a manual pass with a screen reader ([Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md)) |
| Learners offline or on slow connections | SPEC 5.18 promises that lessons in progress work offline; a live model does not | The core path never depends on the model; the panel says plainly when the assistant is unavailable |
| Learners who do not pay | Gating the feature to Pro gives the most help to people already paying; tight caps on the free tier hit the most stuck learners first | Write down who gets the feature and why; check cap hits by tier |
| Beginners with badly broken code | Models may do worst on unusual, half-written code, which is exactly what beginners write | Eval cases built from real beginner mistakes, not tidy examples |

An average eval score can hide a group the feature fails badly. Report results by slice (language of comments, track, how broken the input was) and treat a failing slice as a launch blocker.

## Environmental cost

Running a model uses electricity and cooling in a data centre, and training one uses far more. The cost of one call is small. A feature called millions of times a month is not. You usually cannot measure your share precisely from outside, and vendors publish very different amounts of information, so do not write a precise figure you cannot support.

What you can do is notice that the levers for money and for energy are the same. Do not call a model when a rule works. Compute once for everyone instead of once per learner, as with batch-generated practice hints. Route easy requests to a smaller model. Keep outputs short. Put one line about this in the design doc, so it is part of the decision instead of an afterthought.

## Writing it down

The [design doc template](../templates/design-doc.md) has a "Cross-cutting considerations" section with security and privacy, accessibility and performance. For any model-backed feature, add a fourth subsection. A blank version follows; the [Try it](#try-it) exercise asks you to fill one in.

*Illustrative sketch: a suggested addition to the template, not part of it today.*

```markdown
### Economics and ethics

**Should this be a model?** Answer each item with evidence:
deterministic option, cost and visibility of errors, eval plan,
unit economics, effect on the user's goal.

**Unit economics.** Cost per task, cost per active user, revenue per
active user, break-even, heavy-user cap. Label every assumption.

**Fixed costs.** Owner, eval suite, prompt review, migration plan,
estimated people time per month.

**Licensing and provenance.** Terms read (document and date), data
sources and their licences, review status.

**Disclosure.** The exact label text and the marketing wording.

**Harm to the user's goal.** The outcome metric and the guardrail.

**Fairness and accessibility.** Slices evaluated; who gets the feature
and who does not.

**Environmental note.** One line on calls avoided or precomputed.

**Stop conditions.** The results that would make us turn it off, and
who decides.
```

Two things make this section work. It has a named owner who is accountable for the outcome, not just the launch ([Ownership and judgment](../06-people/05-ownership-and-judgment.md)). And the stop conditions connect to a feature flag that can turn the feature off ([Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)) and a dashboard that shows the numbers they name.

## What I would choose for Hoist

I would keep the tutor slot switched off while `BILLING_ENABLED` is false, and make the first AI work batch-generated hints for practice variants, reviewed before release and shipped with the bank.

- **Why:** with billing off, every live call is a cost with no revenue against it. Batch generation turns a per-learner cost into a release cost of one or two hundred dollars per regeneration ([Cost and latency engineering for model calls](10-cost-and-latency-engineering.md), option C). It sends no learner code anywhere and works offline. It is also checked before release (automated checks plus a human review of samples, as chapter 10 proposes), so copied passages and leaked solutions can be caught before a learner sees them; the review owner decides how large the sample must be for Hoist's originality rule. A live hint in projects comes later, only when billing is on, with a text label, a daily cap, an eval suite that includes a solution-leak check, and an experiment that measures success on the next variant.
- **Who gets the live hint:** every signed-in learner, free or paying, under the same daily cap, because the free first track is where beginners get stuck. Not guests, because their cost cannot be tied to a person and their requests are the easiest to abuse.
- **What it gives up:** practice hints cannot respond to the specific mistake in a learner's code, only to which check failed. Guests get no live hint.
- **When to revisit:** when an experiment shows the live hint raises success on a fresh variant without raising solution leaks, and the cost per MAL, maintenance included, stays within the budget set alongside [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md). [Case study: an AI tutor inside Hoist, end to end](21-case-study-an-ai-tutor-in-hoist.md) designs that tutor in full.

## Key takeaways

- Ask "should this be a model at all?" before "how do we build it?"; a deterministic option, costly and invisible errors, no eval plan, negative economics or harm to the user's goal is each a reason to redesign or stop.
- Compare cost per active user with revenue per active user, work out how much extra revenue the feature must cause to break even, and remember that Hoist's revenue is zero while `BILLING_ENABLED` is off.
- Design choices drive the economics: a capped single call can break even on a small effect, an open chat may need a large one; cap heavy users and price the free tier explicitly.
- Count people as well as tokens: evals, prompts, migrations and on-call work last as long as the feature, and a stop condition is easiest to agree before launch.
- Label model output in text, market it honestly, record provenance and terms for review, protect productive struggle as Hoist's half-XP rule does, and check who the feature fails by slice.

## Try it

Write the "should we build it" section of a design doc for an AI hint in Hoist's project workspace, in under an hour.

1. **Answer the checklist.** For each of the five items in "When not to build one", write two or three sentences of evidence. Cite at least two real files, for example `lib/workspace/assistant.ts` and `lib/progress/xp.ts`.
2. **Do the break-even arithmetic.** Use the hypothetical token rates from chapter 10 or your own, and label every assumption: share of learners who use the hint, hints per learner per month, tokens per call, conversion rate, maintenance time. Show cost per MAL, revenue per MAL, and the number of extra payers needed each month. Then repeat with billing off and say what the result means.
3. **Change one assumption.** Double hints per learner, or halve the conversion rate, and redo the arithmetic. Write one sentence on which assumption the decision is most sensitive to.
4. **Write the guardrails.** The label text, the daily cap, who gets the feature, and the outcome metric that shows it helps learning rather than replacing it.
5. **Write the stop conditions.** At least three conditions under which you would recommend not building it, or turning it off after launch. Make each one measurable, such as "solution leaks above 1% of sampled hints in the eval suite".

Then reread it as a sceptical reviewer: label or remove any number without a source.

## Senior signals

- They raise "should this be a model?" early in design review and answer it with a deterministic alternative, an eval plan and break-even arithmetic, not with enthusiasm or a general fear of AI.
- They price the whole feature, people time and heavy users included, and they set caps, access rules and stop conditions before launch, with a named owner for each.
- They treat disclosure, provenance, harm to the user's goal and fairness as checkable requirements, with label text, a provenance table, an outcome metric and results by slice in the design doc.

---

Next: [Case study: an AI tutor inside Hoist, end to end](21-case-study-an-ai-tutor-in-hoist.md)
