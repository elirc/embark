# State management and local-first sync

> **Reading time:** 13 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md), [Data modelling and schema design](02-data-modelling-and-schema-design.md), [API design and versioned protocols](03-api-design-and-versioned-protocols.md)
> **Summary:** Most state bugs come from data with two owners or from state that should have been computed, so give every piece of data one home, write locally first, and design sync around merge rules you can prove.

## State is where the bugs live

Ask an experienced frontend engineer where their worst bugs came from, and the answer is rarely an algorithm. It is state: a value shown in two places that disagree, a save that wrote old data over new, a count that drifted, a tab that undid another tab's work. These bugs are hard because they depend on timing and history, so they appear in production and vanish when you look.

This chapter gives you a vocabulary for the kinds of state in a web app, a rule for deciding where each piece lives, and a design for local-first sync, using Hoist's progress system as the worked example.

## Kinds of state

Not all state is the same, and treating it the same is the first mistake. Here are the kinds you will find in Hoist's design.

| Kind | Example in Hoist | Where it lives | Lifetime |
|---|---|---|---|
| Server state | A signed-in learner's completions and saved code | SQLite, read through the API | Permanent |
| Persisted local state | Guest progress, guest code, the sync queue | IndexedDB through idb-keyval | Until cleared |
| Workspace state | Open files, active tab, current step, last run result | A Zustand store | While the page is open |
| Client UI state | Is the hint drawer open, which result tab is selected | Component state, or the store | While the component is mounted |
| URL state | The playground share link, the current lesson | The URL path or fragment | As long as the link exists |
| Derived state | Total XP, level, streak length, cards due today | Computed, never stored | Recomputed on demand |

A few of these deserve comment.

URL state is underrated. The spec puts the playground's files, compressed, into the URL fragment (the part after `#`). Fragments are not sent to the server, so sharing needs no server and no account, and the link is the whole state. Anything a user might want to bookmark, share or open in a new tab belongs in the URL.

Derived state is the most important category, because it is the one people get wrong by storing it. Total XP is the sum of `xp` over completions. Level is a function of total XP and the published curve. A streak is a function of `activity_days` and streak freezes. If you store any of these as their own field, you now have two sources of truth that can disagree, and they will.

*Illustrative sketch, not code from the repository.*

```ts
type Completion = { itemId: string; xp: number };

export const totalXp = (completions: readonly Completion[]): number =>
  completions.reduce((sum, c) => sum + c.xp, 0);

export function streakLength(days: ReadonlySet<string>, today: string, prevDay: (d: string) => string): number {
  let count = 0;
  let day = days.has(today) ? today : prevDay(today); // today may not be done yet
  while (days.has(day)) {
    count += 1;
    day = prevDay(day);
  }
  return count;
}
```

These are pure functions, so they are trivial to test and cannot drift. If computing them ever becomes slow, memoize the result, keyed on the inputs. A cache that is rebuilt from the source is fine. A second, independently updated copy is not.

## One source of truth per piece of data

For every piece of data, you should be able to name exactly one owner: the place that is authoritative, and the only place that writes it. Everything else reads from the owner or holds a clearly temporary copy.

In Hoist the owners shift with the learner's status, and that is the clever part of the design:

- For a guest, IndexedDB is the source of truth for progress and code.
- For a signed-in learner, the server is the source of truth, and IndexedDB is a local replica plus a queue of changes not yet confirmed.
- In both cases, the Zustand workspace store owns the files currently being edited, and it writes through to IndexedDB.

What you must avoid is a component that keeps its own copy of the files in `useState`, edits that, and writes back "sometimes". That creates a second owner. The store exposes named actions such as `setFile` and `resetStep`; components call those and subscribe to what they need. [Designing for change](01-designing-for-change.md) describes the same rule from the module boundary side: coupling through shared mutable state is still coupling.

## Local-first

Local-first means the app writes to local storage first and treats the network as a way to share and back up, not as a requirement for working. The UI never waits for a server round trip to record that a task passed or a file changed.

