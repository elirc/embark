import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "timer",
  title: "Timer",
  definition:
    "A request to run a function later. `setTimeout(fn, ms)` runs `fn` once, at least `ms` milliseconds from now; `setInterval(fn, ms)` runs it again and again. Both return an id at once, without waiting, and `clearTimeout(id)` or `clearInterval(id)` cancels the timer. The waiting function runs through the [event loop](/reference/event-loop).",
  example: {
    files: {
      "main.js":
        'const id = setTimeout(() => console.log("never shown"), 500);\nsetTimeout(() => console.log("later"), 200);\nclearTimeout(id);\nconsole.log("now");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling the function instead of passing it: `setTimeout(ring(), 1000)` runs `ring` now and passes its return value.",
    "Expecting the program to pause until the timer fires. The lines below `setTimeout` run first.",
    "Losing the id, for example by declaring it with `const` inside a handler, so nothing can cancel the timer later.",
  ],
  lessons: ["the-dom/timers-and-animation", "async/timers-and-callbacks"],
});
