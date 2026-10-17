# Giving and receiving feedback

> **Reading time:** 20 minutes
> **Prerequisites:** [Communicating technical ideas](01-communicating-technical-ideas.md), [Mentoring and pairing](03-mentoring-and-pairing.md), [Code review](../03-quality/05-code-review.md)
> **Summary:** Give feedback that is specific, timely and about behaviour and its effect, receive it without defending, and make it flow in every direction on a team, including upward and in writing.

**Feedback** is information about the effect of something a person did, given so that they can choose what to do next. Three parts of that definition matter. It is about something the person *did*, not who they are. It describes an *effect*, not only an opinion. And the person *chooses*: feedback informs a decision, it does not make one.

The argument of this chapter is that **a team learns only as fast as feedback moves through it, and senior engineers are the people who make it move.** They give specific feedback early, while it is still cheap to act on. They take feedback well, so people keep giving it to them. And they ask for it on purpose, instead of waiting for a performance review to tell them what everyone already knew.

[Mentoring and pairing](03-mentoring-and-pairing.md) has a short section on feedback to someone you mentor. This chapter goes further: feedback between peers, upward to leads, feedback you receive, written feedback for performance cycles, and repeated problems. Pull request comments belong to [Code review](../03-quality/05-code-review.md), and interview feedback to [Interviewing and hiring as an engineer](09-interviewing-and-hiring.md). This chapter is about behaviour and people.

| Direction | Typical example | What makes it hard | What helps most |
|---|---|---|---|
| To a peer | "The merge went in before CI finished" | No authority; you still work together tomorrow | A clear structure and a real question |
| To someone junior | "Your design doc has no rollback plan" | Your words carry extra weight | Explaining why it matters, and offering time |
| To someone senior or your manager | "The rewrite in review left me unsure what to change" | Fear of consequences | Narrow, specific, and about your own experience |
| To you | "Your reviews are slow" | The urge to explain or defend | Listening, asking for an example, deciding later |
| In writing, for a performance cycle | A peer review form | It is permanent and read by people who were not there | Evidence, impact, one growth area |

## Why feedback is an engineering skill

It is easy to file feedback under "soft skills", next to being pleasant in meetings. That undersells it. Engineers already rely on feedback loops everywhere: a type checker, a failing test, a CI job, a profiler, a postmortem. Each is valuable for the same reasons. It is fast, it is specific about what went wrong, and it arrives while the change is still small and cheap to fix.

Feedback between people is the same kind of loop with a slower, noisier signal. Hoist's `npm run validate:content` (`scripts/validate-content.ts`) checks schemas, references, links and standards, then runs every solution and wrong example in headless Chromium. Nobody would accept a validator that reported problems once a quarter, in vague words, to someone other than the author. Yet many teams handle feedback about how people work exactly that way.

Three things happen when feedback does not move:

- **Small problems become habits.** A teammate who skips a check once and hears nothing will skip it again. By the third time, it is "how they work".
- **Good practice does not spread.** If nobody says "that property test was exactly right", its author does not know it was valued, and nobody else learns to copy it.
- **Surprises arrive late.** The engineer who learns in a performance review that their design docs have been hard to review for six months has lost six months of chances to fix it.

Seniority makes this more important: less feedback reaches you unprompted, and your own feedback shapes others more.

## Kinds of feedback

**Reinforcing or redirecting.** **Reinforcing feedback** tells someone to keep doing something because it worked. **Redirecting feedback** tells someone that something had an effect they probably did not want, and invites a change. People often call these "positive" and "negative", but those words suggest one is pleasant and the other is an attack. Both are information, and both should be just as specific.

**Everyday or formal.** **Everyday feedback** happens in the flow of work: after a meeting, in a direct message, in a one-on-one. **Formal feedback** follows a schedule set by the organisation, most often the written **peer review** in a **performance cycle**: the periodic process, often every six or twelve months, in which a manager assesses each person's work with written input from colleagues.

