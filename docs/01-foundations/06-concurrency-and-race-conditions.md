# Concurrency models and race conditions

> **Reading time:** 17 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md), [The debugging method](02-the-debugging-method.md)
> **Summary:** Threads, event loops, message passing and processes, and how to find and remove races in async JavaScript, across tabs and in the database.

Many engineers believe that JavaScript cannot have race conditions because it runs on one thread. That is half right. One thread removes one kind of race, but not the kind you will meet in a product, because every `await` is a point where other code runs and the world can change before your function continues.

This chapter shows you how to recognise a race in any concurrency model, and gives you tools that remove races rather than make them rarer. Hoist is the worked example: its 2026-10-15 review fixed several races, and its sync engine, sandbox and database code each use one of the tools on purpose.

Three terms first.

- **Concurrency** means several pieces of work are in progress over the same period, with their steps interleaved. A single thread can be concurrent: it can start a fetch, handle a click, then finish the fetch.
- **Parallelism** means steps run at the same instant on different CPU cores. It needs more than one thread or process.
- A **race condition** is a bug where the result depends on the order or timing of events you do not control, and at least one possible order gives a wrong result.

The event loop itself, tasks, microtasks and workers are covered in [Mental models of the JavaScript runtime](04-the-javascript-runtime.md). This chapter assumes them.

## Four concurrency models

Every concurrent system you will work on uses one or more of four models. They differ in one question: what do two pieces of work share, and who decides when each one runs?

**Shared-memory threads.** Several threads in one process read and write the same memory. The operating system can switch between them at almost any instruction, and on several cores they truly run at once. Java, C++, Go and Rust services usually work this way. The characteristic bug is the **data race**: two threads touch the same memory at the same time, at least one of them writes, and nothing orders the two accesses. The result can be a value that neither thread wrote. The usual tool is a **mutex** (short for "mutual exclusion"), a lock that only one thread can hold at a time. Code that runs while holding it is called a **critical section**.

**A single-threaded event loop.** One thread runs one task at a time, each to completion. Browser JavaScript and Node work this way. There are no data races, because nothing else can run while your synchronous code runs. Interleaving happens only at points you can see: an `await`, a callback, an event handler.

**Message passing between isolated workers or actors.** Each unit owns its state, and no other unit can touch it. Others ask it to do things by sending messages. An **actor** is such a unit with a mailbox that handles one message at a time. Erlang and Elixir processes are actors. Web Workers are close to the same idea: they share nothing with the page, and `postMessage` copies every value.

**Separate processes.** Programs that share no memory and coordinate through something outside them: a file, a database, a network service. Two Node servers on one database work this way, and so, in effect, do two tabs on one IndexedDB database.

| Model | Where you meet it | Makes easy | Makes hard | Typical race |
|---|---|---|---|---|
| Shared-memory threads | Java, Go, C++ services; `SharedArrayBuffer` in JS | Using every core on one large data set without copying | Every shared variable is a hazard; locks can deadlock | Data race; torn or lost writes |
| Single-threaded event loop | Browser pages, Node servers | Reasoning about a synchronous block, which nothing can interrupt | CPU-heavy work, which blocks everything | Logical race across an `await` |
| Isolated workers or actors | Web Workers, Erlang, actor frameworks | One owner per piece of state, so changes are naturally serialised | Copying cost; matching replies to requests; ordering across many actors | A reply from an old request treated as current |
| Separate processes | Tabs, server instances, a server and its database | Crash isolation; scaling across machines | All shared state lives outside; every hop is slower and can fail | Lost update in the shared store |

A **deadlock**, mentioned in the table, is two units each waiting for something the other holds, so neither ever continues.

Hoist mixes three of the four. The page is an event loop. Console-mode learner code runs in a worker that talks to the page by message passing. Two tabs are separate processes sharing IndexedDB, and the server is a Node event loop over a SQLite file. No code in `lib/`, `components/` or `app/` uses `SharedArrayBuffer`.

## Races without threads

On an event loop, a stretch of synchronous code is **atomic** with respect to the rest of the program: no other JavaScript on that thread can see it half done. An `await` ends that stretch. While you wait, any number of tasks and microtasks can run. Anything you read before the `await` is a snapshot, and it may be out of date afterwards.

Three shapes cover most races you will find.

### Check-then-act across an await

You check a condition, wait for something, then act as if the condition still holds.

*Illustrative sketch, not code from the repository.*

```js
async function claimDailyBonus(store, today) {
  const claimed = await store.get(`bonus:${today}`); // check
  if (claimed) return 0;
  await store.set(`bonus:${today}`, true);           // act
  return 50;
}
```

