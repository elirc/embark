# Influence without authority

> **Reading time:** 13 minutes
> **Prerequisites:** [Communicating technical ideas](01-communicating-technical-ideas.md)
> **Summary:** Change how your team builds things by earning trust, understanding what others need, and making the better path the easy one, without needing anyone to report to you.

As a junior engineer, you mostly influence your own code. As you grow, the problems worth solving start to cross boundaries: a security fix that touches three modules owned by three people, a lint rule that changes how everyone writes code, a design choice that a product manager has to accept. Nobody has to do what you say. You still need things to change.

Influence without authority is the skill of getting good ideas adopted when you cannot order anyone to adopt them. It is not manipulation and it is not politics in the bad sense. It is mostly about being trustworthy, being useful and reducing the cost of saying yes.

## Where influence comes from

### Credibility from doing the work

The most reliable source of influence is a track record. If your pull requests are well tested, your estimates are honest and your past warnings turned out to be right, people listen when you raise a concern. If you propose big changes but rarely ship small ones, people discount what you say, even when you are right.

Credibility is local and specific. Being trusted on the runner does not automatically make you trusted on the content pipeline. Before you push for a change in an area, it helps to have contributed there: fixed a bug, reviewed a few pull requests, written a test.

### Understanding what others want

Everyone on the team is trying to achieve something. The product manager wants milestone 6 to ship on time. The designer wants the workspace to feel calm. The engineer who wrote the module you want to change wants it not to break, and possibly wants credit for the original design.

Before you propose a change, write down, at least in your head, what each affected person cares about. Then frame your proposal in their terms. "This makes the sandbox more secure" matters to you. "This means we can tick the storage isolation acceptance criterion without a manual audit" matters to the person tracking milestone 12.

Ask before you assume. "What would make this hard for you?" is one of the most useful questions you can ask a colleague whose work your proposal affects.

### Making the change easy

People say no to work, not to ideas. A proposal that implies "someone should spend a week on this" competes with everything else on the roadmap. A proposal that arrives with a draft pull request, a migration plan and passing tests competes with almost nothing.

When you want a change, do as much of it as you reasonably can before asking:

- Draft the design doc instead of asking someone to write one.
- Open the pull request, even as a draft, so people can see the size of the change.
- Write the migration or codemod, so adopting a new pattern costs others a review, not a rewrite.
- Run the new lint rule against the codebase and fix the existing violations yourself.

This also tests your idea. Many proposals look simple until you try to build them.

### Small experiments over big debates

A debate about whether something will work can go on for weeks. An experiment often settles it in a day. If two people disagree about whether a Web Worker can reach IndexedDB, the fastest path is a ten-line test that tries. If the team is unsure a new check type is worth the complexity, build it behind a flag for one lesson and look at the result.

Experiments also lower the stakes. "Let us try it on one module for two weeks and then decide" is much easier to agree to than "let us change how we do everything."

### Data and prototypes

Opinions compete with opinions. Evidence tends to win. Useful evidence in a codebase like Hoist includes a failing test that demonstrates a bug, a Lighthouse report before and after a change, a profile showing where time goes, a list of every place a pattern appears, or a working prototype people can click.

Be honest with data. Show the evidence that weakens your case too. If you hide it and someone else finds it, you lose far more credibility than the argument was worth.

## Worked example: moving the worker into the sandboxed frame

Here is how a mid-level engineer, call her Ana, might get a significant design change adopted on Hoist.

**The finding.** During a threat-modelling session for milestone 2 (the method is in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md)), Ana notices a gap. The design in SPEC.md runs `dom` and `canvas` modes in an `<iframe sandbox="allow-scripts">`, which has an opaque origin and cannot reach the app's storage. But `console` mode runs in a Web Worker created by the page. A worker runs in the origin of the document that created it. So learner code in console mode could, in principle, open the app's IndexedDB and read or erase guest progress, or send same-origin requests. The spec's acceptance criteria say learner code cannot read storage, and that tests must try and confirm failure.

