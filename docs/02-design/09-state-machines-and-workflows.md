# State machines and workflows

> **Reading time:** 24 minutes
> **Prerequisites:** [State management and local-first sync](04-state-management-and-local-first-sync.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md), [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md)
> **Summary:** Model anything with a lifecycle as explicit states, events and transitions, so impossible states cannot be represented and every path, including failure and cancellation, is designed rather than discovered.

## Booleans that multiply

Most lifecycle code starts with one flag. A button sends a request, so you add `isLoading`. The request can fail, so you add `isError`. The screen needs to know when it is finished, so you add `isDone`, and later `hasData`, because a finished request can return nothing.

Each flag answered one question well. Together they describe something nobody designed. Four independent booleans have 2 x 2 x 2 x 2 = 16 combinations. The request has about four real situations: not started, in flight, failed, succeeded. The other twelve combinations are **impossible states**: values the type allows that should never happen. `isLoading && isError` is one. `isDone && isError && !hasData` is another. In general, n flags give 2^n combinations, and the number of real situations grows far more slowly.

Nobody creates impossible states on purpose. They appear when an error handler forgets to clear `isLoading`, or a late response sets `isDone` after the user has started again. Then each component decides on its own what to show for a combination nobody expected. The bugs live in those combinations.

The fix is to stop describing the lifecycle as independent facts and to name it instead. A **state machine** (in full, a finite-state machine) is a model with a fixed list of states, a fixed list of events, and a rule for each pair that says what comes next. The request becomes one value that is exactly one of `idle`, `loading`, `failed` or `succeeded`. Sixteen combinations become four, and each of the four carries only the data that makes sense in it: an error only in `failed`, a response only in `succeeded`.

Hoist has a real case. The host side of the sandbox runner, `createHostSandbox` in `lib/runner/host.ts`, tracks one run in a `RunState` record. The run's lifecycle is spread over four facts: the `done` flag, whether `transport` is null, whether the record is still the `current` run, and the sandbox-wide `disposed` flag. That is 16 combinations. Reading the code, a run has eight states, drawn later in this chapter. The mapping is not one to one. The combination "`done` with no transport" means four different things: the run failed, it was cancelled, it was rejected before it started, or it finished and later lost its frame. The code is correct, because every caller that meets that combination wants the same answer: "you cannot evaluate against this run". But you have to work that out by reading. The type does not tell you.

This chapter stays inside one program or one service. Queues and event sourcing across services are in [Asynchronous work](../08-system-design/05-asynchronous-work.md) and [Event-driven architecture](../08-system-design/08-event-driven-architecture.md). Schedulers, DAGs and durable execution are in [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md). Kinds of state and keeping one source of truth are in [State management and local-first sync](04-state-management-and-local-first-sync.md), which this chapter assumes.

## The vocabulary

Six words carry the whole topic.

- A **state** is a named situation the thing can be in, during which it reacts to events in one consistent way. "Running" is a state. "Has run for 3.2 seconds" is data inside a state.
- An **event** is something that happened and that the machine is told about: a click, a message, a timer firing, a response arriving. Name events in the past tense or as plain nouns (`loaded`, `timeout`), because the machine does not choose them.
- A **transition** is the rule "in state S, on event E, move to state T". T can be S itself.
- A **guard** is a condition on a transition: "on `next`, go to `summary` if this was the last card, otherwise stay in `active`".
- An **effect** (some tools call it an action) is work done because of a transition: send a message, start a timer, write to storage. The transition decides; the effect carries the decision out.
- A **final state** has no way out. Once the machine is there, every event is ignored.

The smallest complete machine in Hoist is the task lifecycle in the step-through tracer. `lib/tracer/runtime.ts` declares `type TaskState = "waiting" | "queued" | "running" | "done" | "cancelled"` and keeps one per scheduled callback, such as a `setTimeout` callback. The methods `enqueue`, `start`, `end`, `cancel` and `reschedule` are the events (`schedule` creates the task in `waiting`), and each begins with a guard.

