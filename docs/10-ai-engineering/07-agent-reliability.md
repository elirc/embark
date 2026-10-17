# Agent reliability

> **Reading time:** 18 minutes
> **Prerequisites:** [Building agents](06-building-agents.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md)
> **Summary:** Make agents safe to run unattended with idempotent tools, sandboxed execution, budgets, timeouts, checkpoints and a trace of every step.

A distributed system is hard to make reliable because its parts fail independently. A request times out, and you cannot tell whether the server did the work. A client retries, and the work happens twice. A process dies halfway through two writes. Earlier chapters showed how Hoist's sync client handles most of these, and where it accepts a gap.

An agent has every one of those problems, and adds three of its own. It **retries** on its own initiative: when a tool result looks wrong, the model often asks for the same call again. It **repeats** itself: after its history is summarised, it may not remember that it already sent the email. And it **improvises**: it can invent an argument no person would type, or switch plans halfway and leave the first one half done. A sync client follows its code. An agent follows a model's guess, many times in a row, with your tools.

You already know the fixes. The tools that make queues and sync safe make agents safe: idempotency, isolation, budgets, timeouts and a record of what happened. This chapter applies each one to the loop from [Building agents](06-building-agents.md), with Hoist's code runner as a ready-made example of a safe tool boundary.

The loop, stop conditions and human approval are in [Building agents](06-building-agents.md). Attacks such as prompt injection are in [Safety and security of model-backed features](13-safety-and-security-of-model-features.md), and storing and alerting on traces is in [Observability and tracing for model-backed features](09-observability-for-model-features.md). This chapter is about the machinery between the loop and the world.

## How agents fail

Before choosing controls, name the failures. Six come up again and again, and each has a cousin in ordinary distributed systems.

| Failure | What it looks like | Distributed-system cousin | Main control |
|---|---|---|---|
| Loop | The same tool call, with the same input, again and again | A retry loop with no limit | Turn budget, no-progress detection |
| Tool thrash | Many different calls that do not move towards the goal: read, write, undo, read again | A client that keeps changing its mind under load | Step budget, written plan, trace review |
| Invented arguments | A path, id or option that does not exist, or a plausible value made up to fill a required field | A malformed request | Schema validation and refusal at the executor |
| Partial completion | Three of five files written, then the run stops | A crash between two writes | Idempotent tools, checkpoints, resume |
| Silent give-up | The agent says it is finished, but it skipped the hard part or quietly changed the goal | A server that answers 200 and drops the work | An oracle, and a trace that shows what ran |
| Runaway cost | A run that spends ten times the usual tokens or time | A thundering herd or retry amplification | Hard budgets enforced outside the model |

**Tool thrash** is harder to stop than a loop, because every call differs and a "same call twice" rule never fires. **Invented arguments** happen because a model asked for a required field with no good answer tends to fill it with a likely-looking value, such as a file name that does not exist; treat every argument as untrusted input ([Structured outputs and tool use](03-structured-outputs-and-tool-use.md)). **Silent give-up** is caught only by an **oracle**, a program that checks the result, and only a trace shows which step went missing. Runaway cost is what the other five become when nothing stops them.

## Classify every tool

The first control is a decision you make once per tool: what can this tool change? Sort every tool into one of three classes.

- A **read** tool changes nothing outside the run. Reading a file, running the content validator, and running learner code in Hoist's sandbox are all reads, because their effects end when the call ends. (The runner reports its fake `localStorage` back in the result; the caller, not the code, decides whether to keep it.)
- A **reversible write** changes something you can put back: a file in a separate working copy, a draft record, a branch.
- An **irreversible write** changes something you cannot take back, or something that leaves your system: sending an email, charging a card, deleting data, merging content that every learner will see on the next deploy.

The class decides the controls. Record it as data on the tool's definition, so the executor applies controls by class and no tool author can forget one.

| Control | Read | Reversible write | Irreversible write |
|---|---|---|---|
| Validate input against a schema | Yes | Yes | Yes |
| Timeout per call | Yes | Yes | Yes |
| Automatic retry on a transient failure | Yes | Yes, with an idempotency key | Only with a key the receiving system honours |
| Idempotency key and effect log | Not needed | Yes | Yes |
| Scope limit (one folder, one record type) | Recommended | Required | Required |
| Dry-run mode that reports what would change | Not needed | Useful | Required |
| Person approves before it runs | No | No; review the result | Yes, per action |
| Undo or compensation recorded | Not needed | Yes: how to put it back | Yes: what to do if it was wrong |
| Rate limit per run | Optional | Yes | Yes, and low |

