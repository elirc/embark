# Memory and leaks in long-lived pages

> **Reading time:** 21 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md), [Performance engineering](01-performance.md)
> **Summary:** Measure memory before guessing, read a heap snapshot and its retainer paths, and fix the leaks that grow in single-page apps, workers, iframes and editors that stay open for hours.

A learner opens a Hoist lesson on a cheap laptop and leaves the tab open all afternoon. They type, pause, run, read an error and run again. Live preview starts a run after each pause in typing (`createDebouncedRunner` in `lib/runner/debounce.ts` waits 400 ms). Every run builds a new sandbox frame, new module URLs, a console result and maybe a trace. If each run leaves even a small thing behind, the tab grows all afternoon, on the machine with the least memory to spare.

You will not find these problems by reading code and hoping. Code that looks clean leaks, and code that looks wasteful often frees everything. Measure instead: take a heap snapshot, repeat the action, take another, and follow the path that keeps the extra objects alive. This chapter shows you how, then walks through the places in Hoist where memory was a design concern, each checked against the code. [Performance engineering](01-performance.md) is about time; this chapter is about space.

## Why memory matters for a page that stays open

A multi-page site starts a fresh document on every link. A single-page app like Hoist keeps one document alive for as long as the tab is open, so anything it keeps by mistake piles up. Three costs follow.

**Low-memory devices.** A laptop with 4 GB of RAM shares it among the operating system, the browser and every open tab. When memory runs low, the system swaps to disk and everything slows down, not only your page.

**Tab discarding.** Browsers under memory pressure may discard a background tab: they free its process and keep only its title and address. When the learner returns, the page reloads. Chromium exposes `document.wasDiscarded` so a page can tell. A discarded Hoist tab loses editor state not yet saved to `localStorage` or IndexedDB. A smaller page is less likely to be chosen.

**Garbage collection pauses.** A **garbage collector** (GC) finds memory nothing can reach and frees it. V8, the engine in Chromium and Node, collects new objects often and cheaply, but collecting long-lived objects means marking every live one, so the cost grows with live memory. V8 does much of that work on other threads and in small steps, yet some of it still pauses the main thread. A growing heap makes those pauses longer, and they show up as typing that hitches for no visible reason.

### Estimate: what a small leak costs over an afternoon

Suppose a learner works for two hours and starts a run every 20 seconds. That is 2 × 3,600 ÷ 20 = 360 runs.

| What each run leaves behind | Size per run (assumed) | After 360 runs |
|---|---|---|
| A small result object held in a list | 20 KB | 360 × 20 KB = 7.2 MB |
| A full console result at the 1,000-entry cap | 500 KB | 360 × 0.5 MB = 180 MB |
| A whole sandbox frame document and its JavaScript realm | 3 MB | 360 × 3 MB ≈ 1.1 GB |

The sizes per run are assumptions for the arithmetic; the Try it exercise has you measure the real ones. The point is the spread. The first row does not matter. The last row can crash the tab. Reading the code will not tell you which row you are in. Retained size in a heap snapshot will.

## A short refresher

[Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md) explains reachability (the collector follows references from roots such as globals, the stack and registered handlers, and frees whatever it cannot reach), how a closure keeps alive every variable it can see, and the common leak sources in a single-page app. This chapter assumes all of that. A **leak** means what it means there: memory that is still reachable but no longer useful. That chapter names the shapes; this one shows you how to find them with tools and how Hoist avoids them.

## Measuring

Start coarse and get finer only when the coarse numbers say something is wrong.

### Coarse numbers first

Chromium's **Task Manager** (More tools in the browser menu) lists every process, including tabs, out-of-process frames and workers, with its memory footprint.

The **Performance monitor** panel in DevTools draws live graphs of JS heap size, DOM nodes, JS event listeners, Documents and Document frames. For Hoist the last two matter most. Each run creates a frame and replaces the previous one, and the last run's frame is kept on purpose (see Hoist cases below), so a healthy lesson page shows Documents go up by one after the first run and then stay level. If Documents climbs by one per run and never falls, an old frame is still alive.

### Heap snapshots

A **heap snapshot** is a full picture of every object in one JavaScript heap at one moment, with every reference between them. You take it in the DevTools Memory panel. Chromium runs a garbage collection first, so what you see is really reachable, not merely waiting to be freed.

