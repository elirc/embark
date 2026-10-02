import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "finally-block",
  title: "finally block",
  definition:
    "An optional last part of a [try...catch](/reference/try-catch) statement: `try { ... } catch (error) { ... } finally { ... }`. The `finally` block always runs, after the `try` block succeeds or after `catch` handles an error, which makes it the place for clean-up such as switching off a [loading state](/reference/loading-state).",
  example: {
    files: {
      "main.js":
        'async function attempt(works) {\n  try {\n    if (!works) throw new Error("it failed");\n    console.log("it worked");\n  } catch (error) {\n    console.log(error.message);\n  } finally {\n    console.log("clean up either way");\n  }\n}\n\nawait attempt(true);\nawait attempt(false);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting the clean-up at the end of `try`, where an error skips it.",
    "Returning a value from `finally`, which replaces whatever `try` or `catch` returned.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