A **dry run** is a mode in which the tool checks everything and reports what it would change, without changing it. A **compensation** is a separate action that cancels an earlier one's effect, such as a refund or a correction email. It is not undo: the learner still received the first email.

Classify by effect, not by how dangerous the tool sounds. Running arbitrary code sounds like the riskiest tool you could give an agent, but in Hoist's runner it is a read: the sandbox cannot touch the page, the network or storage, and the frame is thrown away afterwards. Writing one exercise into a lesson file sounds harmless, but on the main branch it is in practice irreversible, because it reaches every learner on the next deploy. That is why the agent in [Building agents](06-building-agents.md) writes only to a separate working copy.

*Illustrative sketch, not code from the repository. The shapes are invented for this chapter and are not any vendor's SDK.*

```ts
type Effect = "read" | "reversible" | "irreversible";

interface ToolDef<I> {
  name: string;
  effect: Effect;
  input: z.ZodType<I>; // validated before anything runs
  timeoutMs: number; // per call; the executor may lower it to fit the deadline
  maxCallsPerRun: number;
  run(input: I, ctx: { key: string; signal: AbortSignal }): Promise<string>;
}
```

## Idempotent tools

A tool is **idempotent** when calling it twice with the same input has the same effect as calling it once. For an agent this is a requirement, not a refinement. Calls repeat for at least four reasons:

1. **Your executor retries** after a timeout, and the first call had in fact succeeded.
2. **The model asks again**, because the result looked odd, or because it lost track after its history was summarised.
3. **A run resumes** from a checkpoint and replays the step that was in flight when it stopped.
4. **The model sends two identical calls in one turn**, which can happen when it calls tools in parallel.

### Idempotency keys

An **idempotency key** is an identifier attached to an operation so the receiver can recognise a repeat and answer it without doing the work again. [Offline and resilience](../04-systems/05-offline-and-resilience.md) describes the client version: Hoist gives each sync event an id when it is created (`eventId()` in `lib/progress/sync.ts`), never when it is sent, so a resend carries the same id. [Exercise 9](../07-practice/09-idempotent-offline-queue.md) builds a queue around the same idea.

Agents raise a new question: where does the key come from? A call the model asks for again gets a new call id, so the call id cannot detect repeats of type 2 or 4. You have three choices.

| Key source | Catches executor retries | Catches the model asking again | Catches a resumed step | Risk |
|---|---|---|---|---|
| The model's call id | Yes | No | Only if the id is stored in the checkpoint | Misses the most common repeat |
| Run id, tool name and a hash of the canonical input | Yes | Yes | Yes | Blocks a deliberate second identical action in the same run |
| A state, not an action ("file X has content Y") | Yes | Yes | Yes | Only works for tools you can describe as states |

**Canonical input** means the input in one fixed form, with object keys sorted and whitespace normalised, so that two calls that mean the same thing hash to the same key.

The third row is the best when it fits, for the reason [Asynchronous work](../08-system-design/05-asynchronous-work.md) gives for Hoist's sync events: a message that describes a state is safe to apply twice without any record of what was applied. "Set the hints of exercise `loops-3` to these three strings" is a state. "Add a hint" is an action, and an agent that repeats it adds two. Design write tools as states wherever you can.

For real actions, such as sending a message, use the second row, scoped to the run so a nightly job can still send tomorrow's reminder. If a run truly needs the same action twice, make the agent give a reason in an input field; it changes the hash and shows up in the trace.

### The effect log, and the gap it leaves

The executor keeps an **effect log**: a durable table from key to result. Before a write, it looks the key up. If the key is there, it returns the stored result, marked as a repeat, and does nothing. If not, it runs the tool and stores the result.

That leaves the same window as the outbox relay in [Asynchronous work](../08-system-design/05-asynchronous-work.md): if the process dies after the effect and before the log write, a resume runs the effect again. The executor alone cannot close that window, so close it at the far end: pass the key to the system that performs the effect. Many payment and email providers accept an idempotency key, and a database can use a unique constraint. Hoist does this for certificates: `maybeIssueCertificates` in `lib/progress/certificates.ts` inserts with `.onConflictDoNothing()` against a unique index on user and track, so a repeated issue makes no second certificate.