A **state table** lists each state as a row and each event as a column, with the next state in each cell. Here is the tracer's, read from the code. A dash means the event is ignored.

| State | `enqueue` | `start` | `end` | `cancel` | `reschedule` |
|---|---|---|---|---|---|
| `waiting` | `queued` | `running` (records an enqueue first) | - | `cancelled` | - |
| `queued` | - | `running` | - | `cancelled` | - |
| `running` | - | `running` | `done` | - | - |
| `done` | - | `running` | - | - | `waiting` (an interval waits for its next turn) |
| `cancelled` | - | `running` | - | - | - |

Two things stand out. First, `done` is not a final state: `reschedule` brings an interval back to `waiting` for its next turn. Second, the `start` column accepts every known state, `cancelled` included. Its only guard is `if (state === undefined) return`. It trusts its caller, the patched timers in `lib/tracer/event-loop.ts`, never to start a cleared callback. That is very likely true, since the patched `clearTimeout` clears the real timer, but the assumption only became visible once the table was drawn. That is the main reason to draw tables.

Each method also has an effect: `this.event("start", id)` appends to the event-loop log that the visualiser replays. Notice where the effects sit: after the guard and the state change, never before. If the guard rejects an event, nothing is logged.

## Encoding a machine in TypeScript

You need three things: a type for the states, a type for the events, and one function from a state and an event to the next state. [TypeScript at scale](../01-foundations/05-typescript-at-scale.md) explains discriminated unions and the `never` check. This section shows only how they fit together for a lifecycle.

Take the check flow on an exercise. `components/workspace/CheckFeedback.tsx` exports `type CheckStatus = "idle" | "checking" | "done"`. Five components (`CodeExercise`, `BlanksExercise`, `OrderExercise`, `TryIt` and `ProjectWorkspace`) keep it in a pair, `{ status: CheckStatus; result: TaskResult | null }`. That pair has 3 x 2 = 6 combinations. Reading `components/exercises/CodeExercise.tsx`, four are used:

| `status` | `result` | Meaning | Used |
|---|---|---|---|
| `idle` | `null` | Never checked | Yes |
| `checking` | `null` | A check is running | Yes |
| `done` | a result | The verdict for the code that was checked | Yes |
| `idle` | a result | Stale: the code changed or ran again, so the verdict is hidden but kept "for the assistant context" | Yes |
| `checking` | a result | None | No |
| `done` | `null` | None | No |

The render code must cope with the unused rows anyway. That is why `CheckFeedback` tests `status === "done" && result` rather than `status === "done"` alone. The stale row is the interesting one: it is a real state with its own meaning, hidden inside a combination of two fields.

As a union, each state carries only its own data.

*Illustrative sketch, not code from the repository.*

```ts
type CheckState =
  | { kind: "idle" }
  | { kind: "checking"; files: Files }
  | { kind: "done"; files: Files; result: TaskResult }
  | { kind: "stale"; result: TaskResult };

type CheckEvent =
  | { type: "check"; files: Files }
  | { type: "finished"; files: Files; result: TaskResult }
  | { type: "edited" }
  | { type: "ran" };

function checkReducer(state: CheckState, event: CheckEvent): CheckState {
  switch (event.type) {
    case "check":
      return state.kind === "checking" ? state : { kind: "checking", files: event.files };
    case "finished":
      // Guard: only the check we started may finish, and only while we still wait for it.
      if (state.kind !== "checking" || state.files !== event.files) return state;
      return { kind: "done", files: event.files, result: event.result };
    case "edited":
    case "ran":
      if (state.kind === "done") return { kind: "stale", result: state.result };
      if (state.kind === "checking") return { kind: "idle" };
      return state;
    default: {
      const unhandled: never = event;
      return unhandled;
    }
  }
}
```

Three design choices are worth naming.

