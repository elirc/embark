# Building agents

> **Reading time:** 18 minutes
> **Prerequisites:** [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), [Designing for change](../02-design/01-designing-for-change.md)
> **Summary:** An agent is a model choosing tools in a loop until a stop condition holds; learn the loop, tools, planning, memory, stopping rules and human approval, and when a fixed workflow is the better choice.

An **agent** is a program in which a language model decides what to do next, your code does it, and the result goes back to the model so it can decide again. Each pass through that cycle is a **turn**. Each action the model can ask for is a **tool**: a function you wrote, with a name, a description and an input schema, that your code runs on the model's behalf. The cycle ends when a **stop condition** holds, and you design those conditions; the model does not.

Nothing in an agent thinks for itself between turns. There is a list of messages, a model call, a `switch` over tool names and a few `if` statements that decide whether to run another turn.

The hard part is deciding whether you need a loop at all, keeping the tools small, knowing when the work is really finished, and putting a person in front of actions that cannot be undone. This chapter covers those decisions with an illustrative agent that writes exercises for Hoist and checks them with Hoist's real content validator.

Running agents unattended (idempotent tools, sandboxing, timeouts, tracing) is [Agent reliability](07-agent-reliability.md); supervising coding agents is [AI in the development workflow](16-ai-in-the-development-workflow.md); one vendor's products are in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md). This chapter stays vendor-neutral.

## Workflow or agent

A **workflow**, in this chapter, is a fixed sequence of steps written in your code, with a model call at one or two known points. Your code decides the order. The model fills in content: it drafts, classifies, extracts or rewrites, and your code decides what happens with the result.

An agent hands the order of steps to the model. That buys flexibility and costs predictability. A workflow with two model calls costs about the same every time, fails in a small number of known ways, and can be tested like any other function. An agent might take three turns or thirty, and each run takes a slightly different path.

Most product features should be workflows. Reach for an agent only when two things are true: you cannot list the steps in advance, and you can tell when the result is wrong. Use this table to decide.

| Question | Points to a workflow | Points to an agent |
|---|---|---|
| Can you list the steps before you start? | Yes: the same steps for every input | No: the next step depends on what the last one found |
| How much is one completed task worth? | Little, and it happens often (per page view, per keystroke) | A lot, and it happens rarely (per new lesson, per bug fixed) |
| Is the model reliably good at each step? | Good at one narrow step, such as drafting text | Good at reading results and choosing the next action in this domain |
| What does an error cost? | High, and it reaches a user directly | Low, or it lands in a draft a person reviews |
| Can an error be detected automatically? | No, so you need a person to check every output anyway | Yes: a test, a validator or a compiler says pass or fail |

The last row matters most. An agent that cannot check its own work stops when it *believes* it is finished, and a model's belief is not evidence. An agent with a reliable check (an **oracle**, meaning a program that says whether the result is correct) can try, fail, read the failure and try again. The oracle is what turns a loop of guesses into a loop that converges.

### Three Hoist features, three answers

Hoist has no model-backed features today. Here are three it could add, run through the table.

- **Explain an error message in plain words.** Hoist already does this without a model: `explainError` in `lib/checker/explain-error.ts` matches an error against written patterns and returns a title, an explanation, a likely cause and a fix hint. A model version would take the error, the learner's code and the task, and return one explanation. The steps are fixed, it runs often, and a wrong answer goes straight to a learner with no oracle to catch it. That is a single model call inside a workflow, with the deterministic explanation as a fallback; [Designing products around uncertainty](15-designing-products-around-uncertainty.md) covers that pattern.
- **Suggest glossary terms for a new lesson.** Read the lesson, propose terms, let `npm run glossary:check` report what is missing. The steps are fixed: one model call, one script. Workflow.
- **Draft a new code exercise for a lesson and make it pass the validator.** The steps are partly unknown. The draft may fail its schema, a link may not resolve, the reference solution may fail a check, or the wrong example may pass. Each failure needs a different fix, sometimes after reading another file. It happens rarely, a person reviews the result, and `scripts/validate-content.ts` is a strict oracle. This is the one case where an agent is worth considering, and the rest of the chapter uses it.