| | Everyday | Formal |
|---|---|---|
| **Reinforcing** | "Splitting that pull request in two made the review fast" | A peer review that names the property test and what it prevented |
| **Redirecting** | "Can we talk about the merge yesterday?" | One growth area in a peer review, with evidence |
| **Best timing** | Within a day or two | On the cycle's schedule, but never the first time the person hears it |
| **Main risk** | Saying nothing because it feels small | Vague words, or surprising the person |

The most important cell is "never the first time the person hears it". Formal feedback should summarise everyday feedback that already happened. If a peer review contains news, the everyday loop failed.

Watch the balance too. Many engineers give only redirecting feedback, because problems demand attention and things that work do not. People who hear only what is wrong learn little about what is right, and start to hear any message from you as criticism. Give more reinforcing feedback than redirecting, and keep both specific.

## A structure: situation, behaviour, impact, request

Specific feedback is hard to produce under pressure, so it helps to have a shape to fill in. This one comes from the Situation-Behavior-Impact model of the Center for Creative Leadership; the explanation, and the fourth part, are this handbook's own.

1. **Situation.** When and where it happened, precisely enough that the person can remember it. "In Tuesday's design review", not "lately".
2. **Behaviour.** What the person did or said, as a camera would record it. "You merged the pull request before the `ci` job finished", not "you were careless". If you cannot describe it without an adjective about their character, you have not yet found the behaviour.
3. **Impact.** What happened as a result, to you, the team, users or the system. This is what makes feedback worth acting on, and it is the part most often left out.
4. **Request or question.** What you would like to happen next, or a real question about what you saw. A question is often better, because you rarely know the full story. "What made it hard to wait for CI?" may reveal that the check is too slow, which you can fix together.

Test the behaviour part by asking whether the person could dispute it as a fact. "You merged before CI finished" can be checked. "You don't care about the build" can only be argued about.

The structure also keeps you honest about impact. If you cannot name one, the feedback may be about your taste. Taste is allowed, but say so: "No impact I can point to; I just find shorter functions easier to read."

## Four worked examples on Hoist

Each example shows a weak and a strong version. The people and events are invented. The code paths, scripts and rules are real. None of the strong versions is a script; the words should sound like you.

### A content change that turned CI red for everyone

Jonas added a lesson and merged it before the pull request's checks finished, without running `npm run validate:content` locally. The contributor guide in `README.md` says to run the validator after adding content and commit `lib/content/registry.generated.ts`, which the validator regenerates. In CI it does not regenerate: the flag list at the top of `scripts/validate-content.ts` says `--check-registry` is implied when `CI` is set, so a stale registry is an error. The `ci` job in `.github/workflows/ci.yml` runs `npm run ci`, which ends with the validator, so `main` went red. GitHub tests each pull request merged with `main`, so every open pull request failed on its next run too.

> Weak: "Hey, please be more careful with the build. Everyone's blocked."

This names no situation and no behaviour, so Jonas has to guess what "careful" means. "Everyone's blocked" is impact, but stated as blame.

> Strong: "Yesterday afternoon the lesson pull request was merged before its `ci` job finished, and the validator had not been run locally, so the registry was stale. `main` was red for about three hours, and four open pull requests failed for reasons that had nothing to do with them. Mei and Sam both spent time debugging their own code. Could you run `npm run validate:content -- --only tracks/<track>` before pushing content, and wait for `ci` before merging? Also, was something making it hard to wait? If the full run is too slow, I would like to know, because we could fix that."

The strong version gives the time, the action and the cost, then one request and a real question. If the answer is "the run is so slow I stopped waiting", the fix may be a team change, not only a change in Jonas.

### A reviewer who found a merge bug with a property test

`lib/progress/merge.ts` merges two copies of a learner's progress. Its header says the merge is **commutative** (merging a with b equals merging b with a), **associative** (how you group several merges does not matter) and **idempotent** (merging a copy with itself changes nothing), so sync order never changes the result. For saved code the newer copy of each file wins, and "on a tie the longer text, then the lexicographically greater text". `tests/unit/merge-properties.test.ts` checks the three properties over seeded random snapshots (300 seeds for commutativity and idempotence, 120 for associativity), and has a test for that tie-break.