Watch the VM instance selector at the top of the Memory panel. A page with a worker or an out-of-process frame has more than one heap. Hoist's console mode runs learner code in a dedicated Web Worker started inside the sandbox frame (`lib/runner/sandbox/runtime.ts`), with its own heap that a snapshot of the page does not include. Whether the sandboxed frame shares the page's process depends on the browser version and its site-isolation settings, so check the selector rather than assume.

### Allocation timelines and sampling

A snapshot tells you what is alive, not when it was allocated or by which code. **Allocation instrumentation on timeline** records allocations while you interact and draws bars over time: blue for memory still alive at the end, grey for memory freed. Select a blue bar to see what that moment allocated and kept. **Allocation sampling** records a sample of allocations with their stacks at low overhead, and answers "which functions allocate most?" It does not show what survived, so use it to find heavy allocators, then snapshots to see whether their objects stay.

### `performance.measureUserAgentSpecificMemory()`

This API reports the memory of the whole page, including iframes and workers, broken down by realm. It is the standards-track way to collect whole-page memory numbers from real users' browsers (the older `performance.memory` is non-standard, Chromium-only and covers only the main heap), so check its status before you plan around it. MDN marks it experimental, and its specification is a Web Platform Incubator Community Group draft. Only Chromium-based browsers support it, from version 89. It works only in a **cross-origin isolated** page, one served with `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers so that `crossOriginIsolated` is true; otherwise it throws a `SecurityError`. In Chromium the result usually waits for a garbage collection, which may take up to about 20 seconds, so it is a sampling tool, not a timer.

Hoist's `next.config.ts` sets neither header, so the API is not available on Hoist pages. Turning isolation on would change how the sandbox runtime and other resources load (SECURITY.md already discusses `Cross-Origin-Resource-Policy` for the runtime), so field memory metrics are a design decision, not a one-line change. [Observability for frontend engineers](06-observability.md) covers what to collect once you can.

### In Node

`process.memoryUsage()` returns `rss` (the resident set size: all memory the operating system has given the process), `heapTotal` and `heapUsed` (the V8 heap), `external` (memory held by C++ objects tied to JavaScript, such as buffers) and `arrayBuffers`. Log `heapUsed` and `rss` over time for a coarse growth graph. For detail, the Next.js memory guide shipped in `node_modules/next/dist/docs/01-app/02-guides/memory-usage.md` says to prefix `next dev` or `next build` with `NODE_OPTIONS=--inspect`, connect Chrome DevTools to the debugging port, and take snapshots as in the browser. In a script, `v8.writeHeapSnapshot()` from `node:v8` writes a snapshot file.

| Tool | Answers | Overhead | Use it when |
|---|---|---|---|
| Task Manager | How big is this tab, frame or worker? | None | First check on any report of slowness |
| Performance monitor | Are heap, nodes, listeners or documents growing? | Low | Repeating an action and watching for a trend |
| Heap snapshot | What is alive, and what keeps it alive? | High, pauses the page | Explaining growth you have already seen |
| Allocation timeline | Which moment allocated what survived? | High | Narrowing a leak to one interaction |
| Allocation sampling | Which functions allocate most? | Low | Reducing churn and GC pressure |
| `measureUserAgentSpecificMemory()` | Whole-page memory in the field | Low, delayed | Cross-origin isolated pages in Chromium |
| `process.memoryUsage()`, `--inspect` | The same questions for a Node process | Low, then high | Server growth between deploys |

## Reading a heap snapshot

Four ideas make a snapshot readable.

**Shallow size** is the memory an object takes itself. **Retained size** is the memory that would be freed if the object were deleted, together with everything only it keeps alive. A small object holding the only reference to a million-element array has a tiny shallow size and a retained size of megabytes. Leaks are almost always found by sorting on retained size and looking for things that should not be large.

Object A **dominates** object B if every path from the roots to B passes through A. A's retained size is the total of everything it dominates. Dominators tell you where to cut: removing the one reference to a dominator frees its whole subtree, while removing one of two paths to an object frees nothing.

