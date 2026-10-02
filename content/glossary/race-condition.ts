import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "race-condition",
  title: "Race condition",
  definition:
    'A bug that depends on which of two jobs finishes first. A common one: two requests are in flight, the older one answers last, and it overwrites the newer result on the page. Fix it by ignoring stale answers ("latest wins" with a request counter) or by cancelling old requests with an [AbortController](/reference/abort-controller).',
  example: {
    files: {
      "main.js":
        'function answer(value, ms) {\n  return new Promise((resolve) => setTimeout(() => resolve(value), ms));\n}\n\nlet shown = "";\nanswer("old search", 300).then((value) => (shown = value));\nanswer("new search", 100).then((value) => (shown = value));\nsetTimeout(() => console.log("The page shows:", shown), 400);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Testing only with fast, even responses, where the bug never shows. Try a slow first request.",
    "Assuming answers come back in the order the requests were sent.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
