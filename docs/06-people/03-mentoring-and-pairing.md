# Mentoring and pairing

> **Reading time:** 12 minutes
> **Prerequisites:** [Communicating technical ideas](01-communicating-technical-ideas.md)
> **Summary:** Help other engineers grow through mentoring, coaching, sponsoring and pairing, and get the most out of being mentored yourself.

A senior engineer's output is not only their own code. It includes what the people around them can do because of them. A teammate who ships their first runner change confidently in their second week, instead of their sixth, is real output. So is a junior who learns to write a property test without being told.

This chapter covers the main ways you help others grow, how to pair well, how to plan a new teammate's first change on Hoist, how to give feedback, and how to be a good mentee.

## Mentoring, coaching and sponsoring

These three words are often used interchangeably. They are different activities, and knowing which one you are doing helps you do it well.

| Activity | What you do | When it fits |
|---|---|---|
| **Mentoring** | Share your experience and knowledge. "Here is how I approach a flaky Playwright test." | The other person lacks context or knowledge you have. |
| **Coaching** | Ask questions that help them find their own answer. "What have you ruled out so far?" | They have most of what they need and will learn more by reaching the answer themselves. |
| **Sponsoring** | Use your position to create opportunities for them. Recommend them to lead the visualizer work; name their contribution in a planning meeting. | They are ready for more scope than they are currently getting. |

Most good support mixes all three. A common mistake is to only mentor: you answer every question with your own solution. It feels efficient. It also teaches the other person to come to you instead of thinking.

Sponsoring is the least visible and often the most valuable. It costs you some of your own credibility, because you are vouching for someone. Do it for people whose work you have seen.

## Pairing styles

Pair programming means two people working on the same code at the same time, usually on one shared screen. Different styles suit different goals.

### Driver and navigator

One person types (the driver). The other thinks ahead, reviews each line as it is written and keeps the bigger picture (the navigator). Swap roles regularly, for example every 20 to 30 minutes or at natural breaks such as a passing test.

This is the default style and works for most tasks. The risk is that the navigator drifts into dictating keystrokes, or drifts away entirely and checks messages.

### Ping-pong with TDD

Combine pairing with test-driven development. Person A writes a failing test. Person B makes it pass, then writes the next failing test. Person A makes that pass, and so on.

This works very well for pure logic with clear inputs and outputs. On Hoist, the guest merge rules are a good fit. One person writes "a completion present only in the guest store appears in the merged result." The other implements it and writes "when both sides have the same item, the higher XP wins." The rhythm keeps both people engaged and produces a thorough test suite. [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md) covers the testing side.

### Strong-style pairing

The rule is: for an idea to go from your head into the computer, it must go through someone else's hands. The navigator has the ideas; the driver types them. This forces the navigator to explain clearly, and keeps the less experienced person at the keyboard where they learn by doing.

Strong-style is especially good for onboarding. Put the new teammate in the driver's seat and navigate at the level of intent ("we need to find where the runner maps line numbers back") rather than keystrokes ("type ctrl-shift-F"). Drop to more detail only when they are stuck.

## When to pair

Pairing is expensive: two people on one task. It pays off when:

- Someone is new to the codebase or an area of it.
- The problem is hard or risky, such as a change to the sandbox boundary or the sync queue.
- You are stuck and a second view would help.
- Knowledge is concentrated in one person and needs to spread.

It pays off less for routine changes that one person can do confidently, for tasks that need long stretches of solo reading, or when either person is exhausted. Pairing all day is tiring. Two focused hours is usually worth more than six unfocused ones.

## Remote pairing etiquette

Remote pairing works well with a few habits:

1. **Agree on the goal and the time box at the start.** "Let us get the loop guard test for nested loops passing. One hour, then a break."
2. **Use a tool that lets both people type,** or swap screen sharing when you swap roles. Watching someone else's screen for an hour is passive.
3. **Narrate.** The driver says what they are about to do and why. Silence on a call reads as confusion or disengagement.
4. **Make breaks explicit.** "Ten minutes, back at quarter past."
5. **Close notifications.** Nothing kills a pairing session like one person reading messages.
6. **End with a short summary.** What got done, what is next, who owns it. Write it in the ticket or pull request.

## Let the other person drive

When you are the more experienced person, your instinct will be to take the keyboard when things slow down. Resist it. The person who types learns. The person who watches mostly forgets.

If you find yourself thinking "it would be faster if I just did it," you are right. Speed is not the goal of a mentoring session. The goal is that next time they do not need you.

## Ask questions instead of giving answers

When someone is stuck, the fastest help is the answer. The most useful help is often a question that leads them to it. Some questions that work in almost any situation:

- "What do you expect to happen here? What actually happened?"
- "What have you ruled out?"
- "Where would you look next if I were not here?"
- "Can you make it fail in a smaller example?"
- "What does the error message say, word by word?"

These mirror the steps in [The debugging method](../01-foundations/02-the-debugging-method.md). By asking them, you are teaching the method without lecturing about it.

Know when to stop asking. If someone is frustrated, out of time or missing a fact they could not reasonably discover, just tell them. Questions that feel like a quiz are worse than a direct answer. A good pattern is to ask one or two questions, and if they are not getting closer, give the answer and explain how you knew.

## The "first change" plan for a new teammate on Hoist

A new teammate's first change sets the tone. It should be small enough to finish in a few days, real enough to matter, and touch the full path from code to tests to review. On Hoist, adding one new plain-language error explanation is a good candidate. The spec calls for at least 25 of them, so there is always a useful one to add, and the work touches error handling, fixtures, tests and the workspace UI without risking the sandbox boundary.

