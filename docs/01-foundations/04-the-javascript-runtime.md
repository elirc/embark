# Mental models of the JavaScript runtime

> **Reading time:** 13 minutes
> **Prerequisites:** [The debugging method](02-the-debugging-method.md)
> **Summary:** A small set of accurate models (the stack, the heap, the event loop, isolated workers, references and reachability) explains most of the surprising behavior you will meet in browser JavaScript.

You can write JavaScript for years with a fuzzy idea of how it runs. Then one day the page freezes, a promise resolves in the "wrong" order, a value changes when nobody touched it, or memory climbs until the tab crashes. Each of these has a simple explanation once you hold the right model.

This chapter builds those models and ties each to a design decision in Hoist. Hoist is an especially good example, because its whole purpose is to run untrusted, possibly broken code in the browser, and to *show* learners how that code runs. Its visualizer (SPEC section 5.11) draws the call stack, the memory view and the event loop for learners. You should be able to draw them for yourself.

## The call stack and the heap

The **call stack** records where the program is. Each time a function is called, a **frame** is pushed holding that call's local variables and where to return. When the function returns, its frame is popped. Only the top frame is running.

The **heap** is where objects live: arrays, functions, plain objects, class instances. Variables on the stack hold either a primitive value directly (numbers, strings, booleans, `null`, `undefined`, symbols, bigints) or a **reference**, which is a pointer to an object on the heap.

These two facts explain a lot. Recursion depth is limited because each call adds a frame and the stack has a fixed size. Objects outlive the function that created them because they are on the heap, not in the frame.

## The event loop, tasks and microtasks

JavaScript in a page runs on one thread. The **event loop** is the scheduler that decides what runs next on that thread. A simplified model of one turn:

1. Take one **task** from a task queue and run it to completion. Tasks include running a script, a `setTimeout` callback, a user event like a click, and a `message` event.
2. When the call stack is empty, run **every** microtask in the microtask queue, including any microtasks queued while doing so.
3. If it is time to render, run `requestAnimationFrame` callbacks, then compute styles and layout, and paint.
4. Repeat.

**Microtasks** come from promise reactions (`.then`, `.catch`, `.finally`, and the code after an `await`) and from `queueMicrotask`. The key rule: the microtask queue is drained completely between tasks, before the browser gets a chance to render.

### Predict the output

*Illustrative sketch, not code from the repository.*

```js
console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve()
  .then(() => console.log("C"))
  .then(() => console.log("H"));
queueMicrotask(() => console.log("D"));
(async () => {
  console.log("E");
  await null;
  console.log("F");
})();
console.log("G");
```

The output is `A E G C D F H B`. Here is why, step by step:

1. The script itself is a task. It logs **A**.
2. `setTimeout` puts the B callback in the task queue. A delay of 0 means "as soon as possible after this task", not "now".
3. `Promise.resolve()` is already fulfilled, so `.then` queues the C callback as a microtask. The second `.then` waits for the promise that the first `.then` returns, which is not settled yet, so nothing is queued for H.
4. `queueMicrotask` queues D. Microtask queue: C, D.
5. The async function runs synchronously until its first `await`, so it logs **E**. `await null` queues the rest of the function (F) as a microtask. Queue: C, D, F.
6. The script logs **G** and finishes. The stack is empty.
7. Microtasks drain in order: **C** runs, which fulfills the first `.then`'s promise and queues H. Queue: D, F, H. Then **D**, **F**, **H**.
8. The next task runs: **B**.

Hoist's event loop view is designed to replay exactly this kind of program as an animated call stack, microtask queue and task queue, by patching `setTimeout`, `queueMicrotask` and promise callbacks in the sandbox to log when callbacks are scheduled and when they run. If you are ever unsure of an ordering, you can reason about it with the four steps above, and confirm it the same way.

### Rendering opportunities

The browser can only paint between tasks, never during one, and never while microtasks are draining. Two consequences:

- A long task blocks rendering and input. If a click handler runs for two seconds, nothing on screen changes for two seconds.
- A microtask that keeps queueing more microtasks starves rendering just as badly as a `while (true)` loop, because the queue never empties.

`requestAnimationFrame` runs a callback just before the next paint, which makes it the right place to update visual state once per frame. Hoist's Timers and animation frames lesson (track 5) and the pen's drawing animation depend on this.

## Why a busy loop freezes the page