### Check-then-act races

A **check-then-act race** happens when code checks a condition and then acts on it, and something changes between the two. Two parallel tool calls with the same key both look in the effect log, both find nothing, and both run. The fix is to make the check and the claim one atomic step: insert the key with the status "pending", relying on a unique constraint, and only the call whose insert succeeded runs the tool. The other waits for the result or reports "already in progress".

The same race appears inside tools. "If the file does not exist, create it" is two steps; use one operation that does both, such as an exclusive create or an insert that does nothing on conflict. Treat any `if` before a write as suspect until you know what happens when two copies run at once.

## Sandboxing tool execution

Some tools run code that the agent or a learner wrote. A **sandbox** is an environment in which that code has only the abilities you granted. Three principles shape it.

- **Least privilege:** the smallest set of abilities that lets the tool do its job, and nothing extra.
- **No network by default:** no connections unless the tool needs them, and then only to named destinations.
- **Resource caps:** limits on CPU time, wall-clock time, memory and output size that the code cannot raise.

Hoist's runner was built to run untrusted JavaScript next to a page that holds a session cookie, and the threat table in SECURITY.md lists its defences; the full threat model is in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md). Here, each defence answers a question you must ask about any agent tool that runs code.

| Hoist control | Where | What it does in Hoist | What it gives an agent's code tool |
|---|---|---|---|
| Opaque-origin frame | `<iframe sandbox="allow-scripts allow-forms">` without `allow-same-origin` (`lib/runner/srcdoc.ts`, `frame-transport.ts`) | The code cannot read cookies, storage or the page | The code cannot reach the agent's own credentials or memory |
| Frame CSP with `connect-src 'none'` | `SANDBOX_CSP` in `lib/runner/srcdoc.ts` | Blocks fetch, XHR, WebSocket, beacons, images, frames and form posts | No network by default: no exfiltration, no surprise side effects |
| Mock `fetch` | `lib/runner/sandbox/fetch.ts` | Serves fixtures for `https://api.hoist.test`; any other host rejects with a `TypeError` | A fake network the tool controls, so code can be tested against an API without calling one |
| Fake `localStorage` | `lib/runner/sandbox/storage.ts`, `STORAGE_QUOTA` of 5,000,000 characters | In-memory storage, reported back in the result | Scratch state that is visible, bounded and thrown away |
| Private `MessagePort` and Zod validation | `parseSandboxMessage` in `lib/runner/types.ts` | The host accepts only well-formed messages, on one channel | The tool's result is validated before the agent ever reads it |
| Entry caps | `MAX_CONSOLE_ENTRIES` (1,000) and `MAX_HELPER_CALLS` (10,000) in `lib/runner/constants.ts`, applied again by `capResult` in `host.ts` | Output is cut off and marked `truncated: true` | A bounded result, so one noisy run cannot flood the agent's context |
| Loop guard | `LOOP_GUARD_MS` (3 seconds), `lib/runner/loop-guard.ts` | Throws `LoopGuardError` from any loop that has run for 3 seconds | A CPU cap with a readable error the agent can act on |
| Host timeout | `DEFAULT_TIMEOUT_MS` (5 seconds) plus `HOST_GRACE_MS` (250 ms), `lib/runner/host.ts` | Tears down the frame when no result arrives in time | A wall-clock cap the code cannot negotiate with |
| Console worker | A Web Worker the frame creates from a blob (`lib/runner/README.md`) | Console-mode code runs off the page's main thread | A hung tool cannot freeze the process that runs the agent loop |

Three details from the real code matter for agents.

**The caps are enforced twice.** The runtime stops recording at 1,000 console entries, and the host cuts the result again, because, as the comment on `capResult` says, "the host does not trust the frame to have applied the caps". An agent executor should truncate every tool result the same way, whatever the tool promises.

**The loop guard stays tripped.** Code can catch the first `LoopGuardError`, but per the runner's README, once it trips "it stays tripped, so a learner's `try/catch` cannot keep a runaway program alive". Agent budgets need the same property.

