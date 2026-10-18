# Exercise 11: Cut a 12-step project to 6

> **Level:** 3 Advanced
> **Time:** 2 to 4 hours
> **Draws on:** [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md), [Working with product and design](../06-people/07-working-with-product-and-design.md)
> **Summary:** Scope a guided project down by half without losing its arc.

## Goal

Take a complete 12-step guided-project outline and produce a 6-step "short edition" that keeps the project's arc and sense of progress, with a written rationale for every cut. This is scoping practice: deciding what a thing is *for*, and protecting that while removing half of it.

## Background

Anyone can delete the second half of a plan, which usually keeps the setup and loses the payoff. Cutting well means finding the core, keeping what carries it, and being honest about what is lost.

Hoist's guided projects follow a fixed arc (section 5.6 of `SPEC.md`): welcome, what you will learn, what you are building, alternating concept and practice steps, what you learned, next steps. A full project has 12 to 20 steps and 6 to 14 tasks, and every task changes something visible. Concept steps have no tasks; practice steps hold 1 to 3.

**Be clear about the frame.** Six steps do not meet the spec's rules for a full project, and the content validator would reject it as one. Treat this as one of two real situations, and say which:

- **A short edition**: a 30 to 45 minute taster for a workshop or a "try a project" link. Note what shipping it would need (a new content kind, different validator counts).
- **A time-boxed scoping exercise**: the full project cannot be written in time, so you choose which 6 steps to write first, keeping a coherent smaller thing that can grow without rewriting.

## The full outline

**Dice race** is a track 2 (Decisions and loops) project the spec describes as "simulate a race with while and random rolls". This outline was written for this exercise. It uses the `hoist/grid` helper to show each racer as a colored cell on a row; `Math.random` is seeded during checks.

| # | Kind | Title | Summary | Tasks |
|---|---|---|---|---|
| 1 | intro | Welcome | Meet the race: two racers, one die, a 20-cell track. | 0 |
| 2 | intro | What you will learn | Random whole numbers, `while`, comparisons, `&&` and `\|\|`, `break`. | 0 |
| 3 | intro | What you are building | Run the finished race and watch two cells move to the finish. | 0 |
| 4 | concept | Rolling a die | `Math.random`, `Math.floor`, and turning a fraction into 1 to 6. | 0 |
| 5 | practice | Roll and show | Store a roll in a constant; color the cell at that position. | 2 |
| 6 | concept | Repeating with `while` | A loop runs while its condition holds; the condition must eventually change. | 0 |
| 7 | practice | One racer to the finish | Roll repeatedly until one racer reaches cell 20; count and log the turns. | 2 |
| 8 | concept | Deciding with comparisons | Comparing positions; combining conditions with `&&` and `\|\|`. | 0 |
| 9 | practice | Two racers take turns | Alternate racers each turn; stop when either finishes. | 2 |
| 10 | practice | House rules | A 6 earns another roll; a marked cell sends a racer back two. | 2 |
| 11 | recap | What you learned | Review the concepts with the finished race on screen. | 0 |
| 12 | recap | Next steps | Ideas: more racers, a longer track, best of three. | 0 |

That is 12 steps and 8 tasks, inside the spec's ranges.

## Constraints

- Exactly 6 steps.
- Keep the arc: welcome, what you will learn, what you are building, at least one concept step followed by practice, and a recap. You may merge two arc steps only if you name them and say why.
- Every remaining task changes something visible on the grid or in the console.
- Concept steps have no tasks; no practice step has more than 3.
- "What you are building" shows only what the short edition builds.
- No concept beyond what track 2 and earlier tracks teach.

## Steps

1. **Name the core** in one sentence: what can a learner do afterwards that they could not before?
2. **Map dependencies**: which earlier steps does each step need?
3. **Draft the 6 steps** in the table format above, writing out every task you keep, merge or rewrite.
4. **Walk it as a learner.** Does something change on screen after every task, with no long stretch where nothing does?
5. **Write the rationale.** For each cut or merged step: what it taught, where that teaching now lives (if anywhere), and what the learner loses. "Learners no longer practice `||`" is honest; "slightly less depth" is not.
6. **Write the shipping note**: the schema and validator changes a short edition needs, or the order for writing the remaining steps.
7. **Review with a non-engineer** (product, design, teaching, or a friend learning to code). Ask which version they would rather take in 40 minutes, and why. Record the answer.

## Acceptance criteria

- [ ] The document states the chosen frame and why.
- [ ] The short edition has exactly 6 steps, each with kind, title, summary and task count.
- [ ] The required arc elements are present, and any merged arc step is named and justified.
- [ ] Every remaining task is written out with the visible change it produces.
- [ ] "What you are building" matches the short edition's actual end result.
- [ ] Every cut or merged step has a rationale naming what the learner loses.
- [ ] A shipping note covers schema and validator impact or the order of remaining work.

## Stretch goals

- Produce a second 6-step version around a different core and compare which better serves your goal sentence.
- Write the short edition's overview pitch in Hoist's voice: second person, plain words, no hype.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Core identified | No stated goal | A goal sentence | The goal sentence visibly drove every keep and cut |
| Arc and visibility | Arc broken or invisible stretches | Arc kept, tasks visible | Natural rhythm, and the demo matches the result |
| Honesty about loss | Cuts presented as free | Losses listed | Losses specific, with cheap mitigations (a recap mention, an extension idea) |
| Framing | Ignores the spec's limits | Notes the limits | Explicit frame, with what shipping it would require |
| Stakeholder input | None | Asked someone | Asked a non-engineer and changed something because of it |

## Reflection questions

1. Which cut was hardest, and why?
2. Did naming the core change any decision?
3. How would you present this to a product manager who wanted all 12 steps by the same date? (See [Influence without authority](../06-people/02-influence-without-authority.md).)

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