Select any object and the Retainers pane lists what refers to it, and what refers to that, back to a GC root. This chain is the **retainer path**, and it is the most useful thing in the snapshot: it turns "there are 50 extra arrays" into "the arrays are held by a closure, held by a listener, held by `window`". The **Distance** column counts steps from the nearest root. Here is what a leaked sandbox frame might look like if a component kept old runs. *Illustrative sketch of the Retainers pane; Hoist does not have this leak.*

```text
HTMLIFrameElement (detached)                 retained 2.9 MB
  ← iframe in system / Context               (the scope shared by createFrameTransport's closures)
  ← context in dispose()                     (the transport's dispose function)
  ← dispose in Object                        (the Transport object)
  ← transport in Object                      (an old RunState)
  ← [12] in Array                            (a list of past runs someone kept)
  ← history in Object                        (component state)
  ← ... ← Window
```

Every line is an edge you could cut. The fix is the list of past runs, not the iframe.

**Comparing snapshots.** One snapshot shows size; two show growth. Take snapshot 1, repeat the action a fixed number of times, take snapshot 2, and open the Comparison view. It lists, per constructor, objects added and deleted and the size change. Sort by size delta. A stronger version takes a third snapshot after another round, then filters snapshot 3's Summary view to objects allocated between snapshots 1 and 2: anything still alive survived a full extra round, which points to a leak rather than a cache warming up. If fifty runs leave exactly fifty (or a multiple of fifty) of something, you have a fingerprint.

**Detached DOM nodes.** A **detached** node is an element removed from the document but still reachable from JavaScript. Chromium labels these, for example `Detached HTMLDivElement`; type "Detached" into the class filter. A detached node retains its subtree and whatever its listeners close over, so one detached container can hold much of an old screen. Its retainer path names the JavaScript reference to drop.

## Common leak shapes

The foundations chapter lists the sources. This table adds how each looks in a snapshot, which is how you will meet them.

| Shape | What keeps it alive | How it shows | Fix |
|---|---|---|---|
| Listener never removed | The target (`window`, `document`, a store) holds the handler | Retainer path ends in a long-lived target; listener count climbs | Remove it in cleanup, or pass an `AbortController` signal |
| Timer never cleared | The timer list holds the callback | A `system / Context` held by a timer; growth even when idle | `clearTimeout` or `clearInterval` in cleanup |
| Closure over large data | The closure's context holds every variable it can see | A small function with a large retained size | Copy out only what is needed before creating the closure |
| Unbounded cache or registry | A module-level `Map` or `Set` | One map whose retained size grows per action | Bound it, key it weakly, or scope it to the work |
| React effect without cleanup | The effect registered something and never undid it | Copies of a component's state, one per mount | Return a cleanup function |
| Subscription without unsubscribe | The publisher's listener set | A listener `Set` that grows per mount | Keep and call the unsubscribe function |
| Detached DOM | A reference to a removed element | `Detached ...` entries | Drop the reference |

In development, React strict mode mounts each component, runs every effect's cleanup, and mounts it again. Next.js turns strict mode on by default for the App Router, and Hoist also sets `reactStrictMode: true` in `next.config.ts`. A missing cleanup therefore shows up as two of something on the first mount instead of after an hour. Fix the cleanup rather than switching strict mode off. For subscriptions, `useSyncExternalStore` expects `subscribe` to return an unsubscribe function and calls it for you; a hand-written `useEffect` must return it.

## Hoist cases

Each case below is in the code today. Read the files alongside this section.

### The sandbox frame: one per run, removed on dispose

DECISIONS.md records "One frame per run": each `run()` replaces the previous frame. Two files keep this from leaking.

`lib/runner/frame-transport.ts` creates the frame and owns everything attached to it. Its `dispose()` is the full teardown list: set `disposed`, clear the boot timer, reject `ready`, close the `MessagePort`, remove the `load` listener, remove the iframe and its hidden wrapper. Every resource the transport created has a line that undoes it. For each `add`, `set`, `open` or `create` in code you review, find the matching removal.

`lib/runner/host.ts` decides when to call it. `teardown()` runs when a new run starts while one is current, when preparing or booting fails, and when the sandbox is disposed; `fail()` does the same on an error or timeout. Both call `state.transport?.dispose()`, set `state.transport = null`, and clear every pending eval timer. The `null` matters: a `RunState` that still pointed at the transport would keep its closure, and through it the detached iframe. The `disposed` flag in `createHostSandbox` makes `dispose()` safe to call twice and makes `run()` on a closed sandbox reject with "This sandbox has been disposed." instead of creating a frame nothing will remove. The transport checks its own `disposed` flag before passing a message up, and `tests/unit/security-protocol.test.ts` checks that nothing is forwarded after dispose.