Because one thread runs both your code and the page, synchronous code that does not finish holds the thread forever. The page cannot paint, respond to clicks, or run any other JavaScript, including JavaScript that might want to stop the loop. **You cannot interrupt synchronous code from the same thread.** No timer callback will fire, because timers are tasks and the current task never ends.

This single fact shapes Hoist's runner:

- **`console` mode runs in a Web Worker.** A worker has its own thread. If learner code loops forever there, the page stays responsive, and the host can call `worker.terminate()` after 5 seconds. Terminate stops the worker's thread from the outside; it does not need the worker's cooperation.
- **`dom` and `canvas` modes run in a sandboxed iframe**, because they need a document. A sandboxed iframe is not guaranteed its own thread. It may share the page's thread, in which case the host cannot run code to remove the frame while the frame's script is busy.
- **So the code must interrupt itself.** The loop guard rewrites every loop to check a clock and throw a friendly error after 3 seconds. That turns an infinite loop into an ordinary exception, which the runner can report with a line number.

Think about what the guard does *not* cover: deep synchronous recursion that runs for a long time without a loop, or a single long built-in call. Recursion at least ends in a stack overflow, which throws. The spec's acceptance criteria require an infinite loop, a huge console flood and a deep recursion to each end with a friendly message and a responsive page, so each needs its own test. The [Performance engineering](../04-systems/01-performance.md) chapter covers long tasks from the user's side.

## Workers and structured clone

A worker shares nothing with the page except messages. When you call `postMessage(value)`, the browser makes a **copy** of `value` with the **structured clone** algorithm, and the receiver gets the copy. Changing one side's object never affects the other.

Structured clone handles more than JSON: `Map`, `Set`, `Date`, `RegExp`, typed arrays, `ArrayBuffer`, and objects with cycles. It **cannot** clone:

- **Functions**, including methods. An object with a function property throws a `DataCloneError`.
- **DOM nodes.** There is no document on the other side to hold them.
- **Prototypes.** A class instance arrives as a plain object; its methods are gone.

This has a direct Hoist consequence. Learners log all sorts of things: objects with methods, class instances, DOM elements, functions. The runner cannot pass these to the host as they are. Its console capture must convert each logged value into a plain, serializable description (for example, "function named `draw`", or a tree of keys and values with a depth limit) inside the sandbox, then send that description. The same goes for errors: send a plain object with the name, message and mapped location, rather than relying on how a given browser clones an `Error`. Defining these message shapes precisely is the subject of [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md).

One more caution. A worker the page creates runs in the page's own origin, unlike the opaque-origin iframe. Isolation of *threads* is not isolation of *privileges*: unless the design prevents it, learner code in a worker could reach same-origin storage or send same-origin requests. [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) works through that gap.

## References, values and shared mutation

Assigning an object to a new variable copies the **reference**, not the object:

*Illustrative sketch, not code from the repository.*

```js
const playlist = { songs: ["Tide", "Ember"] };
const backup = playlist;          // same object, two names
backup.songs.push("Signal");
console.log(playlist.songs.length); // 3

const copy = { ...playlist };     // new outer object
copy.songs.push("Drift");         // but songs is still shared
console.log(playlist.songs.length); // 4
```

Spread makes a **shallow copy**: a new outer object whose properties still point at the same inner objects. `structuredClone(playlist)` makes a deep copy.

This is the hardest idea for many beginners, which is why the spec asks Hoist's visualizer to draw a **memory view**: objects and arrays as boxes, with arrows from each variable that references them. Two arrows into one box make shared references visible, and a change through one arrow visibly changes what the other sees. It is worth drawing that picture by hand whenever you debug a "value changed by itself" bug. It almost always means two names point to one object.

The same model matters in application code. Zustand and React expect you to replace state objects rather than mutate them, because they detect change by comparing references. Mutate in place and the reference does not change, so nothing re-renders. [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) builds on this.

## Closures and what they keep alive

A **closure** is a function together with the variables from the scope where it was created. As long as the function is reachable, those variables stay alive too.

*Illustrative sketch, not code from the repository.*

```js
function makeCounter() {
  let count = 0;
  return () => {
    count += 1;
    return count;
  };
}
const next = makeCounter();
next(); // 1
next(); // 2: count survived because the arrow function still refers to it
```