Two quick clicks call this twice. Here is one possible interleaving:

| Step | Call A | Call B |
|---|---|---|
| 1 | reads the bonus key: absent | |
| 2 | | reads the bonus key: absent |
| 3 | sets the key, returns 50 | |
| 4 | | sets the key, returns 50 |

The learner gets 100. The bug lives in the gap between steps 1 and 3.

### Lost updates

A **read-modify-write** reads a value, computes a new one, and writes it back. If two run at once, the second write is computed from a read that missed the first write, so the first change disappears. This is a **lost update**. The classic example is a counter: both readers see 4, both write 5, and one increment is gone. It is the same as check-then-act, except that the "check" is the read.

### Ordering assumptions

Code often assumes one thing finishes before another because it usually does. A search box sends a request for "ar" and then one for "arr". If the "ar" response arrives second, the page shows results for the wrong query. Network responses, IndexedDB reads and timers do not promise any order unless the API says so.

### How to find them

Races are intermittent, so use [the debugging method](02-the-debugging-method.md) with one addition: make timing something you control. At every `await` in the suspect code, ask what could change while you wait and whether you check it again afterwards. Then form a hypothesis ("B's read happens between A's read and A's write") and test it by inserting a delay at that point, or by replacing the awaited call with a promise your test resolves by hand. A race you can reproduce every time is an ordinary bug.

## Hoist's real races

The "App review — core learner flows" table in `PROGRESS.md` (dated 2026-10-15) lists 26 fixed bugs. Three of them are races, and each is one of the shapes above.

**The challenge solver ran the starter code.** In `components/challenges/ChallengeSolver.tsx`, the code to run is `saved.files[CHALLENGE_FILE] ?? challenge.starter`. The saved files load asynchronously from IndexedDB through `lib/workspace/use-saved-files.ts`, whose `ready` flag stays false until the stored copy has been read. The Run and Submit buttons were already disabled until then, but the Ctrl/Cmd+Enter shortcut on `window` was not. A learner who pressed it quickly ran the starter instead of their own code. The shortcut assumed the load had finished because the buttons implied it. The fix moved the guard into the action: `execute` now begins with `if (running || !saved.ready) return;`, so every way of calling it waits for the load (test: `tests/e2e/challenges-solve.spec.ts`). The lesson: when an action has two entry points, guard the action, not the button.

**"Reset step", "Reset code" and "Show solution" previewed a stale mix of files.** In `components/workspace/ProjectWorkspace.tsx`, `resetStep` writes each starting file into the editor with `setDoc`. Each `setDoc` fired the editor's change handler, which scheduled a preview built from `{ ...saved.files, [path]: text }`. But `saved.files` there is the value from the last render, captured before the loop began, so each scheduled preview held one reset file and old copies of the others. The preview runner is **debounced**: it waits until requests stop arriving for a short time, then runs only the last one. So the preview that ran was the last file reset plus stale versions of the rest. No `await` is involved, but the shape is the same: a value read earlier is used after the world has changed. The fix schedules one more preview after the loop with the complete new set (`kept`), and because `lib/runner/debounce.ts` lets the latest request win, that one runs (test: `tests/unit/workspace-reset-preview.test.tsx`).

**A review answer failed because another tab removed the card.** A review session loads its deck when it starts. Minutes later, `answerCard` in `lib/progress/review.ts` reads the card and throws if it is gone: check-then-act spread across minutes and across tabs. Before the fix, the throw left the learner with no "Next" button. `components/review/ReviewSession.tsx` now catches the failure, marks the answer as unsaved, and moves on, and unsaved answers earn no summary XP (test: `tests/unit/review-answer-failure.test.tsx`).

The third fix does not prevent the race. Preventing it would need cross-tab coordination for every answer, which costs more than the bug. Instead it makes the losing outcome safe and visible, which is often the right answer for a rare race with a cheap failure.

| Case | Shape | What changed during the gap | Fix |
|---|---|---|---|
| Solver shortcut | Ordering assumption | The saved code finished loading | Guard the action on `saved.ready` |
| Reset step | Stale snapshot | The other files were reset | One final request with the whole set; latest wins |
| Review answer | Check-then-act across tabs | Another tab removed the card | Handle the failure; advance; no XP |

## Single-flight and serialised work

Some work must never run twice at once. **Single-flight** is a pattern for that: if the operation is already running, a new caller joins the run in progress instead of starting another.

