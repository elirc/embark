# Interviewing and hiring as an engineer

> **Reading time:** 17 minutes
> **Prerequisites:** [Mentoring and pairing](03-mentoring-and-pairing.md), [Career ladders and how to use them](06-career-ladders.md), [Approaching a system design](../08-system-design/01-approaching-a-design.md)
> **Summary:** Run fair, structured interviews that predict job performance, write feedback a hiring committee can use, and prepare for interviews yourself, including system design rounds.

An interview is a measurement. In about an hour you try to predict how someone will work for the next few years, using a tiny sample of their behavior in an unusual setting. That is hard, and much harder if you have not decided what you are measuring, if every interviewer asks something different, and if the notes say "seemed sharp" instead of what the candidate actually did.

This chapter treats interviewing as an engineering problem: decide what you are measuring, use the same instrument for every candidate, and record evidence, not impressions. Then it shows you how to prepare when you are the one being interviewed.

Mentoring is covered in [Mentoring and pairing](03-mentoring-and-pairing.md), and the system design method, including how a design interview differs from real design work, is in [Approaching a system design](../08-system-design/01-approaching-a-design.md). This chapter links to both rather than repeating them.

## What an interview loop is measuring

An **interview loop** is the full set of interviews one candidate goes through for one role, usually three to five sessions with different people. Each session is a **round**. A **signal** is a piece of observed behavior that tells you something about a skill you care about.

The most common mistake is to let every round measure everything. The opinions overlap, and some skills are never tested at all. Instead, give each round a few skills, and make sure the rounds together cover what the role needs.

The [skills matrix in the README](../README.md) is a ready-made list of those skills. It has seventeen rows, from "Reading code" to "Mentoring", and each cell describes behavior you could observe. Use it to plan the loop. Here is one way to map a four-round loop for a mid-level engineer on Hoist:

| Round | Length | Matrix rows it measures | What you watch for |
|---|---|---|---|
| Coding | 60 min | JavaScript and TypeScript; Testing | Edge cases found without prompting; tests chosen for risk, not volume |
| Debugging | 45 min | Debugging; Reading code | A stated hypothesis before each change; one change at a time; the cause, not only the symptom |
| System design | 60 min | System design; Data and APIs; Performance and reliability | Requirements turned into numbers; failure behavior considered; trade-offs named |
| Past work | 45 min | Ownership and judgment; Collaboration and influence; Communication | Specific stories with the candidate's own part made clear; what they would do differently |

No round covers more than three rows. Some rows are also hard to measure in an hour. "Ownership and judgment" plays out over months. The best you can do is ask about past work in detail and listen for evidence. Accept that this measurement is weaker, and say so in the debrief.

Before the loop starts, write the plan down: which round measures which rows, and what the bar is for this role. The bar for a mid-level hire is the "Mid" column. Someone who shows "Senior" behavior in two rows and "Mid" in the rest is a strong mid-level candidate, not automatically a senior one. [Career ladders and how to use them](06-career-ladders.md) explains why a level is a steady pattern, not a single peak.

## Structured interviews

A **structured interview** has three properties:

1. **Every candidate for the role gets the same questions,** in the same order, with the same time limits.
2. **The rubric is written before any candidate is seen.** A **rubric** is a short description of what weak, acceptable and strong answers look like for one question.
3. **Each interviewer scores alone, before the debrief.** The **debrief** is the meeting where interviewers discuss a candidate and reach a decision.

Studies of hiring have found, again and again, that structured interviews predict job performance better than unstructured conversations. The reason is one you already know from testing. If each candidate gets a different question, you cannot compare their results. If the pass mark is decided after the answer, it moves to fit whatever the interviewer already felt. If interviewers hear each other's opinions before they write their own, you get one opinion repeated four times.

Structure does not mean reading from a script. You can still follow up and ask "why?". What stays fixed is the starting question, the time box and the scoring scale.

A rubric for one question fits in a small table. Here is the shape, using a three-level scale:

| Level | Score | What you would observe |
|---|---|---|
| Below the bar | 1 | Needed more than one direct hint to reach a working solution, or did not reach one. Did not test. |
| At the bar | 2 | Working solution with at most one nudge. Handled the main edge case when asked. Tested one or two cases by hand. |
| Above the bar | 3 | Working solution unaided. Named the edge cases before coding. Wrote tests that would catch the likely wrong answers. |

Each level is something you can see happen, not a feeling such as "strong problem solver". Two interviewers watching the same session should usually agree on the score; if not, the rubric is too vague.

## Writing good questions

A good interview question has four properties:

- **It is job-relevant.** It looks like work the person would do here.
- **It separates levels.** A junior, a mid and a senior answer it differently, in ways you can see.
- **It has extensions.** If the candidate finishes early, there is a natural next step.
- **It fits the time.** Most candidates can get somewhere useful in the slot, even when nervous.

Hoist's real, well-documented problems make good questions. Here are three, one per round type.

### A coding question from a practice family

Hoist ships 300 practice families, each with 60 generated variants (`VARIANTS_PER_FAMILY` in `lib/practice/metadata.ts`). The `chunks` family in `lib/practice/array-families.ts` asks the learner to split an array into consecutive chunks of at most a given size, keep the order, keep the final shorter chunk, and return `[]` for an empty input rather than `[[]]`.

Adapted for engineers, it makes a good warm-up: make the size a parameter, ask for tests too, and reword it, since some candidates may have seen the learner version.

> Write `chunk(values, size)` that splits `values` into consecutive arrays of at most `size` items. Then write the tests you would want before shipping it.

The edge cases are where people make mistakes. The real family's test cases make a useful checklist: a partial final chunk, a single short chunk, an empty input, exactly one full chunk, two full chunks, and repeated values. The family also stores a plausible wrong solution that returns only the first chunk; good tests catch it. An "above the bar" candidate asks what should happen when `size` is zero or negative before writing any code. That question is also the extension: should the function throw, return `[]`, or loop forever? A senior candidate notices that a loop stepping by zero never ends, and guards against it.

### A debugging question from a real bug

The "App review" section of `PROGRESS.md` lists 26 bugs found and fixed in one review pass. One of them makes a good debugging question: the server silently dropped activity events from a device whose clock was more than 10 minutes fast.

Give the candidate the symptom, not the cause:

> A learner practised on their laptop yesterday, but when they open Hoist on their phone, yesterday is missing from their streak. The sync logs show the laptop's batch was accepted with no errors. Here is the server code that turns sync events into stored progress. What do you check first?

Then show a short version of the handler as it might have looked before the fix.

*Illustrative sketch, not code from the repository.*

```ts
case "activity":
  // Ignore events that claim to come from the future.
  if (event.at <= now + FUTURE_SLACK_MS && isPlausibleLocalDay(event.day, event.at)) {
    data.activity.push(activityFromSources(event.day, { [event.source]: event.counts }));
  }
  break;
```

A candidate at the bar forms a hypothesis about time: time zones, the streak's local-day rule, or the device clock. They ask for the learner's clock or the event's `at` value, and find the drop. A candidate above the bar sees the deeper problem. The server acknowledges the batch whether or not each event was used, so the client deletes the event from its queue. The learner's minutes are lost for good, not just delayed. They then compare fixes: reject the event loudly, or clamp its time. The real fix, in `eventsToProgress` in `lib/progress/server.ts`, clamps the event time to `now + FUTURE_SLACK_MS` (10 minutes) before checking the day, and `tests/unit/sync-server.test.ts` covers it. The candidate does not need to reach that exact fix. What you score is the path.

### A design question with no single answer

> Design reminders for a learning app: a nudge that helps a learner keep their daily practice going.

Hoist has no reminders today, so nobody on the team has a "right answer" to defend, but it has the pieces a reminder would use. Learners pick a daily goal of 10, 20 or 40 minutes (`DAILY_GOAL_CHOICES` in `lib/progress/goals.ts`). Streak days count in the learner's local time zone (SPEC 5.15). The review deck schedules cards in boxes at 1, 3, 7, 14 and 30 days (SPEC 5.13). The spec also says the core app needs no paid services. Reveal that constraint when the candidate asks about delivery.