**Not everything is covered.** SECURITY.md lists residual risks: memory exhaustion can crash the renderer process, and in dom and canvas modes one long native call, such as sorting a huge array, freezes the tab until it ends. Write your sandbox's gaps down where the agent's designers will see them.

Hoist's sandbox lives in a browser. On a server, the same properties come from different parts: a process or container per run, no network interface or a deny-all egress rule, a read-only file system except one scratch folder, memory and CPU limits enforced by the operating system, and a hard kill at a deadline. [Containers and orchestration basics](../04-systems/11-containers-and-orchestration-basics.md) covers those parts, and [Code execution service](../09-system-design-case-studies/16-code-execution-service.md) designs one at scale.

## Budgets

A **budget** is a limit on how much of something a run may use. Agents need budgets on four things, each at two levels.

| Resource | Per step | Per task | Why both levels |
|---|---|---|---|
| Tokens | Output tokens per model call; size of each tool result | Total input and output tokens for the run | One huge tool result can cost more than ten normal turns |
| Turns and tool calls | Calls per turn; calls per tool per run (`maxCallsPerRun`) | Total turns | A loop of cheap calls still never ends |
| Money | Cost of one paid action, such as a search or a send | Total spend for the run, including model calls | Tokens are not the only thing you pay for |
| Wall-clock time | Timeout per tool call and per model call | Deadline for the whole run | A run that is cheap but takes an hour can still miss its purpose |

Per-step budgets stop one bad step; per-task budgets stop many acceptable steps that add up to a bad run, which is exactly what tool thrash is.

### What the agent sees and what is enforced

A **soft budget** is one the model knows about. You tell it how much it has left: "You have 6 of 15 turns and about 40,000 tokens remaining." The model can then plan, skip an optional step, or stop and report rather than start something it cannot finish. It is advice, and a model may not follow it.

A **hard budget** is one your code enforces, whatever the model does. When it runs out, the run stops with a recorded reason. The model cannot raise it, argue with it or catch it.

Use both, with the soft figure a little below the hard one, so a model that paces itself finishes before your code cuts it off. Hoist's runner works this way: the loop guard's message ("This loop has been running for 3 seconds. ...") is the readable part, and the host's 5.25-second timer is the enforced part, which fires even when the sandbox thread is too blocked to report (in console mode, where the code runs in a worker).

Some vendors offer both kinds. Anthropic's API, for example, has a token budget for an agentic loop that the model sees and paces itself against (in beta at the time of writing), separate from the per-response output limit, which is enforced and invisible to the model; its hosted agents add a hard spending cap enforced by the platform. [Chapter 17](17-building-with-the-claude-api-and-agent-sdk.md) has the details. Keep your own hard caps in your own code anyway, because only those cover your tools, your money and your deadline.

### Budgets must be sticky and must survive a resume

The loop guard suggests two rules. First, once a hard budget is exhausted it stays exhausted. If the budget check throws, the loop must not catch the exception and carry on, and no tool may reset it. Second, the amount spent belongs in the checkpoint. If a run crashes and resumes with fresh counters, a run that crashes repeatedly has no budget at all.

*Illustrative sketch, not code from the repository.*

```ts
class Budget {
  private tripped: string | null = null;
  constructor(
    private limits: Record<string, number>,
    private spent: Record<string, number>, // restored from the checkpoint on resume
  ) {}

  charge(resource: string, amount: number): void {
    if (this.tripped) throw new BudgetExceeded(this.tripped); // stays tripped
    this.spent[resource] = (this.spent[resource] ?? 0) + amount;
    if (this.spent[resource] > this.limits[resource]) {
      this.tripped = resource;
      throw new BudgetExceeded(resource);
    }
  }

  remaining(resource: string): number {
    return Math.max(0, this.limits[resource] - (this.spent[resource] ?? 0));
  }

  snapshot() {
    return { spent: { ...this.spent }, tripped: this.tripped }; // written to every checkpoint
  }
}
```

### A worked estimate: what one missing cap costs

Use the token model from [Building agents](06-building-agents.md): 3,000 tokens of fixed context, and each turn adds 1,200 tokens, so the input over *n* turns is 3,000*n* + 1,200 × *n*(*n* − 1) ÷ 2. That chapter computes 84,000 input tokens for 10 turns and 612,000 for 30. These are estimates to replace with measurements.

