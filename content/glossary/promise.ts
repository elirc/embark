import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise",
  title: "Promise",
  definition:
    "An object that stands for a value that is not ready yet. It starts pending and later settles once: fulfilled with a value, or rejected with an error (see [promise state](/reference/promise-state)). You read the value with [`.then`](/reference/promise-then) and handle failure with [`.catch`](/reference/promise-catch). Make one with `new Promise((resolve, reject) => { ... })`.",
  example: {
    files: {
      "main.js":
        'const ready = new Promise((resolve) => {\n  setTimeout(() => resolve("Soup is ready"), 300);\n});\nconsole.log("Waiting for soup...");\nready.then((message) => console.log(message));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Logging the promise and expecting the value. `console.log(ready)` shows the promise itself; use `ready.then((value) => ...)`.",
    "Forgetting to `return` the promise from a function, so callers get `undefined` and `.then` fails with a TypeError.",
    "Never calling `resolve` or `reject`, so the promise stays pending and nothing waiting on it ever runs.",
  ],
  lessons: ["async/promises"],
});
