# Exercise 9: Build an idempotent offline queue

> **Level:** 3 Advanced
> **Time:** 8 to 12 hours
> **Draws on:** [Offline and resilience](../04-systems/05-offline-and-resilience.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Observability for frontend engineers](../04-systems/06-observability.md)
> **Summary:** Build an offline queue with ordered replay, idempotency keys, backoff and poison-message handling.

## Goal

Build a client-side queue that stores progress events while offline, replays them in order when the network returns, never applies an event twice even when responses are lost, backs off with jitter when the server struggles, and moves an event that can never succeed out of the way. Test it with simulated lost responses and with Playwright's offline mode.

## Background

The spec says signed-in progress syncs to the server on change, debounced, with an offline queue that replays in order, through `POST /api/progress/sync`.

"Replays" hides the hard part. Suppose the client sends a request, the server applies it, and the response is lost: a tunnel, a sleeping laptop, dropped Wi-Fi. To the client that looks exactly like a request that never arrived. If it retries and the server applies it again, a learner gets XP twice. The fix is an **idempotency key**: a unique id the client gives each event once, at creation, and sends on every attempt. The server records applied keys and answers a repeat with "already done".

Two more ideas complete the design:

- **Backoff with jitter.** After a failure, wait longer before each retry (exponential backoff), with randomness added (jitter) so many clients that went offline together do not all retry at the same instant.
- **Poison messages.** An event the server rejects as invalid (a 4xx status) will never succeed. Retrying it forever blocks everything behind it. Move it to a dead-letter store, report it, and carry on.

## Constraints

- TypeScript, Vitest, and Playwright for the end-to-end part.
- Storage sits behind an interface: an IndexedDB implementation (with `idb-keyval` or `idb`) **or** an in-memory fake, sharing one contract test suite.
- Inject `sleep`, `random` and `send`, so unit tests run instantly and deterministically.
- Events replay in creation order. No event is sent before every earlier one has succeeded or been dead-lettered.
- Idempotency keys are created at enqueue time, not send time.
- Write a small fake server that honors idempotency keys (a function for unit tests, a tiny HTTP handler for Playwright).

## Steps

1. **Define the interfaces.**

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface QueuedEvent {
     key: string;     // idempotency key, e.g. crypto.randomUUID()
     seq: number;     // creation order
     body: unknown;   // the progress event
     attempts: number;
   }

   export interface QueueStore {
     append(event: QueuedEvent): Promise<void>;
     oldest(): Promise<QueuedEvent | undefined>;
     update(event: QueuedEvent): Promise<void>;
     remove(key: string): Promise<void>;
     deadLetter(event: QueuedEvent, reason: string): Promise<void>;
   }

   export type SendResult = { kind: "ok" } | { kind: "retry" } | { kind: "reject"; reason: string };
   ```

2. **Write store contract tests**, parameterized over implementations: order is kept, `oldest` returns the lowest `seq`, removal works, dead-lettered events stop appearing, and (for IndexedDB) data survives reopening.

3. **Write the replay loop.** Oldest first. On `ok`, remove. On `retry`, increment `attempts`, sleep, retry. On `reject`, dead-letter and continue. Only one loop may run at a time, even when `online` events, timers and new enqueues all try to start it.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export function backoffMs(attempt: number, random: () => number, baseMs = 500, capMs = 30_000): number {
     const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
     return Math.floor(random() * ceiling); // "full jitter": anywhere from 0 to the ceiling
   }
   ```

4. **Classify responses in a table.** Network errors, timeouts and 5xx retry; most 4xx reject. Some need more: 401 means log in again, then retry; 429 means retry while respecting the `Retry-After` header.

5. **Simulate lost responses.** The fake server applies an event, then `send` reports a network error anyway. Assert the client retries, the server sees the same key twice, and applies the event once.

6. **Test ordering under failure.** Event 1 fails twice then succeeds: event 2 waits. Event 1 is rejected: event 2 is then sent.

7. **Test end to end.** In Playwright, call `context.setOffline(true)`, generate events, reload the page, call `context.setOffline(false)`, and assert each key was applied once, in order.

8. **Make it observable.** Expose queue length, oldest event age and dead-letter count, so a UI can say "3 changes waiting to sync" and a developer can spot a stuck queue.

## Acceptance criteria

- [ ] One contract suite passes against every store implementation.
- [ ] A lost-response test shows the server receiving one key twice and applying the event once.
- [ ] A test shows no event is sent before an earlier one succeeds or is dead-lettered.
- [ ] A 4xx-rejected event is dead-lettered with its reason, and later events then proceed.
- [ ] Backoff grows with attempts, is capped, includes jitter, and is tested with injected `random` and `sleep`.
- [ ] A Playwright test goes offline, enqueues, reloads, goes online, and confirms exactly-once, in-order application.
- [ ] A test triggers replay from several sources at once and shows only one loop runs.
- [ ] A status-code table documents how each response class is handled.

## Stretch goals

- Batch events per request while keeping per-event idempotency, and decide what happens when one event in a batch is rejected.
- Coordinate tabs with the Web Locks API or a `BroadcastChannel` so two tabs never replay the same queue.
- Compact the queue (ten offline saves of one file need only the last), and list which event types can and cannot be compacted.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Idempotency | Retries can double-apply | Keys prevent double-apply | Keys made at enqueue; server behavior and key expiry specified |
| Ordering | Not guaranteed | Holds on the happy path | Holds under failure, rejection and concurrent triggers, with tests |
| Failure classification | Everything retried | Retry versus reject | Full table, including 401, 429 and timeouts, with reasons |
| Testability | Real timers and network | Sleep and send injected | Time, randomness, network and storage injected; unit suite runs in well under a second |
| Persistence | Untested | Store behind an interface | Shared contract tests, plus an offline Playwright test with reload |
| Operability | Silent | Length visible | Length, age and dead letters exposed; learner message designed |

## Reflection questions

1. Draw a lost response's timeline. When do client and server views diverge, and what reconciles them?
2. Why must the key be created at enqueue time? Describe the bug the other choice causes.
3. Your queue chose order over throughput. When would that be wrong?
4. When an event is dead-lettered, what should the learner see, and what should an engineer see?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