Hoist's guest mode is local-first in its purest form: local with no account. Signing in does not change the write path. It adds a sync process that runs behind it. That symmetry is what makes the spec's acceptance criterion achievable: a guest closes the browser, returns, and resumes at the same step with code intact; then signs up, and the progress merges.

The benefits are speed (every action is instant), resilience (the app works offline once loaded, as [Offline and resilience](../04-systems/05-offline-and-resilience.md) describes), and simplicity of the UI code, which only ever talks to the local store. The cost is that you now have a distributed system with at least two copies of the data, and you must design how they converge.

## Designing the sync

### Event log or snapshot

There are two broad ways to sync. You can send snapshots ("here is my whole progress"), or you can send events ("task `pen-move-1` was completed with 10 XP at this time"). Snapshots are simple but large, and they make it hard to tell what changed. Events are small and say exactly what happened, but the server must know how to apply each kind.

Hoist's design uses a hybrid that works well in practice. The client sends a batch of events to `POST /api/progress/sync`. The server applies them using the merge rules and returns the merged state as a snapshot. The client replaces its local replica with that snapshot. Events flow up; state flows down.

### Debounce, queue, replay in order

Changes are frequent, especially code edits, so syncing on every keystroke would be wasteful. The spec asks for debounced sync: wait until changes pause for a short time, then send. Changes that cannot be sent (the learner is offline, or the server returned an error) stay in an offline queue in IndexedDB and replay in order when the connection returns.

*Illustrative sketch, not code from the repository.*

```ts
import { get, update } from "idb-keyval";

type SyncEvent = { id: string; kind: "completion" | "code" | "review"; payload: unknown };

export async function flush(post: (events: SyncEvent[]) => Promise<Response>): Promise<void> {
  const queue = (await get<SyncEvent[]>("sync-queue")) ?? [];
  if (queue.length === 0) return;
  const batch = queue.slice(0, 50);
  const res = await post(batch);
  if (!res.ok) throw new Error(`sync failed with ${res.status}`);
  const sent = new Set(batch.map((e) => e.id));
  // Remove only what was sent; events added during the request stay queued.
  await update<SyncEvent[]>("sync-queue", (q) => (q ?? []).filter((e) => !sent.has(e.id)));
}
```

Three details matter here. Each event has a random `id`, which acts as an idempotency key, so if the response is lost and the batch is sent again, the server can recognize events it already applied. The queue is trimmed by id, not replaced with an empty list, because new events may have arrived while the request was in flight. And order is preserved, because some events only make sense after others (a code save for a step that a later event resets).

### Conflict rules, and how they fail

The merge rules from the spec are: union of completions, highest XP per item, most recently edited code per file. [Data modelling and schema design](02-data-modelling-and-schema-design.md) shows how to implement them so they are commutative, associative and idempotent. Here, think about their failure modes.

Union and max are safe. They do not depend on clocks, and they never lose a completion.