### A worked estimate: what a loop costs

Every model call in a loop resends the whole conversation so far, because the model keeps no state between calls ([How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains why). So the input grows every turn, and the total grows with the square of the number of turns, which is called **quadratic growth**.

Assume, as estimates to replace with measurements:

- Fixed context (instructions, tool descriptions, the goal, the lesson file): 3,000 tokens.
- Each turn adds 1,200 tokens: about 300 of model output and 900 of tool result.

The input on turn *i* is 3,000 + 1,200 × (*i* − 1) tokens. Summed over *n* turns, that is 3,000*n* + 1,200 × *n*(*n* − 1) ÷ 2.

| Turns (*n*) | Fixed part | Growing part | Total input tokens |
|---|---|---|---|
| 1 | 3,000 | 0 | 3,000 |
| 10 | 30,000 | 1,200 × 45 = 54,000 | 84,000 |
| 30 | 90,000 | 1,200 × 435 = 522,000 | 612,000 |

Three times the turns costs about seven times the input. Compare a workflow that drafts once (3,000 in) and repairs once with the validator's errors attached (about 5,000 in): roughly 8,000 input tokens, about a tenth of a ten-turn agent. Some model APIs can cache a repeated prefix, which lowers the price and the wait for the resent part but not the token count. Tokens are what you are billed for and what you wait for, so this is the first number to put in front of anyone who proposes an agent. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) turns token counts into money and seconds.

Time matters too. PROGRESS.md, "Content tooling pass 2", records the validator with `--only tracks/first-steps` and the browser execution pass taking 38 seconds against a running server. One lesson is a smaller scope; assume 10 to 20 seconds per execution check (an estimate). An agent that runs that check every turn mostly waits for the browser, which is why the fast `--no-exec` pass matters below.

## The loop

Here is the loop as a diagram. Every box except the model call is your code.

```text
           +-----------------------------+
           | goal, instructions, tools   |
           +--------------+--------------+
                          |
                          v
   +--------------------------------------------------+
   |  check stop conditions                           |
   |  (human stop? turn cap? budget cap? no progress?)|
   +-------------+------------------------+-----------+
                 | continue               | stop -> return reason
                 v
   +------------------------------+
   |  model call: history + tools |
   +-------------+----------------+
                 |
       +---------+------------------+
       | tool calls                 | "I am done"
       v                            v
   +---------------------+   +-----------------------------+
   | your code runs each |   | run the oracle              |
   | tool, checks input, |   | pass -> stop: verified      |
   | appends results     |   | fail -> append the failure  |
   +----------+----------+   +--------------+--------------+
              |                             |
              +-------------+---------------+
                            |
                            v
                    back to the top
```

Three things in that picture are easy to miss. The stop checks run before every model call, not only at the end. A tool call is a *request*: your code validates the input and may refuse it. And "I am done" from the model is not a stop condition; it is a trigger to run the oracle.

*Illustrative sketch, not code from the repository and not any vendor's SDK. `Model` is an interface you would write as an adapter over whatever model API you use.*

```ts
type Usage = { inputTokens: number; outputTokens: number };
type ToolSpec = { name: string; description: string; inputSchema: object };
type ToolCall = { id: string; name: string; input: unknown };
type Reply =
  | { kind: "tools"; calls: ToolCall[]; usage: Usage }
  | { kind: "done"; text: string; usage: Usage };
type Message =
  | { role: "user"; text: string }
  | { role: "model"; reply: Reply }
  | { role: "tool"; callId: string; text: string };

interface Model {
  next(history: Message[], tools: ToolSpec[]): Promise<Reply>;
}
interface Tool {
  spec: ToolSpec; // name, description, input schema
  run(input: unknown): Promise<string>; // validates input itself; returns a short result
}
type Verdict = { pass: boolean; summary: string };
type StopReason = "verified" | "turn-cap" | "budget-cap" | "no-progress" | "stopped";

async function runAgent(opts: {
  goal: string;
  model: Model;
  tools: Tool[];
  oracle: () => Promise<Verdict>;
  maxTurns: number;
  maxTokens: number;
  signal: AbortSignal; // a person pressing "stop"
}): Promise<{ reason: StopReason; turns: number; tokens: number }> {
  const byName = new Map(opts.tools.map((t) => [t.spec.name, t]));
  const history: Message[] = [{ role: "user", text: opts.goal }];
  const failures: string[] = [];
  let tokens = 0;

  for (let turn = 1; turn <= opts.maxTurns; turn++) {
    if (opts.signal.aborted) return { reason: "stopped", turns: turn - 1, tokens };
    const reply = await opts.model.next(history, opts.tools.map((t) => t.spec));
    tokens += reply.usage.inputTokens + reply.usage.outputTokens;
    history.push({ role: "model", reply });
    if (tokens > opts.maxTokens) return { reason: "budget-cap", turns: turn, tokens };

    if (reply.kind === "done") {
      const verdict = await opts.oracle(); // believe the oracle, not the model
      if (verdict.pass) return { reason: "verified", turns: turn, tokens };
      failures.push(verdict.summary);
      if (failures.length >= 3 && new Set(failures.slice(-3)).size === 1)
        return { reason: "no-progress", turns: turn, tokens };
      history.push({ role: "user", text: `Not finished. The check says:\n${verdict.summary}` });
      continue;
    }

    for (const call of reply.calls) {
      const tool = byName.get(call.name);
      let text: string;
      try {
        text = tool ? await tool.run(call.input) : `Unknown tool "${call.name}".`;
      } catch (error) {
        text = `Tool failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      history.push({ role: "tool", callId: call.id, text });
    }
  }
  return { reason: "turn-cap", turns: opts.maxTurns, tokens };
}
```

Read it for what it does *not* do. It never lets the model end the run on its own word. It never throws when a tool fails; the failure becomes text the model can read and react to. It never runs a tool it does not know. And every exit returns a reason, so the caller can tell "finished and checked" from "ran out of turns".

It also treats every reply without tool calls as "done". A real adapter must first check whether the reply was cut off by the length limit or was a refusal, and stop rather than run the oracle; [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) lists those stop reasons. The sketch leaves out what production needs: timeouts on each call, retries for transient errors, a record of every step, and tools that are safe to run twice. Those are the subject of [Agent reliability](07-agent-reliability.md).

## Tools are the agent's world

The model can only see what a tool returns and can only change what a tool lets it change. The tool list is therefore the agent's entire world, and you design it. [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) gives the rules for designing one tool; this section is about the set as a whole.

**Keep the surface small.** Each extra tool is another choice the model can get wrong on every turn, and another description taking up context. Three to six well-chosen tools beat twenty general ones. Prefer narrow tools that match the task ("run the validator on this lesson") over general ones ("run any shell command"). A general tool is easier to write, but you can no longer list what the agent might do.

**Give it read tools before write tools.** Start an agent with tools that only look: read a file, list a folder, run a check. Watch what it does with them over a few dozen runs. Add a write tool only when you know what it will try to write, and scope that tool tightly: one folder, one file type, one kind of change. A read tool that misbehaves wastes tokens. A write tool that misbehaves changes your system.

**Treat descriptions as documentation.** The model chooses a tool from its name, its description and its input schema, the same way a new colleague chooses a function from its signature and doc comment. Write the description for that reader. Say what the tool does, when to use it, when not to, what it returns, and what its errors mean. A vague description produces vague calls, and the fix is to edit the description, not the loop.

**Return short, structured results.** A tool result stays in the context for every later turn. A validator run that prints the summary table for all 11 tracks wastes most of its tokens. Return what the next choice needs: pass or fail, and the in-scope errors with their locations.

Here is the tool set for the Hoist exercise-drafting agent.

| Tool | Reads or writes | What it wraps | Notes |
|---|---|---|---|
| `readContent(path)` | Reads | A file under `content/` | Refuses paths outside `content/`; truncates long files with a note |
| `readAuthorGuide()` | Reads | `content/README.md` | The author's rules for exercises, hints and checks |
| `validate(scope, exec)` | Reads (runs a check) | `npm run validate:content -- --only <scope>` with or without `--no-exec` | Returns only the in-scope errors and warnings |
| `writeExercise(lesson, exercise)` | Writes | Replaces one exercise in one lesson file | Takes the exercise as data and writes the TypeScript itself; allowed only on a separate working copy; refuses any other path |

There is no shell tool, no network tool and no tool that touches `lib/` or `app/`. The agent cannot edit the validator to make it pass, because no tool reaches the validator's files. There is one less obvious path, and it shapes `writeExercise`. A `lesson.ts` file is a TypeScript module, and `scripts/validate-content.ts` loads each one with a dynamic `import`, so any top-level code in it runs inside the validator's process. A tool that accepted raw source would let the model run code inside its own oracle. That is why `writeExercise` accepts the exercise as structured data, checks it against the exercise schema, and writes the file itself. The starter, solution and wrong example are still code, but they only run in the sandbox. That point is worth a sentence in any design review: an agent that can edit its own oracle does not have an oracle.

## Planning

A **plan** is a short, ordered list of the steps the agent intends to take and what each step should achieve. Models often produce better multi-step work when they write the plan down first, for the same reason people do: the plan exposes a missing step before you spend effort on the steps after it.

Make the plan an explicit output, not something hidden in the model's reasoning. Ask for it as the first turn, in a fixed structure, and store it where your code and a person can read it. For the Hoist agent, a plan might say:

1. Read the lesson file and the author guide to learn the exercise shape and the lesson's concepts.
2. Draft one `code` exercise: prompt, starter, solution, three hints, checks and a `wrongExample`.
3. Run the fast check (`--no-exec`) and fix schema and reference errors.
4. Run the execution check and fix any check that the solution fails or the wrong example passes.
5. Report the exercise and the final validator output.

**Re-plan on new evidence.** A plan is a guess made before the agent has seen any results. When a result contradicts it, the agent should change the plan, not keep following it. If step 3 reveals that the glossary term the prompt links does not exist, the honest new plan either drops the link or stops to ask, because adding glossary terms is outside this agent's tools. Ask the model to restate the plan whenever it changes direction, and keep each version. A run whose plan changed five times is telling you something about the task or the tools.

**Plans are inspectable artifacts.** A written plan is something a person can review before the agent spends anything. Approving a five-line plan is faster and more useful than approving fifteen tool calls one at a time.

A plan needs no framework; a list of strings in your own state is enough. And once a plan's steps are the same across many runs, they are a workflow, and you can move them from the model into your code ([State machines and workflows](../02-design/09-state-machines-and-workflows.md)).

## Memory

An agent has four kinds of memory, from shortest-lived to longest.

**The context window.** Everything the model sees on one call. It has a hard size limit, and well before that limit a crowded context makes the model worse at finding the detail that matters. It is also the most expensive memory you have, because you pay for it again every turn.

**Summaries and compaction.** When the history grows too long, replace older turns with a short summary and keep the recent turns in full. This is **compaction**. Do it in your code at a threshold you choose, not when a call fails for being too long. The risk is losing a detail that later turns need, so tell the summariser what must survive: the goal, the current plan, decisions already made and why, and the last failing check. Old tool results are usually the safest thing to drop, because the agent can run the tool again.

**Scratch files.** A file the agent writes for itself, such as `plan.md` or `notes.md`, through a tool you give it. Unlike the context, a scratch file survives compaction and a crash, and a person can read it. Ask the agent to record decisions there with their reasons, so that after a compaction it does not reopen a question it already settled.

**External stores.** A database, a search index or files in the repository that hold knowledge across runs: past failures and their fixes, style rules, examples of accepted work. The agent reads them through tools, like any other source. [Retrieval-augmented generation](04-retrieval-augmented-generation.md) covers how to search them well.

Hoist's own build shows what durable written state is worth. PROGRESS.md records, for each milestone, what shipped, how it was verified and what is still open; DECISIONS.md records each choice where SPEC.md was silent, with the reason. Those two files are why work could stop and resume. PROGRESS.md, "Milestone 12 — security review and CI", says it was "Finished in two passes (the first agent stopped mid-work on a rate limit; this entry replaces its partial one)". The second pass could pick up because the state was on disk, not in a context window that no longer existed. Any long project, run by people or by agents, can resume only from what it wrote down.

**What to forget.** Keep a failed attempt's *lesson*, for example "this lesson's checks test return values, so a wrong example that only changes what is printed will pass", and drop its *transcript*. Drop raw tool output once a summary of it exists. Never write secrets, learners' personal data or credentials into scratch files or long-term stores; [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) explains why logs and memories need the same care as a database. And remove notes that have stopped being true. A note such as "restart the dev server before each check", left behind after the cause was fixed, costs more turns than no note at all.

## Stopping conditions

A loop without a designed exit stops for an accidental reason: the context fills up, a bill arrives, or someone notices. Design five exits.

| Condition | How you detect it | What the run returns | Typical cause |
|---|---|---|---|
| A person says stop | A cancel flag or abort signal your code checks before each call | "Stopped", plus the state so far | The person saw something wrong in the plan or a step |
| Goal reached and verified | The model says it is done, and the oracle agrees | "Verified", plus the result and the oracle's output | Success |
| Turn cap | A counter reaches a fixed maximum | "Turn cap", plus the last oracle output | The task is harder than expected, or the agent is wandering |
| Budget cap | Summed tokens (or time, or money) exceed a limit | "Budget cap" | Long tool results, long history, too many turns |
| No progress | The same failure, or the same tool call with the same input, repeats several times | "No progress", plus the repeated failure | The agent lacks a tool or a fact it needs |

**Goal reached must mean verified.** The model's claim that it has finished is a signal to check, never the end itself. For the Hoist agent, "done" means `npm run validate:content -- --only <lesson>` exits 0 with the execution pass included. That is a strong oracle because of what the pass runs: per `lib/content/execution.ts`, for `code` exercises "the solution passes every check; `wrongExample` fails", in headless Chromium through the same sandbox learners use. SPEC.md, section 7, makes a reference solution failing its own checks or a `wrongExample` passing a build failure. The agent cannot argue with that.

An oracle is only as strong as what it checks. The validator cannot tell whether a hint is helpful or whether the exercise teaches the lesson's concept. So "verified" here means "valid", and a person still reviews the teaching. Say that plainly in the run's output, so nobody reads "verified" as "approved".

**Caps should be set from data.** Start generous, log every run's turns and tokens, then set the caps a little above what successful runs actually use. A cap that real successes often hit is too low. A cap that nothing ever reaches is protecting nothing.

**No progress is the cheapest exit to add.** The sketch above stops after three identical oracle summaries in a row. A repeated call with identical input is the same signal from the tool side. When it fires, the right response is almost never "more turns". It is a missing tool, a missing fact or a task that should go to a person.

## Human approval

Some actions need a person to say yes first. Decide which by asking what happens if the action is wrong.

| Action | Reversible? | Leaves your system? | Approval |
|---|---|---|---|
| Read a file, run the validator | Nothing to reverse | No | None |
| Write a draft on a separate working copy | Yes, discard the copy | No | None during the run; review before merge |
| Merge content into the main branch | With effort | Reaches every learner on the next deploy | Always |
| Send an email, call a paid service, delete data | No | Yes | Always, per action |

**Present the proposed action so it can be judged quickly.** Show what will change (a diff, not a description of a diff), why the agent wants it (the plan step it serves), the evidence (the validator output), and the cost or risk if it is wrong. Offer three choices: approve, reject with a reason that goes back to the agent, or stop the run. A request that says only "The agent wants to call `writeExercise`. Allow?" asks the person to trust the agent, which is the thing approval exists to avoid.

**Approval fatigue** is what happens when people are asked too often: they stop reading and approve everything, and the check becomes a delay with no protection. Three habits keep approvals meaningful: approve the plan, then let low-risk steps inside it run; never ask about read-only actions; and batch related changes into one review with one diff. If people approve more than a handful of actions per run, redesign the tools so fewer actions are risky.

For the Hoist agent, that means no approvals during the run at all, because nothing it can do leaves the working copy. The one approval is the normal code review of the resulting change, with the validator output attached, the same review any author's content gets. [Safety and security of model-backed features](13-safety-and-security-of-model-features.md) covers what to do when an agent reads untrusted text that might try to steer it towards a risky action.

## Many agents

You can split work across several agents, each with its own context, tools and goal, usually with one **orchestrator** that hands out tasks and combines results. This helps in three situations: the subtasks are truly independent, each subtask needs a lot of context that the others do not, or wall-clock time matters and the work can run in parallel.

It only adds cost when the subtasks depend on each other, share a resource, or need as much context to combine as to do. Five agents pay for the fixed context five times, and every handover loses whatever the sender did not write down.

Hoist's own build is a worked example of both sides. The curriculum was written by several agents at once, each given one scope. PROGRESS.md, "Curriculum expansion — a third project and 15 more challenges per track", records "Each agent: `npm run validate:content -- --only <its scope>`" with the execution pass, then one whole-tree run at the end (`--strict-totals`, execution pass 232.5 seconds). Lessons are independent and `--only` gives each agent its own oracle, so splitting worked.

The same file records the costs. The "Milestone 11 — certificates, gating, pricing, legal" entry was "Reconstructed at handover: the agent's own entry was lost when several agents appended to this file at once". In "Milestone 12 — offline and service worker", a test run "failed only because another agent's `next build` deleted `.next` under that server", and verification ran with the "machine at 100% CPU with five agents and a shared dev server". Shared files, shared build output and a shared machine turned parallel work into interference. The lesson: give each agent its own scope, its own oracle and nothing writable in common, and have one owner merge the shared files.

Before you split, do the arithmetic with the estimate from earlier. One agent for 20 turns uses 3,000 × 20 + 1,200 × 190 = 288,000 input tokens. Five agents for 6 turns each use 3,000 × 6 + 1,200 × 15 = 36,000 each, 180,000 together, plus an orchestrator for 4 turns at 12,000 + 1,200 × 6 = 19,200: about 199,000 in all. Splitting is cheaper here because each context stays short, so the growing part stays small. It stops being cheaper when every agent must load the same large context, when merging the results takes many turns, or when each agent needs 15 turns because the work was not really independent. Measure a few real runs before you commit to either shape.

## The Hoist example, end to end

Here is the illustrative exercise-drafting agent as one run. Nothing like it exists in the repository; the files and commands it uses do.

**What it produces.** A lesson exercise in `content/tracks/<track>/lessons/<lesson>/lesson.ts` has a prompt, three hints (`HintsSchema` in `lib/content/schemas-base.ts` requires "nudge", "concept reminder" and "near-solution"), a starter, a reference solution, checks and an optional `wrongExample`. That is the same set of parts a generated practice item carries: `PracticeChallenge` in `lib/practice/types.ts` adds `hints: [string, string, string]` and a `wrongSolution` to the challenge shape. The two are checked by different oracles. Lesson exercises go through `scripts/validate-content.ts`. Generated practice variants are built by family functions in `lib/practice/` and checked by `tests/unit/practice-catalog.test.ts`, which runs each variant's solution, alternative and wrong solution and requires that the "wrong answer must fail". This example follows the lesson path, because the validator has the two flags that make a fast loop.

**Two speeds of oracle.** `--no-exec` skips the execution step, so it needs no browser or dev server and checks only layout, schemas, references and standards. Without it, step 5 runs every in-scope solution and wrong example in headless Chromium. `--only <prefix>` restricts what is reported and executed to items under that path, while still loading the whole tree so references resolve. The agent's instructions say: run the fast check after every edit, and the full check only when the fast check passes. Most early failures (a missing hint, a broken link) are caught without starting a browser, and the slow check runs once or twice.

A plausible run, as an illustration:

| Turn | Agent's action | Result fed back |
|---|---|---|
| 1 | Writes a five-step plan | Plan stored |
| 2 | `readContent` on the lesson; `readAuthorGuide` | Lesson source; author rules |
| 3 | `writeExercise` with a first draft | "Written" |
| 4 | `validate(lesson, exec: false)` | One error: "hint 3 (near-solution) is required" |
| 5 | `writeExercise` with the hint filled in | "Written" |
| 6 | `validate(lesson, exec: false)` | Valid |
| 7 | `validate(lesson, exec: true)` | One error: "the wrongExample passes every check; it must fail with a helpful message" |
| 8 | Re-plans: the checks are too weak, add a check that catches the off-by-one; `writeExercise` | "Written" |
| 9 | `validate(lesson, exec: true)` | Valid |
| 10 | Says done | Oracle runs once more: valid. Stop: verified |

Turn 7 is the reason to build the agent. A passing wrong example means the checks are too weak to catch a real mistake, a fault a learner would never report, and only running the exercise reveals it. Note also what turn 8 did *not* do: it did not make the wrong example more obviously wrong to get past the check. The instructions should forbid that explicitly, because it is the easiest way to satisfy the oracle while making the exercise worse. A person reviewing the diff is the second guard.

## What I would choose for Hoist

I would not start with the agent. I would start with a workflow: one call drafts the exercise, the validator runs fast and then full, and on failure one or two repair calls get the validator's in-scope errors and the current draft. After that, the draft goes to a person with whatever the validator said, pass or fail.

- **Why:** the steps are known for most exercises (draft, check, repair), and a bounded repair loop in my code gives most of the benefit at a tenth to a sixth of the tokens (one or two repairs against a ten-turn agent), with a cost I can predict and a path I can test. The validator is the same oracle either way.
- **What it gives up:** repairs that need information the draft call did not have, such as reading a neighbouring lesson to match its style, or deciding what to do about a glossary term that does not exist yet. The workflow fails those and hands them to a person.
- **When to revisit:** log why each run fails. If a large share of failures need a step the workflow does not have, and that step is a read, add it to the workflow. Move to an agent only when the missing steps vary from run to run, and then keep the tool set in the table above, the five stop conditions and human review of every merge.

The same reasoning, carried through to a full design with storage, review queues and rollout, is the subject of [Lesson authoring agent](../11-ai-system-design/04-lesson-authoring-agent.md).

## Key takeaways

- An agent is a loop: the model picks the next action, your code runs it and feeds back the result, and the loop ends on a condition you designed.
- Prefer a fixed workflow with one or two model calls; use an agent only when the steps cannot be known in advance and an oracle can catch errors.
- The tools are the agent's world: keep them few and narrow, give read tools before write tools, write descriptions for the model as you would for a colleague, and never let the agent edit its own oracle.
- Write plans and decisions down where people and later runs can read them; durable files such as Hoist's PROGRESS.md and DECISIONS.md are what make long work resumable.
- Design five exits (human stop, verified goal, turn cap, budget cap, no progress) and treat the model's "I am done" as a trigger to run the oracle, not as the end.

## Try it

Build a toy agent loop with no real model, in about 45 minutes, in TypeScript with Vitest or any language and test runner you know.

1. Write three fake tools: `readNote(name)` returns a fixed string from a map, `addNumbers(a, b)` returns the sum, and `writeAnswer(value)` stores a value in a variable your test can inspect.
2. Write a fake model that replays a script: an array of replies, each either a list of tool calls or "done", with a made-up token count. It ignores the history and returns the next reply each time it is called.
3. Write the loop, using the sketch in this chapter as a guide. The oracle passes when the stored answer equals an expected value. Include a turn cap, a token budget cap, a no-progress rule and an abort signal.
4. Write one test per exit: a script that reaches a verified answer; a script that says "done" too early and must continue; one that never says done and hits the turn cap; one whose token counts exceed the budget; one that repeats the same failing "done" and triggers no progress; and one where the signal is aborted before the second call.
5. Add one test for an unknown tool name and one for a tool that throws, and check that both become results the next turn can see rather than crashes.

When it works, change the order of the checks in your loop (for example, budget before abort) and see which tests fail. Write two sentences on which order you would keep and why.

## Senior signals

- They ask "what is the oracle?" before agreeing to build an agent, and when there is none, they propose a workflow with a person checking the output instead.
- They design the tool set as a security and reliability boundary: narrow tools, reads before writes, no tool that can reach the oracle, and approval only where an action is irreversible or leaves the system.
- They put numbers on a proposed loop (turns, tokens per turn, the quadratic growth of input, oracle time) and set caps from logged runs rather than from intuition.

---

Next: [Agent reliability](07-agent-reliability.md)
