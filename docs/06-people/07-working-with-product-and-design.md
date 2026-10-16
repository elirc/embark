# Working with product and design

> **Reading time:** 13 minutes
> **Prerequisites:** [Communicating technical ideas](01-communicating-technical-ideas.md), [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md)
> **Summary:** Build better products by understanding why features exist, bringing options with costs instead of refusals, engaging early, and sharing ownership of design quality and accessibility with product managers and designers.

Engineers, product managers and designers are on the same side. All three want learners to succeed with the product. But each role sees a different part of the problem. Product sees users, priorities and deadlines. Design sees the experience, the details of interaction and the feel of the whole. Engineering sees what is possible, what it costs and what will break.

The best products come from teams where these views meet early and often. This chapter covers how to be the engineer that product and design want to work with: one who understands the purpose, brings options rather than refusals, and treats quality and accessibility as everyone's job.

## Understand the why

Before you can make good trade-offs, you need to know what the product is trying to achieve. For Hoist, SPEC.md section 3 lists six principles. Each one should shape engineering decisions directly:

| Principle | What it means for engineering choices |
|---|---|
| **Code within 30 seconds** | No sign-up wall; the landing editor must be interactive fast; anything that delays first run (a large bundle, a blocking request) is a product bug, not just a performance issue |
| **Every task has a visible result** | Checks must run quickly against fresh executions; helper libraries must record calls so the preview and the checker agree |
| **Small steps, checked automatically** | Feedback must be specific, never a bare "wrong"; check messages say what was expected and found |
| **Teach the mental model** | The tracer and visualizer are core, not extras; correctness of replay matters as much as the editor |
| **Local first** | Guest progress lives on the device; the guest merge must never lose work; offline must keep working for opened lessons |
| **Original throughout** | All copy, helper libraries and visuals are new; you do not borrow assets or wording |

When you know the principles, you can answer many questions yourself. Should the editor wait for the user's saved settings to load before becoming interactive? "Code within 30 seconds" says no: show the editor with defaults, apply settings when they arrive. You did not need a meeting for that.

When a request seems odd, ask about the goal before reacting to the solution. "What problem is this solving for learners?" often reveals a simpler way to meet the same need.

## Bring options with costs, not "no"

The fastest way to lose the trust of a product manager is to answer requests with "no" or "that is impossible." Almost nothing is impossible. Most things are expensive, risky or in tension with something else. Your job is to make those costs visible so the team can choose.

Compare two replies to a request to let learners share their finished projects with a link from the finish screen.

> **Unhelpful:** "We can't do that, sharing needs a backend."

> **Helpful:** "Three ways to do it:
> 1. Reuse the playground's share link. Files are compressed into the URL fragment, so there is no server work and no account needed. About one day, mostly UI on the finish screen. Large projects make long URLs, but our projects are small.
> 2. Store shared projects on the server with a short id. Nicer URLs, but needs a new table, moderation questions and signed-in users only. About a week.
> 3. Export as a file the learner can download. Half a day, but nothing to click for the person receiving it.
> I recommend option 1. The spec already describes the finish screen linking to the playground for sharing, so it fits what we planned."

The helpful version gives the product manager a real decision, with costs in time and trade-offs in user terms, and a recommendation. It also respects their role: they choose; you inform. [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) goes deeper on sizing and trimming options.

## Engage early

The cheapest time to influence a feature is before anyone has drawn it. Once a design is polished and a plan is agreed, every change feels like a setback.

Ask to see early sketches and rough plans. Look for:

- **Hidden technical cost.** A design where the visualizer's memory view updates live as the learner types sounds lovely. It also means tracing on every keystroke, which conflicts with the 2,000-step cap and the 400 ms preview debounce. Better to know now.
- **Easy wins.** Sometimes a small change in the design makes the build much simpler, and the designer does not mind. You only find these by talking early.
- **Missing states.** Designs often show the happy path. Engineers are good at asking "what if?"

Engaging early does not mean taking over. Ask questions, flag costs, suggest alternatives, and leave the product and design decisions with the people who own them.

