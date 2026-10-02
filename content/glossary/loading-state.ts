import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "loading-state",
  title: "Loading state",
  definition:
    'The part of an app\'s [state](/reference/state) that says a request is in flight, such as `state.loading = true` or `state.status = "loading"`. The page shows it (a "Loading..." message, a disabled button) until the request succeeds or fails, then shows the data or the error.',
  example: {
    files: {
      "main.js":
        'const state = { status: "idle" };\nconst render = () => console.log("Page shows:", state.status);\n\nstate.status = "loading";\nrender();\nawait new Promise((resolve) => setTimeout(resolve, 300));\nstate.status = "done";\nrender();\n',
    },
    mode: "console",
  },
  mistakes: [
    "Switching the loading state off only on success, so a failed request leaves the page loading forever. Use a `finally` block.",
    "Leaving the button enabled while loading, so impatient clicks send several requests.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