The React hooks call it: `lib/workspace/use-runner.ts` disposes the preview sandbox in `drop()`, which also runs on unmount; `useCheckSandboxes` disposes its hidden check sandboxes on unmount; `components/visualizer/useTraceRun.ts` disposes its sandbox in effect cleanup.

Removing the frame also frees two things no Hoist code frees directly. The runtime creates a blob URL for each learner module and one for the console worker (`lib/runner/sandbox/runtime.ts`), and nothing under `lib/runner/` calls `URL.revokeObjectURL`. That is safe because blob URLs belong to the document that created them and are released when it goes away, and a dedicated worker is terminated when its owning document is discarded. The foundations chapter flagged blob URLs as a trap; the answer is that the frame owns them, and the frame is replaced every run. If Hoist ever reused one frame across runs to save start-up time, it would have to revoke URLs and terminate workers itself.

### The last run is kept on purpose

After a run finishes, `host.ts` does not dispose its transport. `current` still points at the finished `RunState`, with its console entries, errors and helper calls, and the frame stays alive, because checks call `eval()` against the finished run to read values, call functions and send DOM events. The memory is bounded to one run per sandbox, and the next `run()` or `dispose()` frees it; an eval that times out disposes the transport too. Keeping exactly one of something on purpose, with a replacement path that frees the old one, is not a leak, because it does not grow.

### Hostile code: `new Array(1e9).fill(0)`

SECURITY.md lists `new Array(1e9).fill(0)` in console mode as a "native allocation burn". A **native call** runs inside the engine's own code, such as `fill`, so the loop guard, which instruments loops in learner code, cannot stop it. Containment is architectural. The work runs in the console worker on its own thread, so the page stays responsive. The host's timer fires after `DEFAULT_TIMEOUT_MS` (5,000 ms in `lib/runner/constants.ts`) plus `HOST_GRACE_MS` (250 ms, in `lib/runner/host.ts`), `fail()` disposes the transport, and removing the frame ends the worker and releases its heap. PROGRESS.md records the same for a worker stuck in an endless promise loop: timeout, frame torn down, next run working.

SECURITY.md states the limit: memory exhaustion can still crash the renderer, taking the app page with it, and the learner reloads. Hoist accepts that because nothing leaks to anyone else. Decide in advance what your containment protects and what it accepts.

### Serializer limits: what they bound, and what they do not

Every value that leaves the sandbox, such as console arguments and exports, passes through `serialize()` in `lib/runner/serialize.ts` with its defaults: `maxDepth: 8`, `maxItems: 100`, `maxString: 10_000`. A logged million-element array sends its first 100 items, its real `length` and `truncated: true`. A long string is cut to 10,000 characters plus an ellipsis. An experiment in Node 24, calling the real `serialize()` and measuring the JSON length of the output, confirms those bounds and finds their edge:

| Input | Cost to build it | Serialized output |
|---|---|---|
| `new Array(1_000_000).fill(0)` | About 4 to 8 MB, depending on the engine build | 2,867 characters |
| One 1,000,000-character string | About 1 MB | 10,029 characters |
| 10 × 10 distinct arrays, each holding 100 references to that same string | About 1 MB plus 111 small arrays | 100,305,319 characters |

The limits cap each container and each string, not the total. Strings are primitives, so the `seen` table that turns repeated objects into `ref` entries does not deduplicate them, and each of the 10,000 references becomes its own 10,000-character copy, which the structured clone to the host copies again. One `console.log` of a cheap value becomes about 100 MB; the 1,000-entry console cap limits how many such messages arrive, not their size. This harms only the learner's own tab, which matches the risk SECURITY.md accepts. If it ever mattered, the fix is a total budget: one counter of characters or nodes per `serialize()` call that sets `truncated: true` when spent. The general lesson: when you set limits to protect memory, work out what their product is, and whether one input can multiply them.

### Weak keys in the tracer, a plain map in the serializer

