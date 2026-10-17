# Template: system design interview scorecard

**How to use.** Fill this in during and right after one 45-minute system design round. Before the loop starts, write the question, its hint ladder and the bar for the level, and use them unchanged for every candidate. During the round, take timestamped notes in the candidate's words. Afterwards, fill in the evidence column of each skill row before you choose any score, and submit the scorecard before you read anyone else's. The seven-step timebox comes from [Approaching a system design](../08-system-design/01-approaching-a-design.md). The scoring rules, the three-level scale and the debrief come from [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md). What "at the bar" means for each level comes from your ladder; [Career ladders and how to use them](../06-people/06-career-ladders.md) explains how to read one.

---

# Scorecard: <candidate id>, <question>, <level>

| Field | Value |
|---|---|
| Interviewer | *Your name* |
| Date | *Date of the round* |
| Role and level | *For example: product engineer, senior* |
| Question | *The exact wording you read out, unchanged from the prepared version* |
| Hints given | *Count and which rungs of the ladder, for example "2: rungs 1 and 2"* |

## Timeline notes

*Write as you go. Use the candidate's own words where you can. Mark where each of the seven steps began, so a reader can see where the time went.*

| Minute | What the candidate said or drew | Hint given |
|---|---|---|
| *MM* | *Quote or short description* | *Rung number, or blank* |

## Skill rows

*Fill the evidence column first, from the timeline. Then score each row on its own: 1 below the bar, 2 at the bar, 3 above the bar. If you have no evidence for a row, leave the score blank and add the row to "What I could not measure". Do not fill a blank with an impression.*

| Skill | What to observe | Evidence (minute and action) | Score (1 to 3) |
|---|---|---|---|
| Requirements and scoping | Asks who the users are and how many; writes three to five non-functional requirements as numbers; says what is out of scope | | |
| Estimation | Runs users to requests to bytes out loud; labels assumptions; names the one number that matters | | |
| API and data model | Three to five endpoints with inputs and outputs; tables, keys and the queries that must be fast | | |
| High-level design | Draws the boxes, then walks one real request end to end | | |
| Depth in one hard area | Works through retries, duplicates, ordering or outages in the part chosen for the deep dive | | |
| Failure and bottlenecks | Uses the estimate to say what breaks first and what to change | | |
| Trade-offs | States them as "I chose X over Y because Z, and would change my mind if W" | | |
| Communication and collaboration | Checks in before going deep; takes a hint and says what it changed; changes course on new facts | | |

## Level calibration

*Write this table when you prepare the question, not after the round. Each cell is something you could watch happen. Fill all eight rows for your loop; three are shown here as a pattern. The [skills matrix in the README](../README.md) stops at senior, so the staff column comes from your own ladder.*

| Row | At the bar for mid | At the bar for senior | At the bar for staff |
|---|---|---|---|
| Requirements and scoping | Asks about users and scale before drawing; writes at least two numbers | Writes every requirement as a number with a way to measure it; names what is out of scope without being asked | Asks whether the feature is the right answer to the problem; finds the constraint that most limits the design and confirms it with the interviewer |
| Trade-offs | Names one trade-off when asked | States two or more without being asked, each with a signal for revisiting it | Ties each trade-off to the team that must run the system and to a migration path from what exists |
| Failure and bottlenecks | Names the part most likely to fail | Uses the estimate to show which part fails first and at what load | Describes how the team would detect the failure and what users would see while it is fixed |

## Hints log

*One row per hint. "Rung" is the step on your prepared hint ladder: rung 1 is a light nudge, rung 3 is close to the answer. The rubric decides how hints affect each score, so apply it the same way for every candidate.*

| Minute | Hint (exact words) | Rung | What changed after it |
|---|---|---|---|
| *MM* | | *1, 2 or 3* | |

## What I could not measure

*Rows with no evidence, and why: time ran out, the deep dive went elsewhere, or the question does not reach that skill. The debrief needs to know where the gaps are.*

## Recommendation

*One of: strong no, no, yes, strong yes. There is no middle option. Then one paragraph that cites rows by name with their scores. If you cannot choose, name the row whose evidence is missing.*

---

## Writing evidence, not impressions

Evidence is something a reader who was not in the room can check against the rubric. An impression is a conclusion with the observation removed.