"Most recently edited" is last-writer-wins (LWW), and LWW depends on timestamps. Timestamps from client devices are not trustworthy. A laptop with its clock set a day ahead will win every conflict for a day, and an edit made on a phone with a slow clock will silently lose. Clock skew (the difference between two devices' clocks) is normal, not rare.

Where it matters, prefer an ordering that does not depend on wall clocks:

- **Server-assigned revisions.** The server gives each saved file a revision number that increases by one on every accepted write. The client sends the revision it last saw. If the server's revision is higher and the content differs, there is a real conflict.
- **Never lose code silently.** On a real conflict, keep the winner in place and save the loser somewhere the learner can find it, for example as a snippet named "Recovered copy". Losing a learner's work is worse than showing them one extra item.

Timestamps are still fine for the guest-to-account merge, which happens once and where an occasional wrong pick is recoverable. Know which of your rules depend on clocks and decide deliberately.

### Two tabs open

A learner opens the same project in two tabs. Both have a workspace store, both autosave to IndexedDB, and both run a sync loop. Without coordination, tab A's autosave overwrites tab B's newer edit, and both tabs flush the same queue at once.

Two browser features help:

1. **A single writer.** The Web Locks API (`navigator.locks.request`) lets one tab hold a named lock. Make the lock holder the only tab that flushes the sync queue. When it closes, another tab acquires the lock.
2. **Notify the others.** A `BroadcastChannel` lets tabs on the same origin send messages to each other. When one tab writes code or receives merged state from the server, it broadcasts a short "progress changed" message, and the others reload from IndexedDB. (Storage events do the same for `localStorage`, but Hoist keeps progress in IndexedDB.)

For the editor itself, the simplest honest behavior is to detect that the same file is open elsewhere and say so, rather than trying to merge keystrokes live.

## Avoiding common state bugs

### Stale closures

A closure captures the variables in scope when it was created. In React, a timer or effect created during one render sees that render's values forever, unless you recreate it. This is a classic autosave bug.

*Illustrative sketch, not code from the repository.*

```ts
// Bug: the interval captures `files` from the first render and saves it forever.
useEffect(() => {
  const id = setInterval(() => void save(files), 5000);
  return () => clearInterval(id);
}, []);

// Fix: read the latest value from the store when the timer fires.
useEffect(() => {
  const id = setInterval(() => void save(useWorkspace.getState().files), 5000);
  return () => clearInterval(id);
}, []);
```

The fix works because the store, not the closure, is the source of truth. [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md) explains closures and timers in more depth.

### Derived state drifting

If you store `totalXp` in the store and update it in the "task passed" handler, it will drift the first time a merge, a solution reveal or a sync response changes completions through a different path. Compute it with a selector instead. The rule of thumb: if a value can be calculated from other state, calculate it.

### Autosave racing with "Reset step"

The spec says code saves on every change and "Reset step" restores the step's starting files after a confirmation. Consider this sequence: the learner types, a debounced save is scheduled for 500 ms later, the learner clicks Reset and confirms, the reset writes the starting files, and then the pending save fires and writes the old code back. The reset appears to have failed.

Fix it by giving each file a generation number that increments on reset, and by cancelling or discarding saves from an older generation. Any operation that replaces state wholesale must also cancel the pending work that was based on the old state. This pattern is worth a test, written with fake timers, as [Writing testable code](../03-quality/03-writing-testable-code.md) shows.

## Further reading: CRDTs

If you want two people (or two devices) to edit the same document at once and merge without conflicts, the tool is a CRDT, a conflict-free replicated data type. It is a data structure whose merge function is, by construction, commutative, associative and idempotent. Hoist does not need one, because one learner edits one file at a time. The 2019 essay *Local-first software* by Kleppmann and colleagues is a good introduction to the ideas and trade-offs.

## Key takeaways

- Classify state (server, persisted local, workspace, UI, URL, derived) and give every piece of data exactly one owner that writes it.
- Compute derived values such as XP, level and streak from their sources; store a cache only if it is rebuilt from those sources.
- Local-first means writing locally and syncing behind the UI; guest mode is the same design with no account attached.
- Sync with idempotent events, an ordered offline queue trimmed by event id, and a server that returns merged state.
- Know which merge rules depend on device clocks, prefer server-assigned ordering where losing data would hurt, and never discard learner code silently.

## Try it

Build a small offline queue backed by IndexedDB with `enqueue` and `flush`, and a fake server that applies events with an upsert keyed on event id. Write tests where the network fails midway, where the same batch is sent twice, and where new events are enqueued during a flush. Then add a "Reset step" action and write a test with fake timers that proves a pending save cannot undo the reset. [Exercise 9: Build an idempotent offline queue](../07-practice/09-idempotent-offline-queue.md) gives a fuller version of this task.

## Senior signals

- When reviewing a feature, they ask "who owns this value?" and remove stored copies of anything that can be derived.
- They test sync code under failure: dropped responses, duplicate batches, two tabs and skewed clocks, not only the happy path.
- They spot races between debounced work and actions that replace state, and they fix them with cancellation or generation counters rather than longer delays.

---

Next: [Error handling as design](05-error-handling-as-design.md)
