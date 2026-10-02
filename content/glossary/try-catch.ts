import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "try-catch",
  title: "try...catch",
  definition:
    "A statement that handles errors: `try { ... } catch (error) { ... }`. JavaScript runs the `try` block; if a line in it throws, it jumps to the `catch` block with the error, otherwise it skips `catch`. With [`await`](/reference/await), a rejected promise throws on the `await` line, so `try...catch` handles it. An optional `finally { ... }` block runs afterwards in both cases.",
  example: {
    files: {
      "main.js":
        'async function load() {\n  throw new Error("The shelf is empty");\n}\n\ntry {\n  await load();\n  console.log("Loaded");\n} catch (error) {\n  console.log("Could not load:", error.message);\n}\nconsole.log("The program carries on");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling an async function inside `try` without `await`. The promise rejects later, after the `try` block has finished, so `catch` never runs.",
    "Catching an error and doing nothing with it, which hides the problem. At least show or log a message.",
  ],
  lessons: ["async/async-await", "modern-javascript/error-types"],
});