**The reducer is pure.** A **reducer** is a function from a state and an event to a new state, with no side effects. It is the shape React's `useReducer` expects. It does not run the check. The component does that, then dispatches `finished`. Because the decision is pure, you can test every cell of the table without a sandbox or a browser.

**The `never` default catches a missing event, not a missing state.** Add a fifth event type and the compiler stops at the `default` branch. Nothing forces you to think about each state inside each case, though. That part is your job, and the state table is the tool for it.

**The `finished` guard compares identity.** The sketch remembers which files the check started with and ignores a `finished` for anything else. That one comparison removes a whole class of stale-result bugs, which the section on missing states returns to.

The pair works and is small, so it need not be rewritten today. The point is to see what it hides, so that when a lifecycle grows a third field you reach for a union.

## Hoist's lifecycles, read from the code

Hoist has at least seven lifecycles worth reading as machines. This section draws two in full and summarises the rest.

### The review session

`components/review/session.ts` is the cleanest machine in the codebase: a pure reducer, `sessionReducer`, over a discriminated union. The real `SessionState` has four phases: `loading`, `empty`, `active` and `summary`. The `active` phase also has a boolean, `answered`, that splits it into two states which react differently, so the machine has five states. The events are the `SessionAction` union: `loaded`, `answer`, `next` and `restart`.

```text
                    loaded, no due cards
       loading ────────────────────────────▶ empty
          │
          │ loaded, some due cards
          ▼
   active, not answered ──── answer ────▶ active, answered
          ▲                                     │
          └──── next, more cards left ──────────┤
                                                │ next, last card
                                                ▼
                                             summary

   restart, from any state ──▶ loading
```

| State | `loaded` | `answer` | `next` | `restart` |
|---|---|---|---|---|
| `loading` | `empty` or `active` (guard: any due cards?) | - | - | `loading` |
| `empty` | `empty` or `active` | - | - | `loading` |
| `active`, not answered | a new session replaces this one | `active`, answered (records the answer) | - | `loading` |
| `active`, answered | a new session replaces this one | - | `summary` or the next card (guard: last card?) | `loading` |
| `summary` | `empty` or `active` | - | - | `loading` |

The `active` state carries `day`, documented as "the learner's day when the session started; every answer is saved against it". That is a design decision written into the type. A session that runs past midnight keeps saving answers against the day it began, and `components/review/ReviewSession.tsx` deliberately does not reload the deck when the day changes. A test covers it: "keeps going when the day changes mid-session" in `tests/unit/review-session-day.test.tsx`.

Now read the `loaded` column. It is accepted in every state, including mid-session, where it would throw away the learner's answers. The reducer has no guard there. The protection lives in the component instead. The effect that dispatches `loaded` runs again only when one of its dependencies (`known`, `loadCards`, `round`) changes, and `round` changes only on "Try again" after a load error and on "Check for more cards" from the summary, which dispatches `restart` first. So the code is correct today. But the rule "only load into `loading`" is a fact about one component's effect dependencies, not about the machine. A one-line guard, `if (state.phase !== "loading") return state;`, would move the rule into the place that is tested on its own. This pattern is common and worth spotting: a machine that is correct only because of how it is called.

### One sandbox run

The run lifecycle in `lib/runner/host.ts` has no state type at all, but it is a machine, and an important one, because every check in Hoist sits on top of it. Reading `run`, `eval`, `finish`, `fail`, `teardown` and `dispose`, the states are these.

```text
  run(request)
       │
       ▼
   preparing ── prepareRun or createTransport throws ───────────────▶ rejected
       │ transport created
       ▼
   connecting ── transport.ready rejects ───────────────────────────▶ rejected
       │ ready: start the timer, send "run"
       ▼
   running ──── the timer fires, or the frame fails ────────────────▶ failed
       │ "done" message                                     (resolves with ok: false)
       ▼
   finished ─── an eval times out, the frame fails, a newer run, dispose ──▶ released
   (evaluable)

   From preparing, connecting or running: a newer run() or dispose() ──▶ cancelled
   (rejects with RunCancelledError; a transport that arrives later is disposed at once)
```

