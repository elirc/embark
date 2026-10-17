# How to use this material

> **Reading time:** 15 minutes
> **Prerequisites:** None
> **Summary:** Reading about engineering does not make you a better engineer on its own, so this chapter shows you how to turn each chapter into skill through deliberate practice, writing, a decision log and a reviewer.

## Why reading is not enough

You can read every chapter in this folder and change nothing about how you work. Most people who read engineering books do exactly that. They nod along, agree, and on Monday they debug the same way they always have.

The gap is not knowledge. You probably already know you should write a failing test before a fix, or measure before you optimise. The gap is habit. Senior engineers do these things without thinking about them, under pressure, on a Friday afternoon, when the build is red and someone is waiting. Habits are built by doing, not by reading.

So treat this handbook as a training plan, not a library. Each chapter gives you a model of how something works and one small exercise. The [practice set](07-practice/README.md) gives you forty-two larger exercises. The rest of this chapter explains how to work through them so the skills stick.

There are four tools:

1. **Deliberate practice:** working on the specific thing you are weak at, with feedback.
2. **Writing to learn:** explaining what you did in writing, which shows you what you do not understand.
3. **A decision log:** recording the choices you make and checking later whether they were right.
4. **A reviewer:** someone more experienced who looks at your work and tells you what they see.

## Deliberate practice

Doing your job every day makes you faster at your job. It does not always make you better at it. If you debug by trying random changes, ten years of that makes you very quick at trying random changes.

Deliberate practice is different. It has four parts.

**A specific target.** Not "get better at testing" but "write tests that would fail if the code were wrong". Not "learn security" but "find every way code in a sandboxed iframe could send data out". The "Senior signals" at the end of each chapter are written to be specific targets. Pick one at a time.

**Work at the edge of your ability.** If an exercise feels easy, you are rehearsing, not practising. If it feels impossible, you will give up. The right level is uncomfortable but possible. The exercises are graded in five levels so you can find that edge. If a Level 2 exercise takes you an hour, move to Level 3. If it takes three days and you are still stuck, drop back and read the prerequisites again. Level 4 is design work; leave it until you have read the [system design](08-system-design/01-approaching-a-design.md) chapters it draws on. Level 5 is AI engineering, building and testing features where a language model writes some of the output; it draws on the [AI engineering](10-ai-engineering/01-how-llms-work-for-engineers.md) chapters.

**Fast, honest feedback.** You need to know quickly whether you got it right. Tests give you some of this. Each exercise also has acceptance criteria, which are binary: met or not met. And each has a rubric that describes what "working" looks like and what "senior" looks like. Be strict when you score yourself. A score you inflate teaches you nothing.

**Repetition with variation.** Doing the same kata twice in a row is memorisation. Doing a similar problem in a different setting is practice. After you finish the [loop guard exercise](07-practice/04-loop-guard-transform.md), for example, try a different AST transform on your own: add a counter to every function call, or rename every variable. The skill you want is "I can change code by changing its syntax tree", not "I have written a loop guard once".

### Practising at work

You do not need a separate project to practise. Your day job is full of chances, if you look for them.

- When you get a bug, practise [the debugging method](01-foundations/02-the-debugging-method.md) on purpose. Write your hypothesis down before you test it.
- When you open a pull request, practise writing a description from the [pull request template](templates/pr-description.md), even for a small change.
- When you review someone's code, practise labelling every comment as blocking, suggestion, question or nit, as described in [Code review](03-quality/05-code-review.md).
- When you start a feature, practise writing a "done when" test before you write any code, as in [Estimating, scoping and cutting](05-delivery/06-estimating-scoping-and-cutting.md).

Choose one of these per week. Do it every time that week, even when it feels slow. By the end of the week it will feel less slow. By the end of the month you will stop noticing you are doing it. That is a habit.

### Using Hoist as a practice ground

Hoist is a good place to practise because its problems are real and its spec is precise. `SPEC.md` states what the system must do and how to prove it, down to "done when" tests for each milestone and acceptance criteria at the end. You can practise against that spec first, then check your answer against the code that implements it.

For example, the spec says the host and the sandbox talk only through a typed, versioned `postMessage` protocol and that every message is validated. Before reading [API design and versioned protocols](02-design/03-api-design-and-versioned-protocols.md), spend twenty minutes sketching that protocol yourself. Then read the chapter and compare. What did you miss? What did you do differently, and is your version worse or just different? That comparison teaches you more than the chapter alone.

Then open the real code in `lib/runner/` and do the same thing again. Compare the real implementation with the chapter's sketch and with your own. Code written under real constraints often differs from the clean version in a book. Working out why is one of the most useful skills you can build.

## Writing to learn

Writing is the fastest way to find out what you do not understand. When you only think about an idea, your mind skips the hard parts without telling you. When you write it down, the gaps show up as sentences you cannot finish.