The visualizer's recorder gives every learner object a stable id so the memory view can draw two arrows to one box. `HeapTracker` in `lib/tracer/values.ts` stores those ids in a `WeakMap<object, number>`. A **WeakMap** holds its keys weakly: an entry does not keep its key alive and disappears once the key is unreachable. The keys here are the learner's objects. A loop that creates and drops a temporary on each pass should not have every temporary kept alive by the tracker for the rest of the run; with a plain `Map`, the tracker would retain everything the learner ever touched. Its other maps, `lastSig` and `firstStep`, are keyed by numeric id and grow only when a heap version is recorded, which stops at `TRACE_MAX_HEAP_VERSIONS` (40,000 in `lib/tracer/types.ts`).

The serializer chooses the opposite, correctly. Its `seen` table is a plain `Map<object, number>` created inside each `serialize()` call; it needs strong references only for one walk and becomes unreachable when the call returns. The serializer meets `WeakMap` only as a learner value, which it reports as `unknown` because a weak collection cannot be listed. Choose weak keys when the table outlives the objects it describes, and a plain map when the table dies first.

### Editors: `EditorView.destroy()` and strict mode

A CodeMirror `EditorView` owns DOM nodes, listeners on its elements and the document, and observers that watch its size. It must be destroyed, not just unmounted.

`lib/editor/CodeEditor.tsx` creates its view in an effect with no dependencies, under the comment "React strict mode re-runs this, and the stored states survive." The cleanup saves the active file's `EditorState` into the `states` map, calls `view.destroy()` and clears `viewRef`. Under strict mode's mount, cleanup, mount, the first view is destroyed and the second resumes from the saved state with its undo history. A later effect delays `onReady` by one task because strict mode destroys and re-creates the view in the same commit, and the parent should hear about the view that stays. The other effects follow the same rule: the language subscription returns the unsubscribe from `subscribeLanguages` in `lib/editor/languages.ts`, the Vim loader sets a `cancelled` flag so a late import does not touch an unmounted editor, and the test hook removes `window.__hoistEditor` only if it is still this editor's hook.

`lib/editor/DiffView.tsx` is the small version: it builds a `MergeView` in an effect keyed on the path, both texts and the font size, and returns `() => view.destroy()`. Without that line, every change to the compared text would leave two detached editors behind.

### One search index per page

`loadSearchIndex()` in `lib/search/client.ts` keeps one module-level promise, `loading`, assigned with `??=`, so every caller after the first gets the same index. If the load fails, the `catch` resets `loading` to `null`, so a failed fetch is retried rather than cached forever.

`public/search-index.json` is about 900 KB and is rebuilt with the content, so its size changes. Parsed with MiniSearch and the app's `SEARCH_OPTIONS` in Node 24, one copy added a little over 5 MB to the heap and each further copy about the same again. A palette that built a fresh index on every open, opened 20 times, could hold about 100 MB of identical indexes if anything kept the old ones. The trade-off of loading once is that 5 MB stays for the life of the page after the first search, which is acceptable: the learner asked for search and will probably use it again.

### Subscriptions in sync

`lib/progress/sync.ts` builds its status store as a closure with a private `listeners` set; `subscribe` adds a listener and returns a function that deletes it, exported as `subscribeSyncStatus`. No component subscribes yet, but the shape is what makes a future one safe with `useSyncExternalStore`. The same file shows the larger version. `startSync()` collects every cleanup in a list as it registers things (the local-change, settings and theme subscriptions, and the removal of its `online` and `visibilitychange` listeners), and `stopSync()` clears the timer and runs them all. Because `startSync()` calls `stopSync()` first, signing in as a second user cannot stack a second set of listeners on `window`.

## Bounded caches

A cache trades memory for time, and a cache with no bound can take all of it. Every cache needs an answer to "what stops this growing?", and there are two kinds of answer.

**Bounded by the key space.** Some keys can take only a few values. `runtimeCache` in `lib/runner/frame-transport.ts` holds one promise per runtime URL. `fontSizeThemes` in `lib/editor/theme.ts` holds one theme per font size; its comment explains that creating a new theme on every settings sync added a style sheet each time. Write the bound in a comment.