`flush()` in `lib/progress/sync.ts` sends the offline queue to the server in batches. It is called from a one-second debounce timer, the `online` event, the page becoming hidden, and `logOut()`. Without single-flight, two calls would start two loops that send the same batch twice and race to delete acknowledged keys.

*Illustrative sketch, simplified from `flush()` in `lib/progress/sync.ts` (error handling, status updates and the one-event-at-a-time retry are left out).*

```ts
export function flush(): Promise<void> {
  if (!active || active.paused) return Promise.resolve();
  const run = active;
  if (run.flushing) return run.flushing;        // join the loop already running
  run.flushing = (async () => {
    try {
      for (;;) {
        const batch = (await pendingEvents()).slice(0, SYNC_BATCH_SIZE);
        if (batch.length === 0) break;
        const response = await postSync({ events: batch.map(([, e]) => e) });
        await queue().delMany(acknowledgedKeys(batch, response));
      }
    } finally {
      run.flushing = null;                        // the next call starts a fresh loop
    }
  })();
  return run.flushing;
}
```

Three details make this correct.

1. **The check and the set are in one synchronous stretch.** The async body runs until its first `await`, returns a promise, and that promise is stored, all before any other JavaScript can run. With an `await` between the check and the set, two callers could both pass the check. This is the rule behind every fix for check-then-act on an event loop: no `await` between the check and the claim.
2. **`const run = active` pins the session.** If a new session starts while a loop runs, the `finally` clears the old session's flag, not the new one's.
3. **`finally` always clears the flag**, so a failed request cannot leave sync stuck in "already running". The loop also re-reads the queue on every pass, so events added mid-flight go out in the next batch.

Single-flight is one of three ways to serialise work. Choose by what a second request should mean.

| Policy | A second request means | Hoist example |
|---|---|---|
| Join the run in progress | "Make sure this is done" | `flush()` returns `run.flushing` |
| Latest wins | "Forget the old one; do this instead" | `createDebouncedRunner` in `lib/runner/debounce.ts` counts a `generation` and resolves superseded runs with `null` |
| Queue in order | "Do this as well, after the others" | The sync queue sends batches in the order they were written |

One limit matters. `active` is a module-level variable, so this single-flight is per tab. Two signed-in tabs each run a loop over the same `hoist-sync` queue in IndexedDB, and both may send the same batch. Hoist is safe there for a different reason: the header of `sync.ts` states that "every event is state-based and idempotent, so a replay after a lost response is harmless". Single-flight saves wasted requests inside a tab; idempotency keeps the data right across tabs.

## Many tabs, one store

Tabs on the same origin share IndexedDB and `localStorage`, but each has its own heap and event loop, often in a separate operating system process. Two tabs are the "separate processes" model with a shared database.

**What IndexedDB gives you is transactions.** A `readwrite` transaction on a store is never interleaved with another on the same store, even from another tab. Hoist's guest store in `lib/progress/local.ts` writes through `idb-keyval`'s `update(key, fn)`, which reads and writes the key inside one `readwrite` transaction, so `markComplete`'s "keep the higher XP" rule is an atomic read-modify-write even with two tabs open. The update function must be synchronous: an IndexedDB transaction commits by itself once it has no pending requests, so awaiting something unrelated inside it ends it early.

**What IndexedDB does not give you is notification.** When one tab writes, the other tabs are not told. The browser has three tools for this:

| Tool | What it does | Cost | Used in Hoist? |
|---|---|---|---|
| `storage` event | Fires in other same-origin tabs when `localStorage` changes | Only for `localStorage`; values are strings | Yes: settings (`lib/settings/store.ts`), theme (`lib/theme/theme.ts`), Studio (`lib/studio/store.ts`), pane layout (`components/workspace/PaneLayout.tsx`) |
| `BroadcastChannel` | A named channel; a message posted on it reaches every other same-origin tab or worker listening | You design the messages and must handle missed ones | No |
| Web Locks API | `navigator.locks.request(name, callback)` holds a named lock across all tabs and workers of the origin until the callback's promise settles | Every holder waits in line; a lock that is never released blocks the rest | No |

A search of `lib/`, `components/` and `app/` finds no `BroadcastChannel` and no `navigator.locks`. The Studio store goes furthest: when another tab saves, it applies this tab's unsaved typing on top of the new value rather than overwriting either side.

