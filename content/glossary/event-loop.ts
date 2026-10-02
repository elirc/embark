import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event-loop",
  title: "Event loop",
  definition:
    "The part of the browser that decides what JavaScript runs next. It runs one job to the end, such as your script or an event handler, then takes the next waiting job from the [task queue](/reference/task-queue): a timer whose delay has passed, a click, and so on. Nothing interrupts a job that is running, so a timer can be late but never early.",
  example: {
    files: {
      "main.js":
        'setTimeout(() => console.log("3: the timer, from the task queue"), 0);\nconsole.log("1: the script runs to the end");\nconsole.log("2: still the same job");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `setTimeout(fn, 0)` to run straight away. It runs after the current job has finished.",
    "Writing a long loop and expecting clicks or timers to be handled while it runs. They wait until the loop is done.",
  ],
  lessons: ["the-dom/timers-and-animation", "async/call-stack-and-event-loop"],
});