Suppose an exercise-drafting agent runs 50 times a night, a typical run takes 10 turns, and 1 run in 50 gets stuck in a loop.

- **With a 30-turn cap:** 49 × 84,000 = 4,116,000 tokens, plus one stuck run at 612,000. Total 4,728,000. The stuck run is 13% of the night's tokens.
- **With no cap, and a stuck run that loops for 100 turns before anyone notices:** 3,000 × 100 + 1,200 × 100 × 99 ÷ 2 = 300,000 + 5,940,000 = 6,240,000 tokens. That one run uses more than the other 49 together.

Multiply by your vendor's price per token to get money; the shape does not depend on the price. Because input grows with the square of the turn count, a cap saves more than in proportion to how long a stuck run would have gone on. The trade-off for Hoist is a cap that now and then ends a run that would have succeeded on turn 31. Set it from logged runs, and treat "turn cap" as a reason to look at a run, not as a failure of the cap.

Do the same arithmetic for time. If a model call takes about 5 seconds and a full validator check 10 to 20 seconds (both estimates), a 15-turn run in which every turn runs the full check takes at most 15 × (5 + 20) = 375 seconds, a little over 6 minutes. A 10-minute deadline leaves room for retries without letting a stuck run hold a worker for an hour.

## Timeouts, retries and backoff

Every call in an agent crosses a boundary, to the model's API, a tool or a sandbox, and each needs a timeout that you chose. [Resilience patterns](../08-system-design/09-resilience-patterns.md) covers the general rules, using Hoist's runner as its example of nested timers: the sandbox stops itself 400 ms before the run budget ends (`remaining()` in `lib/runner/sandbox/executor.ts`), and the host waits 250 ms past it. Nest an agent's timers the same way:

- The run has a **deadline**, a fixed time by which it must end.
- Each step's timeout is the smaller of the tool's own timeout and the time left before the deadline, minus a margin to record the result. This is **deadline propagation**: each step asks how much time is left, not how much it would like.
- The tool's own internal timeouts are shorter again.

### Retry the tool, not the whole run

When something fails halfway through a run, do not start the run again. A whole-run retry repeats every write that already happened, pays for every model call again, and, because the model does not give the same answer twice, takes a different path that may fail somewhere new. You lose the work, the money and the evidence.

Retry the smallest unit that failed, and decide by the kind of failure.

| Failure | Example | What the executor does | What the model sees |
|---|---|---|---|
| Transient transport error | Connection reset, 503, rate-limit response | Retries the same call with backoff and jitter, with the same idempotency key, within the step budget | Nothing, if a retry succeeds; otherwise a short error result |
| Tool timeout | The validator did not answer in time | Retries once if the tool is a read or carries a key; otherwise records "outcome unknown" | For a write, "timed out; the result is unknown", so it does not assume either outcome |
| Permanent tool error | A file that does not exist, invalid input | Does not retry | An error result in words it can act on, as in [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) |
| Model call failure | Overloaded service, network error | Retries the model call with backoff; the history is unchanged, so this is safe | Nothing |
| Budget exhausted | Turn, token, money or time cap | Stops the run with that reason | Nothing more; the run is over |

**Backoff** means waiting longer before each retry; **jitter** is a random part of that wait, so that many runs failing together do not retry together. [Offline and resilience](../04-systems/05-offline-and-resilience.md) gives the formula.

Watch for retry amplification, retries at several layers ([Resilience patterns](../08-system-design/09-resilience-patterns.md)). A vendor's client library may already retry: Anthropic's SDKs, for example, retry connection errors, rate-limit responses and server errors twice by default, timeouts included, so one call can take up to three times its timeout. If your executor also tries the model call three times, one failing step can make nine requests and wait through nine timeouts. Choose one layer to own retries, make the others fail fast, and count the time as well as the attempts.

## Checkpoints and resume

A **checkpoint** is a durable record of a run's state, written often enough that the run can continue from it after a crash. For an agent, write one after every step, containing:

- the run id, the goal, and the versions of the prompt and tool definitions;
- the message history, or the summary that replaced part of it;
- the current plan;
- the budget snapshot, spent and tripped, as above;
- the step counter, and for each completed write, its idempotency key and result.