Imagine the tie-break was missing from the first version. Amara, reviewing it, did more than read the diff. She wrote a seeded test that merged random pairs both ways and compared the results. It failed when two copies of a file had the same `fileUpdatedAt`: whichever came first won, so two devices could keep different code depending on which synced first.

> Weak: "Great review, thanks Amara!"

That is kind, and it teaches nothing. Amara does not learn which part was valuable, and nobody reading it learns to copy her.

> Strong: "In your review of the saved-code merge, you wrote a property test instead of reasoning through cases by hand, and it found that equal timestamps made the merge depend on order. That bug would have shown up as two devices quietly keeping different code, which is very hard to trace from a learner's report. The tie-break rule in `merge.ts` and the test that guards it came from that review. Please keep doing this for any code that claims a property. Would you show the approach at Thursday's team session?"

This is **specific reinforcing feedback**: the behaviour (a property test instead of hand-picked cases), the impact (a bug that would have been hard to find later), and a request that spreads the practice. It suits a public setting. For the technique, see [TDD and property thinking](../03-quality/02-tdd-and-property-thinking.md) and the [guest merge property tests exercise](../07-practice/08-guest-merge-property-tests.md).

### A design doc with no rollback plan

Hoist remembers deleted saved code, so that another device with an old copy does not bring it back. The `code_deletions` table is created in `drizzle/0002_code_deletions.sql`, `lib/progress/server.ts` sets `CODE_DELETION_TTL_MS` to 90 days, and `signInMerge` in `lib/progress/sync.ts` removes code listed in a full sync response's `codeDeletes`. Suppose Priyanka, two months into the team, wrote the design doc for this. Every section of the [design doc template](../templates/design-doc.md) is filled in except "Rollout and rollback".

> Weak: "This isn't ready for review. Needs a rollback plan."

Accurate and discouraging. It does not say why rollback matters more here than usual, so Priyanka will add "revert the commit" and learn nothing.

> Strong: "The doc is clear, and the 'newer copy wins' rule is easy to check against the tests. The 'Rollout and rollback' section is empty, and here it matters more than usual. Once a deletion record reaches a device, `signInMerge` removes that learner's code, and reverting the server would not bring it back. Before Thursday's review, could you add what we would watch after release and how we would stop deletions spreading if the rule were wrong? If you are not sure what fits, I have twenty minutes tomorrow."

It opens with what works because that is true and useful, not to soften what follows. The behaviour is concrete: the section is empty. The impact is specific to this design: data loss a revert cannot undo. The offer of time matches the stretch. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) shows what a good answer looks like.

### A senior who rewrote a junior's pull request

Lena, a senior engineer, reviewed Tomás's first change to the offline queue. Instead of commenting, she pushed four commits that replaced his approach with hers, and wrote "Cleaned this up, merging." Her version was better. Two days later Tomás asked her to "just do the next one". You are Lena's peer, and you saw it.

> Weak: "You're too controlling in reviews. People are scared of you."

This is about Lena's character, and "people are scared" is a claim she cannot check. She will defend herself, and she would be right to.

> Strong: "Can I share something about the offline queue pull request? On Monday you pushed four commits that replaced Tomás's approach, and merged it. The code is better, and I understand wanting it right. But he did not get to see why his version had problems, and on Wednesday he asked you to do the next one. I am worried he is learning to hand work over instead of improving it. Next time, would you leave comments and let him make the change, maybe with a short pairing session? Or was there a reason this one had to go in fast that I missed?"

It asks permission first, because this is outside the usual review relationship between peers. The closing question leaves room for a real reason: rewriting is sometimes right, for example during an incident. [Mentoring and pairing](03-mentoring-and-pairing.md) explains why letting the other person drive matters.

## Timing, setting and medium

**Timing.** Give everyday feedback within a day or two, while both of you remember the details. Wait if the person is in the middle of an incident and cannot act on it yet. Wait, too, if you are angry: feedback given to relieve your own frustration is rarely specific. Writing down the situation, behaviour and impact is often enough to calm down.

