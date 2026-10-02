import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "abort-controller",
  title: "AbortController",
  definition:
    "A built-in object that cancels work such as a [fetch](/reference/fetch). Create one with `new AbortController()`, pass `controller.signal` to `fetch(url, { signal })`, and call `controller.abort()` to stop that request. The fetch then rejects with an error named `AbortError`, which you usually ignore. A controller aborts once; make a new one per request.",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nconst controller = new AbortController();\nconst request = fetch("/stations", { signal: controller.signal });\ncontroller.abort();\ntry {\n  await request;\n} catch (error) {\n  console.log(error.name, "-", error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting to pass `signal` to `fetch`, so `abort()` has nothing to stop.",
    "Reusing an aborted controller. Every request after the first fails at once; create a new one each time.",
    "Treating the AbortError like a real failure and showing an error message for a cancel you asked for.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
