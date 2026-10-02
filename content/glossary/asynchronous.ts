import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "asynchronous",
  title: "Asynchronous code",
  definition:
    "Code that starts something now and finishes it later. You hand over a function (a [callback](/reference/callback)) or get back a [promise](/reference/promise), the program moves on at once, and the result arrives through the [event loop](/reference/event-loop) once the current [synchronous code](/reference/synchronous) has finished.",
  example: {
    files: {
      "main.js":
        'console.log("Order placed");\nsetTimeout(() => console.log("Order delivered"), 200);\nconsole.log("Carrying on with other work");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading a result on the line after you asked for it. The result does not exist yet; use it inside the callback or the `.then`.",
    "Thinking asynchronous code runs at the same time as your other code. It waits its turn and runs when nothing else is running.",
  ],
  lessons: ["async/call-stack-and-event-loop"],
});