**Private or public.** Default to redirecting feedback in private and reinforcing feedback in public, if the person is comfortable with that. Public correction makes most people defend themselves in front of colleagues, which stops them hearing it. Some people dislike public praise; the [one-on-one notes template](../templates/one-on-one-notes.md) has a "Preferences" row for how each person likes to receive feedback.

**Written or spoken.** Spoken feedback carries tone and allows a conversation, so it suits redirecting feedback. Written feedback is precise and leaves a record, so it suits reinforcing feedback and follow-ups. A good pattern is to talk first, then write down anything you agreed. Avoid redirecting feedback by message alone, because people tend to read text as harsher than it was meant.

**Remote.** Remote teams have fewer small moments for feedback in passing, so create them. Use a video call for anything redirecting, check how it was received ("How does that sound to you?"), and follow up in writing.

**Across cultures.** Expectations about directness vary widely between countries, and even between teams. In some settings "this is wrong" is normal and respectful; in others it is a serious rebuke. Neither is correct. On a mixed team, ask "How direct would you like me to be?", and rely on the structure rather than on tone. A situation, a behaviour and an impact are clear in any culture, while hints and softening phrases are easy to miss, especially in a second language. Avoid sarcasm and idioms for the same reason.

## Feedback on work, feedback on a person

A comment on a pull request is feedback on work: this line has a bug, this name is unclear. [Code review](../03-quality/05-code-review.md) covers how to write those, including labelling each comment as blocking, suggestion, question or nit. This chapter is about the layer above: how someone works, which is behaviour over time and across many pieces of work.

| | Feedback on work | Feedback on behaviour |
|---|---|---|
| Example | "This merge rule is not commutative when timestamps tie" | "In the last three reviews you rewrote the change instead of commenting" |
| Where it goes | The pull request or the doc | A private conversation |
| How long it matters | Until the change merges | Until the pattern changes |
| Risk if mixed up | A code comment that reads as a personal attack | A habit treated as a one-off |

Keep the line clear both ways. Do not use review comments to make points about a person ("as usual, no tests"). And do not describe character when you mean behaviour. "You are unreliable" is about who they are. "You merged before CI finished twice this month" is about what they did, and they can change it.

## Receiving feedback

If you react badly to feedback, people stop giving it, and you lose the best information you have about your own work. In *Thanks for the Feedback*, Douglas Stone and Sheila Heen argue that the receiver shapes the exchange at least as much as the giver: clumsy feedback taken well often beats polished feedback taken badly.

A sequence that works:

1. **Listen to the end.** Do not interrupt to explain. Your explanation may be right, but it can wait.
2. **Ask for an example.** "Can you point me to one time that happened?" turns a vague comment into something you can examine, and shows you are taking it seriously.
3. **Separate what was said from how.** Badly delivered feedback can still be correct. Look for the useful part, even if the tone annoyed you.
4. **Thank them.** Not because they were right, but because it took effort and some risk.
5. **Decide later.** You do not have to agree or disagree on the spot. "Let me think about that" is a complete answer.
6. **Follow up.** Tell them what you changed, or why you changed nothing. This is the step most people skip, and the one that most affects whether they tell you anything again.

**When you think it is wrong.** Sometimes it is, so check before you decide. Ask for a second example, ask a third person, and look at the evidence: if someone says your reviews are slow, look at how long your last ten took. If it is still wrong, say so calmly, with the evidence, and say what you are taking from it anyway: "My median first response was under a day. But the two that took a week were both yours, so I can see why it felt that way. I will tell you up front when I am going to be slow." Feedback that is wrong in general is often right about something specific.

## Asking for feedback well

"Any feedback?" almost guarantees a useless answer. An honest reply takes effort and some risk, and "Looks good!" takes neither. Narrow questions work far better. They are easier to answer, they show which kind of feedback you want, and they make criticism safe, because you asked for it.