A candidate at the bar asks which channel to use (email, a browser notification or an in-app banner), whether reminders are opt-in, and how often is too often. A candidate above the bar turns that into numbers. For example: "Say 10,000 learners opt in, and each gets at most one reminder a day. That is 10,000 sends a day, or 10,000 ÷ 86,400 seconds ≈ 0.12 a second on average. Load is not the problem. The hard part is sending at the right local time, and not reminding someone who has already practised today." The numbers are invented; what matters is using arithmetic to find the real difficulty.

### Calibrating a question

**Calibration** means checking that a question and its rubric measure what you think they measure. Before using a question on candidates, try it on two or three colleagues at different levels, under real interview conditions with a real clock.

| What to check | What a problem looks like | What to change |
|---|---|---|
| Time | A strong colleague barely finishes | Cut a requirement or give a starter file |
| Separation | A junior and a senior score the same | Add an edge case or an extension that only experience reveals |
| Rubric clarity | Two observers score the same session differently | Rewrite the levels as observable actions |
| Hidden knowledge | Success depends on knowing one trick or one API | Give the API, or drop the question |

Keep a short calibration note with the question, and check it again after the first five real uses.

## Running the conversation

A nervous candidate performs worse than they would at work, and you end up measuring their nerves. Your job in the first five minutes is to lower the stakes enough to see how they normally work.

- **Introduce yourself and the format.** "I am on the team that builds the code runner. We have 45 minutes. I will give you a debugging problem, and there is time for your questions at the end."
- **Say what you value.** "I care more about how you reason than about finishing. Please think out loud. Asking questions is a good thing here."
- **Give them a real environment.** A normal editor they can choose, not a whiteboard, if the job involves typing code.

### Hints on purpose

Hints are part of the instrument, so plan them. Write a **hint ladder** for each question: three hints, from a light nudge to a near-answer. For the chunk question, it might read:

1. "What happens on your last iteration if the length is not a multiple of the size?"
2. "Is the step you advance by the same as the length of each slice?"
3. "Try `values.slice(index, index + size)` and step `index` by `size`."

When you give a hint, write down which one and at what minute. A candidate who needed hint 1 at minute 30 is very different from one who needed hint 3 at minute 10. The rubric should say how hints affect the score, so every interviewer applies them the same way.

Do not hold back a hint to watch someone struggle. Ten minutes stuck on one bug tells you nothing new after the third minute.

### Keeping time

Plan the session in blocks and keep a clock in view:

| Minutes | Block |
|---|---|
| 0 to 5 | Introductions and format |
| 5 to 35 | The main question |
| 35 to 40 | Extension, or finishing the main question |
| 40 to 45 | The candidate's questions |

Protect the last five minutes. The candidate is deciding about you too.

Take notes as you go, in the candidate's words where you can: "Said: 'if size is zero this never ends.' Added a guard at 18 minutes." You will forget the details within a day, and the details are your evidence.

## Fairness and bias

A **cognitive bias** is a predictable error in judgment that everyone has, whatever their intentions. Trying hard to be fair does not remove bias. Changing the process gives it less room to act.

| Bias | What it looks like in an interview | What reduces it |
|---|---|---|
| Halo effect | One impressive moment makes everything else look better | Score each rubric row separately, from your notes |
| Similarity bias | Rating higher someone who went to your school or likes your tools | Rubrics about behavior, not background |
| First impression | The first two minutes set the score; later evidence is ignored | Write the score only after the session, from the notes |
| Confirmation bias | Looking only for proof of an early opinion | Note evidence both for and against before scoring |
| Contrast effect | A candidate looks weak because the previous one was excellent | Compare against the rubric, never against other candidates |

### Why "culture fit" is risky

"Culture fit" usually means "someone like us". It invites similarity bias, because it is almost never defined. Two interviewers can reject the same person for "fit" for completely different reasons, and neither can point to evidence.