Progress data in IndexedDB has no cross-tab signal, so a tab sees another tab's writes only when it next reads the store. The review case above is one result. Saved code shows a quieter one. In `lib/workspace/use-saved-files.ts`, each tab autosaves its whole set of files 300 ms after the last change, and `saveCode` in `lib/progress/local.ts` stores that set. Edit the same file in two tabs and the device keeps whichever tab saved last: a lost update. That is a fair trade-off while learners rarely do this. If it ever matters, the smallest fix is a `BroadcastChannel` message after each save telling other tabs to reload that project's files. A Web Lock around each save would serialise the writes but would not stop the older copy from being saved second.

## Concurrency on the server

Hoist's server is a Next.js app on Node, so route handlers share one event loop per process. Its database driver, `better-sqlite3`, is synchronous: each query blocks the thread until SQLite returns. That has one large benefit and one large cost.

**The benefit:** synchronous database code cannot be interleaved with another request in the same process. `applySync` in `lib/progress/server.ts` reads the learner's progress with `loadProgress`, merges the incoming events, and writes the difference with `saveProgressDiff`, all without an `await`; the route in `app/api/progress/sync/route.ts` awaits only the request body first. So no other sync for the same learner can land between the read and the write.

**The cost:** while a query runs, nothing else in that process runs, including requests that never touch the database.

`saveProgressDiff` wraps its upserts (writes that insert a row, or update it if it already exists) in `db.transaction(...)`, so a sync applies completely or not at all. `lib/db/client.ts` sets `journal_mode = WAL`. **Write-ahead logging (WAL)** means SQLite appends changes to a separate log file while readers keep reading the last committed state, so readers and the writer do not block each other. There is still only one writer at a time per file. A second connection that wants to write waits up to `better-sqlite3`'s default timeout of 5,000 ms (`client.ts` keeps it) before getting `SQLITE_BUSY`.

One caveat for the future. In `applySync`, the read happens before the transaction starts, and Drizzle's `better-sqlite3` transactions are `deferred` by default, so SQLite takes the write lock only at the first write. In one process this does not matter. With two Node processes on the same file, two syncs for one learner could both read and merge, and the later commit would overwrite rows using a read that missed the earlier one. The fix would be to read inside a transaction started with `behavior: "immediate"`, which takes the write lock first. `DECISIONS.md` records the same one-process assumption for rate limiting.

### A rough estimate

How much traffic can one process take before the synchronous driver hurts? The inputs below are assumptions to replace with measurements; the arithmetic shows what to measure.

- Assume an ordinary sync batch costs **4 ms** of synchronous work (load, merge, write).
- Assume an active learner causes about **one sync every 10 s** on average. Syncs fire one second after the last change, and changes come in bursts.
- One thread has 1,000 ms of time per second. 1,000 ms ÷ 4 ms = **250 syncs per second** before it is busy all the time.
- 250 syncs per second × 10 s = **2,500 active learners**.
- Waiting time climbs steeply as a server nears full use, so plan for about half of that: **about 1,250 active learners per process**.
- Now a large guest snapshot merge at sign-in. The route accepts bodies up to 8 MiB (`MAX_SYNC_BYTES`). If one such merge takes **100 ms**, then at 125 syncs per second (half load) about 125 × 0.1 = **12 or 13 requests** arrive during it, and each waits up to 100 ms longer.

The trade-off to choose for Hoist today: keep the synchronous driver and one process, keep transactions short, and log how long `applySync` takes. The synchronous model makes the read-merge-write safe with no locks at all, and the estimate puts the limit far above the traffic of a product at Hoist's stage. Revisit when the measured 95th percentile of `applySync` passes about 20 ms, or the day a second process is needed. At that point, move the read inside an immediate transaction first, then consider moving heavy merges off the main thread.

## Tools that remove races

Making a race rarer (a longer debounce, a disabled button, a small delay) is not the same as removing it. These tools remove it.

| Tool | What it guarantees | Hoist example |
|---|---|---|
| Idempotent operations | Doing it twice has the same effect as doing it once | Sync events are state-based; local rows are keyed by their natural key; review XP is recorded once per card per day as `${cardId}@${today}` |
| Compare-and-set with a version | A write succeeds only if the value is still what you read | Hoist uses newer-wins timestamps instead, on files and code tombstones (`lib/progress/server.ts`) |
| Serialise through one owner | Only one piece of code changes the state, one request at a time | `flush()` single-flight; the sync queue; the worker that owns console-mode code |
| Transactions | A group of reads and writes is applied as one, or not at all | `idb-keyval` `update`; `db.transaction` in `saveProgressDiff` |
| Cancellation with run ids | Results from an outdated request are ignored | The sandbox protocol in `lib/runner/host.ts` |