Here is a plan you might share on day one.

**Day 1: orient.**

- Read sections 3, 5.8 and 7 of `SPEC.md`.
- Run the app and trigger three existing error explanations in the workspace. Note what the learner sees.
- Read [Reading an unfamiliar codebase](../01-foundations/01-reading-an-unfamiliar-codebase.md) and use it to find where explanations are matched to errors.

**Day 2: pick and reproduce.**

- Together, pick one error not yet covered. For example, calling `.map` on something that is not an array, which in most browsers produces a TypeError saying the value's `map` is not a function.
- Write a tiny learner program that triggers it. That is the fixture.
- Write a failing unit test: given this error from a fresh run, the explanation engine returns the new entry.

**Day 3: implement.**

- Add the entry: a matcher, a plain-language explanation, the likely cause, and the line to highlight.
- Make the test pass. Add a second fixture where the message is similar but the explanation should not match.

*Illustrative sketch, not code from the repository.*

```ts
export const mapOnNonArray: ErrorExplanation = {
  id: "map-on-non-array",
  matches: (err) =>
    err.name === "TypeError" && /\.map is not a function/.test(err.message),
  explain: () => ({
    summary: "You called .map on a value that is not an array.",
    likelyCause:
      "The variable holds a string, number, object or undefined instead of a list. " +
      "Log it just before this line to see what it really is.",
  }),
};
```

**Day 4: review and ship.**

- Open the pull request using the [pull request template](../templates/pr-description.md). Include a screenshot of the explanation in the workspace.
- Respond to review. Merge.

**Day 5: reflect.**

- A 30-minute conversation: what was confusing, what was slower than expected, what would you change in the onboarding docs? Then they make that docs change, as their second contribution.

Throughout, pair for the first hour of days 2 and 3 in strong style with them driving, then let them work alone and check in at the end of the day. The broader design of this feature is the subject of [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md).

## Giving feedback

Feedback is information about the effect of someone's behavior, given so they can choose to change it. Good feedback is:

- **Specific.** Point to the actual thing. Not "your pull requests are hard to review" but "the sync pull request mixed a rename of 40 files with the queue logic change, so I could not see the logic change in the diff."
- **Timely.** Give it soon, while the person remembers the context. Feedback saved for a quarterly review is mostly useless and feels like an ambush.
- **About behavior, not character.** "You did not mention the timeout change in the description" is something they can fix. "You are careless" is not.
- **Including impact.** Say why it matters: "so the reviewer missed it, and it broke the five-second limit in console mode."

Here is the same feedback given badly and well.

> Bad: "Your tests are a bit weak, you should probably be more thorough."

> Better: "In the merge pull request, the tests cover a guest with completions and an empty account, but not the case where both have the same item with different XP. That is the rule most likely to regress. Could you add that case? A property test that generates both stores would cover it well."

Give positive feedback with the same specificity. "Nice work" teaches nothing. "Splitting the protocol validation into its own module made the review much easier, because I could check every message type in one file" tells them what to repeat.

Give critical feedback privately and positive feedback publicly where appropriate. Ask before giving unsolicited feedback outside your normal review relationship: "Can I share an observation about the design review?"

## Being mentored well

Mentoring is a two-way relationship. If you are the one being mentored, you can make it far more valuable.

- **Bring questions.** Arrive at each session with two or three specific things. "How do you decide when a test should be a Playwright test instead of a unit test?" is a better use of time than "so, how is it going?"
- **Take notes.** Write down what you discussed and what you agreed to try. The [one-on-one notes template](../templates/one-on-one-notes.md) gives a simple structure: topics, decisions, actions, follow-ups.
- **Follow up.** Next time, report back. "I tried what you suggested on the flaky test. It helped, but here is what still happens." This shows the advice landed and gives your mentor something concrete to build on.
- **Ask for feedback directly.** "What is one thing I could do differently in my pull requests?" gets a more useful answer than waiting for someone to volunteer it.
- **Have more than one mentor.** One person for technical depth, another for navigating the organization, a peer who is a year ahead of you. No single person can cover everything.

## Key takeaways

- Mentoring shares knowledge, coaching asks questions that lead to the answer, and sponsoring creates opportunities; use all three, and do not default to only giving answers.
- Choose a pairing style for the goal: driver and navigator for general work, ping-pong with TDD for clear logic, strong-style with the newer person driving for onboarding.
- Plan a new teammate's first change to be small, real and end to end, such as one new error explanation with a fixture, a negative case, tests and a reviewed pull request.
- Give feedback that is specific, timely, about behavior and clear about impact, and make positive feedback just as specific.
- As a mentee, bring questions, take notes and follow up, so each session builds on the last.

## Try it

Write a five-day "first change" plan for a hypothetical new teammate, modelled on the one above but for a different small Hoist task: for example, adding a `noHardcode` check to one exercise, or adding a missing keyboard shortcut to the shortcut list. For each day, list what they will read, what they will build, what test proves it, and where you will pair. Then hold a 30-minute strong-style pairing session with a colleague on any small task, with them driving the whole time. Afterwards, ask them for one piece of specific feedback about your navigating and write it down using the [one-on-one notes template](../templates/one-on-one-notes.md).

## Senior signals

- When a teammate is stuck, they ask one or two guiding questions before offering an answer, and they keep their hands off the keyboard while the other person drives.
- New teammates they onboard ship a reviewed, tested change in their first week, following a written plan the senior prepared.
- Their feedback in reviews and one-on-ones points to a specific example, explains the impact and suggests a next step, for both praise and criticism.

---

Next: [Running meetings and design reviews](04-meetings-and-design-reviews.md)