Try this now. In two or three sentences, write down why Hoist runs `console` mode code in a Web Worker instead of on the main thread. If you can, good. If you got stuck at "because it's safer" and could not say exactly what it is safer against, you have found a gap. [Mental models of the JavaScript runtime](01-foundations/04-the-javascript-runtime.md) will fill it.

### Three kinds of writing to practise

**Explanations.** After each chapter, write a short note in your own words: the main idea, one example from your own work, and one thing you are still unsure about. Keep it under 300 words. Short is harder than long, because you have to choose what matters.

**Worked examples.** When you solve a real problem at work, write it up as if teaching someone else. What was the symptom? What did you think it was at first? What did you try? What was it actually? What would have found it faster? This is the core of a good postmortem and a good bug report, and it is practice for both.

**Summaries for a reader.** Once a week, write a status update for your team in the format described in [Communicating technical ideas](06-people/01-communicating-technical-ideas.md): done, next, risks, asks. Lead with the most important thing. Senior engineers are judged partly on how well others understand their work. This is a skill like any other, and it improves with practice.

### Where to keep it

Keep one plain-text or Markdown file per week, or one long running file. The format does not matter. What matters is that you can search it later. Many engineers keep a private "work log" for years. It becomes the raw material for performance reviews, promotion cases, design docs and conference talks. The [weekly self-review template](templates/weekly-self-review.md) gives you a structure if you want one.

## Keeping a decision log

Every day you make small decisions. Use a library or write it yourself. Put this logic in the client or the server. Test this with a unit test or an end-to-end test. Most of these you will never think about again. That is a missed chance to learn.

A decision log is a list of the choices you made, why you made them, and what you expected to happen. Later, you come back and write what actually happened. Over months, this shows you patterns in your own judgment: where you are usually right, and where you are usually wrong.

### What an entry looks like

Keep each entry short. Five lines is enough.

```text
2026-10-03  Store guest progress in IndexedDB, not localStorage.
Why:        Saved code can be large; localStorage is synchronous and
            has a small quota. IndexedDB is async and holds structured data.
Expected:   No quota errors for normal use; slightly more code to write.
Revisit:    After the first project with 3+ files ships.
Outcome:    (fill in later)
```

The "Expected" line is the most important one. Without it you cannot tell whether you were right. People are very good at remembering that they expected whatever happened. Writing it down first stops that.

### How it connects to the team's records

Hoist has a team version of this. `SPEC.md` tells engineers to choose the simplest option that fits the product principles whenever the spec is silent, and to record the choice in `DECISIONS.md` at the repo root. Your personal log is the rough draft. When a decision matters to others, promote it to `DECISIONS.md`. When it matters a lot, write a proper architecture decision record. [Writing design docs and ADRs](02-design/06-design-docs-and-adrs.md) explains how, and [the ADR template](templates/adr.md) gives you the format.

### Reviewing the log

Once a month, read through the last month's entries and fill in any outcomes you now know. Then ask three questions:

1. Which decisions turned out well, and was that because of my reasoning or luck?
2. Which turned out badly, and what would have warned me?
3. Is there a kind of decision I keep getting wrong?

The third question is where growth happens. You might find you always underestimate work involving browser APIs, or that you always regret adding a dependency for something small. Once you see the pattern, you can correct for it.

## Finding a mentor and a reviewer

You cannot see your own blind spots. That is what makes them blind spots. You need someone else to look at your work.

### What you need from them

You do not necessarily need a formal mentor. You need two things, which may come from the same person or from different people:

- **A reviewer:** someone who looks at specific pieces of your work (an exercise, a design doc, a pull request) and tells you honestly what they see. They need to be good at the thing you are practising.
- **A mentor:** someone who helps you decide what to work on, notices patterns across your work, and helps you through hard situations. They need to know you and your goals.

A good reviewer for the [threat model exercise](07-practice/10-threat-model-the-sandbox.md) is someone who has done security work. A good mentor might never have threat-modelled anything, but they know you tend to skip the boring parts of a task and can help you notice when you do.

### How to ask

People are much more willing to help than you might think, but they are busy. Make it easy for them to say yes.

- **Be specific.** "Would you look at my threat model for the sandbox? I am least sure about the Web Worker section. Twenty minutes, any time this week." This is much easier to agree to than "Could you mentor me?"
- **Do the work first.** Bring a finished attempt, not a blank page. Reviewers can react to something in minutes. Helping you start from nothing takes hours.
- **Say what feedback you want.** "Is the structure right?" and "Is every claim correct?" are different requests. Ask for one.
- **Close the loop.** Afterwards, tell them what you changed because of their feedback. This is the single best way to make someone want to help you again.

### Using the rubric with a reviewer

Each exercise has a self-review rubric. Score yourself first, then ask your reviewer to score you without seeing your scores. Compare. Where you scored yourself higher than they did, you have a blind spot. Where you scored yourself lower, you may be underselling yourself, which matters later for career conversations. Both are useful to know.