**Bounded by a policy.** When keys are open-ended, such as client addresses, you need a rule. `lib/auth/rate-limit.ts` caps its buckets at `MAX_BUCKETS = 50_000`. Past the cap it first drops full buckets (they carry no information), then, if that is not enough, forgets the least recently used keys, never all of them. That second step is the most common general policy, **LRU**, least recently used: when full, evict the entry used longest ago. A `Map` keeps insertion order, so re-inserting a key on every use, as `store()` in that file does, makes a small LRU short.

*Illustrative sketch, not code from the repository.*

```ts
class LruCache<K, V> {
  private readonly entries = new Map<K, V>();
  constructor(private readonly max: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value === undefined) return undefined;
    this.entries.delete(key); // move to the newest position
    this.entries.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.max) {
      const oldest = this.entries.keys().next().value as K;
      this.entries.delete(oldest);
    }
  }
}
```

Bound by count only when entries are similar in size; otherwise bound by estimated bytes. [Caching and invalidation](../08-system-design/04-caching-and-invalidation.md) covers eviction and staleness at system scale.

### Weak references, with care

| Tool | What it does | Good for | Watch out for |
|---|---|---|---|
| `WeakMap`, `WeakSet` | Keys held weakly; an entry vanishes when its key is collected | Data attached to objects you do not own, such as the tracer's ids | Keys must be objects; cannot be listed or counted |
| `WeakRef` | Holds a target without keeping it alive; `deref()` returns it or `undefined` | Optional caches of large objects that can be rebuilt | The target may vanish between tasks; behaviour depends on GC timing |
| `FinalizationRegistry` | Runs a callback some time after a registered object is collected | A backup for releasing outside resources | The callback may run late or never |

Hoist uses `WeakMap` and neither `WeakRef` nor `FinalizationRegistry`, which is a sound default. Code built on `WeakRef` behaves differently depending on when the collector runs, so its bugs are hard to reproduce and its tests are flaky. A finalization callback is not guaranteed to run, so anything that must happen, such as closing a port or removing a frame, belongs in an explicit `dispose()` like the transport's. Use weak tools as an optimisation or a safety net, never as the main lifetime rule.

## Server memory

A Node server lives for hours or days, so it has the long-lived tab's problem plus one of its own: module-level state is shared by every request. **Module-level state** is any variable at the top of a module; it lives until the process exits, so a `Map` there grows across all users' requests unless something bounds it.

**`globalThis` singletons** solve a development problem. `next dev` re-evaluates changed modules on each edit, so a module-level variable would be created again, and an old copy still referenced, such as an open database connection, would live on beside the new one. Hoist stores long-lived objects on `globalThis` instead: `__hoistDb` in `lib/db/client.ts` (its comment says it survives hot reloads), `__hoistRateLimiter` in `lib/auth/rate-limit.ts`, and `__hoistOutbox` in `lib/mail/index.ts`. Each is created with `??=`, so it exists once per process however often the module runs. `__hoistMailer` in the same file is different: nothing creates it by default; it holds a mailer installed with `setMailer()` (by tests, or a future provider), so that override also survives a reload.

The dev outbox is a small, deliberate memory decision. When development mail is on, the mailer that `getMailer()` returns records each message with `devOutbox().set(message.to.toLowerCase(), ...)`, in a `Map` keyed by address, so a new message replaces the old one. End-to-end tests need only the latest reset link per address, through `GET /api/dev/outbox`. A list of every message would grow with each test run; one per address grows only with the number of distinct addresses. It has no hard cap, which is acceptable because `devMailEnabled()` turns it on only outside production or under `HOIST_DEV_HARNESS=1`, one more reason that flag must never be set on a real deployment.

For a server, start with a graph of `heapUsed` and `rss` over a day. Growth that resets at each deploy and climbs between them is a leak that will eventually exhaust the process. [Containers and orchestration for app engineers](11-containers-and-orchestration-basics.md) covers what happens when a container hits its memory limit.

## Testing for leaks

A leak test automates the measuring method:

1. Warm up: do the action a few times so lazy chunks, caches and language packs load. Memory used once is not a leak.
2. Force a garbage collection, then record a count or a size.
3. Repeat the action many times, such as 50.
4. Collect again, measure again, and assert that growth per repetition is below a small threshold.

