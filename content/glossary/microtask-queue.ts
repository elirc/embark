import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "microtask-queue",
  title: "Microtask queue",
  definition:
    "A second, faster waiting line for the [event loop](/reference/event-loop). Promise reactions (the functions given to `.then`, `.catch` and `.finally`) and `queueMicrotask(fn)` go here. Whenever the [call stack](/reference/call-stack) empties, the event loop runs every microtask, including new ones added meanwhile, before it takes the next job from the [task queue](/reference/task-queue).",
  example: {
    files: {
      "main.js":
        'setTimeout(() => console.log("3: task queue"), 0);\nPromise.resolve().then(() => console.log("2: microtask queue"));\nconsole.log("1: the script itself");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting a `setTimeout(fn, 0)` set earlier to run before a `.then` callback. Microtasks always go first.",
    "Queueing microtasks that keep queueing more. The task queue, and with it clicks and timers, never gets a turn.",
  ],
  lessons: ["async/call-stack-and-event-loop"],
});