## Out-of-scope requests

Sometimes a request falls outside what the product has agreed to build. Hoist's spec is explicit about some of these: payment processing, social features, forums and comments, and an AI tutor are all out of scope.

Suppose a product manager says: "Learners keep asking how they can talk to each other. Can we add comments under each lesson?"

A poor response quotes the spec at them: "Out of scope, see section 3." It is accurate and unhelpful. It treats the spec as a wall rather than as a shared agreement that can be revisited deliberately.

A better response separates three things:

1. **Acknowledge the need.** Learners wanting to talk to each other is real information.
2. **Explain the current agreement and why it exists.** Comments bring moderation, abuse reporting, privacy obligations and content policy work. The spec leaves them out so the team can focus on the core learning experience.
3. **Offer a path.** If the team wants to change scope, that is a product decision with real costs. Meanwhile, what can be done within scope?

As a message:

> "That makes sense; learners do want to connect. Comments are out of scope in the spec mainly because of moderation and privacy work, which we have not planned for. If we want to revisit that, I can write up what it would take so we can weigh it against milestone 8. Inside current scope, the playground share link already lets learners send each other working code with no accounts or server storage. We could make that more visible from the finish screen in a day. Would that help in the meantime?"

The spec also plans for some future requests. For an AI tutor, it calls for an `AssistantProvider` interface in the hint panel, with a no-op default. For payments, a `BillingProvider` interface whose default says billing is not configured, with `BILLING_ENABLED` off. These are **extension points**: deliberate seams where future work can plug in without rewriting the core. When product asks for one of these, you can say "not now, but here is exactly where it would go, and the work is mostly the provider." That turns "no" into "not yet, and it is designed for." [Designing for change](../02-design/01-designing-for-change.md) explains how to design seams like these.

## Working with design

### Shared language: design tokens

Hoist's spec defines its visual language as tokens: CSS variables for colors, spacing, radii and type sizes, with light and dark values. Tokens are a contract between design and engineering. When a designer says "use the muted text color," you both mean the same variable. When the designer adjusts a value, it changes everywhere at once.

Respect the contract. Do not hard-code a hex value because it is "close enough." If a design needs a value that is not a token, raise it: either the token set is missing something, or the design can use an existing one. The spec also calls for a unit test that checks every text and background token pair for AA contrast, which turns a design rule into an automated one.

### Quiet success, careful red

The spec's behavior rules are opinionated: success feedback is brief and quiet (a tick, a color shift, an XP count; no confetti, no sound by default), failure feedback is neutral in tone, and red is never used except for real errors. Motion stays under 200 ms and honors reduced motion.

Imagine a designer proposes a confetti burst when a learner finishes a project. How do you respond?

Not with "the spec says no confetti." Start from the why. The quiet feedback rule exists because Hoist is meant to feel like a calm workshop where the learner's own output is the most colorful thing on screen, and because celebration that fires every few minutes quickly becomes noise. Then look for what the designer is really after: a sense of achievement at a big milestone.

> "I like marking the end of a project; it is a bigger moment than a task. The spec asks for quiet success feedback and motion under 200 ms, and confetti would cut against both, plus we would need a reduced-motion version anyway. What if the finish screen shows the learner's own finished drawing full-size with a short scale-in, then the XP total? That keeps their work as the celebration. Happy to prototype both in an afternoon so we can compare."

You have engaged with the goal, explained the constraint in terms of the product's identity, and offered a prototype to settle it. If the team decides confetti is worth it, that is a deliberate change to the design direction, recorded as such, not a quiet exception.

### Accessibility is shared ownership

Accessibility is not the designer's job, nor the engineer's. It belongs to both. Designers choose contrast, sizes, focus styles and layouts that work for everyone. Engineers implement semantics, keyboard support, focus management and live regions. Either can undo the other's work.

On Hoist, some requirements need both roles from the start: the editor's escape from Tab capture (Esc, then Tab) must be designed into the UI and announced; canvas previews need text descriptions generated from helper calls; the console output is a live region; and everything must work at 360 px wide. Raise accessibility in design reviews, not after the build. [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) covers the engineering side in depth.