If there are behaviors your team truly needs, name them and put them on the rubric. "Disagrees constructively" and "Disagrees and commits" come from the skills matrix, and you can ask about them and observe them. "Would I enjoy a long train journey with them?" is not something you can score.

### Accessibility adjustments

Some candidates need the format changed to show their real ability. Ask every candidate, in writing and before the day, whether they need any adjustments. Common ones include:

- Extra time, or a break between rounds.
- The question in writing as well as spoken aloud.
- Their own computer, editor, screen reader or keyboard settings.
- Captions on a video call, or a written chat channel alongside it.
- A shared document instead of a whiteboard for design, with no live drawing required.

An adjustment changes the format, not the bar. The rubric stays the same. A team that builds Hoist to meet WCAG 2.2 AA, the web accessibility standard (`SPEC.md` section 5.18 lists it as a requirement), should apply the same idea to its own hiring: remove barriers that are not part of the job.

## Writing feedback and the debrief

Written feedback is often all the **hiring committee**, the group that makes the final decision, sees. If it is vague, the decision rests on whoever talks most confidently.

Write it in this order:

1. **Evidence.** What the candidate did and said, with times and hints.
2. **Score.** One rubric level per skill, justified by the evidence above it.
3. **Recommendation.** Hire or no hire, for this role and level.

Here is the same feedback written badly and well.

> Bad: "Strong candidate, really smart, solved the debugging question quickly. Some gaps in testing. Lean hire."

> Better: "Debugging round (rows: Debugging, Reading code). At 6 minutes stated the hypothesis 'the event is dropped because of the device clock' and asked for the event's `at` value. Found the comparison at 14 minutes with no hints. Without prompting, pointed out that the batch is acknowledged, so the client deletes the event and the data is lost; proposed clamping instead of rejecting. Did not write a regression test; when asked at 38 minutes, described one that sends an event 20 minutes in the future and checks the stored day. Scores: Debugging 3, Reading code 2. Recommendation: hire at mid level."

The second version lets someone who was not in the room check the score against the rubric, and it does not hide the weak spot.

### Running the debrief

**Anchoring** is the tendency to stay close to the first number or opinion you hear. In a debrief, the first person to speak sets the anchor for everyone else. Several habits reduce it:

- Everyone submits written feedback and scores before the debrief, and nobody reads anyone else's first.
- The person running the debrief reads out the scores for each skill before anyone argues for a decision.
- The most senior person, and the hiring manager, speak last.
- Discussion goes to the skills where scores disagree, and each side points to evidence in their notes.
- A score may change in the debrief only because of evidence, never because of a stronger voice. Record the change and the reason.

Use a decision scale with no middle: strong no, no, yes, strong yes. A "maybe" pushes the decision onto someone else. If you cannot decide, your evidence has a gap, so say which skill you could not measure.

## Being the candidate

Everything above also tells you how to prepare. Your interviewers are collecting evidence against a rubric, so make it easy to collect.

### Stories with evidence

For the past-work round, prepare six to eight stories from real work, each short enough to tell in three minutes. Your work log from [Career ladders and how to use them](06-career-ladders.md) is the raw material. For each story, write down:

- **The situation,** in two sentences.
- **What you did,** with "I" for your part and "we" for the team's. Interviewers need to know which was which.
- **The evidence:** a number, a test, a pull request, a decision record.
- **What you would do differently.** This is often the strongest part of the answer.

Cover several skill rows with your set of stories: a hard bug, a design you changed your mind about, a disagreement, a time you helped someone grow, a mistake you owned.

### Coding and debugging rounds

Think out loud. The interviewer can only score what they can hear. A good sequence for a coding question:

1. Restate the problem in your own words.
2. Ask clarifying questions: input sizes, invalid input, what to return for an empty case.
3. Work two small examples by hand, including an edge case.
4. Say your plan before you type.
5. Write the code, then test it against your examples, out loud.