That makes eight states. `rejected`, `failed`, `cancelled` and `released` are final, and only `finished` accepts `eval`.

| State | `done` message | Timer fires | Frame fails | Newer `run()` or `dispose()` | `eval(runId)` |
|---|---|---|---|---|---|
| `preparing` | cannot arrive | not started | cannot happen | `cancelled` | rejected |
| `connecting` | accepted by `finish` (not expected before "run" is sent) | not started | `failed` | `cancelled` | rejected |
| `running` | `finished` (resolves the result) | `failed` (timeout error) | `failed` | `cancelled` | rejected |
| `finished` | ignored (`done` is already true) | already cleared by `finish` | `released` | `released` | sends an `evalRequest` |
| `rejected`, `failed`, `cancelled`, `released` | ignored | cleared | ignored | no change | rejected |

The code enforces this table with three kinds of guard, and each is worth copying.

**Identity guards against stale work.** After every `await` in `run`, the code checks `current !== state || state.done` before continuing. A transport that finishes connecting after a newer run started is disposed at once. The test "disposes a transport that arrives after its run was replaced" in `tests/unit/runner-host.test.ts` covers it. Messages are checked the same way: `onMessage` drops any message whose `runId` is not this run's id.

**Finishing happens once.** `finish` begins with `if (state.done) return;`. A `done` message, a timeout and a frame failure can arrive in any order, and only the first one settles the promise.

**A closed sandbox rejects new work.** After `dispose`, `run` returns a rejected promise with "This sandbox has been disposed." rather than starting anything. `eval` checks four things at once (a current run, a matching `runId`, a live `transport`, and `done`) and otherwise rejects with "There is no finished run ... to evaluate against".

One more fact matters. After `finished`, the learner's program may still be running timers and DOM event handlers. `onMessage` keeps calling `handlers.onConsole` and `handlers.onError` after `done`, but stops adding to the stored result. So "finished" means "the result is fixed", not "the code has stopped". Say so in a state name or comment.

The timers are worth working out once. The run timer starts on `ready` and is set to `timeoutMs + HOST_GRACE_MS`. With the defaults in `lib/runner/constants.ts` and `host.ts`, that is 5,000 + 250 = 5,250 ms. Each `eval` gets its own timer of `timeoutMs + SETTLE_CAP_MS`, 5,000 + 3,000 = 8,000 ms. When it expires, the eval disposes the frame, which moves the run to `released`.

### Five smaller machines

| Lifecycle | File | States | How it is encoded | What to notice |
|---|---|---|---|---|
| Sync status | `lib/progress/sync.ts` | `idle`, `syncing`, `offline`, plus `pending` and `lastSyncedAt` | A record patched with `status.set(...)` | This is a display value. The machine that decides is spread over `active` (null or not), `active.paused`, `active.flushing` and `active.timer`. A 401 sets `paused`, a state the status line never shows. |
| Tracer task | `lib/tracer/runtime.ts` | `waiting`, `queued`, `running`, `done`, `cancelled` | A string union per task id, in a `Map` | Every event method starts with a guard. The full table is in the vocabulary section. |
| Check status | `components/workspace/CheckFeedback.tsx` | `idle`, `checking`, `done` | A string union paired with `result` | The stale state hides in `idle` plus a result. |
| Auth status | `lib/auth/client.ts` | `loading`, `guest`, `user`, `offline` | A string union paired with `user` | The type allows status `user` with no user, but the only two setters, `setUser` and `setOffline`, keep the pair consistent. The setters are the transitions. |
| Placement quiz | `components/learn/PlacementQuiz.tsx` | `intro` (optionally `skipped`), `quiz` with an `index`, `result` | A discriminated union in `useState` | Transitions are written inline in click handlers, all through one `go` function, which also moves focus to the new heading. Indexes 0 to 11 cover the 12 questions in `lib/placement/questions.ts`. |