### Prototypes settle arguments

When engineering and design disagree about how something will feel, build a rough prototype. A quick branch where the designer can try the pane resizing by keyboard, or see the tracer's flash on changed values at real speed, answers questions that static mockups cannot. Prototypes also surface performance problems early: an animation that looks fine in a design tool may stutter on a mid-range laptop.

Label prototypes clearly as throwaway, so nobody mistakes them for finished work.

### The states nobody drew

Designers often show the main state of a screen. Engineers must build every state. Before you start, list the states and ask about the ones that are missing:

| State | Question to ask | Hoist guidance in the spec |
|---|---|---|
| **Empty** | What does a new user see? | Empty states teach: an empty dashboard shows the first step, not a blank grid |
| **Loading** | What shows while content arrives? | Skeletons shaped like the content |
| **Error** | What if the save fails or the sync is offline? | Neutral, specific messages; red only for real errors |
| **Small screen** | What happens at 360 px? | Below 900 px, tabs for Instructions, Code and Result with a sticky Check |
| **Long content** | What if the name or code is very long? | Not specified; decide with the designer and record it |
| **Reduced motion** | What replaces the animation? | Honor the system setting and the in-app one |

Ask early, as a list, rather than discovering each missing state in the middle of the build. Designers usually appreciate it, and the answers are often quick.

## Writing acceptance criteria together

Acceptance criteria are the testable conditions that tell everyone when a feature is done. Writing them together with product and design, before the build, prevents most "that is not what I meant" moments.

Good acceptance criteria are specific, observable and testable. Compare:

> **Vague:** "The hint button should be more visible when learners are struggling."

> **Testable:**
> - After three failed checks on the same task, the hint control moves to the top of the instructions pane and uses the accent color.
> - The change is announced to screen readers as a status message.
> - With reduced motion on, the control appears without animation.
> - Passing the task, or moving to another task, returns it to its normal position.
> - Works at 360 px, where the control appears in the Instructions tab.

The second version comes from the spec's rule about surfacing hints after three failures, made concrete enough for a designer to draw, an engineer to build and a test to verify. Each line could become a Playwright test. Writing them is a short conversation, and it is one of the highest-value things you can do with a product manager and designer before any code is written.

## Key takeaways

- Learn the product's principles well enough to answer routine questions yourself; for Hoist, the six principles in SPEC.md section 3 settle many engineering choices.
- Reply to requests with options, costs in time and user terms, and a recommendation, leaving the decision with the person who owns it.
- Engage early with sketches and plans to surface hidden costs, easy wins and missing states before designs are finished.
- Handle out-of-scope requests by acknowledging the need, explaining the agreement and offering a path, using extension points such as `AssistantProvider` and `BillingProvider` to turn "no" into "not yet."
- Treat design tokens, quiet feedback, accessibility and every non-happy-path state as shared work, and write testable acceptance criteria together before building.

## Try it

Pick one screen in your current product, or Hoist's project workspace as described in SPEC.md section 5.6. List every state it can be in (empty, loading, error, offline, 360 px, very long content, reduced motion) and note which ones have a design and which do not. For the missing ones, write a short message to a designer that asks about them as a list, with a suggested answer for each. Then take one feature and write five testable acceptance criteria for it in the style above. If you want a related exercise, [Exercise 11: Cut a 12-step project to 6](../07-practice/11-cut-a-project-in-half.md) practices the scoping conversations this chapter describes.

## Senior signals

- When product asks for something expensive or out of scope, they reply in writing with options, costs and a recommendation, and point to the relevant extension point where one exists.
- They review designs before the build and send a list of missing states and accessibility questions, rather than discovering them mid-implementation.
- They co-write acceptance criteria with product and design that each map to a test, and they push back on design-direction exceptions by offering a prototype rather than a flat refusal.

---

Next: [Leading a technical project](08-leading-a-technical-project.md)
