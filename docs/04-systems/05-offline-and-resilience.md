# Offline and resilience

> **Reading time:** 13 minutes
> **Prerequisites:** [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md)
> **Summary:** How service workers, caching strategies and an idempotent offline queue keep Hoist working when the network does not, and how to fail honestly when it cannot.

Networks fail all the time: a train goes into a tunnel, hotel Wi-Fi drops, a laptop sleeps and wakes up on a different network. Most web apps treat this as an edge case and show a browser error page. For a learning product that runs code in the browser, that is a waste. Everything a learner needs to finish an opened lesson can live on the device.

The spec sets a concrete bar: a service worker caches the app shell and any content already visited, and a lesson already opened still runs with the network disconnected. Signed-in progress syncs to the server through an offline queue that replays in order. This chapter covers both halves: keeping the app usable offline, and getting the data safely back to the server afterward.

## Service worker basics

A **service worker** is a script the browser runs separately from your pages. Once installed, it sits between your pages and the network and can answer their requests, from a cache or by fetching. It has no DOM access and the browser can stop it whenever it is idle, so it must not keep important state in memory.

### The lifecycle

1. **Register.** The page calls `navigator.serviceWorker.register("/sw.js")`.
2. **Install.** The browser runs the worker's `install` event. This is where you **precache**: download and store the files the app cannot run without. Pass the work to `event.waitUntil()` so installation fails if precaching fails.
3. **Waiting.** If an older version of the worker controls open tabs, the new one waits. By default it will not take over until every tab using the old version has closed.
4. **Activate.** The new worker's `activate` event runs. Delete caches from old versions here.
5. **Fetch.** From now on, requests from controlled pages go through the worker's `fetch` event.

One surprise for newcomers: the very first page load is not controlled, because the worker was not installed when the page started. It becomes controlled on the next navigation, or immediately if the worker calls `clients.claim()` during activation.

### Updates and skipWaiting

The waiting phase exists for a reason. Imagine the old page is running version 1 of your JavaScript and has not yet loaded the visualizer chunk. If version 2's worker takes over and deletes version 1's cache, the old page's lazy import fails. With hashed file names, the old chunk simply no longer exists.

`self.skipWaiting()` skips the wait and activates the new worker at once. It makes updates fast, but it creates exactly that mismatch risk. Common compromises:

- Keep the default waiting behavior, detect that an update is waiting, and show a quiet "A new version is ready. Reload" prompt. The learner chooses when.
- Never auto-reload a workspace. The learner may be mid-edit. Even though Hoist autosaves, an unexpected reload is disorienting.
- Keep the previous version's static assets for a while after activation instead of deleting them immediately.

## Caching strategies

Each kind of request deserves its own strategy. Matching request type to strategy is most of the design.

| Strategy | How it works | Use it for |
|---|---|---|
| Cache first | Serve from cache; go to the network only on a miss | Versioned static assets whose URL changes when content changes, such as hashed JS and CSS chunks, fonts |
| Stale-while-revalidate | Serve from cache immediately, fetch a fresh copy in the background for next time | Content that changes occasionally: lesson pages, the search index, glossary entries |
| Network first | Try the network with a timeout; fall back to cache | API reads where freshness matters, such as `GET /api/progress` |
| Network only | Never cache | Auth routes, mutations, anything with secrets or side effects |

Two terms come up constantly:

- **Precache** is the list fetched during install. Keep it to the app shell: the files needed to render the frame of the app and run code.
- **Runtime cache** fills as the learner browses. Visiting a lesson caches its page and data. This is how "content already visited" works offline.

The **app shell** is the minimal HTML, CSS and JavaScript that draws the application's frame (header, navigation, workspace layout) before any specific content loads. If the shell is cached, the app can start offline and fill in whatever content it has.

### Versioning and cleanup

Name caches with a version, such as `hoist-static-v42` and `hoist-content-v42`. On activation, delete every cache whose name does not match the current version. Without cleanup, caches accumulate until the browser evicts your whole origin's storage under pressure.

Storage is not guaranteed to last. Browsers can evict data from origins under storage pressure, and some browsers have cleared script-written storage for sites the user has not visited recently. You can ask for persistence with `navigator.storage.persist()`, but the browser may say no. Design so that losing the cache is an inconvenience, and make sure guest progress in IndexedDB is the thing you protect most (the [local-first sync chapter](../02-design/04-state-management-and-local-first-sync.md) discusses how).