**What Ana could do badly.** Post in the team channel: "The runner architecture is insecure. We need to redesign it." This is alarming, vague and implicitly blames whoever built the runner. It invites defensiveness and a long thread.

**What Ana does instead.**

1. **Proves it.** She writes a failing Playwright test: in console mode, learner code tries to open the guest progress database. The test shows it succeeds. Now the problem is a fact, not an opinion.
2. **Talks to the owner first.** Before posting anything public, she messages Ben, who built the worker runner. "I think I found a gap in console-mode isolation. Here is a failing test. Can we look at it together before I write it up?" Ben is far more likely to help fix something he heard about privately than something he was surprised by in a channel.
3. **Lays out options with costs.** Together they list three approaches: create the worker from inside the opaque-origin sandboxed frame; delete or replace dangerous globals in the worker before learner code runs; run console mode in the iframe without a worker at all. For each, a short note on effort, risk and what it does to the 5-second timeout behavior.
4. **Makes a recommendation and drafts the change.** Ana recommends the first option, because it gives all three run modes a single isolation model and fails safe: if someone forgets to block a new global, the opaque origin still protects storage. She opens a draft pull request that moves worker creation into the frame, keeps the host's timeout, and turns her failing test green. The draft shows the change is contained to `lib/runner/`.
5. **Frames it in others' terms.** In the design write-up, she notes that this approach turns an acceptance criterion into an automated test, and that it adds about two days to milestone 2. She does not hide the cost.
6. **Credits others.** The write-up says the original worker design made this change small, because the protocol was already message-based. Ben reviews and co-presents it.

The team adopts the change with little argument. Not because Ana was senior, but because by the time anyone was asked to decide, the decision was easy.

## Worked example: proposing a custom lint rule

Suppose you notice that two pull requests in a month added `window.addEventListener("message", ...)` handlers outside `lib/runner/`. Both skipped the protocol validation the spec requires for every message. Code review caught one. The other merged.

You want a lint rule that forbids message listeners outside the runner's protocol module, so validation cannot be bypassed by accident. Lint rules affect everyone, so this needs buy-in.

A good path:

1. **Start with the problem, not the rule.** Share the two examples and why they matter: an unvalidated message handler is a way for sandboxed code to influence the host.
2. **Show the rule is cheap.** Often you do not need a custom plugin at all. A built-in restricted-syntax rule with a file override can do the job:

*Illustrative sketch, not code from the repository.*

```js
// eslint.config.js (excerpt)
export default [
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["lib/runner/protocol/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='addEventListener'][arguments.0.value='message']",
          message:
            "Listen for sandbox messages through lib/runner/protocol, which validates them.",
        },
      ],
    },
  },
];
```

3. **Run it and fix the fallout yourself.** Report the result: "Two existing violations, both fixed in this pull request."
4. **Make the error message teach.** The message tells the reader where to go instead. A rule that only says "not allowed" breeds frustration and disable comments.
5. **Offer an exit.** Agree on how to disable it in a genuine exception (an inline disable with a reason), so the rule is not seen as a trap.

The broader thinking on rules as a team agreement is in [Linting, formatting and types as a team contract](../03-quality/06-linting-formatting-and-types.md).

## Picking battles

You cannot argue every point. If you push hard on everything, people stop distinguishing your important concerns from your preferences. Before you dig in, ask:

- **Is it reversible?** A variable naming style can be changed later. A database schema or a public URL format is harder. Spend your influence on the hard-to-reverse things.
- **Does it affect users or safety?** Sandbox isolation, accessibility, data loss. These deserve persistence.
- **Is it my preference or a real problem?** If you cannot describe a concrete failure the other approach causes, it is probably preference.

Letting small things go is not weakness. It builds the goodwill you will need for the big ones.

## Disagree and commit