### When there is no one

If you have no senior engineer nearby, you still have options. Open-source projects review contributions in public. Reading the review threads on a well-run project teaches you what experienced reviewers look for, even before you contribute. Peers at your own level can review each other using the rubrics. Two juniors comparing scores often catch more than you might expect. And your own work, re-read a month later with fresh eyes, is a surprisingly honest reviewer.

## How each chapter is built

Every chapter follows the same shape, so you know where to look.

- **The header** gives reading time, prerequisites and a one-sentence summary. If you have not read the prerequisites, read them first, or at least skim their "Key takeaways".
- **The body** explains a topic using Hoist as the main example. Claims about Hoist point at real files, such as `lib/progress/merge.ts`, or at the records in `SPEC.md`, `PROGRESS.md` and `DECISIONS.md`. A code block that simplifies the real code is marked as an illustrative sketch, so you always know whether you are reading the repository or a teaching version of it.
- **Key takeaways** are the five things to remember. If you forget everything else, keep these.
- **Try it** is one small exercise, usually under an hour. Do it the same day you read the chapter, while it is fresh.
- **Senior signals** are three things a senior engineer does on this topic that you could watch them do. Use them as goals for yourself and as feedback language for others.

## A suggested rhythm

The README has three reading paths, each of which says what to read and build every week:

- **The [18-week core path](README.md#an-18-week-path).** Everyone starts here. Weeks 1 to 12 are the core, weeks 13 and 14 go deeper, and weeks 15 to 18 cover reliable tests, failure on purpose, secrets and infrastructure, and the evidence that carries you to the next level.
- **The [system design path](README.md#the-system-design-path), 16 weeks.** The [system design](08-system-design/01-approaching-a-design.md) chapters, the [case studies](09-system-design-case-studies/01-url-shortener.md) and the design exercises, for engineers preparing for staff-level design work.
- **The [AI engineering path](README.md#the-ai-engineering-path), 9 weeks.** The [AI engineering](10-ai-engineering/01-how-llms-work-for-engineers.md) and [AI system design](11-ai-system-design/01-ai-tutor-for-failing-checks.md) chapters and the Level 5 exercises, for engineers adding model-backed features.

The two themed paths build on the core path, and each chapter and exercise belongs to exactly one path. All three take 43 weeks. Inside each week, a rhythm like this works for most people:

1. **Early in the week:** read the chapters. Take short notes. Do each "Try it".
2. **Mid-week:** start the weekly exercise. Get to a first working version, even a rough one.
3. **Late in the week:** finish the exercise, score yourself on the rubric, and ask for a review if you can.
4. **End of the week:** write your [weekly self-review](templates/weekly-self-review.md). Update your decision log. Choose next week's single focus.

Keep the total to something you can sustain: five to seven hours a week is plenty for the core path, and the themed paths ask for six to eight. Eighteen weeks of steady work beats two weeks of heroics followed by nothing, and a break of a few weeks between paths is fine.

## What "senior" means here

The word "senior" gets used loosely. In this handbook it does not mean years of experience or knowing more facts. It means a pattern of behavior: you can be trusted with an ambiguous problem, you make the people around you better, and your judgment holds up under pressure. The [skills matrix in the README](README.md) breaks this down into observable behaviors, row by row. [Ownership and judgment](06-people/05-ownership-and-judgment.md) explores it in depth.

You will not move every row at once. Pick two at a time. Practise them on purpose. Collect evidence. Then pick the next two.

## Key takeaways

- Reading alone rarely changes how you work; skill comes from deliberate practice with a specific target, at the edge of your ability, with honest feedback.
- Writing exposes the gaps in your understanding; explain each chapter in your own words and write up real problems as worked examples.
- A decision log with an "expected outcome" line shows you, over months, where your judgment is reliable and where it is not.
- You need someone else to see your blind spots; ask for specific, bounded reviews of finished work and always close the loop.
- Use the chapter structure on purpose: do every "Try it" the same day, and use the senior signals as goals and as feedback language.

## Try it

Set up your learning system before you start chapter one. Create three files wherever you keep notes: a decision log, a weekly self-review (copy the [template](templates/weekly-self-review.md)), and a notes file for chapter summaries. Then score yourself honestly on every row of the [skills matrix](README.md) as junior, mid or senior, with one sentence of evidence per row. Save it. You will compare against it in weeks 12 and 18. Finally, name one person you could ask for a review this month, and write down the specific piece of work you will ask them to look at.

## Senior signals

- They keep a written record of their decisions and their expected outcomes, and they revisit it to correct their own judgment.
- They ask for feedback on specific, finished work, say exactly what kind of feedback they want, and report back on what they changed.
- They practise weak skills on purpose in their everyday work, one focus at a time, rather than waiting for a course or a project to teach them.

---

Next: [Reading an unfamiliar codebase](01-foundations/01-reading-an-unfamiliar-codebase.md)