Closures are how event handlers remember context, how modules keep private state, and how hooks work. They are also how memory leaks happen: if a long-lived object holds a closure, everything that closure can see is kept alive.

## Garbage collection and leaks in single-page apps

JavaScript engines free memory with a **garbage collector**. The core idea is **reachability**: starting from roots (globals, the current stack, active handlers), the collector follows references, and anything it cannot reach is freed. You never free memory yourself; you just stop referring to it.

A **leak**, then, is memory that is still reachable but no longer useful. Single-page apps are prone to leaks because the page never reloads. Common sources:

| Leak | Why it stays reachable | Fix |
|---|---|---|
| Event listeners on `window` or `document` | The global holds the listener, which closes over component state | Remove on unmount; use an `AbortController` signal |
| Timers and intervals | The timer queue holds the callback | Clear them on unmount |
| Detached DOM nodes | A JS variable or cache still references a removed node | Drop the reference |
| Unbounded caches | A `Map` keyed by objects keeps every key alive | Bound the size, or use a `WeakMap` |
| Blob URLs | The document keeps the blob until revoked | Call `URL.revokeObjectURL` when done |

The last row is a Hoist trap. The module linker creates blob URLs for every module on every run, and live preview runs on every pause in typing. Unless the runner revokes old URLs (or the documents holding them are discarded), memory grows for the whole session. The visualizer has a similar risk, which the spec addresses directly by capping a trace at 2,000 steps. Learning to find leaks with heap snapshots is covered in [Performance engineering](../04-systems/01-performance.md).

## Stack overflow and recursion depth

Each call pushes a frame, and the stack is finite. Recursion that never reaches its base case throws `RangeError: Maximum call stack size exceeded`. The exact depth limit depends on the engine and on how large each frame is, so never write code that depends on a specific number.

Two practical points. First, a stack overflow is a normal exception: it can be caught, and the runner can explain it ("a function kept calling itself; check the base case"), which is one of the 25 error explanations in SPEC section 5.8. Its stack trace is also unusual: every frame is the same function, and V8 keeps only the top ten frames by default, so the trace cannot show where the recursion started. The method in [Reading stack traces and specs](03-reading-stack-traces-and-specs.md) still applies; you just need the source, not the trace, to find the entry point. Second, legitimate deep recursion, like a flood fill on a large grid, can overflow too. Convert it to a loop with an explicit stack array, which lives on the heap and is limited only by memory. The Maze solver and Fractal tree projects are natural places for learners to meet both cases.

## Key takeaways

- The stack tracks where the program is and the heap holds objects; variables hold primitives or references to heap objects.
- Each event loop turn runs one task, drains every microtask, then may render, so promise callbacks always run before the next `setTimeout` callback.
- Synchronous code cannot be interrupted from its own thread, which is why Hoist uses a terminable worker for console mode and a loop guard for frame modes.
- `postMessage` copies values with structured clone, which drops functions, DOM nodes and prototypes, so cross-boundary data must be plain and explicit.
- Memory leaks are things still reachable but no longer needed: listeners, timers, detached nodes, unbounded caches and unrevoked blob URLs.

## Try it

Without running anything, write down the output order of this program, then explain each step using the four-step loop model: a `setTimeout` that logs 1, a `.then` chain that logs 2 then 3, an `async` function that logs 4 before an `await` and 5 after it, a `queueMicrotask` that itself schedules a `setTimeout` logging 6, and a final synchronous log of 7. Then run it in a browser console to check. Next, open DevTools' Performance panel, run a loop that takes two seconds inside a click handler, and find the long task in the recording. Finally, sketch how Hoist's event loop view would show your first program, frame by frame: what is on the call stack, the microtask queue and the task queue at each step. If you want to build the piece of the runner that makes busy loops safe, see [Exercise 4: Write a loop guard AST transform](../07-practice/04-loop-guard-transform.md).

## Senior signals

- When an ordering bug appears, they write out the call stack, microtask queue and task queue on paper or in the thread and point to the exact step where expectations diverged.
- They design cross-thread and cross-frame messages as plain, explicitly shaped data, and reject proposals that rely on passing functions, DOM nodes or class instances through `postMessage`.
- They review new features for lifecycle cleanup (listeners, timers, blob URLs, caches) and verify suspected leaks with heap snapshots rather than by guessing.

---

Next: [TypeScript at scale](05-typescript-at-scale.md)