The auth row shows a useful middle ground: if you cannot narrow the type, make the setters the only way in. The sync row shows the opposite. `SyncStatus.state` looks like the machine but only summarises it. Ask "what happens when a 401 arrives while a flush is in flight?" and the status type cannot answer; you must read `flush` and its `stopOn` helper. When the visible status and the real lifecycle differ, write the real one down, even as a comment above the `Active` interface.

## The missing states

When you first draw a lifecycle, you draw the path where everything works. Most bugs are in the states you did not draw. Four come up again and again.

**Cancellation.** The user leaves, starts again or closes the tab. Every state that waits for something needs an answer to "what if we stop caring?" The run host answers it everywhere: a newer `run()` tears down the current one, rejects its promise with `RunCancelledError`, and rejects any pending evals. The review component answers it with a local `cancelled` flag set in the effect's cleanup function, so a slow load cannot dispatch into a session that has moved on.

**Timeouts.** A timeout is an event the machine sends to itself. Ask which states have a timer, which transition starts it, and which ones clear it. In `host.ts` the run timer starts on `ready` and is cleared in `finish` and `teardown`. A new final state must clear it too, or a late timeout will fire on a run that already ended. That is harmless today only because the timer callback checks `state.done` before it calls `fail`. Without that check, `fail` would dispose the frame and report an error for a run that had already finished.

**Retries.** A retry is not "do it again". It is a state, usually with a counter and a delay. The sync loop's retry state is `run.backoff`, which doubles from 1 second up to `MAX_BACKOFF_MS` (60,000 ms), plus an immediate retry on the browser's `online` event. The delays are 1, 2, 4, 8, 16, 32, then 60 seconds each time. The first six retries happen within 1 + 2 + 4 + 8 + 16 + 32 = 63 seconds of the first failure. A device that stays offline for ten minutes then retries about every minute: (600 - 63) / 60 is about 9 more, so roughly 15 attempts in all (an estimate that ignores how long each request takes to fail). Naming the state, "waiting to retry, attempt n", lets you ask what each event means there. A new local change calls `schedule()`, which replaces the backoff timer with the one-second debounce, so learner activity shortens the wait. That may be right; now it is a decision you can see.

**Stale results.** A result is **stale** when it arrives for a question that is no longer being asked. The fix always has the same shape: remember what you asked, and compare when the answer arrives. The run host compares `runId`. The review effect checks its `cancelled` flag. `CodeExercise.tsx` has a `staleCheck` function that hides a verdict once the code changes, but it only acts in the `done` state. Consider what happens if the learner edits the code while a check is running. `staleCheck` leaves `checking` alone. Then the check finishes and sets `done`, with a verdict about the files captured when the check began. The editor is not read-only during a check, so for a while the screen can show a verdict for code that is no longer in the editor. It is a small issue, but it is exactly what a table finds: the cell (`checking`, edited) was never filled in.

The method is to ask, for every state, what each event means there: the full table, every row against every column. The tracer task table has 5 x 5 = 25 cells and the run table 8 x 5 = 40, so this is an afternoon of work, not a project. Most cells will say "ignored", and that is fine, as long as "ignored" was a choice.

## Workflows that outlive one function call

So far each machine lived in memory and ended with the page. A **workflow**, in this chapter, is a machine whose state must survive between requests, restarts or crashes. Its state lives in storage, and each step reads it, acts, and writes it back. Two Hoist flows are workflows in this sense.

### Password reset

The reset flow spans two requests, an email, and up to an hour of waiting. Its state is a row in the `password_resets` table in `lib/db/schema.ts`: `tokenHash`, `userId`, `expiresAt`, and a nullable `usedAt`. The states are derived from those columns.

```text
   reset-request ──▶ issued ── reset-confirm with this token ──────────▶ used
                       │
                       ├── an hour passes ─────────────────────────────▶ expired
                       │
                       └── another of this user's tokens is used ──────▶ used (invalidated)
```