| Instead of | Write |
|---|---|
| "Strong communicator." | "At 12 minutes asked 'Do you want me to go deeper on delivery or on scheduling?' and followed my choice." |
| "Seemed junior." | The observed gap: "Drew the first diagram at minute 4 with no numbers; when asked for scale at minute 20, did not revise the design." |
| "Not senior enough." | Which row fell short of the senior column, and what was missing. |
| "Great hire, I would work with them." | Delete it. Write the rows and the recommendation. |
| Anything about accent, appearance, school, age or "culture fit" | Delete it. None of these is on the rubric. If a behavior matters, name it and add it to the rubric for every candidate. |

Before you submit, rewrite or remove any evidence sentence with no minute and no action in it.

---

## Example excerpt (illustrative, for Hoist)

*A fictional candidate, four rows only, to show the level of detail. The Hoist facts are real; the candidate's numbers are their own assumptions.*

**Question.** "Design reminders for a learning app: a nudge that helps a learner keep their daily practice going." This is the design question from [Interviewing and hiring as an engineer](../06-people/09-interviewing-and-hiring.md). The interviewer's brief lists the facts to give on request: a daily goal of 10, 20 or 40 minutes (`DAILY_GOAL_CHOICES` in `lib/progress/goals.ts`), streak days counted in the learner's local time zone (`SPEC.md` 5.15), review boxes at 1, 3, 7, 14 and 30 days (`SPEC.md` 5.13), and no paid services in the core app (`SPEC.md` section 1). The last fact is revealed only when the candidate asks about delivery.

**Timeline (excerpt).**

| Minute | What the candidate said or drew | Hint given |
|---|---|---|
| 2 | "Is it opt-in? Which channel: email, browser notification or in-app?" | |
| 4 | Asked how reminders would be delivered and whether there was a budget; told no paid services in the core app. Struck email from the list. | |
| 9 | Estimate on the board (below). | |
| 24 | Drew a scheduler, a preference table and a banner on the dashboard. No mention of time zones. | Rung 1 |
| 26 | "Right, 18:00 means 18:00 for them. I will store the zone with the preference." | |
| 41 | Stated a trade-off (below). | |

The estimate at minute 9: "Say 10,000 learners opt in, one reminder a day at most: 10,000 ÷ 86,400 s ≈ 0.12 a second on average. Worst case, 40% share one time zone and all pick 18:00: 4,000 sends in one minute ≈ 67 a second. If we spread those sends over 15 minutes, 4,000 ÷ 900 s ≈ 4.4 a second. Load is not the problem. Sending at the right local time, and skipping people who already practised, is."

**Skill rows (four of eight).**

| Skill | Evidence | Score |
|---|---|---|
| Requirements and scoping | At 2 asked about opt-in and channel. At 4 asked about delivery and budget, then dropped email. At 6 wrote "at most one reminder a day; none if today's goal is met". Did not ask about quiet hours. | 2 |
| Estimation | At 9 ran the average and the clustered peak without being asked, labelled 40% as an assumption, and concluded that load was not the problem. | 3 |
| Depth in one hard area | Missed local time until the rung 1 hint at 24. At 26 stored the zone with the preference. At 33 checked "goal met today" against the learner's local day, which matches the streak rule. Did not consider a learner who moves to another zone. | 2 |
| Trade-offs | At 41: "I chose an in-app banner over email because email needs a sending service and the spec rules out paid ones, and I would change my mind if most lapsed learners never open the app, since they would never see the banner." At 43 added the count of review cards due today to the banner text. | 3 |

**Hints log (excerpt).** Minute 24, rung 1 of 3: "Two learners pick 18:00, one in Tokyo and one in London. When does each reminder go?" It pointed at the problem, not the solution.

**What I could not measure.** Failure handling. The deep dive went to scheduling, and there was no time to ask what happens when the scheduler is down for an hour.

**Recommendation: yes, at senior.** Estimation (3) and trade-offs (3) were above the bar: the candidate used arithmetic to move attention from load to local time, and gave a trade-off with a clear signal for revisiting it. Requirements (2) and depth (2) were at the bar; the time-zone gap closed after one light hint, and the fix matched the streak rule. I could not measure failure handling, so the debrief should check whether another round covered it before anyone reads this as a strong yes.