Write the intent before the effect: record "step 7: calling `writeExercise` with key K", then the result when it returns. On resume, a step with an intent and no result was in flight. Because the tool is idempotent, the executor calls it again with the same key: if the effect happened, the far end recognises the key; if not, it happens now. This is the outbox pattern from [Asynchronous work](../08-system-design/05-asynchronous-work.md), applied to one run.

Resume from the recorded history, never by asking the model to redo earlier steps; it would not give the same answers, so you would get a different run under the same id.

Hoist's sync client shows the pattern on a small scale. The server answers with `applied`, the ids of the events it accepted (`applySync` in `lib/progress/server.ts`), and the client deletes exactly those queue entries. The queue is the checkpoint, and "acknowledged" is the line between done and not done. [Asynchronous work](../08-system-design/05-asynchronous-work.md) notes the gap Hoist accepts: the device store and the queue are two IndexedDB databases, not one transaction. If an agent's checkpoint and effect log live in different stores, decide which is written first and what a crash between them leaves behind.

## A trace of every step

A **trace** is the ordered record of everything a run did. Without one, a failure is a story the agent tells about itself; with one, it is evidence. Record, per step:

| Field | Example | Why |
|---|---|---|
| Run id, step number, time | `run-412`, step 7, start and end | Order and duration |
| Model input reference | Prompt version, history length in tokens | Which instructions produced this decision |
| Model output | The tool calls and any text | What it decided |
| Tool, input, key | `writeExercise`, input hash, key K | What it tried to do |
| Outcome | Ran; repeat answered from the effect log; refused for invalid input; timed out; retried *n* times | What actually happened, which may differ from what was asked |
| Result summary | "Written", or the first validator error | What the model saw next |
| Budget after the step | 8 of 15 turns, 61,000 of 150,000 tokens | How close to the limits it ran |
| Decision | Continue, or stop with a reason | Why the run went on or ended |

The outcome column is the one most often missing, and the most useful. "The model called `writeExercise` twice" and "the second call was answered from the effect log" describe very different runs. Hoist's runner makes the same kind of distinction: a result that was cut short carries `truncated: true`, so nobody reads 1,000 console lines as the whole output.

A recorded run is also a transcript you can replay in tests. Storing, linking, redacting and alerting on traces is the subject of [Observability and tracing for model-backed features](09-observability-for-model-features.md).

## Testing agents

Running an agent against a real model is a poor test: the answers vary, each run costs money, and the failures you most need to test, such as a timeout at step 7 or a duplicate call, rarely happen on demand. Test the machinery instead, in three ways.

**Replay tests with a fake model.** A **fake model** is a class that implements your model interface and returns replies from a script. The best scripts come from real traces: save the model replies of a run that went wrong and replay them against your executor. The failure now reproduces every time, at no cost. The fake ignores the history it is sent, deliberately: you are testing what your code does with a sequence of decisions, not whether the model would make them. That second question belongs to [Evals](08-evals.md).

**Fakes, not mocks, for tools.** [Writing testable code](../03-quality/03-writing-testable-code.md) explains the difference: a mock checks that a function was called with certain arguments, and a fake is a working, simplified implementation. A mock can say "`writeFile` was called twice". A fake file system can say "after the run, the file exists once, with the right content", which is the property you care about, and it stays true if you later batch or reorder calls. Hoist's runner tests work this way: `tests/unit/runner-host.test.ts` drives the host through a `FakeTransport` class instead of a real frame, and `createHostSandbox` in `lib/runner/host.ts` takes its clock and timers as dependencies (`now`, `setTimeout`, `clearTimeout`), so a test can make time pass without waiting.

**Chaos tests on tools.** A **chaos test** injects failures on purpose and checks that the system's promises still hold. Wrap each fake tool in a layer that, when your test says so, runs past the timeout, throws a transient error, loses the response after succeeding, receives the same call twice at once, or returns an oversized result. Then assert invariants, not the path:

- no effect happened twice;
- no hard budget was exceeded by more than one step;
- every step in the trace has an outcome;
- the run ended with a recorded stop reason;
- after a crash at any step, a resume finishes with the same effects as an uninterrupted run.