| State | Stored as | `reset-confirm` with this token | The clock passes `expiresAt` | Another of this user's tokens is used |
|---|---|---|---|---|
| issued | `usedAt` null, `expiresAt` in the future | `used`; password set, all sessions deleted | `expired` | `used` |
| used | `usedAt` set | rejected: "This reset link has expired or was already used" | no change | no change |
| expired | `usedAt` null, `expiresAt` in the past | rejected, with the same message | no change | `used` |

Three details show this machine was designed rather than discovered.

**The guard and the transition are one statement.** `consumeResetToken` in `lib/auth/accounts.ts` runs a single update: set `usedAt` to now where the hash matches, `usedAt` is null and `expiresAt` is later than now, returning the user id. Two requests with the same token cannot both succeed, because the database applies the condition and the write together. Reading the row, checking it in code and then writing it would be a check-then-act race of the kind [Concurrency models and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) describes.

**"Expired" is never written.** No job sweeps old rows. Expiry is a guard evaluated at the moment of use, against `RESET_TOKEN_MS` (one hour). A state you can compute from a timestamp does not need its own column or its own scheduled transition.

**The order of checks is a design choice.** `app/api/auth/reset-confirm/route.ts` checks the new password's strength before it consumes the token, with the comment "so a weak choice can be corrected". In the other order, a weak password would use up the learner's link. When a transition has an effect you cannot undo, put every check that can fail before it.

One cell deserves attention. `createResetToken` notes that "older unused tokens stay valid until expiry", so a user can hold several issued tokens at once: the machine is per token, not per user. That is safe, because `invalidateResetTokens` closes them all after any one succeeds, but a reader who assumes "one reset per user" would get it wrong. Separately, `app/api/auth/reset-request/route.ts` gives the same answer whether or not the account exists, deliberately hiding the "no such user" state from outside.

### The guest-to-account merge

When a guest signs up or logs in, `signInMerge` in `lib/progress/sync.ts` brings the device and the account together. [State management and local-first sync](04-state-management-and-local-first-sync.md) explains the merge itself. The question here is how the flow survives a crash, such as the tab closing halfway.

The persisted state is small. `meta:owner` in IndexedDB records which account the device data belongs to, or none for a guest. The event queue lives in the `hoist-sync` IndexedDB database. `PARKED_QUEUE_KEY` in `localStorage` names an account whose unsent queue was kept after its session ended elsewhere. `signInMerge` reads these three facts and picks a path: wipe another account's data, drop a queue that belongs to nobody, or send it.

Now trace a crash. Suppose the tab closes after the server merged the guest snapshot, but before `replaceLocalData` wrote the new owner. On the next page load, `bootAccount` finds a session, calls `signInMerge` again, sees no owner, and sends the guest snapshot a second time. That is safe for one reason: `mergeProgress` in `lib/progress/merge.ts` is documented as commutative, associative and idempotent, so merging the same snapshot twice gives the same result as merging it once. Queued events are deleted only after the server answers. So the workflow recovers by running again from the start, and running again from the start is harmless.

This is the cheapest kind of durable workflow: make every step idempotent, persist only the facts the next attempt needs to choose its path, and re-run the whole flow on recovery. It needs no step log and no engine. It stops working when a step cannot be repeated safely, such as sending an email or charging a card. Then you must record which steps are done, and [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) covers the tools for that.

## Event modelling: facts first

When you design a new lifecycle, it is tempting to start with the screens or the tables. Start with the facts instead.

**Event modelling**, as used here, means listing in order the things that can happen to what you are designing, before you decide how to store anything. The list has three kinds of item. A **fact** (also called a domain event) is something that happened, named in the past tense: "card answered", "token used". A **command** is a request that may be refused: "answer this card", "reset my password". A **read model** is a view built from facts to answer one question or fill one screen: "cards due today", "is this link still usable". A command whose guards pass produces facts, and facts update read models.

