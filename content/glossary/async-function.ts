import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "async-function",
  title: "Async function",
  definition:
    "A function marked with the keyword `async`, as in `async function load() { ... }` or `async () => { ... }`. It always returns a [promise](/reference/promise): the value it returns fulfils that promise, and an error it throws rejects it. Inside it you can use [`await`](/reference/await) to pause until another promise settles.",
  example: {
    files: {
      "main.js":
        'async function double(n) {\n  return n * 2;\n}\n\nconst result = double(21);\nconsole.log("double(21) gave back a promise");\nresult.then((value) => console.log("It fulfilled with", value));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the return value straight away. `const n = double(21)` holds a promise; write `await double(21)` to get 42.",
    "Calling an async function without `await` or `.then`, so an error inside it becomes an unhandled rejection instead of stopping your code.",
  ],
  lessons: ["async/async-await"],
});
