import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "await",
  title: "await",
  definition:
    "A keyword that pauses an [async function](/reference/async-function) until a promise settles. If the promise fulfils, `await` gives back its value; if it rejects, `await` throws the reason as an error. It works inside async functions and at the top level of a module. Elsewhere, Chrome reports `SyntaxError: Unexpected reserved word`.",
  example: {
    files: {
      "main.js":
        'function later(value) {\n  return new Promise((resolve) => setTimeout(() => resolve(value), 200));\n}\n\nasync function main() {\n  console.log("waiting...");\n  const word = await later("ready");\n  console.log(word);\n}\n\nmain();\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `await`, so the variable holds a promise and prints as `[object Promise]` inside a template literal.",
    "Using `await` inside a function that is not marked `async`.",
    "Awaiting independent jobs one after another. Start them all first, then await, so their waits overlap.",
  ],
  lessons: ["async/async-await"],
});