For the review session, the facts might be: session started (with a day), card answered (correct or not, saved or not), session finished. The commands are the buttons. The read models are the due list and the summary from `summarize` in `session.ts`. Listing facts first raises questions early, such as what "session started" must record: the day, because answers are saved against it.

Hoist's sync protocol is a good example of facts designed to be replayed. `lib/progress/sync-schema.ts` defines `SyncEventSchema`, a Zod discriminated union of eight event types: `completion`, `reveal`, `code`, `codeDelete`, `activity`, `review`, `achievement` and `settings`. Its header says every event is "state-based and idempotent". An activity event carries a device's absolute counters for a day, not "add 5 minutes". A review event carries the whole card. So the server can apply a replayed or reordered event without changing the result, and the event `id` exists only so the client can delete what the server acknowledged.

| | Delta event ("add 5 minutes") | State-based event ("today on this device: 35 minutes") |
|---|---|---|
| Replayed after a lost response | Counted twice | Same result |
| Arrives out of order | Fine for sums, wrong for anything that sets a value | The merge rule (here a maximum) decides |
| Size | Small | Larger, and grows with the state it describes |
| Compacting a queue | Only by adding values together | Keep the last one per key (`compact` in `sync.ts`) |
| Who must remember ids to skip duplicates | The server, for as long as a duplicate can arrive | Only the client, until acknowledged |

The lesson for one program: when an event may be delivered twice, make it a fact about the resulting state and make the transition "take the maximum" or "replace". A second delivery then changes nothing. Making the log of facts the source of truth (event sourcing) is a much larger decision; see [Event-driven architecture](../08-system-design/08-event-driven-architecture.md).

## Testing machines

A state table is a test plan you have already written. Each cell becomes one test case: set up the state, send the event, check the next state and any effect. `tests/unit/review-ui-session.test.ts` already does much of this for the review reducer, with cases such as "walks through the cards, one answer each, then summarises" and "remembers the day the session started on".

A pure reducer needs no setup beyond a value, so a table-driven test is cheap.

*Illustrative sketch, not code from the repository.*

```ts
const cases: [string, SessionState, SessionAction, SessionState["phase"]][] = [
  ["answer while loading is ignored", loading, { type: "answer", correct: true }, "loading"],
  ["next before answering is ignored", activeUnanswered, { type: "next" }, "active"],
  ["next on the last card summarises", activeAnsweredLast, { type: "next" }, "summary"],
  ["restart from the summary reloads", summary, { type: "restart" }, "loading"],
];

it.each(cases)("%s", (_name, state, action, phase) => {
  expect(sessionReducer(state, action).phase).toBe(phase);
});
```

Work out the cost before you start. The review machine has 5 states and 4 events, so 20 cells. At two or three minutes per cell once the fixtures exist, that is 40 to 60 minutes for the whole table. Compare that with one report from a learner whose session reset halfway through.

Tables check what you thought of. To check what you did not, state an **invariant**, a property that must hold in every reachable state, and test it against many random event sequences. This is property-based testing, introduced in [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md). Hoist has no property-testing library, and a small loop is enough.

*Illustrative sketch, not code from the repository. `randomAction` and `seededRandom` are helpers you would write.*

```ts
it("never reaches an invalid session, whatever the event order", () => {
  for (let seed = 0; seed < 1000; seed++) {
    const random = seededRandom(seed);
    let state: SessionState = initialSession;
    for (let i = 0; i < 30; i++) {
      state = sessionReducer(state, randomAction(random));
      if (state.phase === "active") {
        expect(state.index).toBeLessThan(state.cards.length);
        expect(state.answers.length).toBe(state.index + (state.answered ? 1 : 0));
      }
    }
  }
});
```

The second invariant, one answer per card seen so far, is exactly the rule that would break if a `loaded` event arriving mid-session kept the old answers with a new deck. Today the reducer replaces the answers as well, so the invariant holds. Seeding the random generator keeps failures reproducible: when a case fails, print the seed and the sequence can be replayed.