**Idempotent operations.** An operation is **idempotent** if applying it twice has the same effect as applying it once. "Set file `a.js` to this text, saved at time T" is idempotent; "append this text" is not. The header of `lib/progress/local.ts` says every write is keyed by the row's natural key, "so replaying a write (two tabs, a retry, the sync queue) never double-counts XP". Idempotency does not stop the race; it makes the race harmless. [Exercise 9: Build an idempotent offline queue](../07-practice/09-idempotent-offline-queue.md) builds this from scratch.

**Compare-and-set.** **Compare-and-set** (CAS) means "write the new value only if the current value is still the one I read". With a version column it looks like this:

*Illustrative sketch, not code from the repository.*

```sql
UPDATE review_cards
SET box = ?, due_on = ?, version = version + 1
WHERE user_id = ? AND card_id = ? AND version = ?;
-- 0 rows changed: someone else wrote first. Re-read and retry, or report a conflict.
```

Hoist uses a softer relative: newer-wins by timestamp. Each file carries its own `fileUpdatedAt`, and a code tombstone (a record that a row was deleted) keeps the row deleted "unless this copy is newer than the deletion". Timestamps trust device clocks, so the server clamps event times to at most ten minutes ahead. A version number avoids clocks but needs a round trip to whoever owns it.

**Serialise through one owner** and **transactions** were covered above. A **transaction** groups reads and writes so that they apply together or not at all; keep each one short and never wait on the network inside one.

**Cancellation with run ids.** When a newer request replaces an older one, label each request and drop results whose label is not current. Every Hoist run request has an `id`, documented in `lib/runner/types.ts` as unique per run. Every message from the sandbox carries a `runId`, and the host's `onMessage` in `lib/runner/host.ts` returns early when `message.runId !== state.request.id`. Starting a new run tears down the current one with a `RunCancelledError`, and after each `await` inside `run()` the host checks `if (current !== state || state.done)` before going on. That check is the general cure for check-then-act: after every `await`, check again that you are still the current request. `signInMerge` in `sync.ts` applies the same idea to data: it re-reads the device's progress after the server replies, to "keep anything written on this device while the request was out". [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) covers the message design.

All of these work inside one device or one database. Coordinating many machines needs further tools, such as distributed locks, leases and fencing tokens, which belong with system design rather than foundations: see [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md). [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) and [Offline and resilience](../04-systems/05-offline-and-resilience.md) go deeper on the sync side.

## Key takeaways

- One thread removes data races but not logical races; every `await` is a point where other code runs and your earlier reads may go out of date.
- Most races are check-then-act, lost updates or ordering assumptions; find them by asking, at each `await`, what could change and whether you check it again.
- Make a race reproducible by controlling timing in a test, with an injected delay or a promise you resolve by hand, before you try to fix it.
- Single-flight, latest-wins and in-order queues each serialise work; pick by what a second request should mean, and remember that a module variable only serialises one tab.
- Prefer tools that remove the race (idempotency, compare-and-set, one owner, transactions, run ids) over changes that only make it rarer.

## Try it

Write this function in a scratch folder (not inside Hoist):

```js
export async function reserveSeat(store, seatId, userId) {
  const holder = await store.get(seatId);
  if (holder) return false;
  await store.set(seatId, userId);
  return true;
}
```

Give it a fake `store` whose `get` waits on a promise your test controls. In Vitest, start `reserveSeat(store, "12A", "ana")` and `reserveSeat(store, "12A", "ben")` without awaiting them, release both reads, then await both results. Assert that exactly one call returned `true`. Confirm the test fails, and write down the interleaving as a step table like the one in this chapter. Then fix it two ways. First, inside one process: keep a `Map` of in-flight reservations per seat, and claim the entry with no `await` between the check and the claim. Second, at the store: add an atomic `setIfAbsent(key, value)` to the fake store (a check and write inside one synchronous call, like an IndexedDB `update` or a SQL `INSERT ... ON CONFLICT DO NOTHING`) and use its result. Finish with two sentences on which fix would still work with two tabs, and why.

## Senior signals

- In review, they point at a specific `await` and ask "what if this changed while we waited?", then ask for a test that injects a delay at that point.
- They choose the policy for repeated requests (join, latest wins or queue) on purpose and write it in a comment or the design doc, rather than letting it fall out of the code.
- They state the concurrency assumptions a design depends on, such as "one server process" or "one tab edits at a time", record them in the decision log, and name what would break if the assumption changed.

---

Next: [Networking for application engineers](07-networking-for-application-engineers.md)
