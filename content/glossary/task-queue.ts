import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "task-queue",
  title: "Task queue",
  definition:
    "The waiting line of jobs for the [event loop](/reference/event-loop). A timer's function joins it when the delay has passed, and an event handler joins it when the event happens. Whenever nothing is running, the event loop takes the job at the front and runs it.",
  example: {
    files: {
      "main.js":
        'setTimeout(() => console.log("second in line"), 20);\nsetTimeout(() => console.log("first in line"), 10);\nconsole.log("the script finishes before either");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Thinking a job in the queue can jump in while other code runs. It waits until the call stack is empty.",
  ],
  lessons: ["the-dom/timers-and-animation", "async/call-stack-and-event-loop"],
});
