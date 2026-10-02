# Career ladders and how to use them

> **Reading time:** 12 minutes
> **Prerequisites:** [Ownership and judgment](05-ownership-and-judgment.md)
> **Summary:** Use your organization's career ladder as a map for growth, collect evidence of your work as you go, and treat promotion as recognition of what you already do rather than a list of boxes to tick.

At some point you will be handed a document that describes what engineers at each level are expected to do. It may be called a career ladder, a leveling guide, a career framework or a competency matrix. Many engineers read it once, find it vague, and ignore it until promotion season. Then they scramble to remember what they did nine months ago.

Used well, a ladder is one of the most practical tools for your growth. It tells you what the organization values, gives you a shared language with your manager, and helps you decide where to spend your effort. This handbook has its own simplified version: the skills matrix in the [handbook README](../README.md). This chapter explains how to read any ladder, how to gather evidence against it and how to avoid the traps.

## What ladders are for

A career ladder exists to solve a few problems at once:

- **Shared expectations.** Without one, "senior" means whatever each manager thinks it means. With one, two managers can compare notes and an engineer can see what is expected.
- **Fairness.** Promotion and pay decisions are more consistent when they are made against written criteria rather than impressions. No ladder removes bias completely, but it gives people something concrete to point at.
- **Growth direction.** It shows you what the next level looks like, so you can work toward it on purpose.
- **Conversation structure.** It gives you and your manager a common reference for one-on-ones and reviews.

A ladder is not a job description, a to-do list or a contract. It describes patterns of behavior and impact, usually in deliberately general terms, because it must apply across many teams and projects.

## Typical dimensions

Ladders differ in wording, but most cover a similar set of dimensions. In general terms:

| Dimension | What it usually covers | What growth looks like |
|---|---|---|
| **Technical skill** | Code quality, design, debugging, testing, knowledge of the systems | From writing correct code with guidance, to designing systems others build on |
| **Delivery** | Breaking down work, estimating, shipping, handling risk | From finishing well-defined tasks, to delivering multi-month outcomes with ambiguous requirements |
| **Collaboration** | Communication, code review, working across roles | From clear pull requests, to aligning several teams on a shared approach |
| **Leadership** | Mentoring, setting direction, influence | From helping a peer, to raising the standards and skills of a whole group |
| **Impact** | How much the work matters to users and the business | From contributing to a feature, to shaping what the team builds and why |

Notice that each dimension grows mostly in **scope** and **independence**, the same qualities described in [Ownership and judgment](05-ownership-and-judgment.md). The technical work at a senior level is not simply harder code. It is code whose consequences reach further, done with less direction.

## How to read a ladder

Ladder text is often abstract: "Designs solutions to complex, ambiguous problems." To make it useful, translate it into concrete examples from your own work.

1. **Read your current level and the next one side by side.** Focus on the differences, not the shared text. The words that change between levels ("contributes to" becoming "leads," "team" becoming "multiple teams," "with guidance" disappearing) tell you what growth means here.
2. **For each difference, write one example of what it would look like on your project.** On Hoist, "designs solutions to complex, ambiguous problems" might mean: noticing that the spec is silent on how review cards merge, proposing a rule, getting it reviewed, recording it and testing it.
3. **Ask your manager to check your translations.** "When the ladder says 'influences beyond the team,' would leading the shared lint rule proposal count?" Their answer tells you how the ladder is actually applied, which can differ from how it reads.
4. **Ask a peer at the next level** what they did that they think demonstrated it. Concrete stories are more useful than definitions.

Do this once in depth, then revisit when you change projects or levels.

## Collecting evidence

The single most useful habit for career growth is writing down what you did, while you still remember it. People call this a brag document, a work log or an accomplishments file. The name matters less than the practice.

### The practice

Keep one running document. Once a week, spend ten minutes adding entries. For each meaningful piece of work, note:

- **What you did,** in one or two sentences.
- **Why it mattered:** the outcome, not the activity.
- **Evidence:** links to the pull request, design doc, ADR, status update or message where someone acknowledged it.
- **Who else was involved.** Credit others; it is accurate and it shows collaboration.
- **Which ladder dimension it relates to,** if one is obvious.

The [weekly self-review template](../templates/weekly-self-review.md) gives a structure that makes this a habit rather than a chore.

### What a good entry looks like

A weak entry:

> Worked on the runner. Fixed some security stuff.

A strong entry:

> **Console-mode isolation fix (milestone 2).** Found during threat modelling that learner code in the console worker could read guest progress in IndexedDB, because the worker shared the app origin. Wrote a failing Playwright test, proposed three options with costs, and drafted the change that creates the worker inside the opaque-origin sandboxed frame. Co-presented with Ben, who built the original worker. Turned a spec acceptance criterion (learner code cannot read storage) into an automated test.
> Evidence: design write-up, PR, test file. Dimensions: technical skill, collaboration, impact.

The strong entry would let someone who was not there understand the problem, your part in it, the outcome and who else helped. That is exactly what a promotion reviewer needs.

### Why it works

Memory is unreliable and biased toward recent events. Without notes, your self-review will overweight the last month and forget the hard problem you solved in the spring. Your manager's memory has the same problem, multiplied by every person they manage. A written log corrects both.

It also helps you see patterns. If six months of entries are all "finished assigned ticket," that is useful information about your scope. If none mention helping others, you know where to grow.