For machines with effects, such as the run host, test through injected dependencies. `HostDeps` in `host.ts` lets a test pass its own `createTransport`, `setTimeout` and `clearTimeout`, which is how `tests/unit/runner-host.test.ts` fires a timeout or delivers a late transport on demand. A test that cannot control time cannot reach the cells involving timers, which are where the bugs are.

## When a statechart library earns its place

A **statechart** extends a plain state machine with nested states (a state that contains its own smaller machine), parallel regions (two machines active at once), and history (returning to the inner state you left). The idea comes from "Statecharts: A Visual Formalism for Complex Systems" by David Harel. Statechart libraries for JavaScript implement these ideas, add diagram tools, and run effects for you.

| Your lifecycle | Use | Why |
|---|---|---|
| Up to about eight states, one level, effects in one component | A union and a reducer | Plain code, no dependency, easy to test |
| The same, plus timers or async steps | A union, a reducer and a small effect runner whose timers are injected, as `host.ts` injects them | Effects stay explicit and can be controlled in tests |
| Nested states, where outer events apply to every inner state | Consider a library | Nesting removes repeated transitions |
| Parallel regions that must stay coordinated, such as "connection" and "editing" at once | Consider a library | Hand-written coordination between machines is where bugs hide |
| People outside engineering review the diagram | Consider a library with a diagram tool | The diagram and the code cannot drift apart |

A library has real costs: a dependency, a vocabulary every reader must learn, and effects that run somewhere other than where you wrote them. For Hoist today, I would not add one. The largest machine, the sandbox run, has eight states on one level, with effects already injected for tests, and a union and a reducer would cover it in code any TypeScript engineer can read. I would revisit that if the workspace grew parallel machines that interact, such as a shared editor where connection, editing and checking all affect one another.

The step that matters most is writing the table down, and a Markdown table in a code comment gives you most of what a library's diagram would.

## Key takeaways

- n independent flags allow 2^n combinations, and bugs live in the combinations nobody designed. Replace flags that describe one lifecycle with a single named state.
- Use the six words: state, event, transition, guard, effect, final state. Draw a state table with every state against every event, and make each "ignored" cell a choice.
- In TypeScript, use a discriminated union that carries only the data valid in each state, a pure reducer over events, and a `never` check. Remember that the compiler checks events, and the table checks states.
- Design the missing states on purpose: cancellation, timeouts, retries and stale results. Guard late answers by comparing what was asked, as the run host does with `runId`.
- A workflow that outlives one call is safe when each transition is atomic (like `consumeResetToken`) or idempotent (like `mergeProgress`), so recovery after a crash is running the step again.

## Try it

Take the check flow in `components/exercises/CodeExercise.tsx`. Write its full state table, with every state as a row and every event as a column: check, finished, the check throwing, edited, ran, and the component unmounting. Fill every cell from the code, not from memory, and mark each one "handled", "ignored by a guard" or "not handled". Pick one "not handled" cell. The edit during a check described above is one candidate, but look for another first. Decide what the right behaviour is, write it in one sentence, and write a unit test in your own checkout that fails until the code does it. Keep the table; it is the start of a design note. Allow about an hour. One sandbox run in `lib/runner/host.ts` makes a longer follow-up exercise, with eight states and a column for each message type, the timer, frame failure, a newer run, dispose and eval.

## Senior signals

- When a component gains a second or third flag for the same lifecycle, they replace the flags with a union and a reducer, and attach the state table to the pull request.
- They ask what each event means in each state, especially cancellation, timeouts and late responses, and record "ignored" as a decision rather than leave it to chance.
- They make each step of a multi-request workflow either atomic or idempotent, so that recovery after a crash is "run it again" and not a manual repair.

---

Next: [Designing CLIs, SDKs and developer tools](10-designing-developer-tools.md)