## What Hoist must cache

"Cache the lesson page" is not enough. A lesson that renders offline but cannot run code fails the spec. Walk through what running a piece of code actually needs:

- **The lesson's page and data.** In the Next.js App Router, client-side navigation fetches React Server Component payloads rather than full HTML documents. Your worker must cache whichever requests your Next.js version actually makes for a visited route. Open the Network panel, navigate, and look, rather than assuming.
- **The runner.** The worker script, the iframe bootstrap, the loop guard (which needs acorn and astring), and the module linker.
- **The helper libraries.** `hoist/pen`, `hoist/grid` and the others. A sensible design has the host load helper source from its own cached chunks and pass it into the sandbox, rather than having the sandboxed frame fetch anything. The frame has an opaque origin and a CSP that blocks network access anyway.
- **Lesson fixtures** for the mock `fetch`.
- **Fonts**, especially JetBrains Mono for the editor. Without it, the editor falls back to another monospace font; not fatal, but noticeably different.
- **CodeMirror language packs** that the lesson uses, since they may be lazy-loaded chunks (see [Performance engineering](01-performance.md)).

The search index is a judgment call. It is useful offline, but large. Stale-while-revalidate after first use is a fair middle ground.

## Offline queues

Reading offline is half the problem. The learner also completes tasks and edits code while offline, and those changes must reach the server later, exactly once in effect, in order.

### The shape of the queue

Store pending events in IndexedDB, not memory, so they survive a closed tab. Each entry needs:

- a monotonically increasing **sequence number**, for ordering;
- an **idempotency key**, a random id generated when the event is created, never when it is sent;
- the **payload**, validated with the same Zod schema the server uses;
- an **attempt count** and the last error.

### Replaying in order

Replay one batch at a time, oldest first, and only remove entries after the server confirms them. If the tab closes mid-replay, nothing is lost; the next replay starts from the same place.

The `online` event and `navigator.onLine` are hints, not guarantees. `navigator.onLine === true` means the device has some network connection, not that your server is reachable. Treat `online` as a reason to try, and let the request itself be the real test.

### Backoff with jitter

When a request fails because of the network or a server error, wait before retrying, and wait longer each time. That is **exponential backoff**. Add **jitter**, a random part of the delay, so that thousands of clients reconnecting at once do not all retry at the same instant.

*Illustrative sketch, not code from the repository.*

```ts
const BASE_MS = 1_000;
const CAP_MS = 5 * 60_000;

// "Full jitter": a random delay between 0 and the exponential ceiling.
export function backoffDelay(attempt: number): number {
  const ceiling = Math.min(CAP_MS, BASE_MS * 2 ** attempt);
  return Math.floor(Math.random() * ceiling);
}

export async function sendWithTimeout(body: unknown, ms = 10_000): Promise<Response> {
  return fetch("/api/progress/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
}
```

### Idempotency: surviving the lost response

Here is the case that breaks naive queues. The client sends a batch. The server applies it. The response is lost on the way back. From the client's point of view, the request failed, so it retries. Without protection, the server applies the batch twice.

An operation is **idempotent** if doing it twice has the same effect as doing it once. You get there two ways, and Hoist can use both:

1. **Idempotency keys.** The server records each event's key when it applies it, and skips any event whose key it has already seen.
2. **Naturally idempotent writes.** The `completions` table is unique on user, item type and item id. An insert that updates on conflict, keeping the higher XP, can run any number of times with the same result. Saved code keyed by scope and id, keeping the most recent `updated_at`, behaves the same way.

The merge rules in the spec (union of completions, highest XP per item, most recently edited code per file) are what make replay safe. Notice that they are also mostly order-independent, which is a useful property even though the spec asks for in-order replay. One caveat to discuss in review: "most recently edited" compares timestamps from client clocks, which can be wrong. [Exercise 8](../07-practice/08-guest-merge-property-tests.md) property-tests these merge rules.

### Poison messages and dead-lettering

A **poison message** is an event the server will reject every time, for example one that fails validation after a schema change. If the queue retries it forever, it blocks everything behind it.

Classify failures:

- **Network errors, timeouts and 5xx responses** are transient. Retry with backoff.
- **4xx responses**, other than 401 and 429, are usually permanent. Move the event to a **dead-letter** store, record why, and continue with the rest of the queue.
- **401** means the session expired. Pause the queue and ask the learner to log in again; do not throw the events away.
- **429** means rate limited. Back off, respecting any `Retry-After` header.

Keep dead-lettered events, and include them in the data export, so a support conversation can recover them.

### Bounding the queue

A learner offline for a week could build a large queue. Two techniques keep it bounded. **Coalesce**: for saved code, only the latest version of each file matters, so a new save replaces any queued save for the same file instead of adding a row. **Cap**: set a maximum queue size, and if it is reached, tell the learner clearly rather than silently dropping data.

[Exercise 9: Build an idempotent offline queue](../07-practice/09-idempotent-offline-queue.md) puts all of this together.

## Resilience beyond offline

Offline is the dramatic case. Partial failure is more common: one request is slow, one chunk fails to load, one service is down.

- **Timeouts on every network call.** A request without a timeout can hang for a very long time. `AbortSignal.timeout()` makes this one line.
- **Retry only idempotent operations.** Retrying a GET is safe. Retrying a POST is safe only if the operation is idempotent, through keys or natural uniqueness as above. Otherwise a retry can double-apply.
- **Degrade gracefully.** If the MiniSearch index fails to load, fall back to a simple title match over a small list of routes, and say that results are limited. If the visualizer chunk fails, show an error with a retry button inside that panel, not a broken page. Put error boundaries around independent features so one failure stays contained. [Error handling as design](../02-design/05-error-handling-as-design.md) goes deeper.
- **Be honest about sync status.** Show the learner what is true: "Saved on this device", "Syncing", "All changes synced", "Offline: 3 changes waiting", or "Sync problem" with a way to see details. Never show "Saved" when you mean "saved locally, not yet on the server". Trust lost to a false "Saved" is hard to win back.

## Testing offline

Offline behavior that is not tested will break. Playwright can simulate it with `context.setOffline(true)`.

A useful end-to-end test:

1. Load a lesson online and wait until the service worker controls the page (`navigator.serviceWorker.controller` is not null). You may need a reload after the first visit.
2. Run the lesson's example once so lazy chunks load and get cached.
3. Call `context.setOffline(true)`.
4. Reload the page.
5. Edit the code, run it, and assert on the output.
6. Complete a task, then go back online and assert that the sync request is sent and that a replay does not double the XP.

Check how offline emulation interacts with service worker traffic in your Playwright version and browser. Historically there have been differences, so make the test prove what you think it proves, for example by asserting that a request to an uncached URL fails.

## Key takeaways

- A service worker goes through install, waiting, activate and fetch; `skipWaiting` speeds updates but can break pages still running old code, so prefer a reload prompt in a workspace.
- Match strategy to request: cache first for hashed static assets, stale-while-revalidate for content, network first for API reads, network only for auth and mutations.
- To run code offline, cache everything a run needs: the runner, the loop guard's parser, helper libraries, fixtures, fonts and language packs, not just the page.
- An offline queue lives in IndexedDB, replays in order, backs off with jitter, uses idempotency keys and naturally idempotent writes, and dead-letters poison messages.
- Resilience means timeouts everywhere, retries only for idempotent operations, contained failures, and sync status that tells the learner the truth.

## Try it

In a small app (or a scratch project), register a service worker that precaches one page and its script. Open DevTools, go to the Application panel, and watch the worker install and activate. Change the script, reload, and observe the new worker waiting. Then set the Network panel to offline and reload. Next, write a function that sends a POST with an idempotency key, simulate a lost response by having the server apply the change but close the connection before replying, and confirm the retry does not apply it twice. [Exercise 9](../07-practice/09-idempotent-offline-queue.md) is the full version of this.

## Senior signals

- They list every resource a feature needs at runtime before declaring it "works offline", and they prove it with an automated test that disconnects the network and runs code.
- They ask "what happens if the response is lost after the server applied it?" for every write path, and they design idempotency in rather than adding retries on top.
- They refuse UI copy that overstates what has happened, such as "Saved" for data that only exists locally, and propose wording that matches the real state.

---

Next: [Observability for frontend engineers](06-observability.md)