For debugging, say each hypothesis before you test it, and say what result would prove it wrong. That is the method from [The debugging method](../01-foundations/02-the-debugging-method.md), and showing it is the point of the round.

When you get a hint, take it and say what it changed: "Right, I was advancing by one instead of by the size." Using a hint well is a signal in itself.

### System design rounds

Use the timeboxed seven-step interview sequence in [Approaching a system design](../08-system-design/01-approaching-a-design.md): clarify, estimate, API, data model, high-level design, deep dive, bottlenecks. Practise it with a clock on questions like the reminders one above. That chapter also shows which shortcuts are expected in the room and which are not.

Two habits matter most. Write your requirements as numbers before you draw anything. And end with your trade-offs in the form "I chose X over Y because Z, and I would change my mind if W".

### Your questions

Prepare three questions whose answers would change your decision. "What happened the last time a release broke something?" tells you more about a team than "What is the culture like?"

## Hiring is part of the job

Hiring takes more engineering time than teams expect. Here is a rough estimate for one hire, with assumed counts:

| Activity | Count | Hours each | Engineer-hours |
|---|---|---|---|
| Reviewing applications | 40 | 0.2 | 8 |
| Phone screens, with notes | 8 | 1 | 8 |
| Full loops (4 rounds of 1.5 hours with notes) | 3 | 6 | 18 |
| Debriefs (4 people for 45 minutes) | 3 | 3 | 9 |
| **Total** | | | **43** |

That is roughly one engineer's full working week for one hire, before anyone writes or calibrates a question. Put it in your planning like any other work.

### Sourcing

**Sourcing** means finding candidates rather than waiting for applications. Engineers help most here. Refer people whose work you have seen. Write the job description in plain language, listing what the person will actually do in their first six months, not every tool the team has ever touched. Talk about real problems in public, such as how a sandbox keeps learner code away from stored progress; the people who find that interesting are the ones you want.

### Helping new hires land

Hiring ends when the new engineer is productive, not when they sign. If the loop showed the new hire was strong on design but slower with tests, plan their first weeks around that. The five-day first-change plan in [Mentoring and pairing](03-mentoring-and-pairing.md) is a good start: one small, real, end-to-end change in the first week, with strong-style pairing.

Finally, check the loop itself. Six months after a hire, compare their interview scores with how they are doing. If your debugging round gave everyone a 3 and some of them struggle with production bugs, the question is too easy or the rubric is too generous. An interview is a measurement, and measurements need checking against reality.

## Key takeaways

- Treat an interview as a measurement: decide which rows of the skills matrix each round measures, and accept that some rows can only be measured weakly.
- Structure makes interviews predictive: the same questions for every candidate, a rubric written before the first one, and scores written alone before the debrief.
- Good questions are job-relevant, separate levels, have extensions and fit the time; calibrate each one on colleagues before using it on candidates.
- Reduce bias through process: score each skill from notes, replace "culture fit" with named behaviors, and offer accessibility adjustments that change the format but not the bar.
- Write feedback as evidence, then score, then recommendation, and run the debrief so that the first or loudest opinion does not set the outcome.

## Try it

Write one interview question for one round in the loop table above, based on something real in Hoist: a practice family in `lib/practice/`, a bug from the "App review" section of `PROGRESS.md`, or a feature in `SPEC.md`. Write a three-level rubric for it (below, at and above the bar), with each level described as actions you could observe, and a hint ladder of three hints. Then try it on a colleague for 30 minutes with a clock running. Take notes, score them alone, and ask them to score themselves on the same rubric. Where your scores differ, rewrite the rubric level that caused the difference. The whole exercise should take under an hour.

## Senior signals

- They write the rubric and the hint ladder before using a question, calibrate it on colleagues, and keep a note of how it performed.
- Their written feedback lets someone who was not in the room check the score against the evidence, including the candidate's weak spots and the hints given.
- In debriefs they speak after others, ask for evidence when scores disagree, and push back on "fit" or "just a feeling" arguments.

---

Next: [Giving and receiving feedback](10-giving-and-receiving-feedback.md)