Prefer counts to bytes. Documents, frames, DOM nodes and listeners should return to their starting values, and counts do not drift with GC timing. Byte sizes are noisy, so assert on growth per repetition with a margin, and rerun before believing a failure; [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) covers keeping a noisy test honest. To force collection in Chromium, launch with `--js-flags=--expose-gc` and call `window.gc()`, or send `HeapProfiler.collectGarbage` over the Chrome DevTools Protocol (CDP). Hoist's `tests/perf/editor-tti.spec.ts` already opens a CDP session with `context.newCDPSession(page)` for throttling.

*Illustrative sketch, not a test in the repository. Check the selectors and the wait condition against the real lesson page before use.*

```ts
import { test, expect } from "@playwright/test";

test("running a lesson example 50 times does not keep old frames", async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");

  const metric = async (name: string) => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    return metrics.find((m) => m.name === name)?.value ?? NaN;
  };

  await page.goto("/lessons/arrays-and-objects/creating-arrays");
  const run = page.getByRole("button", { name: "Run", exact: true }).first();

  for (let i = 0; i < 3; i++) await run.click(); // warm up
  await page.waitForTimeout(1000);
  const documentsBefore = await metric("Documents");
  const heapBefore = await metric("JSHeapUsedSize");

  for (let i = 0; i < 50; i++) {
    await run.click();
    await page.waitForTimeout(300); // replace with a wait on the run's output
  }
  await page.waitForTimeout(1000);

  expect(await metric("Documents")).toBeLessThanOrEqual(documentsBefore + 1);
  const growthPerRun = ((await metric("JSHeapUsedSize")) - heapBefore) / 50;
  expect(growthPerRun).toBeLessThan(20 * 1024); // a margin, not a measured budget
});
```

Three cautions. `JSHeapUsedSize` covers the page's main heap, not the console worker and perhaps not an out-of-process frame, so the document count is the stronger assertion. The 20 KB margin is a placeholder; measure your baseline noise first. And run leak tests against a production build, because development is a different program, as [Build systems and bundling](08-build-systems-and-bundling.md) shows. A leak test is slow, so it belongs with the performance suite or a nightly job.

## Key takeaways

- A single-page app keeps one document alive for hours, so a per-run leak is multiplied by every run in a session; whether it matters depends on retained size, which you learn only by measuring.
- Start with counts (documents, frames, nodes, listeners) and coarse sizes, then use heap snapshots, sorted by retained size and compared across repetitions, to find what grew.
- The retainer path answers "why is this still alive?"; cut the edge closest to the cause, usually a list, map or listener that should not hold the object.
- Hoist contains memory by ownership: each run's frame owns its worker and blob URLs and is removed by `dispose()`, editors are destroyed in effect cleanup, subscriptions return their unsubscribe, and one finished run is kept on purpose.
- Every cache and limit needs a stated bound (by key space, by a policy such as LRU, or by a total budget), and you should check whether your limits multiply, as the serializer's per-container caps do.

## Try it

Start Hoist (`npm run dev`, or `npm run build` then `npm start` for less noise) and open `/lessons/arrays-and-objects/creating-arrays` in Chromium. Open DevTools with the Performance monitor beside the Memory panel, and run one example three times to warm up. Take heap snapshot 1. Press the example's Run button fifty times, waiting for output each time, and watch the Documents counter. Take snapshot 2, open the Comparison view against snapshot 1, and sort by size delta. Pick the constructor with the largest growth, select one of its objects and read its retainer path to the root. In five sentences, explain what grew, what retains it, whether it would keep growing past fifty runs, and whether it is a leak or a bounded cache. Then switch the VM instance selector to the console worker, if listed, and note what you can and cannot see there. Stretch: estimate the retained size of one sandbox frame and replace the 3 MB assumption in this chapter's first table with your number. Allow about 45 minutes, not counting the stretch.

## Senior signals

- They answer "is there a leak?" with two snapshots, a repeat count and a retainer path, not with an opinion formed by reading the code.
- They write every resource-creating function with its teardown beside it, and they treat strict mode's double mount as a free leak test rather than something to switch off.
- They state the bound of every cache, buffer and limit they add, and check whether one input can multiply several limits into a total nobody intended.

---

Next: [Secrets, keys and configuration](10-secrets-keys-and-configuration.md)