The last invariant is the strongest test you can write for an agent, and with fakes it is cheap: for each step *k*, run the script, crash after step *k*, resume from the checkpoint, and compare the final fake file system with an uninterrupted run's. Hoist's runner is tested in the same spirit: SECURITY.md lists a flood of 20,000 forged port messages and a 200,000-line console flood, each with the outcome the code must still guarantee. [Load and chaos testing](../03-quality/11-load-and-chaos-testing.md) covers chaos testing for whole systems.

## What I would choose for Hoist

If Hoist built the illustrative exercise-drafting agent from [Building agents](06-building-agents.md), I would build the reliability layer before adding a second write tool.

- **Tools:** effect classes as data. `readContent`, `readAuthorGuide` and `validate` are reads; `writeExercise` is a reversible write, designed as a state, limited to a working copy, keyed by run id plus input hash. No irreversible tools: merging is a person's code review.
- **Sandbox:** code runs only through the existing runner or the validator's headless execution pass, which inherit the caps above.
- **Budgets:** hard caps of 15 turns, a token cap set from the first 50 logged runs, and a 10-minute deadline, with slightly lower soft figures shown to the model and the snapshot in every checkpoint.
- **Checkpoints and trace:** one JSON Lines file per run, a line before and after each tool call, serving as checkpoint, trace and test fixture.
- **Why:** perhaps a few hundred lines of code make every failure in the first table either impossible or visible. Without them, the first partial run leaves a half-written lesson and no record of how.
- **What it gives up:** a file per run is hard to search across runs, and the 15-turn cap will end some runs that would have succeeded. When runs move to a server and run in parallel, move the effect log into the database with a unique constraint on the key, and send the trace to the system in [chapter 9](09-observability-for-model-features.md).

## Key takeaways

- An agent has every reliability problem of a distributed client and adds its own: it retries on its own, repeats itself after forgetting, and invents arguments and plans, so treat each tool call as an untrusted request that may arrive twice.
- Classify every tool as a read, a reversible write or an irreversible write, record the class as data, and let the executor apply validation, idempotency, dry runs, approval and rate limits by class.
- Make write tools idempotent, preferably by describing states rather than actions; key actions by run and canonical input, claim keys atomically to avoid check-then-act races, and pass the key to the system that performs the effect.
- Run code tools in a sandbox with least privilege, no network by default and hard resource caps enforced twice; Hoist's runner shows each control, from the opaque-origin frame to the 5-second host timeout.
- Pair soft budgets the model can see with hard budgets your code enforces, make the hard ones sticky and checkpoint them; retry the failed tool, not the whole run; and record every step's outcome so failures can be replayed as tests.

## Try it

In about 45 minutes, in TypeScript with Vitest or any language and test runner you know, build three controls around a fake tool and prove each with tests.

1. Write a fake file system: an in-memory map from path to content, plus a counter of how many writes it has applied.
2. Write a `writeFile(path, content)` tool and wrap it in an executor that takes an idempotency key: the run id plus a hash of the canonical input. A repeated call with the same key must return the stored result, mark it as a repeat, and leave the write counter unchanged.
3. Add a step budget to the executor: after *n* tool calls in a run, every further call throws a `BudgetExceeded` error, and it keeps throwing even if the caller catches the first one.
4. Add a timeout: give the tool an injectable delay and the executor a per-call timeout. Use an injected clock or your test runner's fake timers, so the tests do not really wait.
5. Write tests that prove each control. The same call twice applies one write. Two calls started at the same moment with the same key also apply one write; this is the check-then-act race, so your first version may fail it. Call *n* + 1 is refused, and so is call *n* + 2 after the first refusal was caught. A tool slower than the timeout produces a "timed out" result and is not recorded as written.

Then write two sentences: after a timeout on a write, should the executor report "failed" or "outcome unknown", and what would the model do differently with each?

## Senior signals

- They ask "what happens if this tool is called twice, or twice at once?" for every tool, and answer with a state-based design, an atomic key claim or an idempotency key the far end honours.
- They keep the model's view of a budget separate from the enforced budget, make the enforced one sticky and checkpointed, and can show from logged runs where each cap was set and how often it fires.
- They turn a failed agent run into a replay test from its trace before fixing it, and test invariants such as "no duplicate effects" and "a resume after any step ends in the same state" with fakes and injected failures.

---

Next: [Evals: testing components that do not give the same answer twice](08-evals.md)