## Mapping your work to the next level

Once you have evidence and a translated ladder, compare them. A simple approach:

1. Make a table with the next level's expectations as rows.
2. For each row, list the evidence from your log that shows it.
3. Mark each row as "consistently," "sometimes" or "not yet."
4. Pick one or two "not yet" or "sometimes" rows to focus on next quarter. Discuss them with your manager and ask for work that gives you a chance to show them.

For example, if "mentors others" is "not yet," ask to onboard the next new teammate, and write the kind of first-change plan described in [Mentoring and pairing](03-mentoring-and-pairing.md). If "drives cross-team decisions" is "sometimes," volunteer to run the next design review, using [Running meetings and design reviews](04-meetings-and-design-reviews.md).

The [handbook README](../README.md) contains a skills matrix you can use in exactly this way, even if your organization has no formal ladder.

## Promotion is recognition, not reward

In most healthy organizations, promotion recognizes that you are **already operating at the next level**, consistently, over a period of time. It is not a prize for doing your current job well, and it is not a bet that you will grow into the role.

This has practical consequences:

- **You grow first, and the title follows.** If you wait for the title before taking on senior-level scope, you will wait a long time.
- **Consistency matters more than peaks.** One impressive project is a good sign. A pattern across several quarters is what reviewers look for.
- **Evidence matters.** "I think I am ready" is a feeling. A log of six months of work mapped against the next level is a case.

This can feel unfair: you are doing more than your title for a while. That is how most ladders work. The way to make it fair is to make your work visible and to have explicit conversations with your manager about the gap, so that the recognition follows reasonably soon.

## Getting feedback

You cannot see your own work the way others do. Seek feedback actively, rather than waiting for formal reviews.

- **Ask specific questions.** "What would make my design docs more useful to you?" gets a better answer than "any feedback?"
- **Ask people at different levels.** Peers see your collaboration. People you mentor see your teaching. People more senior see your judgment.
- **Ask about the next level.** "What is the one thing I would need to do more of to be operating at the next level?"
- **Receive it well.** Say thank you, ask a clarifying question if needed, and do not argue in the moment. Decide later what to act on. Then tell the person what you changed. People keep giving feedback to those who visibly use it.

Record the feedback you receive in your log. Patterns across several people are much more reliable than any single comment.

## IC and management tracks

Many organizations have two parallel tracks above a certain level:

- **The individual contributor (IC) track,** where growth means larger technical scope: designing systems, setting technical direction, solving the hardest problems, and multiplying other engineers through technical leadership.
- **The management track,** where growth means larger people scope: hiring, developing people, building teams, and aligning their work with the organization.

These are different jobs, not a hierarchy where management is the "real" promotion. Good organizations make the tracks equivalent in level and pay. A senior or staff engineer may have as much influence as a manager, through different means.

Some things to consider if you are choosing:

- Do you get more energy from solving technical problems or from helping people grow and work well together?
- Are you willing to write much less code? Most managers write little or none.
- Have you tried parts of the other role? Leading a project, mentoring and running design reviews give you a taste of management work without changing jobs.

Many people move between tracks more than once in a career. The choice is less permanent than it feels.

## Avoiding checkbox-chasing

The biggest trap with ladders is treating them as checklists. You notice the next level mentions "leads a design review," so you lead one, on a topic that did not need one. You notice "mentors others," so you schedule mentoring sessions without anything to teach.

Reviewers notice. Checkbox work tends to be shallow, disconnected from real needs and inconsistent over time. Worse, it pulls your attention away from the work that actually matters.

A better approach:

- **Start from the team's real problems.** What is slowing everyone down? What risk worries you? What would users notice?
- **Take on the ones that stretch you,** and let the ladder tell you which stretches are most valuable.
- **Do the work well,** and the evidence appears naturally.

The ladder is a map, not the territory. The territory is your team, its users and its problems.

## Key takeaways

- A career ladder gives you and your manager a shared language for expectations, fairness and growth direction; read it to understand what scope and independence mean at each level.
- Translate abstract ladder text into concrete examples from your own project, and check your translations with your manager and with someone at the next level.
- Keep a weekly work log with what you did, why it mattered, evidence links and who helped; it corrects for everyone's unreliable memory.
- Promotion usually recognizes that you already operate at the next level consistently, so grow into the scope first and make it visible.
- Seek specific feedback from people at several levels, treat IC and management as different jobs, and solve real problems rather than chasing checkboxes.

## Try it

Start a work log today using the [weekly self-review template](../templates/weekly-self-review.md). Fill in entries for the last four weeks from your pull requests, messages and calendar, using the strong-entry format in this chapter. Then take the skills matrix in the [handbook README](../README.md), or your organization's ladder, and build the mapping table: next-level expectations as rows, your evidence in one column, and "consistently," "sometimes" or "not yet" in another. Choose one "not yet" row and write down a real piece of work in the next month that would let you show it. Share the table with your manager in your next one-on-one.

## Senior signals

- They keep a current work log with evidence links and bring it to one-on-ones, so growth conversations are grounded in specific examples.
- They can describe, in concrete terms from their own project, what the next level looks like and which parts they already show consistently.
- They take on next-level work because the team needs it, not to fill a box, and they visibly act on feedback and tell the giver what changed.

---

Next: [Working with product and design](07-working-with-product-and-design.md)