Sometimes you make your case well and the team still decides the other way. Once a decision is made by the person or group who owns it, commit to it fully. Build the chosen approach as well as you would have built your own. Do not slow-walk it or say "I told you so" when it hits trouble.

Committing does not mean pretending you agreed. It is fine to say "I still think B was better for these reasons, and I am going to make A work." It also helps to agree up front on what evidence would reopen the question: "If we see more than a handful of flaky timeout tests from the iframe approach, let us revisit." That turns a future disagreement into a check of agreed facts.

## Building coalitions

Big changes rarely succeed with one advocate. Before a design review, talk individually to the people most affected. Hear their concerns early, adjust the proposal, and ask whether they would support it. People who helped shape an idea defend it. People who saw it first in a meeting tend to look for holes.

This is not about lining up votes in secret. Be open that you are gathering feedback. The goal is that by the time the group meets, the hard objections have already been heard and addressed. The mechanics of that meeting are covered in [Running meetings and design reviews](04-meetings-and-design-reviews.md).

## Giving others credit

Influence grows when you share credit generously. Name the people who found the problem, reviewed the change, or built the thing your change depends on. Do it in public: in the pull request description, the status update, the release note.

There is a practical reason too. People are more willing to help someone who makes their contributions visible. And when it is time for others to talk about your work, as in the evidence-gathering described in [Career ladders and how to use them](06-career-ladders.md), they remember who gave them credit.

## Anti-patterns

**Being right loudly.** You may be correct, but if you are dismissive, sarcastic or impatient while being correct, people will resist the idea to resist you. Tone is part of the argument. "This is obviously broken" makes the author defend themselves. "I think this lets console code reach storage; here is a test" makes them look at the test.

**Escalating too early.** Going to a manager or tech lead before you have talked to the person directly turns a technical disagreement into a personal one. Escalate when you have tried directly, the stakes justify it, and you can describe both positions fairly. When you do escalate, tell the other person first: "We see this differently and it is blocking milestone 2. I would like to ask Priya to decide. Can we write up both options together?"

**Re-litigating.** Raising a settled decision again, without new information, wastes time and erodes trust. If you have new evidence, bring it and say clearly what is new. If you do not, commit. Decision records, described in [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md), help here: they show what was considered and why, so the team can tell whether an argument is genuinely new.

**Proposing without doing.** Long documents that recommend work for others, with no draft, prototype or offer to help, are easy to agree with and never acted on.

## Key takeaways

- Influence rests on credibility you build by shipping reliable work in the area you want to change.
- Understand what each affected person cares about and frame your proposal in their terms, asking rather than assuming.
- Lower the cost of yes: draft the doc, open the pull request, write the migration and fix existing violations yourself.
- Settle disagreements with failing tests, small experiments and prototypes rather than long debates, and show the evidence that weakens your case too.
- Pick battles by reversibility and user impact, commit fully once a decision is made, and avoid being right loudly, escalating early or re-litigating.

## Try it

Pick one improvement you believe your current team should make, for example a lint rule, a test you think is missing, or a change to how pull requests are described. Before proposing it, write down who it affects and what each of them cares about. Then build the smallest possible proof: a failing test, a draft pull request, or a run of the rule against the codebase with a count of violations. Share it first with the one person whose work it touches most, and adjust based on what they say. If you want a Hoist-shaped version, use the findings from [Exercise 10: Threat-model the sandbox](../07-practice/10-threat-model-the-sandbox.md) and write the proposal for the fix you consider most important.

## Senior signals

- When they raise a problem, they bring a reproduction, options with costs and usually a draft fix, not just a warning.
- They talk privately with the owners of affected code before proposing changes in public, and those owners often end up co-presenting the change.
- When a decision goes against them, they say so once, name what evidence would reopen it, and then visibly commit to making the chosen approach work.

---

Next: [Mentoring and pairing](03-mentoring-and-pairing.md)