| Broad question | Narrow question |
|---|---|
| "Any feedback on the design doc?" | "What one thing would have made this design doc easier to review?" |
| "How did the meeting go?" | "Was there a point in the review where you wanted to speak and did not?" |
| "How am I doing?" | "What is one thing I could do more of to work at the next level?" |
| "Was my pull request OK?" | "Was there anything in this pull request you had to read twice?" |

Ask soon after the work. Ask different people: peers see how you collaborate, people you mentor see how you teach, and people more senior see your judgement. Ask more than once, because the first answer is often only polite. And write down what you hear. One comment is a data point; the same comment from three people is a pattern. [Career ladders and how to use them](06-career-ladders.md) covers collecting this over time.

## Upward feedback

**Upward feedback** goes to someone with more authority than you, such as your tech lead or manager. It is the hardest direction, and leaders receive the least of it. A manager who never hears that their one-on-ones are rushed cannot fix them.

- **Use an invitation.** When a manager asks "Is there anything I could do differently?", treat it as a real question and have one small, specific answer ready.
- **Keep it narrow and about your own experience.** "In the last two planning meetings the decision came in the final five minutes, and I left unsure what to build" is safer and more useful than "planning is chaotic". You can always speak with authority about your own experience.
- **Give reinforcing feedback upward too.** It is an easier place to start. "The written decision note after the design review was really useful; I went back to it twice" tells your lead what to keep doing.

> Weak: "The one-on-ones aren't very useful."

> Strong: "Can I give you some feedback on our one-on-ones? The last three started late and were mostly status updates, so I did not get to the career question I wanted to discuss. Could we move status to the written update and keep this time for my topics?"

If you tried carefully and it went badly, that is information too; take it to your manager's manager or someone else you trust.

## Written peer feedback for performance cycles

Written peer feedback is read by managers, sometimes by a promotion committee, and mostly by people who were not there. It is permanent, the reader cannot ask what you meant, and vague words in it have real consequences. The same rules apply, with more care.

**Evidence and impact, not adjectives.** Every claim should point to something a reader could check.

> Weak: "Amara is a great engineer and very detail-oriented. She is a strong reviewer and a team player."

> Strong: "In the spring, reviewing the saved-code merge in `lib/progress/merge.ts`, Amara wrote a property test that found the merge depended on sync order when two edits had the same timestamp. The fix and the test are still in the codebase. She then ran a team session on the approach, and two other engineers have since used it in their own reviews."

**One growth area, stated as plainly as the strengths.** A review with no growth area is not more generous, only less useful. Pick the one that would make the biggest difference, with an example: "Amara's design docs often leave out how a change would be rolled back. In the deletion records review this added a second round. Practising that section would get her designs approved faster."

**Avoid vague and biased words.** Some words appear much more often in feedback about some groups of people than others, and they describe personality rather than work.

| Avoid | Because | Write instead |
|---|---|---|
| "abrasive", "aggressive", "emotional" | Judges personality, and is often applied unevenly across groups | The behaviour and its effect: "interrupted twice during the review" |
| "a team player", "nice to work with" | Says nothing a reader can check | What they did: "paired with Tomás for three weeks on the sync client" |
| "brilliant", "a natural" | Credits talent, not work, and hides what to repeat | The work and its result |
| "needs more confidence" | A guess about feelings | The behaviour: "did not raise the rollback concern until after the review" |
| "lacks executive presence" | Undefined, and often measures resemblance to existing leaders | The situation and what a better outcome would have looked like |

A useful check: swap in the name of a colleague who differs from the person in some obvious way and read it again. If a sentence now sounds odd, look at it closely.

Write only about what you saw, and say so when something is second-hand. Never let the written review be the first time someone hears a criticism; if you would not say it to them directly, it does not belong in the form. For how the same evidence feeds a promotion case, see [Writing a promotion case](11-writing-a-promotion-case.md).

## Repeated issues and when to involve a manager

Most behaviour changes after one clear conversation. When it does not, escalate in steps.

