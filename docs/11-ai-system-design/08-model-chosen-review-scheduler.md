# AI case 8: a personalised review scheduler with an offline evaluation

> **Reading time:** 22 minutes
> **Prerequisites:** [Exercise 16: Design search and recommendations over 18,000 practice variants](../07-practice/16-design-search-and-recommendations.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [AI case 6: an evaluation platform for model-backed features](06-evaluation-platform.md), [AI case 3: semantic search and recommendations over 18,000 practice variants](03-semantic-search-over-practice-variants.md)
> **Summary:** Let a model choose what each learner studies next from a deterministic candidate list, and prove it beats Hoist's five-box schedule offline before any learner sees it.

Hoist decides what a learner reviews with five boxes and one sort. The rules fit in a paragraph, learners can predict them, and they cost nothing to run. This case asks whether a model could choose better, how you would know before shipping, and how to keep what matters in today's design: determinism, privacy and offline use.

The answer has three parts. Code, not the model, builds the list of things the learner may study today. The model only ranks that list and explains its picks, and a validator checks every pick. Nothing ships until a replay of real histories shows the model beats both the five-box schedule and a cheap rule anyone could write in an afternoon.

This case follows the shape of [Four worked case studies](../08-system-design/12-case-studies.md), with the user numbers from [Approaching a system design](../08-system-design/01-approaching-a-design.md). Every number that does not cite a file is an **assumption**. Practice recommendation signals and cold start belong to [exercise 16](../07-practice/16-design-search-and-recommendations.md), and search by meaning to [AI case 3](03-semantic-search-over-practice-variants.md). This case is about one decision: which items go into today's session, and in what order.

## What Hoist does today

Spaced review is specified in SPEC 5.13 and built in `lib/progress/review.ts`.

- Completing a lesson adds its quiz questions and predict-the-output exercises to the learner's deck (`addCardsForLesson`). A new card starts in box 1, due tomorrow.
- `BOX_INTERVALS` is `[1, 3, 7, 14, 30]` days. `scheduleAnswer` moves a card up one box on a correct answer (box 5 stays in box 5) and back to box 1 on a wrong one.
- `selectDue` returns cards due today or earlier, most overdue first, ties broken by card id. `DEFAULT_SESSION_SIZE` is 15.
- Each answer records a `review` completion with the id `<cardId>@<day>`, worth 2 XP (`XP.reviewCard` in `lib/progress/xp.ts`), which also counts the day toward the streak.

The `ReviewCard` type in `lib/progress/types.ts` holds `cardId`, `lessonId`, `kind` (quiz or predict), `box`, `dueOn`, `lastResult` and `lastReviewedAt`. A `Completion` holds `itemType`, `itemId`, `xp`, `solutionRevealed` and `completedAt`; practice variants are `challenge` completions whose id parses with `parsePracticeId` (`lib/practice/selection.ts`, used by `components/practice/PracticeBank.tsx`). `components/review/ReviewSession.tsx` asks `getDueCards` for 30 cards, drops any whose content no longer exists, and shows the first 15.

The Studio has its own scheduler. `buildStudyPlan` in `lib/studio/planner.ts` takes a focus (`mixed`, `new`, `review` or `bookmarked`) and orders concepts by `fnv1a` of a seed and the concept id (`lib/studio/shuffle.ts`), so the same seed gives the same plan. `reviewSchedule` in `lib/studio/review.ts` uses the same five intervals, and its doc comment calls it "A transparent practice schedule, not a claim to measure memory or mastery." In `lib/practice/selection.ts`, `dailyPracticeId` is a hash of the date, and generation "never reads the clock or uses randomness".

So the baseline is strong in three ways. It is **deterministic**: the same store on the same day gives the same session. It is **local**: it runs on the device from IndexedDB, for guests and signed-in learners alike. It is **honest**: it claims to be a schedule, nothing more.

One more fact shapes the design. Hoist keeps no log of answers. A `review` completion records that a card was answered on a day, not whether the answer was right, and the card keeps only its latest `lastResult` and box. The Studio does keep each attempt with its outcome (`StudioAttempt` in `lib/studio/types.ts`), but only in local storage under `hoist:studio:v1` (`lib/studio/data.ts`). An offline evaluation needs a log that does not exist yet, so building it is the first task.

## Requirements and non-goals

### Requirements

- **A daily plan.** Up to 15 items, each with a one-line reason, such as "You missed this on Tuesday". Items are due review cards and, where useful, related practice families.
- **Deterministic per day.** The same store on the same day gives the same plan, as `selectDue` and `buildStudyPlan` do today. Reloading does not reshuffle the session.
- **Offline.** With no network, the learner gets today's last plan, or the five-box schedule if there is none.
- **No change to the record.** Answers still go through `answerCard` and `scheduleAnswer`. The plan chooses which due cards to show; it does not move boxes or due days.
- **Checkable reasons.** Every reason must be true of the learner's data, and code must check it.

### Non-goals

- Claiming to measure mastery or memory. Hoist's own code refuses that claim.
- Changing XP, streak or freeze rules. A review answer stays worth 2 XP whichever scheduler chose it.
- Showing cards before they are due, which would change the box schedule.
- Replacing practice recommendations or search ([exercise 16](../07-practice/16-design-search-and-recommendations.md) and [AI case 3](03-semantic-search-over-practice-variants.md)).

## Estimates

Counting the lesson files under `content/tracks/` gives 91 lessons with about 455 quiz questions and 93 predict exercises: at most about 548 cards per learner, roughly 6 per lesson.

| Input | Value | Source |
|---|---|---|
| Daily learners | 100,000 | Assumption from chapter 1 |
| Learners who open review with at least one due card | 40% | Assumption |
| Deck size: 0 to 20 / 20 to 100 / 100 to 300 / 300 to 548 cards | 50% / 30% / 15% / 5% of learners | Assumption |
| Answers per card over its life | 8 | Assumption |
| Plans with more than 15 candidates | 60% | Assumption; with 15 or fewer there is nothing to choose |

```text
Mean deck:          0.50 × 10 + 0.30 × 60 + 0.15 × 200 + 0.05 × 420  ≈ 74 cards
Plans a day:        100,000 × 0.40                                     = 40,000
Model calls a day:  40,000 × 0.60 (only when there is a choice)        = 24,000
Average rate:       24,000 ÷ 86,400 s ≈ 0.28 a second; peak × 3       ≈ 0.8 a second
```

The rate is tiny; the questions are size, cost and privacy.

**Raw history versus a feature summary.** Suppose you sent a heavy learner's raw answer log to a model.

```text
Heavy learner:     500 cards × 8 answers                          = 4,000 answer events
One event:         "functions/callbacks/q3,2026-10-02,wrong"     ≈ 15 tokens
Raw review log:    4,000 × 15                                     ≈ 60,000 tokens
Studio attempts:   up to MAX_ATTEMPTS = 30,000 rows × 15          ≈ 450,000 tokens
```

A **feature summary** is a short description with a fixed shape, computed from the log: for each lesson, the number of cards, how many are due, how many were missed recently, and the days since the learner last saw it.

```text
One lesson line:   "functions/callbacks due=3 missed7d=2 gap=9 boxes=1,1,2,4,5,5" ≈ 30 tokens
Heavy learner:     91 lessons × 30                                ≈ 2,700 tokens
Typical learner:   15 lessons × 30                                ≈ 450 tokens
Candidate list:    40 items × 25 tokens                           ≈ 1,000 tokens
Instructions:                                                     ≈ 800 tokens
Typical prompt:    450 + 1,000 + 800 ≈ 2,250                      → call it 2,500 tokens
Heavy prompt:      2,700 + 1,000 + 800                            ≈ 4,500 tokens
```

For the heavy learner, the whole prompt (4,500 tokens) is about 13 times smaller than the raw review log alone, and it reveals far less: no timestamps, no order of answers, nothing from the Studio.

**Cost per plan.** Prices come from the claude-api reference as cached on 6 October 2026, and they change, so check them before quoting. Claude Haiku 5.5 (`claude-haiku-5-5`) costs $0.10 per million input tokens and $0.50 per million output tokens for prompts up to 100,000 tokens; Claude Sonnet 5.5 (`claude-sonnet-5-5`) costs $2 and $10. The output is 15 ids with reason codes, about 300 tokens, plus the model's thinking, which is billed as output: assume 1,000 output tokens at low effort.

```text
Haiku 5.5:   2,500 × $0.10/1M + 1,000 × $0.50/1M = $0.00025 + $0.0005 = $0.00075 a plan
             × 24,000 a day ≈ $18 a day ≈ $540 a month
Sonnet 5.5:  2,500 × $2/1M + 1,000 × $10/1M     = $0.005 + $0.01     = $0.015 a plan
             × 24,000 a day ≈ $360 a day ≈ $10,800 a month
Five boxes:  a filter and a sort over at most 548 cards on the device = $0
```

**On-device work.** A heavy learner has about 548 cards and perhaps 5,000 completion rows. Reading them from IndexedDB takes 20 to 50 ms on a mid-range laptop (assumption; measure it). Aggregating 5,000 rows at about a microsecond each is 5 ms, and hashing 10 KB with SHA-256 is under a millisecond. Once a day, that is nothing.

## High-level design

```text
IndexedDB store (review cards, completions, and the new answer log)
      │
      ▼
feature summary            per lesson and concept: cards, due, missed in 7 days,
(pure, on device)          days since last seen, spread of boxes
      │
      ▼
candidate generator        due cards from selectDue (up to 30), plus up to 10
(deterministic)            practice families that share concepts with missed lessons
      │
      ├── 15 or fewer candidates ──▶ plan = all candidates in five-box order (no model)
      ▼
model ranker               input: summary + candidate list
(structured output)        output: up to 15 candidate ids, a reason code for each
      │
      ▼
validator                  ids exist in the candidate list, no duplicates, at most 15,
                           every reason code true of the features  ── fail ──┐
      │                                                                     │
      ▼                                                                     ▼
plan cache for the day ◀─────────────────────────────── five-box schedule (fallback)
(key: day + input hash)
      │
      ▼
/review UI: shows items and reasons; answers go through answerCard as today
```

1. The **feature summary** is a pure function of the store and the day, like `computeStreak` in `lib/progress/streaks.ts`.
2. The **candidate generator** is ordinary code. It uses `selectDue`, `lessonOfCard`, and the `concepts` field that both lessons and practice families carry (`content/tracks/*/lessons/*/lesson.ts` and `lib/practice/metadata.ts`). The model cannot add an item that is not on this list.
3. The **ranker** returns ids and reason codes, never free text shown as fact. It uses **structured output**: the request carries a schema, and the reply must be JSON that fits it.
4. The **validator** rejects anything that is not exactly a subset of the candidates, and any reason the features do not support.
5. The first valid plan of the day is cached and reused all day.

If any step fails, the learner gets `selectDue(cards, today, 15)`, exactly what they get today.

*Illustrative sketch of the candidate generator. `selectDue` and `lessonOfCard` are the real functions; the types and the practice lookup are simplified.*

```ts
import { selectDue, lessonOfCard, type ReviewCard } from "@/lib/progress/review";

type Candidate =
  | { kind: "card"; id: string; lessonId: string; dueOn: string; lastResult?: "correct" | "wrong" }
  | { kind: "practice"; id: string; familyId: string; sharedConcepts: string[] };

export function buildCandidates(
  cards: readonly ReviewCard[],
  today: string,
  conceptsOfLesson: (lessonId: string) => string[],
  familiesSharing: (concepts: string[], limit: number) => { id: string; concepts: string[] }[],
): Candidate[] {
  const due = selectDue(cards, today, 30);
  const missedLessons = new Set(
    due.filter((c) => c.lastResult === "wrong").map((c) => lessonOfCard(c.cardId)),
  );
  const concepts = [...new Set([...missedLessons].flatMap(conceptsOfLesson))].sort();
  const practice = familiesSharing(concepts, 10).map((f) => ({
    kind: "practice" as const,
    id: `family:${f.id}`,
    familyId: f.id,
    sharedConcepts: f.concepts.filter((c) => concepts.includes(c)),
  }));
  const dueCards = due.map((c) => ({
    kind: "card" as const,
    id: c.cardId,
    lessonId: c.lessonId,
    dueOn: c.dueOn,
    lastResult: c.lastResult,
  }));
  return [...dueCards, ...practice];
}
```

The list order is fixed, so the same store and day give the same candidates, which matters because they are part of the cache key.

## Data model

### The plan record

| Field | Example | Why |
|---|---|---|
| `day` | `2026-10-16` | The learner's local day, from `localDay()` in `lib/progress/local.ts` |
| `source` | `model`, `rules` or `fallback` | Which path produced the plan: `rules` when no model was needed (15 or fewer candidates, or no opt-in), `fallback` when the model path failed or was too slow; evaluation and guardrails split by it |
| `modelId` | `claude-haiku-5-5` | A pinned model id |
| `promptVersion` | `review-ranker-v3` | Changes whenever the instructions or the schema change |
| `inputHash` | SHA-256 in hex | A hash of everything that decided the plan (deep dive 2) |
| `candidateIds` | 40 ids, in generator order | So the plan can be checked and replayed |
| `chosenIds` | up to 15 ids, in display order | What the learner saw |
| `reasons` | `[{ id, code: "missed-recently" }]` | Reason codes, not sentences; the UI writes the sentence |
| `createdAt` | milliseconds | For debugging; not part of the key |

The plan lives in IndexedDB beside the store. Keep the last 14 records (about 3 KB each); they are what a learner donates for evaluation, if they choose to.

### The answer log

Add one record per review answer: card id, day, correct or wrong, and the plan's `source` and `inputHash`. Without it deep dive 3 cannot happen, so it ships first, months before any model.

### What syncs

Nothing new needs a merge rule. `lib/progress/sync.ts` sends one state-based event per local change, and `lib/progress/merge.ts` merges copies with commutative, associative and idempotent rules; review cards merge by "the copy answered most recently wins" (`mergeReviewCard`). A plan is **derived data**, computed from data that already syncs plus a model call, so it never needs merging: you can always compute it again.

A second device on the same day builds its own plan from its own copy of the store. If the stores are equal, the inputs hash the same and the server returns the plan it already has (deep dive 2). If they differ, each plan is valid for its own data, and the answers merge as they do today.

The answer log is a record, not derived data, so if it ever syncs it needs a merge rule. A union keyed by card id and day is enough, because Hoist records at most one answer per card per day (the completion id `<cardId>@<day>` is unique).

## Deep dive 1: where the model runs and what leaves the device

The privacy page (`app/privacy/page.tsx`) says a guest's progress and review cards stay in the browser, and "None of it is sent to Hoist." It also promises "No selling or sharing of your data." A model design must fit those sentences or change them in public.

| | On-device ranker | Server call with a feature summary | Server call with raw history |
|---|---|---|---|
| What leaves the device | Nothing | About 2,500 tokens of counts per lesson and candidate ids | Up to 60,000 tokens of dated answers |
| Who sees it | Nobody | Hoist's server and a model provider | Hoist's server and a model provider |
| Works offline | Yes | Only with a cached plan | Only with a cached plan |
| Guests | Yes | Only with a new, explicit opt-in | Only with a new, explicit opt-in |
| Cost per plan | $0, plus a model download | About $0.00075 on Haiku 5.5 | About $0.006 of input alone on Haiku 5.5 |
| Quality | Limited by what fits on a laptop or phone | A strong general model | The same model, with more noise in the prompt |
| Privacy page change | None for the ranking itself | A new section: what is sent, to whom, how long it is kept | The same, and harder to justify |

Raw history loses on every row, so the choice is between the first two.

An **on-device ranker** keeps every promise as written, but a language model small enough for a browser is a download of tens to hundreds of megabytes (assumption), and its judgement is weaker. The Evolution section returns to a better on-device option.

A **server call with a feature summary** needs a new paragraph on the privacy page, and for a guest it breaks "None of it is sent to Hoist". The paragraph would say: when personalised review is on, a summary of your review history (counts per lesson, recent misses, days since you last saw each lesson, and the ids of today's due cards) is sent to Hoist's server and to the model provider Hoist uses, only to choose today's items, and is kept only as long as the provider's terms state. [Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md) covers retention and processor agreements.

For Hoist, choose the server call for signed-in learners who opt in, behind a flag, sending the summary only. Everyone else keeps the five-box schedule. We give up personalisation for guests, because the guest promise is one of the clearest sentences Hoist makes, and a review scheduler is not worth breaking it.

## Deep dive 2: determinism with a non-deterministic model

A language model does not promise the same output for the same input. On the newest Claude models, Claude Haiku 5.5 among them, sampling settings such as `temperature` are removed or fixed, and a request that sets a non-default value is rejected (claude-api reference, cached 6 October 2026). Turning the randomness down is not an option, and it never guaranteed identical output anyway. Determinism has to come from the system.

The rule is: **decide once per learner per day, cache the decision, and key it on a hash of the inputs.**

The **input hash** is a SHA-256 digest of a canonical JSON string (keys sorted, no whitespace) of everything that decides the plan: the day, the feature summary, the candidate ids in generator order, the model id and the prompt version. Use `crypto.subtle.digest("SHA-256", …)`, which browsers and Node both provide. Do not reuse `fnv1a` here. It is a fine seed for a shuffle, but it has only 32 bits, and a cache key shared across learners needs more.

```text
Server cache entries a day:     24,000
32-bit key space:               2^32 ≈ 4.3 × 10^9
Chance of at least one clash:   ≈ n² ÷ (2 × space) = (2.4 × 10^4)² ÷ (8.6 × 10^9)
                                = 5.8 × 10^8 ÷ 8.6 × 10^9 ≈ 7% a day
With SHA-256 (2^256 keys):      effectively zero
```

A 7% daily chance of serving one learner another learner's plan is not acceptable, even though the validator would reject most of them. Put the user id in the key as well.

How the cache behaves:

1. On the first visit of the day, the device looks for `plan:<day>` in IndexedDB. If one exists, it is used, whatever the current hash is. The first decision of the day sticks.
2. If none exists, and the learner has opted in and has more than 15 candidates, the device sends the summary and candidates to Hoist's server. The server checks its cache by user id and input hash, and calls the model only on a miss, so a retry or a second device with an identical store gets the same plan without a second call.
3. The result is validated on the server and again on the device, then stored as `plan:<day>`.
4. Later answers change the store but not the plan. Answered items show as done; items no longer due (perhaps after a merge from another device) are dropped, and the gap is filled from the five-box order. The model is not called again that day.

Latency decides when to ask. A model call takes a few seconds (assumption; measure it), so start the request when the dashboard loads, since it already reads the deck for `getDueCount`. If the plan is not ready within two seconds of opening `/review`, use the five-box order and store it as today's plan with `source: "fallback"`. Never swap plans in the middle of a session.

## Deep dive 3: offline evaluation

An **offline evaluation** scores a new policy on data already collected, without showing it to any learner. A **policy** is any function from a learner's store and a day to a plan. The evaluation **replays** logged histories: for each learner-day, rebuild the store as it was that morning, ask each policy for a plan, and score the plans against what the log says happened next.

### The metric

Pick one primary metric, and write it down before you look at any results.

A **lapse** is a review answer that was wrong. **Lapse recall at 7 days** is: of today's candidates that the learner got wrong at any point in the next 7 days of the log, the share that the policy put in today's plan. Counting only today's candidates keeps the metric fair, because no policy can pick a card that is not due yet. A card the learner is about to get wrong is the card most worth reviewing now.

Report one secondary number beside it, and do not optimise it: **share correct on chosen items**, the share of a policy's picks with a known outcome that were answered correctly. A policy that picks easy cards scores a high share correct and a low lapse recall, so this number exposes it. Set a floor, such as 60%, so sessions never feel like failure.

### Why the log is biased

The log was produced by the five-box schedule, and learners only answered what it showed them. On a day with 22 cards due, it showed the 15 most overdue; the other 7 have no outcome that day, and some had none within the week. This is **logging policy bias**: the data reflects the policy that collected it. It pushes both ways.

- A card the baseline never showed in the window counts as "not a lapse". A model that picks it gets no credit, even if the learner would have got it wrong. The model looks worse than it is.
- A card the baseline put off was answered later, after more forgetting, so it was more likely to be wrong. A model that picks it today is credited with a lapse that might not have happened today. The model looks better than it is.

Two simple ways to limit the bias:

1. **Evaluate on overlap.** Score only the learner-days on which every candidate has a known outcome within 7 days. On those days no policy can pick an item whose outcome is unknown. You lose data, but what remains is fairer.
2. **Collect better data later.** In the online test, for a small share of plans, fill one slot with a candidate chosen uniformly at random, and record the chance it had of being chosen, its **propensity**. Weighting each outcome from that slot by one over its propensity gives an unbiased estimate of how any other policy would have scored, because every candidate had some chance of being shown. This is **randomised exploration**: giving up a little relevance in one slot buys honest data.

### A worked example

Suppose 300 learners donate 14 days of plan records and answer logs, which gives 2,000 learner-days with more than 15 candidates (assumption). Three policies are replayed: the five-box schedule; a **cheap rule** (due cards whose `lastResult` is wrong first, then most overdue, ties by id); and the model.

| Slice | Policy | Lapses caught / lapses | Lapse recall | Share correct on picks |
|---|---|---|---|---|
| All 2,000 days | Five boxes | 3,300 / 6,000 | 55% | 71% |
| All 2,000 days | Cheap rule | 3,540 / 6,000 | 59% | 67% |
| All 2,000 days | Model | 3,780 / 6,000 | 63% | 66% |
| Overlap, 1,100 days | Five boxes | 1,736 / 3,100 | 56% | 72% |
| Overlap, 1,100 days | Cheap rule | 1,829 / 3,100 | 59% | 68% |
| Overlap, 1,100 days | Model | 1,891 / 3,100 | 61% | 67% |

Reading the table in order:

- On all days the model gains 8 points over the five-box schedule; on overlap, 5. The all-days number mixes the real effect with both biases. The overlap number is the one to trust, though it still carries some of the second bias, so treat small gains with suspicion.
- The cheap rule gets most of the way: 3 points over the baseline on overlap, at no cost. Against the cheap rule, the model gains 2 points.
- Is 2 points real? The standard error of a proportion near 0.6 over 3,100 lapses is √(0.6 × 0.4 ÷ 3,100) ≈ 0.9 points. Both policies are scored on the same lapses and pick many of the same cards, so the error of the difference depends on how often they disagree; assume about 1 point: a 95% interval of roughly 2 ± 2 points, which includes zero. Resample by learner, not by answer, because one learner's answers are not independent. [AI case 6](06-evaluation-platform.md) covers the statistics for gates.
- Share correct falls from 72% to 67% as the model picks harder cards, which is expected and stays above the floor.

The honest conclusion: ship the cheap rule now, and do not test the model online yet. The rule captures the obvious signal, recent misses, that the model was mostly using. Revisit the model when the log is larger and the interval narrower.

## Deep dive 4: going online safely

If a later replay shows a clear gain over the cheap rule, run an online test behind an **experiment flag** ([Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)) with an owner, an end date and a kill switch. Bucket by a hash of the user id so each learner stays in one arm, as [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) requires. Only opted-in, signed-in learners are eligible: 5% of them first, then 20%.

The primary online metric should measure learning, not activity: **delayed accuracy**, the share correct on review answers given 7 or more days after the card was last seen. To detect a 2-point change from 70%:

```text
Answers per arm  ≈ 16 × p × (1 − p) ÷ δ²  = 16 × 0.7 × 0.3 ÷ 0.02²  = 3.36 ÷ 0.0004 = 8,400
Delayed answers per learner in 4 weeks ≈ 20 (assumption)  →  at least 420 learners per arm
Answers from one learner are correlated, so plan for about 2,000 learners per arm
```

**Guardrail metrics** are numbers that must not get worse, whatever happens to the primary metric:

- **Streak breaks:** the share of learners whose `computeStreak` result drops to zero during the test.
- **Session abandonment:** sessions that reach the `active` phase in `components/review/session.ts` but never reach `summary`.
- **Backlog growth:** cards overdue by more than 7 days. A model that keeps skipping the same cards grows this.
- **Fallback and rejection rates:** the share of eligible plans whose `source` is `fallback`, and the share of model outputs the validator rejected.

A **stop rule** is written before the test starts and applied without debate. For example: flip the kill switch if abandonment in the model arm rises by more than 3 points for two days running, if the validator rejects more than 1% of outputs on any day, or if the fallback rate passes 10%. Flipping it loses nothing: plans are derived data, so every learner gets the five-box schedule on the next page load. [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) covers running many such tests.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| The model favours easy items | High share correct, pleasant sessions, lower lapse recall | Lapse recall is the gate, not share correct; the replay suite fails the release if lapse recall drops |
| Confident but wrong reasons | "You missed this twice this week" on a card missed once | The model returns reason codes, not sentences; the validator checks each code against the features (`missed-recently` needs `lastResult === "wrong"`); the UI writes the sentence from the code and the data |
| A model update changes every plan | Every learner's session reshuffles overnight; old replay scores no longer apply | Pin the model id; the id and the prompt version are in the input hash and the plan record; a new model goes through the replay suite first, then a new flag |
| Empty store | No candidates | No model call; the page shows today's empty state, as it does now |
| Corrupt store or summary | The generator throws, or the summary fails its schema | Catch it, log it, use `selectDue`; never send a half-built summary |
| Output fails validation | Unknown id, a duplicate, more than 15 items, a missing reason | Reject the whole plan, use the five-box order, count the rejection |
| Provider down or slow | No plan within two seconds | Five-box order, stored as today's plan; the learner sees what they see today |
| Cold start for guests | No history and no opt-in | Five-box schedule; [exercise 16](../07-practice/16-design-search-and-recommendations.md) covers what to suggest with no history |

[Designing products around uncertainty](../10-ai-engineering/15-designing-products-around-uncertainty.md) explains why people read a confident sentence from a model as fact. Here the fix is in the structure: the model never writes text the learner sees, only reason codes, which the app turns into sentences from the learner's own data.

## Evaluation and guardrails

The replay suite becomes a dataset in the [evaluation platform](06-evaluation-platform.md) from AI case 6: donated learner-days, frozen and versioned, with the three policies as configurations. It runs on every change to the prompt, schema, model id or candidate generator, and blocks the release when lapse recall on overlap falls below the cheap rule's or share correct falls below the floor.

Exact checks run on every output, in production as well as in the suite:

- Every chosen id is in `candidateIds`. Anything else is a rejection, not a warning.
- No duplicates, at most 15 items, and every item has a reason code from the allowed set.
- Each reason code is true of the features.
- A practice item appears only when the plan also holds a card from a lesson that shares its concepts.

[Evals](../10-ai-engineering/08-evals.md) explains why exact graders come before model graders, and [Structured outputs and tool use](../10-ai-engineering/03-structured-outputs-and-tool-use.md) explains why a schema helps but does not replace a validator.

*Illustrative sketch of the model call and the validator. The SDK calls (`messages.parse`, `zodOutputFormat` and `output_config`) follow the claude-api reference; `renderPrompt` and the reason checker are placeholders.*

```ts
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const REASONS = ["missed-recently", "most-overdue", "long-gap", "related-practice"] as const;
type Reason = (typeof REASONS)[number];
const PlanSchema = z.object({
  items: z.array(z.object({ id: z.string(), reason: z.enum(REASONS) })),
});

const client = new Anthropic(); // credentials come from the environment, never from code

export async function rankWithModel(summary: string, candidates: { id: string }[]) {
  const response = await client.messages.parse({
    model: "claude-haiku-5-5",
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(PlanSchema) },
    messages: [{ role: "user", content: renderPrompt(summary, candidates) }],
  });
  return response.parsed_output; // null when parsing failed
}

export function validatePlan(
  plan: z.infer<typeof PlanSchema> | null,
  candidates: { id: string }[],
  reasonHolds: (id: string, reason: Reason) => boolean,
): string[] | null {
  if (!plan || plan.items.length === 0 || plan.items.length > 15) return null;
  const allowed = new Set(candidates.map((c) => c.id));
  const seen = new Set<string>();
  for (const { id, reason } of plan.items) {
    if (!allowed.has(id) || seen.has(id) || !reasonHolds(id, reason)) return null;
    seen.add(id);
  }
  return plan.items.map((item) => item.id);
}
```

Why not list the candidate ids in the schema as an `enum`? The claude-api reference notes that each new schema has a one-time compilation cost and is then cached for 24 hours, so a per-learner `enum` makes every request a new schema. A fixed schema plus your own validator is cheaper, and you need the validator anyway.

## Cost

| Option | Per plan | Per month at 24,000 calls a day | What it buys, in the example |
|---|---|---|---|
| Five-box schedule | $0 | $0 | Today's behaviour |
| Cheap rule (misses first) | $0 | $0 | +3 points of lapse recall on overlap |
| Haiku 5.5 ranker | about $0.00075 | about $540 | +2 more points; the interval includes zero |
| Sonnet 5.5 ranker | about $0.015 | about $10,800 | Unknown until replayed |
| Haiku 5.5 through the Batch API | about $0.00038 | about $270 | The same as Haiku, computed overnight for tomorrow |

Prices are from the claude-api reference, cached 6 October 2026, where the Batch API discount is 50% on every token. A nightly batch suits a plan that covers a whole day, but only for signed-in learners whose state is on the server, and the plan is built on the previous evening's state.

The engineering (answer log, donation flow, privacy change, replay suite, experiment) costs more than the tokens. [Cost and latency engineering](../10-ai-engineering/10-cost-and-latency-engineering.md) and [The economics and ethics of AI features](../10-ai-engineering/20-economics-and-ethics-of-ai-features.md) cover how to weigh those. State the bar before you build. The model must beat the cheap rule by at least 3 points of lapse recall on the overlap slice, with the lower end of the interval above 1 point, and then show a delayed-accuracy gain online with no guardrail worse. A ranker that cannot clear that bar is $540 a month and a privacy paragraph spent on nothing.

## What we would build first

1. The answer log on the device, with a "donate my last 14 days" button that sends plan records and answers once, with consent, and nothing else.
2. The replay harness, with the five-box schedule and the cheap rule as its first two policies.
3. The cheap rule, if it wins on overlap, shipped behind a release flag. It keeps every promise: deterministic, local and free.
4. Only then, the model ranker behind an experiment flag, for signed-in learners who opt in.

The trade-off: we chose to build the log and the replay before any model, giving up a quick demo, because without them nobody can tell a better schedule from a different one.

## Evolution

The most promising model here may not be a language model at all. A small **learned scorer**, such as a logistic regression that predicts the chance a card will be answered wrong from its box, days overdue and recent misses, trains offline on donated logs. It ships to the device as a few kilobytes of weights, runs deterministically, costs nothing per plan and needs no privacy change. The language model's remaining advantage would be the reasons and the mix with practice. [Choosing between prompting, retrieval and fine-tuning](../10-ai-engineering/11-prompting-retrieval-or-fine-tuning.md) and [Fine-tuning and distillation for app teams](../10-ai-engineering/12-fine-tuning-and-distillation-basics.md) cover that choice. If a language-model ranker ships first, its validated plans and their outcomes become training data for the scorer. [The recommendation system case](../09-system-design-case-studies/20-recommendation-system.md) shows the same shape, candidates first and ranking second, at much larger scale.

## Interviewer probes

**"How do you know it helps learning and not only engagement?"** A scheduler that serves easy cards raises sessions and minutes. The online metric is delayed accuracy and the offline gate is lapse recall, both chosen so that easy picks score worse. Even then the claim stays narrow: better recall of Hoist's review cards, not mastery, the line `lib/studio/review.ts` already draws.

**"Why not train your own model?"** It might be the better answer; see Evolution. The blocker today is data, not modelling: Hoist has no answer log yet.

**"What does a learner see when the model is down?"** Exactly what they see today: the 15 most overdue cards from `selectDue`. The plan for the day is stored with `source: "fallback"`, the fallback rate rises on a dashboard, and nothing about XP or streaks changes.

**"What about a provider's model update?"** Pin the model id and treat a new model as a new feature: replay suite, then flag. [Shadow-deploy a new model version](../07-practice/36-shadow-deploy-a-new-model-version.md) practises that step.

## Key takeaways

- Keep the choice of what may be studied in deterministic code, and give the model only the ranking; a validator then rejects any id that is not a real candidate.
- Determinism comes from the system, not the model: decide once per learner per day, cache the plan, and key the cache on a wide hash of every input.
- Send a feature summary, not raw history. It is far smaller and reveals much less, but it still changes the privacy page, so guests stay on the rules unless they opt in.
- Logged data is biased by the policy that produced it. Evaluate on the overlap slice, compare against a cheap rule as well as the baseline, and add randomised exploration once you go online.
- Write the metric, the gate, the guardrails and the stop rule before you see results, and be ready to conclude that the cheap rule is the thing to ship.

## Try it

Write the cheap rule as a pure function next to `selectDue`: due cards with `lastResult === "wrong"` first, then most overdue, ties by card id, at most 15. In a scratch test, build a fake log for 20 learners over 14 days, moving boxes with `scheduleAnswer` and drawing wrong answers from a fixed seed. Compute lapse recall at 7 days for `selectDue` and for your rule, on all days and on the overlap slice. Finish with three sentences: how big the gap is on each slice, why the two slices differ, and what result would make you stop and not test a model at all. Allow about an hour.

## Senior signals

- They name what the existing rules already do well (determinism, offline use, privacy and honesty) before proposing a model, and they bring the model in as a ranker that can only reorder a list that code built.
- They notice that the data needed to evaluate the idea does not exist yet, and they make collecting it, with consent, the first milestone.
- They put a cheap rule in every comparison, and they are willing to ship the rule instead of the model when the numbers say so.

---

Next: [Practice set](../07-practice/README.md)