1. **Say it again, and name the repeat.** "We talked about waiting for CI two weeks ago, and on Tuesday it happened again." The first time, they may have thought it was a one-off.
2. **Ask what is in the way.** Repeated behaviour often has a cause you cannot see: too much work, unclear expectations, or a tool that makes the right thing slow. Fix that cause if you can.
3. **Agree on something concrete**, and a time to check it: "Let's look again at the end of the month."
4. **Involve a manager** if the pattern continues after that and affects the team's work or other people. Tell the person first: "I have raised this twice and it is still happening, so I am going to talk to Priya." Going to a manager without telling the person first damages trust that is hard to rebuild.

Some situations skip the steps. Harassment, discrimination, threats, and anything that puts users or their data at risk go straight to a manager, or to whoever your organisation names for such reports. Those are not feedback problems. A manager is also the right person for issues outside your role, such as workload or a conflict between two people. Involving one then is not a failure; it is what the structure is for.

## Building the habit on a team

On many teams feedback is rare because nobody else gives it, so giving it feels like breaking an unwritten rule. Seniors can change that.

**Model it yourself.** Ask for feedback in public, with narrow questions, and visibly act on it. "Last week Sam said my review comments were hard to tell apart, so I have started labelling them" teaches the team that feedback is safe and useful. In *Radical Candor*, Kim Scott recommends asking for criticism before you start giving it, so people see that you can take it.

**Agree on norms and write them down.** For example: redirecting feedback in private, within a few days; reinforcing feedback specific, not "nice work"; nobody hears a criticism first in a performance review; anyone can give feedback to anyone. Written norms make upward feedback easier for a junior engineer, who is then following a team rule rather than taking a personal risk.

**Use retrospectives.** A **retrospective** is a short meeting after a project or period of work to review how it went, and it is a regular, low-risk place for feedback about process. [Leading a technical project](08-leading-a-technical-project.md) describes one, including having everyone write answers before discussion so quieter people can be critical. Keep the focus on the system, as [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) does: "the validator was slow enough that people skipped it" leads to a fix, while "Jonas skipped it" leads to silence.

## Key takeaways

- A team learns only as fast as feedback moves through it; treat feedback like any other engineering feedback loop, which must be fast, specific and given while the change is still small.
- Use the structure of situation, behaviour, impact, then a request or a real question; if you cannot describe the behaviour without a word about someone's character, keep looking.
- Give reinforcing feedback more often than redirecting feedback and just as specifically, give redirecting feedback in private and soon, and never let a formal review be the first time someone hears a criticism.
- Receive feedback by listening, asking for an example, thanking the person, deciding later and following up; when you think it is wrong, check the evidence before you say so.
- Ask for feedback with narrow questions, give it upward about your own experience, write peer reviews with evidence and one growth area, and escalate repeated issues in steps, telling the person before you involve a manager.

## Try it

Look back over your last two weeks of work: pull requests, design reviews, meetings and messages. Write three pieces of feedback using the structure in this chapter: one reinforcing, to a peer; one redirecting, to anyone; and one upward, to your lead or manager. Give each a situation, a behaviour, an impact, and a request or question, in no more than five sentences, and check that each behaviour line is something the person could dispute as a fact. Deliver one of the three, in the setting this chapter suggests for its kind. Then ask one colleague a narrow question about a recent piece of your work, such as "What one thing would have made my last design doc easier to review?", write down the answer, and tell them within a week what you did with it. Allow about 40 minutes for the writing; the delivery and the follow-up happen over the next week.

## Senior signals

- Their feedback names a specific situation, behaviour and impact, arrives within days, and includes at least as much reinforcing feedback as redirecting; nobody they work with is surprised by what they write in a performance review.
- When they receive criticism they ask for an example, thank the person, and come back later to say what they changed, and people keep giving them feedback as a result.
- They ask narrow feedback questions in public, give upward feedback calmly, and help the team agree on and follow written feedback norms, so feedback flows in every direction and not only through them.

---

Next: [Writing a promotion case](11-writing-a-promotion-case.md)
